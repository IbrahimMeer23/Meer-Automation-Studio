import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  LEVEL_CONFIGS,
  type CharacterConfig,
  type LevelId,
  type NetworkPlayerState,
  type RoomSharedWorld,
  type RoomSnapshot,
} from '../src/horror/types.ts';

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  friendId: string;
  roomCode: string | null;
}

interface RoomRecord {
  roomCode: string;
  levelId: LevelId;
  phase: 'lobby' | 'cutscene' | 'playing' | 'escaped' | 'failed';
  hostId: string;
  players: Map<string, NetworkPlayerState>;
  world: RoomSharedWorld;
  outcomeReason?: string;
  createdAt: number;
}

const DEFAULT_CONFIG: CharacterConfig = {
  baseModel: 'soldier',
  suitTheme: 'midnight',
  headgear: 'nvg',
  torchSkin: 'tactical',
  emote: 'ready',
};

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

function createInitialWorld(): RoomSharedWorld {
  return {
    keysCollected: 0,
    ritualsBurned: 0,
    ritualsCarriedBy: {},
    powerRestored: false,
    gateUnlocked: false,
    collectedIds: [],
    ghostX: 0,
    ghostY: 0,
    ghostZ: -18,
    ghostYaw: 0,
    ghostState: 'patrol',
  };
}

export function registerHorrorMultiplayer(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, RoomRecord>();
  const clients = new Map<string, ConnectedClient>();
  const friendToRoom = new Map<string, string>();

  function getSnapshot(room: RoomRecord): RoomSnapshot {
    return {
      roomCode: room.roomCode,
      levelId: room.levelId,
      phase: room.phase,
      hostId: room.hostId,
      players: Array.from(room.players.values()),
      world: room.world,
      outcomeReason: room.outcomeReason,
    };
  }

  function broadcastRoom(room: RoomRecord, payload: unknown, exceptPlayerId?: string) {
    const raw = JSON.stringify(payload);
    for (const [pid] of room.players) {
      if (exceptPlayerId && pid === exceptPlayerId) continue;
      const client = clients.get(pid);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw);
      }
    }
  }

  function sendTo(playerId: string, payload: unknown) {
    const client = clients.get(playerId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(payload));
    }
  }

  function leaveCurrentRoom(client: ConnectedClient) {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    const oldCode = client.roomCode;
    client.roomCode = null;
    if (friendToRoom.get(client.friendId) === oldCode) {
      friendToRoom.delete(client.friendId);
    }
    if (!room) return;
    room.players.delete(client.playerId);
    if (room.players.size === 0) {
      rooms.delete(oldCode);
      return;
    }
    if (room.hostId === client.playerId) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        room.hostId = nextHost.playerId;
        nextHost.isHost = true;
      }
    }
    broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
    broadcastRoom(room, { type: 'player:left', playerId: client.playerId });
  }

  function clampStartPosition(index: number): { x: number; z: number } {
    const slots = [
      { x: -1.8, z: 18.2 },
      { x: 1.8, z: 18.2 },
      { x: -3.2, z: 19.6 },
      { x: 3.2, z: 19.6 },
    ];
    return slots[index % slots.length];
  }

  wss.on('connection', (ws: WebSocket) => {
    const playerId = crypto.randomBytes(6).toString('hex');
    const client: ConnectedClient = {
      ws,
      playerId,
      friendId: `KH-${playerId.slice(0, 4).toUpperCase()}`,
      roomCode: null,
    };
    clients.set(playerId, client);
    sendTo(playerId, { type: 'connected', playerId });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        leaveCurrentRoom(client);
        const name = String(msg.name || 'Survivor').trim().slice(0, 20) || 'Survivor';
        const friendId = String(msg.friendId || client.friendId).trim().toUpperCase().slice(0, 16);
        const config = (msg.config as CharacterConfig) || DEFAULT_CONFIG;
        const levelId = ([1, 2, 3].includes(Number(msg.levelId)) ? Number(msg.levelId) : 1) as LevelId;

        let roomCode = makeRoomCode();
        while (rooms.has(roomCode)) roomCode = makeRoomCode();

        client.friendId = friendId;
        client.roomCode = roomCode;
        friendToRoom.set(friendId, roomCode);

        const spawn = clampStartPosition(0);
        const player: NetworkPlayerState = {
          playerId,
          name,
          friendId,
          config,
          ready: true,
          isHost: true,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: Math.PI,
          anim: 'idle',
          flashlightOn: true,
          uvOn: false,
          hp: 100,
          alive: true,
          downed: false,
          speaking: false,
        };

        const room: RoomRecord = {
          roomCode,
          levelId,
          phase: 'lobby',
          hostId: playerId,
          players: new Map([[playerId, player]]),
          world: createInitialWorld(),
          createdAt: Date.now(),
        };
        rooms.set(roomCode, room);
        sendTo(playerId, { type: 'room:state', room: getSnapshot(room) });
        return;
      }

      if (type === 'room:join') {
        const query = String(msg.codeOrFriendId || '').trim().toUpperCase();
        const targetRoomCode = rooms.has(query) ? query : friendToRoom.get(query);
        if (!targetRoomCode || !rooms.has(targetRoomCode)) {
          sendTo(playerId, {
            type: 'room:error',
            message: `No active lobby found for ID "${query}". Ask your friend to click Create Room first.`,
          });
          return;
        }
        const room = rooms.get(targetRoomCode)!;
        if (room.players.size >= 4) {
          sendTo(playerId, { type: 'room:error', message: 'Squad lobby is full (max 4 players).' });
          return;
        }

        leaveCurrentRoom(client);
        const name = String(msg.name || 'Survivor').trim().slice(0, 20) || 'Survivor';
        const friendId = String(msg.friendId || client.friendId).trim().toUpperCase().slice(0, 16);
        const config = (msg.config as CharacterConfig) || DEFAULT_CONFIG;

        client.friendId = friendId;
        client.roomCode = room.roomCode;
        friendToRoom.set(friendId, room.roomCode);

        const spawn = clampStartPosition(room.players.size);
        const player: NetworkPlayerState = {
          playerId,
          name,
          friendId,
          config,
          ready: false,
          isHost: false,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: Math.PI,
          anim: 'idle',
          flashlightOn: true,
          uvOn: false,
          hp: 100,
          alive: true,
          downed: false,
          speaking: false,
        };
        room.players.set(playerId, player);
        broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(client);
        return;
      }

      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room) return;
      const me = room.players.get(playerId);
      if (!me) return;

      if (type === 'player:profile') {
        if (typeof msg.name === 'string' && msg.name.trim()) {
          me.name = msg.name.trim().slice(0, 20);
        }
        if (msg.config && typeof msg.config === 'object') {
          me.config = msg.config as CharacterConfig;
        }
        if (typeof msg.ready === 'boolean') {
          me.ready = msg.ready;
        }
        broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        return;
      }

      if (type === 'room:level' && room.hostId === playerId) {
        const lid = Number(msg.levelId);
        if (lid === 1 || lid === 2 || lid === 3) {
          room.levelId = lid;
          broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        }
        return;
      }

      if (type === 'room:start' && room.hostId === playerId) {
        room.world = createInitialWorld();
        room.outcomeReason = undefined;
        room.phase = msg.skipCutscene ? 'playing' : 'cutscene';
        let idx = 0;
        for (const p of room.players.values()) {
          const sp = clampStartPosition(idx++);
          p.x = sp.x;
          p.y = 0;
          p.z = sp.z;
          p.yaw = Math.PI;
          p.hp = 100;
          p.alive = true;
          p.downed = false;
          p.anim = 'idle';
        }
        broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        return;
      }

      if (type === 'room:phase' && room.hostId === playerId) {
        const nextPhase = String(msg.phase || '');
        if (nextPhase === 'playing' || nextPhase === 'lobby' || nextPhase === 'escaped' || nextPhase === 'failed') {
          room.phase = nextPhase;
          if (typeof msg.outcomeReason === 'string') {
            room.outcomeReason = msg.outcomeReason;
          }
          broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        }
        return;
      }

      if (type === 'player:move') {
        me.x = Number(msg.x) || 0;
        me.y = Number(msg.y) || 0;
        me.z = Number(msg.z) || 0;
        me.yaw = Number(msg.yaw) || 0;
        me.anim = (['idle', 'walk', 'run', 'crouch', 'downed'].includes(String(msg.anim))
          ? msg.anim
          : 'idle') as NetworkPlayerState['anim'];
        me.flashlightOn = Boolean(msg.flashlightOn);
        me.uvOn = Boolean(msg.uvOn);
        me.hp = Math.max(0, Math.min(100, Number(msg.hp ?? me.hp)));
        me.alive = Boolean(msg.alive ?? me.alive);
        me.downed = Boolean(msg.downed ?? me.downed);
        me.speaking = Boolean(msg.speaking);

        broadcastRoom(
          room,
          {
            type: 'player:moved',
            player: me,
          },
          playerId
        );

        // Check if all squad players are dead
        if (room.phase === 'playing') {
          const anyoneAlive = Array.from(room.players.values()).some((p) => p.alive);
          if (!anyoneAlive) {
            room.phase = 'failed';
            room.outcomeReason = 'Kamla Devi claimed the entire squad inside Kali Haveli.';
            broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
          }
        }
        return;
      }

      if (type === 'ghost:sync' && room.hostId === playerId) {
        room.world.ghostX = Number(msg.x) || 0;
        room.world.ghostY = Number(msg.y) || 0;
        room.world.ghostZ = Number(msg.z) || 0;
        room.world.ghostYaw = Number(msg.yaw) || 0;
        room.world.ghostState = (['patrol', 'investigate', 'hunt', 'stunned'].includes(String(msg.state))
          ? msg.state
          : 'patrol') as RoomSharedWorld['ghostState'];
        broadcastRoom(room, { type: 'ghost:synced', world: room.world }, playerId);
        return;
      }

      if (type === 'world:collect') {
        const itemId = String(msg.itemId || '');
        const kind = String(msg.kind || '');
        if (!itemId || room.world.collectedIds.includes(itemId)) return;
        room.world.collectedIds.push(itemId);
        if (kind === 'key') {
          room.world.keysCollected += 1;
        } else if (kind === 'ritual') {
          room.world.ritualsCarriedBy[playerId] = (room.world.ritualsCarriedBy[playerId] || 0) + 1;
        } else if (kind === 'fuse') {
          room.world.powerRestored = true;
        }
        broadcastRoom(room, {
          type: 'world:updated',
          world: room.world,
          actorName: me.name,
          eventKind: kind,
          itemId,
        });
        return;
      }

      if (type === 'world:burn-ritual') {
        const carried = room.world.ritualsCarriedBy[playerId] || 0;
        if (carried <= 0) return;
        room.world.ritualsCarriedBy[playerId] = 0;
        room.world.ritualsBurned += carried;
        broadcastRoom(room, {
          type: 'world:updated',
          world: room.world,
          actorName: me.name,
          eventKind: 'burn',
          burnedCount: carried,
        });
        return;
      }

      if (type === 'world:unlock-gate') {
        const cfg = LEVEL_CONFIGS[room.levelId];
        const enoughKeys = room.world.keysCollected >= cfg.keysRequired;
        const enoughRituals = room.world.ritualsBurned >= cfg.ritualsRequired;
        const powerOk = !cfg.requiresFuse || room.world.powerRestored;
        if (enoughKeys && enoughRituals && powerOk) {
          room.world.gateUnlocked = true;
          room.phase = 'escaped';
          room.outcomeReason = `${me.name} unlocked the Kali Haveli iron gate and escaped into the storm!`;
          broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        }
        return;
      }

      if (type === 'player:revive') {
        const targetId = String(msg.targetId || '');
        const target = room.players.get(targetId);
        if (target && target.downed) {
          target.downed = false;
          target.alive = true;
          target.hp = 60;
          broadcastRoom(room, { type: 'player:revived', targetId, byName: me.name });
          broadcastRoom(room, { type: 'room:state', room: getSnapshot(room) });
        }
        return;
      }

      if (type === 'voice:callout') {
        broadcastRoom(room, {
          type: 'voice:callout',
          fromId: playerId,
          fromName: me.name,
          calloutId: String(msg.calloutId || ''),
          spokenText: String(msg.spokenText || ''),
          x: me.x,
          z: me.z,
        });
        return;
      }

      if (type === 'voice:signal') {
        const toId = String(msg.toId || '');
        if (!toId || !room.players.has(toId)) return;
        sendTo(toId, {
          type: 'voice:signal',
          fromId: playerId,
          signal: msg.signal,
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(client);
      clients.delete(playerId);
    });
  });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/ws/horror')) return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });
}
