import type { CharacterConfig, LevelId, NetworkPlayerState, RoomSharedWorld, RoomSnapshot } from './types';

export interface MultiplayerEvents {
  onConnected?: (playerId: string) => void;
  onRoomState?: (room: RoomSnapshot | null) => void;
  onPlayerMoved?: (player: NetworkPlayerState) => void;
  onGhostSynced?: (world: RoomSharedWorld) => void;
  onWorldUpdated?: (world: RoomSharedWorld, actorName: string, eventKind: string) => void;
  onCallout?: (fromName: string, text: string, x: number, z: number) => void;
  onError?: (message: string) => void;
}

export class HorrorMultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents;
  public playerId: string | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private remoteAudioEls = new Map<string, HTMLAudioElement>();
  private localMicStream: MediaStream | null = null;
  private closedManually = false;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  connect(): Promise<string> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.playerId) {
      return Promise.resolve(this.playerId);
    }
    this.closedManually = false;
    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/horror`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = window.setTimeout(() => {
        reject(new Error('Multiplayer server connection timed out.'));
      }, 6000);

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'connected') {
          this.playerId = String(msg.playerId || '');
          clearTimeout(timer);
          this.events.onConnected?.(this.playerId);
          resolve(this.playerId);
        } else if (type === 'room:state') {
          const room = msg.room as RoomSnapshot;
          this.events.onRoomState?.(room);
          this.reconcileVoicePeers(room);
        } else if (type === 'room:error') {
          this.events.onError?.(String(msg.message || 'Multiplayer error'));
        } else if (type === 'player:moved') {
          this.events.onPlayerMoved?.(msg.player as NetworkPlayerState);
        } else if (type === 'ghost:synced') {
          this.events.onGhostSynced?.(msg.world as RoomSharedWorld);
        } else if (type === 'world:updated') {
          this.events.onWorldUpdated?.(
            msg.world as RoomSharedWorld,
            String(msg.actorName || 'Teammate'),
            String(msg.eventKind || '')
          );
        } else if (type === 'voice:callout') {
          this.events.onCallout?.(
            String(msg.fromName || 'Squad'),
            String(msg.spokenText || ''),
            Number(msg.x || 0),
            Number(msg.z || 0)
          );
        } else if (type === 'voice:signal') {
          void this.handleVoiceSignal(String(msg.fromId || ''), msg.signal as Record<string, unknown>);
        }
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Unable to connect to multiplayer server.'));
      };

      ws.onclose = () => {
        this.cleanupPeers();
        if (!this.closedManually) {
          this.events.onRoomState?.(null);
        }
      };
    });
  }

  private send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async createRoom(name: string, friendId: string, config: CharacterConfig, levelId: LevelId) {
    await this.connect();
    this.send({ type: 'room:create', name, friendId, config, levelId });
  }

  async joinRoom(codeOrFriendId: string, name: string, friendId: string, config: CharacterConfig) {
    await this.connect();
    this.send({ type: 'room:join', codeOrFriendId, name, friendId, config });
  }

  leaveRoom() {
    this.send({ type: 'room:leave' });
    this.cleanupPeers();
    this.events.onRoomState?.(null);
  }

  updateProfile(name: string, config: CharacterConfig, ready?: boolean) {
    this.send({ type: 'player:profile', name, config, ready });
  }

  setLevel(levelId: LevelId) {
    this.send({ type: 'room:level', levelId });
  }

  startMatch(skipCutscene = false) {
    this.send({ type: 'room:start', skipCutscene });
  }

  setPhase(phase: 'playing' | 'lobby' | 'escaped' | 'failed', outcomeReason?: string) {
    this.send({ type: 'room:phase', phase, outcomeReason });
  }

  sendMove(data: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    anim: NetworkPlayerState['anim'];
    flashlightOn: boolean;
    uvOn: boolean;
    hp: number;
    alive: boolean;
    downed: boolean;
    speaking: boolean;
  }) {
    this.send({ type: 'player:move', ...data });
  }

  syncGhost(x: number, y: number, z: number, yaw: number, state: RoomSharedWorld['ghostState']) {
    this.send({ type: 'ghost:sync', x, y, z, yaw, state });
  }

  collectItem(itemId: string, kind: string) {
    this.send({ type: 'world:collect', itemId, kind });
  }

  burnRitual() {
    this.send({ type: 'world:burn-ritual' });
  }

  unlockGate() {
    this.send({ type: 'world:unlock-gate' });
  }

  reviveTeammate(targetId: string) {
    this.send({ type: 'player:revive', targetId });
  }

  sendCallout(calloutId: string, spokenText: string) {
    this.send({ type: 'voice:callout', calloutId, spokenText });
  }

  attachMicStream(stream: MediaStream | null) {
    this.localMicStream = stream;
    for (const pc of this.peers.values()) {
      const senders = pc.getSenders();
      if (stream) {
        for (const track of stream.getAudioTracks()) {
          if (!senders.some((s) => s.track === track)) {
            pc.addTrack(track, stream);
          }
        }
      } else {
        for (const s of senders) {
          if (s.track?.kind === 'audio') pc.removeTrack(s);
        }
      }
    }
  }

  updateProximityVolumes(
    myPos: { x: number; z: number },
    remotePlayers: NetworkPlayerState[],
    proximityMode: boolean,
    muted: boolean
  ) {
    for (const rp of remotePlayers) {
      const el = this.remoteAudioEls.get(rp.playerId);
      if (!el) continue;
      if (muted) {
        el.volume = 0;
        continue;
      }
      if (!proximityMode) {
        el.volume = 0.9;
        continue;
      }
      const dist = Math.hypot(rp.x - myPos.x, rp.z - myPos.z);
      el.volume = Math.max(0.05, Math.min(1, 1 - dist / 26));
    }
  }

  private getOrCreatePeer(remoteId: string): RTCPeerConnection {
    const existing = this.peers.get(remoteId);
    if (existing) return existing;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    if (this.localMicStream) {
      for (const track of this.localMicStream.getAudioTracks()) {
        pc.addTrack(track, this.localMicStream);
      }
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.send({ type: 'voice:signal', toId: remoteId, signal: { candidate: ev.candidate } });
      }
    };
    pc.ontrack = (ev) => {
      let el = this.remoteAudioEls.get(remoteId);
      if (!el) {
        el = document.createElement('audio');
        el.autoplay = true;
        this.remoteAudioEls.set(remoteId, el);
      }
      el.srcObject = ev.streams[0];
    };
    this.peers.set(remoteId, pc);
    return pc;
  }

  private async reconcileVoicePeers(room: RoomSnapshot) {
    if (!this.playerId || typeof RTCPeerConnection === 'undefined') return;
    const remoteIds = new Set(room.players.map((p) => p.playerId).filter((id) => id !== this.playerId));
    for (const [pid, pc] of this.peers) {
      if (!remoteIds.has(pid)) {
        pc.close();
        this.peers.delete(pid);
        this.remoteAudioEls.get(pid)?.remove();
        this.remoteAudioEls.delete(pid);
      }
    }
    for (const rid of remoteIds) {
      if (!this.peers.has(rid) && this.playerId < rid) {
        try {
          const pc = this.getOrCreatePeer(rid);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          this.send({ type: 'voice:signal', toId: rid, signal: { sdp: pc.localDescription } });
        } catch {
          // ignore WebRTC negotiation errors
        }
      }
    }
  }

  private async handleVoiceSignal(fromId: string, signal: Record<string, unknown>) {
    if (!fromId || typeof RTCPeerConnection === 'undefined') return;
    try {
      const pc = this.getOrCreatePeer(fromId);
      if (signal.sdp) {
        const desc = new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit);
        await pc.setRemoteDescription(desc);
        if (desc.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.send({ type: 'voice:signal', toId: fromId, signal: { sdp: pc.localDescription } });
        }
      } else if (signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
      }
    } catch {
      // ignore signal mismatch
    }
  }

  private cleanupPeers() {
    for (const pc of this.peers.values()) pc.close();
    this.peers.clear();
    for (const el of this.remoteAudioEls.values()) el.remove();
    this.remoteAudioEls.clear();
  }

  disconnect() {
    this.closedManually = true;
    this.cleanupPeers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
