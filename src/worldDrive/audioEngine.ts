import type { AudioSettings, EngineAudioProfile, RegionId, SurfaceType, WeatherType } from './types';

function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buf = ctx.createBuffer(1, length, sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Slight pink-ish smoothing for fuller rumble/rain
    last = (last + 0.06 * white) / 1.06;
    data[i] = white * 0.5 + last * 1.4;
  }
  return buf;
}

export class WorldDriveAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;

  // Gain buses
  private masterGain: GainNode | null = null;
  private engineBus: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;

  // Engine oscillator layers
  private oscFund: OscillatorNode | null = null;
  private oscHarm1: OscillatorNode | null = null;
  private oscHarm2: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscTurbo: OscillatorNode | null = null;
  private engineExhaustGain: GainNode | null = null;
  private engineTurboGain: GainNode | null = null;
  private exhaustNoiseSource: AudioBufferSourceNode | null = null;
  private exhaustNoiseFilter: BiquadFilterNode | null = null;
  private exhaustNoiseGain: GainNode | null = null;

  // Tire / Road surface loop
  private tireNoiseSource: AudioBufferSourceNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private squealOsc: OscillatorNode | null = null;
  private squealGain: GainNode | null = null;

  // Ambient layers
  private rainNoise: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private oceanNoise: AudioBufferSourceNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;

  // Horn oscillators
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  // Traffic Doppler pass-by pool
  private passByOsc: OscillatorNode | null = null;
  private passByGain: GainNode | null = null;

  private profile: EngineAudioProfile | null = null;
  private settings: AudioSettings = {
    masterVolume: 0.78,
    engineVolume: 0.88,
    sfxVolume: 0.75,
    ambientVolume: 0.55,
    muted: false,
  };
  private lastGear = 1;
  private lastIndicatorTick = false;
  private crackleCooldown = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.noiseBuffer = createNoiseBuffer(ctx, 2.5);

    const master = ctx.createGain();
    master.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Gentle compressor so engine + horn + collisions never clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 4;
    comp.connect(master);

    // Engine bus with cabin/tunnel low-pass filter
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 1800;
    engineFilter.Q.value = 1.6;
    const engineBus = ctx.createGain();
    engineBus.gain.value = this.settings.engineVolume * 0.42;
    engineFilter.connect(engineBus);
    engineBus.connect(comp);
    this.engineFilter = engineFilter;
    this.engineBus = engineBus;

    // SFX bus
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.settings.sfxVolume;
    sfxBus.connect(comp);
    this.sfxBus = sfxBus;

    // Ambient bus
    const ambientBus = ctx.createGain();
    ambientBus.gain.value = this.settings.ambientVolume;
    ambientBus.connect(comp);
    this.ambientBus = ambientBus;

    // Layered engine oscillators
    const engGain = ctx.createGain();
    engGain.gain.value = 0;
    engGain.connect(engineFilter);
    this.engineExhaustGain = engGain;

    const oscFund = ctx.createOscillator();
    oscFund.type = 'sawtooth';
    oscFund.frequency.value = 50;
    const gFund = ctx.createGain();
    gFund.gain.value = 0.45;
    oscFund.connect(gFund).connect(engGain);

    const oscHarm1 = ctx.createOscillator();
    oscHarm1.type = 'sawtooth';
    oscHarm1.frequency.value = 100;
    const gH1 = ctx.createGain();
    gH1.gain.value = 0.25;
    oscHarm1.connect(gH1).connect(engGain);

    const oscHarm2 = ctx.createOscillator();
    oscHarm2.type = 'triangle';
    oscHarm2.frequency.value = 150;
    const gH2 = ctx.createGain();
    gH2.gain.value = 0.16;
    oscHarm2.connect(gH2).connect(engGain);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.value = 25;
    const gSub = ctx.createGain();
    gSub.gain.value = 0.48;
    oscSub.connect(gSub).connect(engGain);

    const oscTurbo = ctx.createOscillator();
    oscTurbo.type = 'sine';
    oscTurbo.frequency.value = 1600;
    const turboGain = ctx.createGain();
    turboGain.gain.value = 0;
    oscTurbo.connect(turboGain).connect(engineFilter);

    // Exhaust grit noise
    const exhNoise = ctx.createBufferSource();
    exhNoise.buffer = this.noiseBuffer;
    exhNoise.loop = true;
    const exhFilter = ctx.createBiquadFilter();
    exhFilter.type = 'bandpass';
    exhFilter.frequency.value = 320;
    exhFilter.Q.value = 1.4;
    const exhGain = ctx.createGain();
    exhGain.gain.value = 0;
    exhNoise.connect(exhFilter).connect(exhGain).connect(engineFilter);

    oscFund.start();
    oscHarm1.start();
    oscHarm2.start();
    oscSub.start();
    oscTurbo.start();
    exhNoise.start();

    this.oscFund = oscFund;
    this.oscHarm1 = oscHarm1;
    this.oscHarm2 = oscHarm2;
    this.oscSub = oscSub;
    this.oscTurbo = oscTurbo;
    this.engineTurboGain = turboGain;
    this.exhaustNoiseSource = exhNoise;
    this.exhaustNoiseFilter = exhFilter;
    this.exhaustNoiseGain = exhGain;

    // Tire roll & gravel noise
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = this.noiseBuffer;
    tireSrc.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 600;
    tireFilter.Q.value = 0.9;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0;
    tireSrc.connect(tireFilter).connect(tireGain).connect(sfxBus);
    tireSrc.start();
    this.tireNoiseSource = tireSrc;
    this.tireFilter = tireFilter;
    this.tireGain = tireGain;

    // Tire squeal synth
    const sqOsc = ctx.createOscillator();
    sqOsc.type = 'sawtooth';
    sqOsc.frequency.value = 1320;
    const sqFilt = ctx.createBiquadFilter();
    sqFilt.type = 'bandpass';
    sqFilt.frequency.value = 1480;
    sqFilt.Q.value = 5.5;
    const sqGain = ctx.createGain();
    sqGain.gain.value = 0;
    sqOsc.connect(sqFilt).connect(sqGain).connect(sfxBus);
    sqOsc.start();
    this.squealOsc = sqOsc;
    this.squealGain = sqGain;

    // Dual-tone car horn
    const hA = ctx.createOscillator();
    const hB = ctx.createOscillator();
    hA.type = 'sawtooth';
    hB.type = 'sawtooth';
    hA.frequency.value = 415;
    hB.frequency.value = 523;
    const hFilt = ctx.createBiquadFilter();
    hFilt.type = 'lowpass';
    hFilt.frequency.value = 1450;
    const hGain = ctx.createGain();
    hGain.gain.value = 0;
    hA.connect(hFilt);
    hB.connect(hFilt);
    hFilt.connect(hGain).connect(sfxBus);
    hA.start();
    hB.start();
    this.hornOscA = hA;
    this.hornOscB = hB;
    this.hornGain = hGain;

    // Rain ambient
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilt = ctx.createBiquadFilter();
    rainFilt.type = 'highpass';
    rainFilt.frequency.value = 1400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilt).connect(rainGain).connect(ambientBus);
    rainSrc.start();
    this.rainNoise = rainSrc;
    this.rainFilter = rainFilt;
    this.rainGain = rainGain;

    // Wind ambient
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass';
    windFilt.frequency.value = 280;
    windFilt.Q.value = 1.2;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilt).connect(windGain).connect(ambientBus);
    windSrc.start();
    this.windNoise = windSrc;
    this.windFilter = windFilt;
    this.windGain = windGain;

    // Ocean surf ambient
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = this.noiseBuffer;
    oceanSrc.loop = true;
    const oceanFilt = ctx.createBiquadFilter();
    oceanFilt.type = 'lowpass';
    oceanFilt.frequency.value = 420;
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;
    oceanSrc.connect(oceanFilt).connect(oceanGain).connect(ambientBus);
    oceanSrc.start();
    this.oceanNoise = oceanSrc;
    this.oceanFilter = oceanFilt;
    this.oceanGain = oceanGain;

    // Passing AI traffic Doppler hum
    const pOsc = ctx.createOscillator();
    pOsc.type = 'sawtooth';
    pOsc.frequency.value = 90;
    const pFilt = ctx.createBiquadFilter();
    pFilt.type = 'lowpass';
    pFilt.frequency.value = 460;
    const pGain = ctx.createGain();
    pGain.gain.value = 0;
    pOsc.connect(pFilt).connect(pGain).connect(ambientBus);
    pOsc.start();
    this.passByOsc = pOsc;
    this.passByGain = pGain;

    this.initialized = true;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public applySettings(settings: AudioSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.engineBus || !this.sfxBus || !this.ambientBus) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.muted ? 0 : settings.masterVolume, t, 0.04);
    this.engineBus.gain.setTargetAtTime(settings.engineVolume * 0.42, t, 0.04);
    this.sfxBus.gain.setTargetAtTime(settings.sfxVolume, t, 0.04);
    this.ambientBus.gain.setTargetAtTime(settings.ambientVolume, t, 0.04);
  }

  public setEngineProfile(profile: EngineAudioProfile): void {
    this.profile = profile;
    if (!this.oscFund || !this.oscHarm1) return;
    // Shape waveform texture by engine character (V8 gritty, I4 smooth, V10/V12 sharp)
    this.oscFund.type = profile.roughness > 0.55 ? 'sawtooth' : 'triangle';
    this.oscHarm1.type = profile.cylinders >= 8 ? 'sawtooth' : 'square';
  }

  public update(params: {
    dt: number;
    engineRunning: boolean;
    rpm: number;
    throttle: number;
    speedKmh: number;
    gear: number;
    slipRatio: number;
    surface: SurfaceType;
    region: RegionId;
    weather: WeatherType;
    interiorCamera: boolean;
    inTunnel: boolean;
    hornActive: boolean;
    indicatorBlinkOn: boolean;
    indicatorActive: boolean;
    nearestTrafficDist: number;
    nearestTrafficRelSpeed: number;
    isPaused: boolean;
  }): void {
    if (!this.initialized || !this.ctx || !this.profile) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const p = this.profile;

    if (params.isPaused) {
      this.engineExhaustGain?.gain.setTargetAtTime(0, t, 0.08);
      this.tireGain?.gain.setTargetAtTime(0, t, 0.08);
      this.squealGain?.gain.setTargetAtTime(0, t, 0.08);
      this.hornGain?.gain.setTargetAtTime(0, t, 0.04);
      this.rainGain?.gain.setTargetAtTime(0, t, 0.15);
      return;
    }

    const rpm01 = Math.max(0, Math.min(1.08, (params.rpm - p.idleRpm) / (p.redlineRpm - p.idleRpm)));
    const cylFactor = p.cylinders / 6;

    // Engine frequency mapping per vehicle profile
    const fundHz = p.basePitchHz * (1 + rpm01 * (2.6 + cylFactor * 0.48));
    this.oscFund?.frequency.setTargetAtTime(fundHz, t, 0.025);
    this.oscHarm1?.frequency.setTargetAtTime(fundHz * (p.cylinders >= 10 ? 2.5 : 2.0), t, 0.025);
    this.oscHarm2?.frequency.setTargetAtTime(fundHz * (p.cylinders === 8 ? 1.5 : 3.0), t, 0.025);
    this.oscSub?.frequency.setTargetAtTime(Math.max(22, fundHz * 0.5), t, 0.03);

    // Turbo / Supercharger whine
    const boostAmt = p.turboWhine > 0 ? p.turboWhine * params.throttle : p.superchargerWhine;
    const whineHz = p.superchargerWhine > 0 ? 780 + rpm01 * 2100 : 1200 + rpm01 * 2900;
    this.oscTurbo?.frequency.setTargetAtTime(whineHz, t, 0.04);
    this.engineTurboGain?.gain.setTargetAtTime(
      params.engineRunning ? boostAmt * rpm01 * (p.superchargerWhine > 0 ? 0.085 : 0.065) : 0,
      t,
      0.06
    );

    // Filter cutoff reacts to throttle load, interior muffling, and tunnel resonance!
    let cutoff = p.filterCutoffBase + rpm01 * (p.filterCutoffMax - p.filterCutoffBase) * (0.45 + params.throttle * 0.55);
    if (params.interiorCamera) cutoff *= 0.42;
    if (params.inTunnel) cutoff *= 1.25;
    this.engineFilter?.frequency.setTargetAtTime(Math.min(5500, Math.max(140, cutoff)), t, 0.04);
    this.engineFilter?.Q.setTargetAtTime(params.inTunnel ? 3.8 : 1.4, t, 0.06);

    const engVol = params.engineRunning
      ? p.volumeScale * (0.28 + params.throttle * 0.42 + rpm01 * 0.25) * (params.interiorCamera ? 0.72 : 1.0)
      : 0;
    this.engineExhaustGain?.gain.setTargetAtTime(engVol, t, 0.04);

    // Exhaust texture noise
    this.exhaustNoiseFilter?.frequency.setTargetAtTime(220 + rpm01 * 620, t, 0.04);
    this.exhaustNoiseGain?.gain.setTargetAtTime(
      params.engineRunning ? (0.08 + p.exhaustBoom * 0.22) * (0.3 + params.throttle * 0.7) : 0,
      t,
      0.05
    );

    // Gear-change pop / dip
    if (params.gear !== this.lastGear && params.engineRunning && params.gear > 0 && this.lastGear > 0) {
      this.playShiftPop(p.crackle);
    }
    this.lastGear = params.gear;

    // Decel exhaust crackle/burble
    this.crackleCooldown -= params.dt;
    if (
      params.engineRunning &&
      p.crackle > 0.35 &&
      params.throttle < 0.08 &&
      rpm01 > 0.45 &&
      this.crackleCooldown <= 0
    ) {
      this.playExhaustCrackle(p.crackle * 0.5);
      this.crackleCooldown = 0.09 + Math.random() * 0.14;
    }

    // Tire roll / surface noise (asphalt hum vs gravel crunch vs wet hiss)
    const speed01 = Math.min(1, Math.abs(params.speedKmh) / 140);
    const isOffroadSurf = params.surface === 'dirt' || params.surface === 'sand' || params.surface === 'grass';
    const tireFreq = params.surface === 'wet' ? 1450 : isOffroadSurf ? 380 : 620 + speed01 * 480;
    this.tireFilter?.frequency.setTargetAtTime(tireFreq, t, 0.05);
    this.tireGain?.gain.setTargetAtTime(
      speed01 * (isOffroadSurf ? 0.24 : params.surface === 'wet' ? 0.2 : 0.11),
      t,
      0.05
    );

    // Tire squeal on heavy slip / drift / hard brake
    const squealLvl = Math.min(1, Math.max(0, (params.slipRatio - 0.28) * 1.4)) * (speed01 > 0.08 ? 1 : 0);
    this.squealOsc?.frequency.setTargetAtTime(1180 + squealLvl * 420, t, 0.04);
    this.squealGain?.gain.setTargetAtTime(squealLvl * (params.interiorCamera ? 0.09 : 0.16), t, 0.04);

    // Horn
    this.hornGain?.gain.setTargetAtTime(params.hornActive ? 0.24 : 0, t, 0.015);

    // Indicator click-clack
    if (params.indicatorActive && params.indicatorBlinkOn !== this.lastIndicatorTick) {
      this.playIndicatorClick(params.indicatorBlinkOn);
    }
    this.lastIndicatorTick = params.indicatorBlinkOn;

    // Weather & region ambience
    const rainTarget = params.inTunnel
      ? 0.01
      : params.weather === 'heavy_rain'
      ? 0.34
      : params.weather === 'rain'
      ? 0.2
      : 0;
    this.rainFilter?.frequency.setTargetAtTime(params.interiorCamera ? 750 : 1450, t, 0.1);
    this.rainGain?.gain.setTargetAtTime(rainTarget, t, 0.18);

    const windTarget = 0.03 + speed01 * 0.18 + (params.region === 'mountain' ? 0.09 : 0);
    this.windFilter?.frequency.setTargetAtTime(220 + speed01 * 520, t, 0.1);
    this.windGain?.gain.setTargetAtTime(params.interiorCamera ? windTarget * 0.45 : windTarget, t, 0.12);

    const oceanTarget = params.region === 'coast' ? 0.14 : 0;
    this.oceanGain?.gain.setTargetAtTime(oceanTarget, t, 0.25);

    // Passing AI traffic Doppler cue
    if (params.nearestTrafficDist < 28) {
      const proximity = Math.pow(1 - params.nearestTrafficDist / 28, 2);
      const doppler = Math.max(0.68, Math.min(1.42, 1 + params.nearestTrafficRelSpeed * 0.015));
      this.passByOsc?.frequency.setTargetAtTime(92 * doppler, t, 0.04);
      this.passByGain?.gain.setTargetAtTime(proximity * 0.12 * (params.interiorCamera ? 0.45 : 1), t, 0.05);
    } else {
      this.passByGain?.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  public playRevBurst(profile: EngineAudioProfile): void {
    this.unlock();
    if (!this.ctx || !this.engineExhaustGain || !this.oscFund) return;
    this.setEngineProfile(profile);
    const t = this.ctx.currentTime;
    const base = profile.basePitchHz;
    this.engineExhaustGain.gain.cancelScheduledValues(t);
    this.engineExhaustGain.gain.setValueAtTime(0.28 * profile.volumeScale, t);
    this.engineExhaustGain.gain.linearRampToValueAtTime(0.82 * profile.volumeScale, t + 0.34);
    this.engineExhaustGain.gain.exponentialRampToValueAtTime(0.22 * profile.volumeScale, t + 1.05);

    this.oscFund.frequency.cancelScheduledValues(t);
    this.oscFund.frequency.setValueAtTime(base * 1.1, t);
    this.oscFund.frequency.exponentialRampToValueAtTime(base * 4.2, t + 0.34);
    this.oscFund.frequency.exponentialRampToValueAtTime(base * 1.05, t + 1.05);

    this.oscHarm1?.frequency.setValueAtTime(base * 2.2, t);
    this.oscHarm1?.frequency.exponentialRampToValueAtTime(base * 8.4, t + 0.34);
    this.oscHarm1?.frequency.exponentialRampToValueAtTime(base * 2.1, t + 1.05);

    this.engineFilter?.frequency.setValueAtTime(profile.filterCutoffBase, t);
    this.engineFilter?.frequency.exponentialRampToValueAtTime(profile.filterCutoffMax, t + 0.34);
    this.engineFilter?.frequency.exponentialRampToValueAtTime(profile.filterCutoffBase, t + 1.05);

    if (profile.crackle > 0.3) {
      setTimeout(() => this.playExhaustCrackle(profile.crackle), 460);
    }
  }

  public playStartup(): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.25);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playDoorThunk(): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playCollision(severity01: number): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const amp = Math.min(0.65, 0.15 + severity01 * 0.5);
    // Low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.22);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(amp, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(og).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.25);

    // Metallic crunch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 950;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(amp * 0.7, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(filt).connect(ng).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.2);
  }

  public playRefuelBeep(complete = false): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(complete ? 880 : 620, t);
    if (complete) osc.frequency.setValueAtTime(1174, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (complete ? 0.28 : 0.09));
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + (complete ? 0.3 : 0.1));
  }

  private playIndicatorClick(high: boolean): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1050 : 760, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  private playShiftPop(strength: number): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12 + strength * 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(filt).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.1);
  }

  private playExhaustCrackle(strength: number): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 320 + Math.random() * 240;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(filt).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.065);
  }

  public dispose(): void {
    try {
      this.exhaustNoiseSource?.stop();
      this.tireNoiseSource?.stop();
      this.rainNoise?.stop();
      this.windNoise?.stop();
      this.oceanNoise?.stop();
      this.oscFund?.stop();
      this.oscHarm1?.stop();
      this.oscHarm2?.stop();
      this.oscSub?.stop();
      this.oscTurbo?.stop();
      this.squealOsc?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      this.passByOsc?.stop();
      if (this.ctx) void this.ctx.close();
    } catch {
      // ignore closed audio context errors
    }
    this.initialized = false;
    this.ctx = null;
  }
}
