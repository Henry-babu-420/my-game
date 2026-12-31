// Procedural Multi-Harmonic Web Audio Formula 1 Engine, ERS Turbine & Gearbox Choreography
// Zero external audio files — purely procedural Web Audio API synthesis with smooth anti-click ramps.

function makeF1SatCurve(drive = 22) {
  const n = 512;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    // Slight asymmetric saturation enriches even+odd racing exhaust harmonics
    const bias = x + 0.08 * (x * x);
    curve[i] = Math.tanh(bias * (1.8 + drive * 0.14));
  }
  return curve;
}

export class F1AudioEngine {
  constructor() {
    this.ctx = null;
    this.output = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.active = false;
    this._satCurve = makeF1SatCurve(20);

    // Core harmonic oscillator bank
    this.subOsc = null;
    this.mainOsc = null;
    this.harmOsc = null;
    this.overtoneOsc = null;
    this.intakeOsc = null;

    // Shaping & dual resonant exhaust formant path
    this.shaper = null;
    this.dryLP = null;
    this.formantLow = null;
    this.formantHigh = null;
    this.engGain = null;
    this.ignitionCutGain = null;

    // Electric MGU-K / ERS turbo whine
    this.ersOscA = null;
    this.ersOscB = null;
    this.ersFilter = null;
    this.ersGain = null;

    // Continuous aerodynamic wind rush
    this.windNoise = null;
    this.windFilter = null;
    this.windGain = null;

    // Persistent kerb / rumble strip thud oscillator (zero per-frame node allocation)
    this.kerbOsc = null;
    this.kerbFilter = null;
    this.kerbGain = null;

    // Persistent tyre scrub / lockup squeal noise loop
    this.scrubNoise = null;
    this.scrubFilter = null;
    this.scrubGain = null;

    // Choreography timers & rate-limiters
    this._cutTimer = 0;
    this._blipTimer = 0;
    this._overrunTimer = 0.15;
    this._lastPopMs = 0;
    this._voiceDuckScale = 1.0;
  }

  setVoiceDucking(scale = 1.0) {
    this._voiceDuckScale = Math.max(0.25, Math.min(1.0, scale));
  }

  init(ctx, outputNode, noiseBuffer) {
    if (this.ctx || !ctx || !outputNode) return;
    this.ctx = ctx;
    this.output = outputNode;
    this.noiseBuffer = noiseBuffer;
    const now = ctx.currentTime;

    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'triangle';
    this.subOsc.frequency.value = 68;

    this.mainOsc = ctx.createOscillator();
    this.mainOsc.type = 'sawtooth';
    this.mainOsc.frequency.value = 136;

    this.harmOsc = ctx.createOscillator();
    this.harmOsc.type = 'sawtooth';
    this.harmOsc.frequency.value = 204;

    this.overtoneOsc = ctx.createOscillator();
    this.overtoneOsc.type = 'triangle';
    this.overtoneOsc.frequency.value = 272;

    this.intakeOsc = ctx.createOscillator();
    this.intakeOsc.type = 'sine';
    this.intakeOsc.frequency.value = 102;

    const subMix = ctx.createGain();
    const mainMix = ctx.createGain();
    const harmMix = ctx.createGain();
    const overMix = ctx.createGain();
    const inMix = ctx.createGain();
    subMix.gain.value = 0.56;
    mainMix.gain.value = 0.54;
    harmMix.gain.value = 0.34;
    overMix.gain.value = 0.22;
    inMix.gain.value = 0.20;

    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = this._satCurve;
    this.shaper.oversample = '2x';

    // Warm low-end dry throat + two resonant exhaust formant peaks for real F1 metallic scream
    this.dryLP = ctx.createBiquadFilter();
    this.dryLP.type = 'lowpass';
    this.dryLP.frequency.value = 950;
    this.dryLP.Q.value = 1.1;

    this.formantLow = ctx.createBiquadFilter();
    this.formantLow.type = 'bandpass';
    this.formantLow.frequency.value = 540;
    this.formantLow.Q.value = 2.6;

    this.formantHigh = ctx.createBiquadFilter();
    this.formantHigh.type = 'bandpass';
    this.formantHigh.frequency.value = 1750;
    this.formantHigh.Q.value = 3.2;

    const dryGain = ctx.createGain();
    const fLowGain = ctx.createGain();
    const fHighGain = ctx.createGain();
    dryGain.gain.value = 0.45;
    fLowGain.gain.value = 0.72;
    fHighGain.gain.value = 0.65;

    this.engGain = ctx.createGain();
    this.engGain.gain.setValueAtTime(0, now);

    this.ignitionCutGain = ctx.createGain();
    this.ignitionCutGain.gain.setValueAtTime(1.0, now);

    this.subOsc.connect(subMix);
    this.mainOsc.connect(mainMix);
    this.harmOsc.connect(harmMix);
    this.overtoneOsc.connect(overMix);
    this.intakeOsc.connect(inMix);

    subMix.connect(this.shaper);
    mainMix.connect(this.shaper);
    harmMix.connect(this.shaper);
    overMix.connect(this.shaper);
    inMix.connect(this.shaper);

    this.shaper.connect(this.dryLP);
    this.shaper.connect(this.formantLow);
    this.shaper.connect(this.formantHigh);
    this.dryLP.connect(dryGain);
    this.formantLow.connect(fLowGain);
    this.formantHigh.connect(fHighGain);

    dryGain.connect(this.engGain);
    fLowGain.connect(this.engGain);
    fHighGain.connect(this.engGain);

    this.engGain.connect(this.ignitionCutGain);
    this.ignitionCutGain.connect(this.output);

    this.subOsc.start(now);
    this.mainOsc.start(now);
    this.harmOsc.start(now);
    this.overtoneOsc.start(now);
    this.intakeOsc.start(now);

    // --- Electric MGU-K / ERS Turbo Whine ---
    this.ersOscA = ctx.createOscillator();
    this.ersOscA.type = 'sine';
    this.ersOscA.frequency.value = 1280;
    this.ersOscB = ctx.createOscillator();
    this.ersOscB.type = 'triangle';
    this.ersOscB.frequency.value = 2560;
    const ersBMix = ctx.createGain();
    ersBMix.gain.value = 0.25;

    this.ersFilter = ctx.createBiquadFilter();
    this.ersFilter.type = 'bandpass';
    this.ersFilter.frequency.value = 1900;
    this.ersFilter.Q.value = 1.6;

    this.ersGain = ctx.createGain();
    this.ersGain.gain.setValueAtTime(0, now);

    this.ersOscA.connect(this.ersFilter);
    this.ersOscB.connect(ersBMix);
    ersBMix.connect(this.ersFilter);
    this.ersFilter.connect(this.ersGain);
    this.ersGain.connect(this.output);

    this.ersOscA.start(now);
    this.ersOscB.start(now);

    // --- Aerodynamic Speed Wind Rush ---
    if (this.noiseBuffer) {
      this.windNoise = ctx.createBufferSource();
      this.windNoise.buffer = this.noiseBuffer;
      this.windNoise.loop = true;

      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 540;
      this.windFilter.Q.value = 0.72;

      this.windGain = ctx.createGain();
      this.windGain.gain.setValueAtTime(0, now);

      this.windNoise.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.output);
      this.windNoise.start(now);
    }

    // --- Track Kerb & Chicane Rumble Buzz ---
    this.kerbOsc = ctx.createOscillator();
    this.kerbOsc.type = 'sawtooth';
    this.kerbOsc.frequency.value = 48;
    this.kerbFilter = ctx.createBiquadFilter();
    this.kerbFilter.type = 'lowpass';
    this.kerbFilter.frequency.value = 230;
    this.kerbFilter.Q.value = 2.2;
    this.kerbGain = ctx.createGain();
    this.kerbGain.gain.setValueAtTime(0, now);
    this.kerbOsc.connect(this.kerbFilter);
    this.kerbFilter.connect(this.kerbGain);
    this.kerbGain.connect(this.output);
    this.kerbOsc.start(now);

    // --- Tyre Scrub & Hard-Braking Lockup Squeal ---
    if (this.noiseBuffer) {
      this.scrubNoise = ctx.createBufferSource();
      this.scrubNoise.buffer = this.noiseBuffer;
      this.scrubNoise.loop = true;

      this.scrubFilter = ctx.createBiquadFilter();
      this.scrubFilter.type = 'bandpass';
      this.scrubFilter.frequency.value = 1180;
      this.scrubFilter.Q.value = 5.2;

      this.scrubGain = ctx.createGain();
      this.scrubGain.gain.setValueAtTime(0, now);

      this.scrubNoise.connect(this.scrubFilter);
      this.scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.output);
      this.scrubNoise.start(now);
    }
  }

  _playBurst(duration, filterType, startFreq, endFreq, volume, q = 1.4) {
    if (!this.ctx || !this.noiseBuffer || !this.output || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.002, volume), now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.output);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _playPunchTone(startFreq, endFreq, duration, type, volume) {
    if (!this.ctx || !this.output || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.002, volume), now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.output);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.muted) this.stop();
  }

  stop() {
    this.active = false;
    this._cutTimer = 0;
    this._blipTimer = 0;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engGain) this.engGain.gain.setTargetAtTime(0, now, 0.045);
    if (this.ignitionCutGain) this.ignitionCutGain.gain.setTargetAtTime(1.0, now, 0.03);
    if (this.ersGain) this.ersGain.gain.setTargetAtTime(0, now, 0.045);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.kerbGain) this.kerbGain.gain.setTargetAtTime(0, now, 0.03);
    if (this.scrubGain) this.scrubGain.gain.setTargetAtTime(0, now, 0.03);
  }

  triggerTecproThump(impactNorm = 0.6) {
    if (!this.ctx || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this._lastPopMs < 160) return;
    this._lastPopMs = nowMs;
    const duck = this._voiceDuckScale ?? 1.0;
    const k = Math.max(0.25, Math.min(1.15, impactNorm));
    this._playPunchTone(76, 32, 0.14, 'triangle', 0.24 * k * duck);
    this._playBurst(0.11, 'lowpass', 360, 140, 0.16 * k * duck, 1.2);
  }

  triggerUpshiftPop(gear = 2) {
    if (!this.ctx || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this._lastPopMs < 180) return;
    this._lastPopMs = nowMs;
    const now = this.ctx.currentTime;
    // Crisp ~55 ms ignition-cut dip + sharp metallic exhaust bark
    this._cutTimer = 0.058;
    if (this.ignitionCutGain) {
      this.ignitionCutGain.gain.setTargetAtTime(0.24, now, 0.006);
    }
    const gScale = Math.min(1.2, 0.82 + gear * 0.05);
    this._playBurst(0.085, 'bandpass', 620, 290, 0.28 * gScale, 1.8);
    this._playBurst(0.045, 'highpass', 1800, 1100, 0.14 * gScale, 1.1);
    this._playPunchTone(125, 52, 0.075, 'triangle', 0.20 * gScale);
  }

  triggerDownshiftBlip() {
    if (!this.ctx || this.muted) return;
    // Crisp ~85 ms rev-match throttle blip flare + turbo exhaust backfire crackle
    this._blipTimer = 0.088;
    const duck = this._voiceDuckScale ?? 1.0;
    this._playBurst(0.082, 'bandpass', 940, 420, 0.17 * duck, 1.5);
    this._playPunchTone(118, 52, 0.070, 'triangle', 0.14 * duck);
  }

  triggerDrsSnap(open = true) {
    if (!this.ctx || this.muted) return;
    const duck = this._voiceDuckScale ?? 1.0;
    this._playBurst(0.042, 'highpass', open ? 2200 : 1550, open ? 3200 : 950, 0.11 * duck, 1.8);
    this._playPunchTone(open ? 880 : 620, open ? 1240 : 380, 0.048, 'sine', 0.08 * duck);
  }

  triggerThrottlePop() {
    if (!this.ctx || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this._lastPopMs < 240) return;
    this._lastPopMs = nowMs;
    // Immediate punchy turbo-exhaust crack on W re-application
    this._blipTimer = Math.max(this._blipTimer, 0.07);
    this._playBurst(0.11, 'bandpass', 560, 240, 0.30, 1.5);
    this._playPunchTone(110, 46, 0.095, 'triangle', 0.22);
  }

  triggerBoostWhoomp() {
    if (!this.ctx || this.muted) return;
    // Visceral ignition WHOOMP + DRS activation chime + rising ERS turbine surge
    this._playPunchTone(92, 38, 0.19, 'triangle', 0.28);
    this._playBurst(0.24, 'bandpass', 320, 1150, 0.24, 1.1);
    this._playPunchTone(980, 1340, 0.075, 'sine', 0.09);
  }

  triggerBoostCutoffPop() {
    if (!this.ctx || this.muted) return;
    this._playBurst(0.085, 'bandpass', 740, 320, 0.19, 1.7);
    this._playPunchTone(104, 48, 0.065, 'triangle', 0.14);
  }

  triggerWastegateFlutter() {
    if (!this.ctx || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this._lastPopMs < 260) return;
    this._lastPopMs = nowMs;
    const duck = this._voiceDuckScale ?? 1.0;
    this._playBurst(0.055, 'bandpass', 1950, 1280, 0.075 * duck, 4.2);
    this._playPunchTone(1450, 920, 0.06, 'sine', 0.045 * duck);
  }

  playStartLightBeep(step = 1, isGo = false) {
    if (!this.ctx || this.muted) return;
    const duck = this._voiceDuckScale ?? 1.0;
    if (isGo) {
      this._playPunchTone(880, 880, 0.22, 'sine', 0.24 * duck);
      this._playPunchTone(1174.66, 1174.66, 0.28, 'sine', 0.22 * duck);
    } else {
      const freq = 420 + Math.max(0, Math.min(5, step) - 1) * 38;
      this._playPunchTone(freq, freq, 0.15, 'triangle', 0.22 * duck);
    }
  }

  playTeamRadioChime(kind = 'sector') {
    if (!this.ctx || this.muted) return;
    const duck = this._voiceDuckScale ?? 1.0;
    const now = this.ctx.currentTime;
    const note = (freq, delay, dur, vol) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(vol * duck, now + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.output);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };
    if (kind === 'best_lap') {
      note(880, 0, 0.08, 0.11);
      note(1174.66, 0.075, 0.08, 0.11);
      note(1567.98, 0.15, 0.16, 0.12);
    } else if (kind === 'purple') {
      note(1046.5, 0, 0.07, 0.10);
      note(1318.5, 0.065, 0.11, 0.11);
    } else {
      // Crisp F1 pit-wall squelch chirp (DRS active / radio cue)
      note(1380, 0, 0.045, 0.08);
      note(1760, 0.045, 0.065, 0.08);
    }
  }

  update(dt, state = {}) {
    if (!this.ctx || !this.engGain) return;
    if (this.muted) {
      this.stop();
      return;
    }
    this.active = true;
    const now = this.ctx.currentTime;
    const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);

    const speedAbs = Math.max(0, state.speedAbs ?? 0);
    const rpmBase = Math.max(0.16, Math.min(1.08, state.rpmNorm ?? 0.22));
    const throttle = state.throttlePedal ?? 0;
    const isBoosting = !!state.isBoosting;
    const popActive = !!state.popActive;
    const overdriveNorm = Math.max(0, Math.min(1.0, (speedAbs - 82) / 57)); // 0 below ~295 km/h -> 1.0 at ~500 km/h
    const duck = this._voiceDuckScale ?? 1.0;

    // Update ignition-cut recovery & downshift rev-match blip flare
    if (this._cutTimer > 0) {
      this._cutTimer = Math.max(0, this._cutTimer - safeDt);
      if (this._cutTimer <= 0 && this.ignitionCutGain) {
        this.ignitionCutGain.gain.setTargetAtTime(1.0, now, 0.014);
      }
    } else if (this.ignitionCutGain) {
      this.ignitionCutGain.gain.setTargetAtTime(1.0, now, 0.02);
    }

    let blipAdd = 0;
    if (this._blipTimer > 0) {
      this._blipTimer = Math.max(0, this._blipTimer - safeDt);
      blipAdd = Math.min(0.24, this._blipTimer * 2.8);
    }

    // Simulated F1 3,800 -> 14,500+ RPM (authentic idle + tunnel acoustic resonance!)
    const inTunnel = !!state.inTunnel;
    const effRpmNorm = Math.min(1.14, rpmBase + blipAdd + (isBoosting ? 0.08 : 0) + overdriveNorm * 0.08);
    const simRpm = 3800 + effRpmNorm * 10700; // 3,800 -> 14,500+ RPM
    const f0 = 62 + (simRpm - 3800) * 0.0165;
    const load = 0.60 + throttle * 0.40 + (isBoosting ? 0.18 : 0) + overdriveNorm * 0.15 + (blipAdd > 0 ? 0.22 : 0);

    this.subOsc.frequency.setTargetAtTime(f0, now, 0.022);
    this.mainOsc.frequency.setTargetAtTime(f0 * 2.0, now, 0.022);
    this.harmOsc.frequency.setTargetAtTime(f0 * 3.012, now, 0.022);
    this.overtoneOsc.frequency.setTargetAtTime(f0 * 4.02, now, 0.022);
    this.intakeOsc.frequency.setTargetAtTime(f0 * 1.5, now, 0.024);

    const tunCutoff = inTunnel ? 420 : 0;
    this.dryLP.frequency.setTargetAtTime(680 + effRpmNorm * 1750 * load + tunCutoff, now, 0.025);
    this.formantLow.frequency.setTargetAtTime(420 + effRpmNorm * 760, now, 0.025);
    this.formantHigh.frequency.setTargetAtTime(1240 + effRpmNorm * 2750 + (isBoosting ? 460 : 0) + overdriveNorm * 450 + tunCutoff * 0.7, now, 0.025);

    const engLevel = (0.17 + effRpmNorm * 0.24) * Math.min(1.36, load) * (inTunnel ? 1.24 : 1.0) * duck;
    this.engGain.gain.setTargetAtTime(engLevel, now, 0.028);

    // MGU-K / ERS + Afterburner Turbine Whine + Braking Harvest Pitch Modulation
    const speedNorm = Math.min(1.65, speedAbs / 85);
    const harvesting = !!state.isHarvesting;
    const ersFreq = 1080 + effRpmNorm * 1750 + speedNorm * 460 + (isBoosting ? 540 : 0) + overdriveNorm * 580 + (harvesting ? 340 : 0);
    const ersLevel = (speedAbs > 4 || throttle > 0 || isBoosting || harvesting)
      ? (0.014 + speedNorm * 0.034 + (throttle > 0 ? 0.014 : 0) + (isBoosting ? 0.075 : 0) + (harvesting ? 0.052 : 0) + overdriveNorm * 0.045) * duck
      : 0;
    this.ersOscA.frequency.setTargetAtTime(ersFreq, now, 0.04);
    this.ersOscB.frequency.setTargetAtTime(ersFreq * 1.98, now, 0.04);
    this.ersFilter.frequency.setTargetAtTime(ersFreq * 1.05, now, 0.04);
    this.ersGain.gain.setTargetAtTime(ersLevel, now, 0.04);

    // Speed-mapped Quadratic Aerodynamic Wind & Slipstream Roar (escalates toward 500 km/h)
    if (this.windGain && this.windFilter) {
      const windFrac = Math.max(0, Math.min(1.35, (speedAbs - 22) / 96));
      const windCurve = windFrac * windFrac * 1.35;
      const slipBonus = state.slipstreaming ? 0.065 : 0;
      this.windFilter.frequency.setTargetAtTime(400 + windCurve * 1240 + (isBoosting ? 420 : 0) + (state.slipstreaming ? 260 : 0), now, 0.06);
      this.windGain.gain.setTargetAtTime((windCurve * 0.22 + (isBoosting ? 0.065 : 0) + overdriveNorm * 0.08 + slipBonus) * duck, now, 0.06);
    }

    // Track Kerb & Chicane Rumble Buzz (or Off-Track Gravel Rattle)
    if (this.kerbGain && this.kerbOsc && this.kerbFilter) {
      const kerbOn = Boolean((state.onKerb || state.onBreaker) && speedAbs > 10);
      const offTrackOn = Boolean(state.offTrack && speedAbs > 8);
      if (kerbOn || offTrackOn) {
        const kIntensity = Math.min(1, speedAbs / 80);
        this.kerbOsc.frequency.setTargetAtTime(offTrackOn ? (24 + kIntensity * 28) : (38 + kIntensity * 46), now, 0.02);
        this.kerbFilter.frequency.setTargetAtTime(offTrackOn ? (310 + kIntensity * 260) : (180 + kIntensity * 160), now, 0.025);
        const kVol = offTrackOn ? 0.145 : (state.onBreaker ? 0.16 : 0.12);
        this.kerbGain.gain.setTargetAtTime(kVol * (0.45 + 0.55 * kIntensity) * duck, now, 0.02);
      } else {
        this.kerbGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }

    // Tyre Scrub & Lockup Braking Squeal
    if (this.scrubGain && this.scrubFilter) {
      const slipRatio = Math.max(0, Math.min(1, state.slipRatio ?? 0));
      const lockBrake = state.braking && speedAbs > 22 ? Math.min(0.85, (speedAbs - 22) / 56) : 0;
      const scrubLevel = Math.max(slipRatio > 0.14 ? slipRatio : 0, lockBrake);
      if (scrubLevel > 0.05) {
        this.scrubFilter.frequency.setTargetAtTime(980 + scrubLevel * 580, now, 0.03);
        this.scrubGain.gain.setTargetAtTime(scrubLevel * 0.13 * duck, now, 0.03);
      } else {
        this.scrubGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }

    // Throttle lift-off overrun crackles & burbles when coasting down from high RPM
    if (throttle <= 0 && !isBoosting && !popActive && rpmBase > 0.48 && speedAbs > 18) {
      this._overrunTimer -= safeDt;
      if (this._overrunTimer <= 0) {
        this._overrunTimer = 0.13 + Math.random() * 0.20;
        const crackVol = 0.05 + (rpmBase - 0.48) * 0.12;
        this._playBurst(0.038, 'bandpass', 540 + Math.random() * 480, 260, crackVol, 2.2);
      }
    } else {
      this._overrunTimer = 0.12;
    }
  }
}
