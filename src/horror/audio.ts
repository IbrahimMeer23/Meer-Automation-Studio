export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private runningDrone = false;
  private nextHeartbeatAt = 0;
  private nextStepAt = 0;
  private muted = false;

  // Mic monitoring for Ghost noise detection + WebRTC stream
  private micStream: MediaStream | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micData: Uint8Array<ArrayBuffer> | null = null;
  public currentMicLevel = 0;

  ensureStarted(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
  }

  private startAmbientDrone() {
    if (this.runningDrone || !this.ctx || !this.masterGain) return;
    this.runningDrone = true;
    const ctx = this.ctx;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.14;
    this.ambientGain.connect(this.masterGain);

    // Deep sub-bass horror drone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 46;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 110;
    osc1.connect(lp);
    lp.connect(this.ambientGain);
    osc1.start();

    // Eerie dissonant pad
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 69.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 4;
    lfo.connect(lfoGain);
    lfoGain.connect(osc2.frequency);
    osc2.connect(lp);
    osc2.start();
    lfo.start();
  }

  playClick(high = false) {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1180 : 640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.045);
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  }

  playPickup(kind: 'key' | 'ritual' | 'fuse' | 'battery' | 'medkit') {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const notes =
      kind === 'key'
        ? [587, 880]
        : kind === 'ritual'
        ? [293, 349, 440]
        : kind === 'fuse'
        ? [220, 440, 660]
        : [523, 659];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = kind === 'ritual' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.14, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.25);
    });
  }

  playThunder() {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted) return;
    const dur = 1.6;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0.45;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  playGateSlam() {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.48);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(now + 0.54);
  }

  playScareScream() {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    [390, 560, 815].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(f * 0.52, now + 0.72);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.78);
    });
  }

  tickFootsteps(speed: number, sprinting: boolean) {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted || speed < 0.8) return;
    const now = performance.now();
    const interval = sprinting ? 310 : 480;
    if (now < this.nextStepAt) return;
    this.nextStepAt = now + interval;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sprinting ? 105 : 82, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(34, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(sprinting ? 0.13 : 0.075, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  }

  tickHeartbeat(ghostDistance: number) {
    const ctx = this.ensureStarted();
    if (!ctx || !this.masterGain || this.muted || ghostDistance > 20) return;
    const now = performance.now();
    const t = Math.max(0, Math.min(1, 1 - ghostDistance / 20));
    const interval = 950 - t * 570; // 950ms -> 380ms
    if (now < this.nextHeartbeatAt) return;
    this.nextHeartbeatAt = now + interval;

    const playBeat = (delay: number, gain: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(58, ctx.currentTime + delay);
      osc.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + delay + 0.12);
      g.gain.setValueAtTime(gain, ctx.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.13);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.14);
    };
    const vol = 0.08 + t * 0.28;
    playBeat(0, vol);
    playBeat(0.14, vol * 0.65);
  }

  speakCallout(text: string) {
    this.playClick(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !this.muted) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'hi-IN';
        utter.rate = 1.08;
        utter.pitch = 0.95;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speechSynthesis failures in headless browsers
      }
    }
  }

  async enableMicrophone(): Promise<MediaStream | null> {
    if (this.micStream) return this.micStream;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.micStream = stream;
      const ctx = this.ensureStarted();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        this.micAnalyser = ctx.createAnalyser();
        this.micAnalyser.fftSize = 256;
        src.connect(this.micAnalyser);
        this.micData = new Uint8Array(new ArrayBuffer(this.micAnalyser.frequencyBinCount));
      }
      return stream;
    } catch {
      return null;
    }
  }

  disableMicrophone() {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.micAnalyser = null;
    this.micData = null;
    this.currentMicLevel = 0;
  }

  sampleMicLevel(): number {
    if (!this.micAnalyser || !this.micData) {
      this.currentMicLevel = 0;
      return 0;
    }
    this.micAnalyser.getByteTimeDomainData(this.micData);
    let sumSq = 0;
    for (let i = 0; i < this.micData.length; i++) {
      const v = (this.micData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.micData.length);
    this.currentMicLevel = Math.min(1, rms * 3.5);
    return this.currentMicLevel;
  }

  dispose() {
    this.disableMicrophone();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
