// Procedural Multi-Layer Web Audio Engine + Spatial Music Playlists (Zero Unintended Leakage)
import { F1AudioEngine } from './F1AudioEngine.js';

export const DJ_PLAYLIST = [
  { index: 0, number: 1, title: "Jatt Don't Care (Punjabi DJ Remix)", tag: 'PUNJABI', durationLabel: '1:04', file: './audio/dj_track_1.mp3' },
  { index: 1, number: 2, title: 'Shakira EDM Club Drop', tag: 'EDM', durationLabel: '0:34', file: './audio/dj_track_2.mp3' },
  { index: 2, number: 3, title: 'Ek Chumma Tu Mujhko Udhar De De (DJ Remix)', tag: 'BOLLYWOOD', durationLabel: '4:35', file: './audio/dj_track_3.mp3' },
  { index: 3, number: 4, title: 'Lahanga AC Khojata (Bhojpuri DJ)', tag: 'BHOJPURI', durationLabel: '6:28', file: './audio/dj_track_4.mp3' },
  { index: 4, number: 5, title: 'Taare Gin Gin / Ishq Tera Tadpave', tag: 'BHANGRA', durationLabel: '2:31', file: './audio/dj_track_5.mp3' },
];

export const WATER_PARK_PLAYLIST = [
  { index: 0, number: 1, title: 'Paani Wala Dance (Sunny & Yo Yo Honey Singh)', tag: 'RAIN DANCE', durationLabel: '4:05', file: './audio/wp_track_1.mp3' },
  { index: 1, number: 2, title: 'Aaj Blue Hai Paani Paani (Aqua Party Mix)', tag: 'POOL PARTY', durationLabel: '3:32', file: './audio/wp_track_2.mp3' },
];

function makeSaturationCurve(amount = 18) {
  const n = 512;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.limiter = null;
    this.master = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.satCurve = makeSaturationCurve(16);
    this.f1Audio = new F1AudioEngine();

    this.muted = false;
    this.musicMuted = false;
    this.characterVoiceEnabled = false;
    this.sfxVolume = 0.85;
    this.musicVolume = 0.82;
    this.volume = 0.85; // Combined reference volume for legacy callers
    this._voiceDuckActive = false;
    this._voiceDuckScale = 1.0;
    this._trackedTimers = new Set();

    // Continuous Engine & Exhaust Bank
    this.engSubOsc = null;
    this.engMainOsc = null;
    this.engHarmOsc = null;
    this.engPulseOsc = null;
    this.engPulseGain = null;
    this.engFilter = null;
    this.engGain = null;

    // Helicopter Rotor + Turbine Bank
    this.rotorLfo = null;
    this.rotorLfoGain = null;
    this.rotorNoise = null;
    this.rotorNoiseFilter = null;
    this.rotorBusGain = null;
    this.turbineOsc = null;
    this.turbineGain = null;

    // Airplane Wind / Airspeed Rush
    this.windNoise = null;
    this.windFilter = null;
    this.windGain = null;

    // Tire Screech (Braking / Drifting)
    this.screechNoise = null;
    this.screechFilter = null;
    this.screechGain = null;

    // Police Two-Tone / Wail-Yelp Siren Bank
    this.sirenOscA = null;
    this.sirenOscB = null;
    this.sirenFilter = null;
    this.sirenGain = null;
    this.sirenPhase = 0;

    // Ambient Soundscape (Night crickets / Dam roar)
    this.damNoise = null;
    this.damFilter = null;
    this.damGain = null;
    this.cricketTimer = 0;

    this.activeVehicleType = null;
    this.lastSplashTime = 0;

    // F1 Grandstand Stadium Crowd Ambience & Event Cheers (Procedural Web Audio — zero 404s)
    this.f1CrowdBus = null;
    this.f1CrowdLowFilter = null;
    this.f1CrowdAirFilter = null;
    this._f1CrowdAccum = 0;
    this._f1LastCheerAtMs = 0;

    // Spatial Indian Express Train Engine, Bogie Rolling Rumble, Diesel Chug & PA System
    this.trainHumOsc = null;
    this.trainHarmOsc = null;
    this.trainTurboOsc = null;
    this.trainTurboGain = null;
    this.trainChugLfo = null;
    this.trainChugDepth = null;
    this.trainRumbleNoise = null;
    this.trainRumbleFilter = null;
    this.trainRumbleGain = null;
    this.trainFilter = null;
    this.trainGain = null;
    this.railClackTimer = 0;
    this.trainBrakeSquealTimer = 0;
    this.lastTrainHornTime = 0;
    this.lastPAAnnouncementTime = 0;
    this.lastAnnouncementText = '';
    this._paSpeechTimer = null;

    // Station Platform-Only Crowd Murmur, Brass Bell & Chai Vendor Ambience (zero outside 42m!)
    this.platformNoise = null;
    this.platformFilter = null;
    this.platformGain = null;
    this.platformEventTimer = 2.0;
    this.platformEventIndex = 0;

    // VIP DJ Club Sequential 5-Track Playlist & Beat Engine (Strictly Scoped <=38m Around Club!)
    this.clubPlaying = false;
    this.clubAudioGain = 0;
    this._clubStepTimer = 0;
    this._clubStep = 0;
    this.waterParkAudioGain = 0;
    this._wpSurfTimer = 0;
    this._wpSlideAudioAt = 0;
    this.wpPlaylist = WATER_PARK_PLAYLIST;
    this.wpTrackIndex = 0;
    this.wpAudioTracks = [];
    this.wpPlaying = false;
    this.wpMusicGain = 0;
    this._wpAudioFailed = false;
    this._onWPTrackChange = null;
    this.djPlaylist = DJ_PLAYLIST;
    this.djTrackIndex = 0;
    this.djAudioTracks = [];
    this._djAudioFailed = false;
    this._onDJTrackChange = null;

    // Human Speech Voice Bank & Live Lip-Sync / Echo-Guard State
    this.voices = [];
    this.isSpeaking = false;
    this.speechEndTime = 0;
    this.lastSpokenPhrase = '';
    this._activeSpeakRig = null;
    this._speechFallbackTimer = null;

    // Real Vande Mataram School Prayer Track (./audio/vande_mataram.mp3 — strict College proximity only!)
    this.vandeAudio = null;
    this.vandePlaying = false;
    this.vandeEnded = false;
    this.vandeDuration = 189.0;
    this.vandeSpatialGain = 1.0;

    // Sacred Ayodhya Shri Ram Bhajan (./audio/ram_bhajan.mp3 — strict Ram Mandir proximity only!)
    this.ramBhajanAudio = null;
    this.ramBhajanPlaying = false;
    this.ramBhajanSpatialGain = 0;
    this._speakQueueTimer = null;
    this._speechKeepAliveTimer = null;
    this._voicesHooked = false;
    this._loadVoices();
  }

  warmUpSpeech() {
    this._loadVoices();
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.resume === 'function') {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      }
    } catch (_) {}
  }

  _duckSFX(talking) {
    try {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime;
      const target = talking ? 0.72 : (this._voiceDuckActive ? 0.70 : 1.0);
      if (typeof this.sfxBus.gain.cancelScheduledValues === 'function') {
        this.sfxBus.gain.cancelScheduledValues(now);
      }
      this.sfxBus.gain.setTargetAtTime(target, now, talking ? 0.06 : 0.18);
    } catch (_) {}
  }

  setVoiceDucking(active) {
    const next = !!active;
    if (this._voiceDuckActive === next) return;
    this._voiceDuckActive = next;
    this._voiceDuckScale = next ? 0.45 : 1.0;
    this.f1Audio?.setVoiceDucking?.(next ? 0.48 : 1.0);
    this._syncAllMusicVolumes();
    if (this.ctx && this.sfxBus && !this.isSpeaking) {
      this._duckSFX(false);
    }
  }

  _loadVoices() {
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') return;
      const grab = () => {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length) this.voices = list;
      };
      grab();
      if (!this._voicesHooked) {
        this._voicesHooked = true;
        const prev = window.speechSynthesis.onvoiceschanged;
        window.speechSynthesis.onvoiceschanged = () => {
          grab();
          if (typeof prev === 'function') prev();
        };
      }
    } catch (_) {}
  }

  _pickBestVoice(gender = 'male', preferDevanagari = false, preferHinglish = false) {
    this._loadVoices();
    if (!this.voices.length) return null;
    const femaleKeys = ['female', 'swara', 'neerja', 'heera', 'kalpana', 'veena', 'lekha', 'zira', 'aria', 'jenny', 'sonia', 'samantha', 'karen', 'shreya', 'ananya', 'google हिन्दी'];
    const maleKeys = ['male', 'madhur', 'prabhat', 'hemant', 'ravi', 'rishi', 'arjun', 'kabir', 'david', 'mark', 'guy', 'ryan', 'george', 'daniel'];
    let best = null;
    let bestScore = -999;

    for (const v of this.voices) {
      const name = (v.name || '').toLowerCase();
      const lang = (v.lang || '').toLowerCase();
      let s = 0;
      if (name.includes('natural') || name.includes('neural') || name.includes('online')) s += 130;
      else if (name.includes('google')) s += 108;
      if (preferDevanagari) {
        if (lang === 'hi-in') s += 115;
        else if (lang === 'en-in') s += 80;
        else if (lang.startsWith('en-') || lang.startsWith('hi')) s += 30;
        else s -= 50;
      } else if (preferHinglish) {
        if (lang === 'en-in') s += 110;
        else if (lang === 'hi-in') s += 104;
        else if (lang.startsWith('en-') || lang.startsWith('hi')) s += 40;
        else s -= 50;
      } else {
        if (lang === 'en-in') s += 110;
        else if (lang === 'hi-in') s += 68;
        else if (lang.startsWith('en-') || lang.startsWith('hi')) s += 45;
        else s -= 50;
      }

      const looksFemale = femaleKeys.some((k) => name.includes(k));
      const looksMale = maleKeys.some((k) => name.includes(k));
      if (gender === 'female') {
        if (looksFemale) s += 90;
        if (looksMale) s -= 75;
      } else {
        if (looksMale) s += 90;
        if (looksFemale) s -= 75;
      }
      if (name.includes('espeak') || name.includes('festival')) s -= 90;
      if (s > bestScore) { bestScore = s; best = v; }
    }
    return best;
  }

  _formatNaturalSpeech(raw) {
    return String(raw || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/₹\s*(\d+)/g, '$1 rupees')
      .replace(/₹/g, 'rupees ')
      .replace(/S\.S\.\s*\+2/gi, 'S S plus 2')
      .replace(/\bDr\.\s*/g, 'Doctor ')
      .replace(/\bMr\.\s*/g, 'Mister ')
      .replace(/\bMrs\.\s*/g, 'Misses ')
      .replace(/\.\.\.+/g, ', ')
      .replace(/[—–]+/g, ', ')
      .replace(/[•|/]/g, ', ')
      .replace(/[()[\]*_~"]/g, ' ')
      .replace(/\s*->\s*/g, ' to ')
      .replace(/([a-zA-Z])\s*-\s*([a-zA-Z])/g, '$1 $2')
      .replace(/\s+,/g, ',')
      .replace(/,\s*,+/g, ',')
      .replace(/!+/g, '.')
      .replace(/\s+/g, ' ')
      .trim();
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;

    // Master Limiter + Compressor so overlapping crash + siren + engine stay loud without clipping
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.setValueAtTime(-10, now);
    this.limiter.knee.setValueAtTime(12, now);
    this.limiter.ratio.setValueAtTime(8, now);
    this.limiter.attack.setValueAtTime(0.003, now);
    this.limiter.release.setValueAtTime(0.14, now);

    this.master = this.ctx.createGain();
    this.master.gain.setValueAtTime(this.muted ? 0 : this.volume, now);
    this.limiter.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.setValueAtTime(1.0, now);
    this.sfxBus.connect(this.limiter);

    // Pre-generate 2.0s pink/brownish noise buffer (reused for crashes, rotors, wind, water, screech)
    const len = Math.floor(this.ctx.sampleRate * 2.0);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.35) * 1.45));
    }

    this.f1Audio.init(this.ctx, this.limiter, this.noiseBuffer);
    this.f1Audio.setMuted(this.muted);

    // --- F1 Grandstand Crowd Ambience Bed (Shared single AudioContext + noiseBuffer) ---
    this.f1CrowdBus = this.ctx.createGain();
    this.f1CrowdBus.gain.value = 0.0;
    this.f1CrowdBus.connect(this.limiter);

    this.f1CrowdLowFilter = this.ctx.createBiquadFilter();
    this.f1CrowdLowFilter.type = 'bandpass';
    this.f1CrowdLowFilter.frequency.value = 460;
    this.f1CrowdLowFilter.Q.value = 0.72;

    this.f1CrowdAirFilter = this.ctx.createBiquadFilter();
    this.f1CrowdAirFilter.type = 'bandpass';
    this.f1CrowdAirFilter.frequency.value = 1480;
    this.f1CrowdAirFilter.Q.value = 0.85;

    const crowdLowGain = this.ctx.createGain();
    crowdLowGain.gain.value = 0.42;
    const crowdAirGain = this.ctx.createGain();
    crowdAirGain.gain.value = 0.24;

    const crowdNoise = this.ctx.createBufferSource();
    crowdNoise.buffer = this.noiseBuffer;
    crowdNoise.loop = true;
    crowdNoise.connect(this.f1CrowdLowFilter);
    crowdNoise.connect(this.f1CrowdAirFilter);
    this.f1CrowdLowFilter.connect(crowdLowGain);
    this.f1CrowdAirFilter.connect(crowdAirGain);
    crowdLowGain.connect(this.f1CrowdBus);
    crowdAirGain.connect(this.f1CrowdBus);

    const crowdSwellLfo = this.ctx.createOscillator();
    crowdSwellLfo.type = 'sine';
    crowdSwellLfo.frequency.value = 0.18;
    const crowdSwellDepth = this.ctx.createGain();
    crowdSwellDepth.gain.value = 0.06;
    crowdSwellLfo.connect(crowdSwellDepth);
    crowdSwellDepth.connect(crowdAirGain.gain);

    crowdNoise.start(this.ctx.currentTime);
    crowdSwellLfo.start(this.ctx.currentTime);

    // --- 1. Multi-Oscillator Saturated Engine Synth (Cars, Bikes, Plane Prop Engine) ---
    this.engSubOsc = this.ctx.createOscillator();
    this.engMainOsc = this.ctx.createOscillator();
    this.engHarmOsc = this.ctx.createOscillator();
    this.engSubOsc.type = 'triangle';
    this.engMainOsc.type = 'sawtooth';
    this.engHarmOsc.type = 'sawtooth';

    const subMix = this.ctx.createGain();
    const mainMix = this.ctx.createGain();
    const harmMix = this.ctx.createGain();
    subMix.gain.value = 0.75;
    mainMix.gain.value = 0.55;
    harmMix.gain.value = 0.25;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.satCurve;
    shaper.oversample = '2x';

    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 340;
    this.engFilter.Q.value = 2.4;

    this.engPulseGain = this.ctx.createGain();
    this.engPulseGain.gain.value = 1.0;

    // Propeller / Single-cylinder exhaust chug LFO (modulates engPulseGain depth when on bike/plane)
    this.engPulseOsc = this.ctx.createOscillator();
    this.engPulseOsc.type = 'sine';
    this.engPulseOsc.frequency.value = 18;
    this.engPulseDepth = this.ctx.createGain();
    this.engPulseDepth.gain.value = 0.0;
    this.engPulseOsc.connect(this.engPulseDepth);
    this.engPulseDepth.connect(this.engPulseGain.gain);

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0.0;

    this.engSubOsc.connect(subMix);
    this.engMainOsc.connect(mainMix);
    this.engHarmOsc.connect(harmMix);
    subMix.connect(shaper);
    mainMix.connect(shaper);
    harmMix.connect(shaper);
    shaper.connect(this.engFilter);
    this.engFilter.connect(this.engPulseGain);
    this.engPulseGain.connect(this.engGain);
    this.engGain.connect(this.limiter);

    this.engSubOsc.start(now);
    this.engMainOsc.start(now);
    this.engHarmOsc.start(now);
    this.engPulseOsc.start(now);

    // --- 2. Realistic Helicopter Rotor Blade-Slap ("Wop-Wop-Wop") + Sub-Bass Thump + Twin Turboshaft ---
    this.rotorNoise = this.ctx.createBufferSource();
    this.rotorNoise.buffer = this.noiseBuffer;
    this.rotorNoise.loop = true;

    this.rotorNoiseFilter = this.ctx.createBiquadFilter();
    this.rotorNoiseFilter.type = 'lowpass';
    this.rotorNoiseFilter.frequency.value = 260;
    this.rotorNoiseFilter.Q.value = 1.4;

    this.rotorBusGain = this.ctx.createGain();
    this.rotorBusGain.gain.value = 0.0;

    this.rotorLfo = this.ctx.createOscillator();
    this.rotorLfo.type = 'sine';
    this.rotorLfo.frequency.value = 11.5;
    this.rotorLfoGain = this.ctx.createGain();
    this.rotorLfoGain.gain.value = 0.0;

    this.rotorLfo.connect(this.rotorLfoGain);
    this.rotorLfoGain.connect(this.rotorBusGain.gain);

    this.rotorNoise.connect(this.rotorNoiseFilter);
    this.rotorNoiseFilter.connect(this.rotorBusGain);
    this.rotorBusGain.connect(this.limiter);

    // Chest-thumping 44Hz helicopter blade vortex slap modulated by blade-pass LFO
    this.heliThumpOsc = this.ctx.createOscillator();
    this.heliThumpOsc.type = 'triangle';
    this.heliThumpOsc.frequency.value = 44;
    this.heliThumpGain = this.ctx.createGain();
    this.heliThumpGain.gain.value = 0.0;
    this.rotorLfoGain.connect(this.heliThumpGain.gain);
    this.heliThumpOsc.connect(this.heliThumpGain);
    this.heliThumpGain.connect(this.limiter);

    this.turbineOsc = this.ctx.createOscillator();
    this.turbineOsc.type = 'sine';
    this.turbineOsc.frequency.value = 640;
    this.turbineHarmOsc = this.ctx.createOscillator();
    this.turbineHarmOsc.type = 'sine';
    this.turbineHarmOsc.frequency.value = 960;
    this.turbineGain = this.ctx.createGain();
    this.turbineGain.gain.value = 0.0;
    this.turbineOsc.connect(this.turbineGain);
    this.turbineHarmOsc.connect(this.turbineGain);
    this.turbineGain.connect(this.limiter);

    this.rotorNoise.start(now);
    this.rotorLfo.start(now);
    this.heliThumpOsc.start(now);
    this.turbineOsc.start(now);
    this.turbineHarmOsc.start(now);

    // --- 2B. Spatial Commercial Airliner Jet Engine Roar + Airport Terminal Ambience ---
    this.jetRoarNoise = this.ctx.createBufferSource();
    this.jetRoarNoise.buffer = this.noiseBuffer;
    this.jetRoarNoise.loop = true;
    this.jetRoarFilter = this.ctx.createBiquadFilter();
    this.jetRoarFilter.type = 'lowpass';
    this.jetRoarFilter.frequency.value = 340;
    this.jetRoarGain = this.ctx.createGain();
    this.jetRoarGain.gain.value = 0.0;
    this.jetRoarNoise.connect(this.jetRoarFilter);
    this.jetRoarFilter.connect(this.jetRoarGain);
    this.jetRoarGain.connect(this.limiter);
    this.jetRoarNoise.start(now);

    this.jetSpoolOsc = this.ctx.createOscillator();
    this.jetSpoolOsc.type = 'sine';
    this.jetSpoolOsc.frequency.value = 820;
    this.jetSpoolGain = this.ctx.createGain();
    this.jetSpoolGain.gain.value = 0.0;
    this.jetSpoolOsc.connect(this.jetSpoolGain);
    this.jetSpoolGain.connect(this.limiter);
    this.jetSpoolOsc.start(now);

    this.ambHeliNoise = this.ctx.createBufferSource();
    this.ambHeliNoise.buffer = this.noiseBuffer;
    this.ambHeliNoise.loop = true;
    this.ambHeliFilter = this.ctx.createBiquadFilter();
    this.ambHeliFilter.type = 'lowpass';
    this.ambHeliFilter.frequency.value = 210;
    this.ambHeliGain = this.ctx.createGain();
    this.ambHeliGain.gain.value = 0.0;
    this.ambHeliLfo = this.ctx.createOscillator();
    this.ambHeliLfo.type = 'sine';
    this.ambHeliLfo.frequency.value = 12.0;
    this.ambHeliLfoDepth = this.ctx.createGain();
    this.ambHeliLfoDepth.gain.value = 0.0;
    this.ambHeliLfo.connect(this.ambHeliLfoDepth);
    this.ambHeliLfoDepth.connect(this.ambHeliGain.gain);
    this.ambHeliNoise.connect(this.ambHeliFilter);
    this.ambHeliFilter.connect(this.ambHeliGain);
    this.ambHeliGain.connect(this.limiter);
    this.ambHeliNoise.start(now);
    this.ambHeliLfo.start(now);

    // --- 3. Airspeed Wind Rush (Flying Plane / Fast Driving) ---
    this.windNoise = this.ctx.createBufferSource();
    this.windNoise.buffer = this.noiseBuffer;
    this.windNoise.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480;
    this.windFilter.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.limiter);
    this.windNoise.start(now);

    // --- 4. Tire Screech (Braking / Drifting) ---
    this.screechNoise = this.ctx.createBufferSource();
    this.screechNoise.buffer = this.noiseBuffer;
    this.screechNoise.loop = true;
    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1520;
    this.screechFilter.Q.value = 6.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0.0;
    this.screechNoise.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.limiter);
    this.screechNoise.start(now);

    // --- 5. Loud Dual-Tone Police Siren ---
    this.sirenOscA = this.ctx.createOscillator();
    this.sirenOscB = this.ctx.createOscillator();
    this.sirenOscA.type = 'sawtooth';
    this.sirenOscB.type = 'triangle';
    this.sirenFilter = this.ctx.createBiquadFilter();
    this.sirenFilter.type = 'bandpass';
    this.sirenFilter.frequency.value = 980;
    this.sirenFilter.Q.value = 1.6;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0.0;
    this.sirenOscA.connect(this.sirenFilter);
    this.sirenOscB.connect(this.sirenFilter);
    this.sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.limiter);
    this.sirenOscA.start(now);
    this.sirenOscB.start(now);

    // --- 6. Chandil Dam Water / Wind Ambience ---
    this.damNoise = this.ctx.createBufferSource();
    this.damNoise.buffer = this.noiseBuffer;
    this.damNoise.loop = true;
    this.damFilter = this.ctx.createBiquadFilter();
    this.damFilter.type = 'lowpass';
    this.damFilter.frequency.value = 460;
    this.damGain = this.ctx.createGain();
    this.damGain.gain.value = 0.0;
    this.damNoise.connect(this.damFilter);
    this.damFilter.connect(this.damGain);
    this.damGain.connect(this.limiter);
    this.damNoise.start(now);

    // --- 7. Underwater Ambient Bubble & Low-Rumble Bank ---
    this.underFilter = this.ctx.createBiquadFilter();
    this.underFilter.type = 'lowpass';
    this.underFilter.frequency.value = 340;
    this.underGain = this.ctx.createGain();
    this.underGain.gain.value = 0.0;
    this.underNoise = this.ctx.createBufferSource();
    this.underNoise.buffer = this.noiseBuffer;
    this.underNoise.loop = true;
    this.underNoise.connect(this.underFilter);
    this.underFilter.connect(this.underGain);
    this.underGain.connect(this.limiter);
    this.underNoise.start(now);
    this.bubbleTimer = 0;

    // --- 8. Spatial Locomotive Diesel-Electric Traction Chug + Bogie Track Rumble + Turbo Whine ---
    this.trainHumOsc = this.ctx.createOscillator();
    this.trainHarmOsc = this.ctx.createOscillator();
    this.trainTurboOsc = this.ctx.createOscillator();
    this.trainChugLfo = this.ctx.createOscillator();
    this.trainChugDepth = this.ctx.createGain();
    this.trainHumOsc.type = 'sawtooth';
    this.trainHarmOsc.type = 'triangle';
    this.trainTurboOsc.type = 'sine';
    this.trainChugLfo.type = 'sine';
    this.trainHumOsc.frequency.value = 54;
    this.trainHarmOsc.frequency.value = 108;
    this.trainTurboOsc.frequency.value = 620;
    this.trainChugLfo.frequency.value = 6.2;
    this.trainChugDepth.gain.value = 32;
    this.trainFilter = this.ctx.createBiquadFilter();
    this.trainFilter.type = 'lowpass';
    this.trainFilter.frequency.value = 280;
    this.trainGain = this.ctx.createGain();
    this.trainGain.gain.value = 0.0;
    this.trainTurboGain = this.ctx.createGain();
    this.trainTurboGain.gain.value = 0.0;

    this.trainChugLfo.connect(this.trainChugDepth);
    this.trainChugDepth.connect(this.trainFilter.frequency);
    this.trainHumOsc.connect(this.trainFilter);
    this.trainHarmOsc.connect(this.trainFilter);
    this.trainFilter.connect(this.trainGain);
    this.trainGain.connect(this.limiter);
    this.trainTurboOsc.connect(this.trainTurboGain);
    this.trainTurboGain.connect(this.limiter);
    this.trainHumOsc.start(now);
    this.trainHarmOsc.start(now);
    this.trainTurboOsc.start(now);
    this.trainChugLfo.start(now);

    this.trainRumbleFilter = this.ctx.createBiquadFilter();
    this.trainRumbleFilter.type = 'lowpass';
    this.trainRumbleFilter.frequency.value = 240;
    this.trainRumbleGain = this.ctx.createGain();
    this.trainRumbleGain.gain.value = 0.0;
    this.trainRumbleNoise = this.ctx.createBufferSource();
    this.trainRumbleNoise.buffer = this.noiseBuffer;
    this.trainRumbleNoise.loop = true;
    this.trainRumbleNoise.connect(this.trainRumbleFilter);
    this.trainRumbleFilter.connect(this.trainRumbleGain);
    this.trainRumbleGain.connect(this.limiter);
    this.trainRumbleNoise.start(now);

    // --- 9. Station Platform Crowd Murmur (Strictly Platform-Scoped) ---
    this.platformFilter = this.ctx.createBiquadFilter();
    this.platformFilter.type = 'bandpass';
    this.platformFilter.frequency.value = 460;
    this.platformFilter.Q.value = 0.75;
    this.platformGain = this.ctx.createGain();
    this.platformGain.gain.value = 0.0;
    this.platformNoise = this.ctx.createBufferSource();
    this.platformNoise.buffer = this.noiseBuffer;
    this.platformNoise.loop = true;
    this.platformNoise.connect(this.platformFilter);
    this.platformFilter.connect(this.platformGain);
    this.platformGain.connect(this.sfxBus);
    this.platformNoise.start(now);

    // --- 10. 360° Roller Coaster Tubular Steel Track Roar & Aerodynamic Wind Rush ---
    this.coasterRoarFilter = this.ctx.createBiquadFilter();
    this.coasterRoarFilter.type = 'bandpass';
    this.coasterRoarFilter.frequency.value = 180;
    this.coasterRoarFilter.Q.value = 1.6;
    this.coasterRoarGain = this.ctx.createGain();
    this.coasterRoarGain.gain.value = 0.0;
    this.coasterRoarNoise = this.ctx.createBufferSource();
    this.coasterRoarNoise.buffer = this.noiseBuffer;
    this.coasterRoarNoise.loop = true;
    this.coasterRoarNoise.connect(this.coasterRoarFilter);
    this.coasterRoarFilter.connect(this.coasterRoarGain);
    this.coasterRoarGain.connect(this.sfxBus);
    this.coasterRoarNoise.start(now);

    this.coasterWindFilter = this.ctx.createBiquadFilter();
    this.coasterWindFilter.type = 'bandpass';
    this.coasterWindFilter.frequency.value = 540;
    this.coasterWindFilter.Q.value = 0.85;
    this.coasterWindGain = this.ctx.createGain();
    this.coasterWindGain.gain.value = 0.0;
    this.coasterWindNoise = this.ctx.createBufferSource();
    this.coasterWindNoise.buffer = this.noiseBuffer;
    this.coasterWindNoise.loop = true;
    this.coasterWindNoise.connect(this.coasterWindFilter);
    this.coasterWindFilter.connect(this.coasterWindGain);
    this.coasterWindGain.connect(this.sfxBus);
    this.coasterWindNoise.start(now);
  }

  _trackTimeout(fn, delayMs) {
    const id = setTimeout(() => {
      this._trackedTimers.delete(id);
      fn();
    }, delayMs);
    this._trackedTimers.add(id);
    return id;
  }

  resumeIfNeeded() {
    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    this._syncAllMusicVolumes();
  }

  _syncAllMusicVolumes() {
    const duck = this._voiceDuckScale ?? 1.0;
    const mVol = this.muted || this.musicMuted ? 0 : Math.min(1, this.musicVolume * duck);
    if (this.vandeAudio) {
      this.vandeAudio.volume = Math.min(1, mVol * this.vandeSpatialGain);
    }
    if (this.ramBhajanAudio) {
      this.ramBhajanAudio.volume = Math.min(1, mVol * this.ramBhajanSpatialGain);
    }
    this._syncDJTrackVolume();
    this._syncWaterParkTrackVolume();
  }

  setSFXVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    this.volume = this.sfxVolume;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    return this.sfxVolume;
  }

  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    this._syncAllMusicVolumes();
    return this.musicVolume;
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    this._syncAllMusicVolumes();
    return this.musicMuted;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    if (this.f1CrowdBus && this.ctx && this.muted) {
      this.f1CrowdBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
    this.f1Audio.setMuted(this.muted);
    this._syncAllMusicVolumes();
    return this.muted;
  }

  updateF1CrowdSpatialAudio(dt, playerPos, standCenters, vehicle = null) {
    if (!this.ctx || !this.f1CrowdBus) return;
    if (this.muted) {
      this.f1CrowdBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      return;
    }
    this._f1CrowdAccum += dt;
    if (this._f1CrowdAccum < 0.098) return;
    this._f1CrowdAccum = 0;

    let minDist = 999;
    if (playerPos && Array.isArray(standCenters)) {
      for (let i = 0; i < standCenters.length; i++) {
        const st = standCenters[i];
        const d = Math.hypot(playerPos.x - st.x, playerPos.z - st.z);
        if (d < minDist) minDist = d;
      }
    }

    const now = this.ctx.currentTime;
    if (minDist > 145) {
      this.f1CrowdBus.gain.setTargetAtTime(0, now, 0.14);
      return;
    }

    const prox = Math.max(0, Math.min(1, 1 - (minDist - 18) / 127));
    const isF1 = vehicle?.type === 'f1';
    const spd = vehicle ? Math.abs(vehicle.speed || 0) : 0;
    const speedNorm = isF1 ? Math.min(1, spd / 85) : 0;
    const boostAdd = (isF1 && vehicle?.isBoosting) ? 0.35 : 0;
    const targetGain = (0.045 + speedNorm * 0.085 + boostAdd * 0.07) * (prox * prox);

    this.f1CrowdBus.gain.setTargetAtTime(targetGain, now, 0.12);
    if (this.f1CrowdLowFilter) {
      this.f1CrowdLowFilter.frequency.setTargetAtTime(420 + prox * 220 + speedNorm * 180, now, 0.12);
    }
    if (this.f1CrowdAirFilter) {
      this.f1CrowdAirFilter.frequency.setTargetAtTime(1320 + prox * 580 + boostAdd * 420, now, 0.12);
    }
  }

  triggerF1CrowdCheer(intensity = 1.0, withHorn = false) {
    if (!this.ctx || !this.noiseBuffer || this.muted || !this.limiter) return;
    const nowMs = performance.now();
    if (nowMs - this._f1LastCheerAtMs < 1400) return;
    this._f1LastCheerAtMs = nowMs;

    const now = this.ctx.currentTime;
    const amp = Math.max(0.15, Math.min(1.0, intensity));
    const dur = 1.55 + amp * 0.75;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(1850, now + 0.35);
    bp.frequency.exponentialRampToValueAtTime(1050, now + dur);
    bp.Q.value = 0.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16 * amp, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.limiter);
    src.start(now);
    src.stop(now + dur + 0.05);

    if (withHorn) {
      const h1 = this.ctx.createOscillator();
      const h2 = this.ctx.createOscillator();
      h1.type = 'sawtooth';
      h2.type = 'sawtooth';
      h1.frequency.setValueAtTime(370, now);
      h2.frequency.setValueAtTime(466, now);

      const hFilter = this.ctx.createBiquadFilter();
      hFilter.type = 'lowpass';
      hFilter.frequency.value = 1400;

      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.032 * amp, now + 0.04);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      h1.connect(hFilter);
      h2.connect(hFilter);
      hFilter.connect(hg);
      hg.connect(this.limiter);
      h1.start(now);
      h2.start(now);
      h1.stop(now + 0.58);
      h2.stop(now + 0.58);
    }
  }

  handleVisibilityChange(hidden) {
    if (hidden) {
      this.f1Audio.stop();
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.engGain) this.engGain.gain.setTargetAtTime(0, now, 0.02);
        if (this.rotorBusGain) this.rotorBusGain.gain.setTargetAtTime(0, now, 0.02);
        if (this.turbineGain) this.turbineGain.gain.setTargetAtTime(0, now, 0.02);
        if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.02);
        if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.02);
      }
      if (this.f1CrowdBus && this.ctx) this.f1CrowdBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      for (const a of this.djAudioTracks) {
        if (a && !a.paused) { try { a.pause(); } catch (_) {} }
      }
      for (const a of this.wpAudioTracks) {
        if (a && !a.paused) { try { a.pause(); } catch (_) {} }
      }
      if (this.vandeAudio && !this.vandeAudio.paused) { try { this.vandeAudio.pause(); } catch (_) {} }
      if (this.ramBhajanAudio && !this.ramBhajanAudio.paused) { try { this.ramBhajanAudio.pause(); } catch (_) {} }
      if (this.ctx && this.ctx.state === 'running') { this.ctx.suspend().catch(() => {}); }
    } else {
      this.resumeIfNeeded();
    }
  }

  cleanup() {
    for (const tid of this._trackedTimers) clearTimeout(tid);
    this._trackedTimers.clear();
    this._clearSpeechTimers();
    if (this._paSpeechTimer) { clearTimeout(this._paSpeechTimer); this._paSpeechTimer = null; }
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (_) {}
    this.stopVandeMataram();
    this.stopRamBhajanAudio();
    this._pauseOtherDJTracks(-1);
    this._pauseVenueOtherTracks('wp', -1);
    this.f1Audio.stop();
    if (this.f1CrowdBus && this.ctx) this.f1CrowdBus.gain.setValueAtTime(0, this.ctx.currentTime);
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  updateVehicleAudio(vehicleType, speedRatio, sirenProximityGain, dt, extras = {}) {
    this.activeVehicleType = vehicleType || null;
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const spd = Math.max(0, Math.min(1.4, speedRatio));
    const braking = !!extras.braking;
    const turning = !!extras.turning;
    const airborne = !!extras.airborne;
    const climbing = !!extras.climbing;

    if (vehicleType !== 'f1' && this.f1Audio.active) {
      this.f1Audio.stop();
    }

    // 1. Engine / Rotor / Prop Mix
    if (!vehicleType || vehicleType === 'cycle') {
      this.engGain.gain.setTargetAtTime(0, now, 0.07);
      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.08);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.08);
      this.windGain.gain.setTargetAtTime(vehicleType === 'cycle' ? spd * 0.08 : 0, now, 0.08);
      // Cycle freewheel chain click
      if (vehicleType === 'cycle' && spd > 0.14) {
        this._cycleTick = (this._cycleTick || 0) + dt * (5 + spd * 14);
        if (this._cycleTick >= 1) {
          this._cycleTick = 0;
          this.playTone(1450 + spd * 350, 0.018, 'triangle', 0.08);
        }
      }
    } else if (vehicleType === 'boat') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      // Deep Motorboat Outboard Engine + Water Spray Wake
      const rpm = 0.2 + spd * 0.8;
      this.engSubOsc.frequency.setTargetAtTime(42 + rpm * 44, now, 0.06);
      this.engMainOsc.frequency.setTargetAtTime(84 + rpm * 88, now, 0.06);
      this.engHarmOsc.frequency.setTargetAtTime(168 + rpm * 150, now, 0.06);
      this.engFilter.frequency.setTargetAtTime(290 + rpm * 750, now, 0.06);
      this.engPulseOsc.frequency.setTargetAtTime(12 + rpm * 16, now, 0.06);
      this.engPulseDepth.gain.setTargetAtTime(0.18, now, 0.06);
      this.engGain.gain.setTargetAtTime(0.24 + rpm * 0.22, now, 0.07);

      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.07);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.07);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.07);

      this.windFilter.frequency.setTargetAtTime(520 + spd * 640, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.06 + spd * 0.22, now, 0.08);
    } else if (vehicleType === 'heli') {
      const load = climbing ? 0.38 : spd * 0.28 + (turning ? 0.14 : 0);
      const bladeHz = 10.6 + spd * 3.8 + (climbing ? 2.6 : 0);
      // Heavy realistic blade slap ("thwup-thwup-thwup") + sub-bass rotor vortex + twin-turbine spool whine
      this.engSubOsc.frequency.setTargetAtTime(26 + spd * 10 + (climbing ? 5 : 0), now, 0.08);
      this.engMainOsc.frequency.setTargetAtTime(52 + spd * 18, now, 0.08);
      this.engHarmOsc.frequency.setTargetAtTime(104 + spd * 32, now, 0.08);
      this.engFilter.frequency.setTargetAtTime(210 + load * 220, now, 0.08);
      this.engPulseOsc.frequency.setTargetAtTime(bladeHz, now, 0.07);
      this.engPulseDepth.gain.setTargetAtTime(0.42, now, 0.06);
      this.engGain.gain.setTargetAtTime(0.24 + load * 0.18, now, 0.08);

      this.rotorLfo.frequency.setTargetAtTime(bladeHz, now, 0.06);
      this.rotorNoiseFilter.frequency.setTargetAtTime(185 + spd * 135 + (climbing ? 65 : 0), now, 0.06);
      this.rotorBusGain.gain.setTargetAtTime(0.32 + load * 0.24, now, 0.08);
      this.rotorLfoGain.gain.setTargetAtTime(0.26 + load * 0.18, now, 0.08);
      if (this.heliThumpOsc && this.heliThumpGain) {
        this.heliThumpOsc.frequency.setTargetAtTime(42 + load * 12, now, 0.07);
        this.heliThumpGain.gain.setTargetAtTime(0.18 + load * 0.12, now, 0.08);
      }

      const turbHz = 610 + spd * 210 + (climbing ? 115 : 0);
      this.turbineOsc.frequency.setTargetAtTime(turbHz, now, 0.1);
      if (this.turbineHarmOsc) this.turbineHarmOsc.frequency.setTargetAtTime(turbHz * 1.48, now, 0.1);
      this.turbineGain.gain.setTargetAtTime(0.055 + load * 0.045, now, 0.1);
      this.windGain.gain.setTargetAtTime(airborne ? 0.11 + spd * 0.18 : 0.025, now, 0.1);
    } else if (vehicleType === 'jet') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      // Twin-turbofan executive jet turbine whine + roaring bypass exhaust + high-speed air rush
      const rpm = 0.25 + spd * 0.75 + (climbing ? 0.22 : 0);
      this.engSubOsc.frequency.setTargetAtTime(52 + rpm * 58, now, 0.08);
      this.engMainOsc.frequency.setTargetAtTime(110 + rpm * 125, now, 0.08);
      this.engHarmOsc.frequency.setTargetAtTime(220 + rpm * 240, now, 0.08);
      this.engFilter.frequency.setTargetAtTime(420 + rpm * 1350, now, 0.08);
      this.engPulseOsc.frequency.setTargetAtTime(24, now, 0.08);
      this.engPulseDepth.gain.setTargetAtTime(0.05, now, 0.08);
      this.engGain.gain.setTargetAtTime(0.22 + rpm * 0.22, now, 0.08);

      this.rotorBusGain.gain.setTargetAtTime(0.16 + rpm * 0.20, now, 0.08);
      this.rotorNoiseFilter.frequency.setTargetAtTime(320 + rpm * 640, now, 0.08);
      this.rotorLfoGain.gain.setTargetAtTime(0.02, now, 0.08);

      const jetTurbHz = 720 + spd * 480 + (climbing ? 140 : 0);
      this.turbineOsc.frequency.setTargetAtTime(jetTurbHz, now, 0.09);
      if (this.turbineHarmOsc) this.turbineHarmOsc.frequency.setTargetAtTime(jetTurbHz * 1.45, now, 0.09);
      this.turbineGain.gain.setTargetAtTime(0.075 + rpm * 0.065, now, 0.09);

      this.windFilter.frequency.setTargetAtTime(420 + spd * 1150, now, 0.08);
      this.windGain.gain.setTargetAtTime(airborne ? 0.14 + spd * 0.28 : spd * 0.09, now, 0.08);
    } else if (vehicleType === 'fighter') {
      // Military fighter jet: smooth dual-band compressor turbine whine + deep exhaust roar -> crackling afterburner thunder + high-G buffet
      const ab = Boolean(extras.afterburner);
      const highG = Boolean(extras.highG);
      const rpm = 0.25 + spd * 0.75 + (ab ? 0.25 : 0) + (climbing ? 0.12 : 0);
      this.engSubOsc.frequency.setTargetAtTime((ab ? 58 : 48) + rpm * 56, now, 0.08);
      this.engMainOsc.frequency.setTargetAtTime((ab ? 116 : 96) + rpm * 112, now, 0.08);
      this.engHarmOsc.frequency.setTargetAtTime(210 + rpm * 220, now, 0.08);
      this.engFilter.frequency.setTargetAtTime((ab ? 1280 : 380) + rpm * 920, now, 0.08);
      this.engPulseOsc.frequency.setTargetAtTime(ab ? 38 : 22, now, 0.08);
      this.engPulseDepth.gain.setTargetAtTime(ab ? 0.14 : 0.04, now, 0.08);
      this.engGain.gain.setTargetAtTime((ab ? 0.36 : 0.22) + rpm * 0.20, now, 0.08);

      this.rotorBusGain.gain.setTargetAtTime((ab ? 0.48 : 0.18) + rpm * 0.20, now, 0.08);
      this.rotorNoiseFilter.frequency.setTargetAtTime((ab ? 640 : 280) + rpm * 420, now, 0.08);
      this.rotorLfoGain.gain.setTargetAtTime(ab ? 0.14 : 0.02, now, 0.08);

      const fTurbHz = 740 + spd * 620 + (ab ? 180 : 0);
      this.turbineOsc.frequency.setTargetAtTime(fTurbHz, now, 0.09);
      if (this.turbineHarmOsc) this.turbineHarmOsc.frequency.setTargetAtTime(fTurbHz * 1.48, now, 0.09);
      this.turbineGain.gain.setTargetAtTime(0.075 + rpm * 0.065, now, 0.09);

      this.windFilter.frequency.setTargetAtTime(420 + spd * 1450, now, 0.07);
      this.windGain.gain.setTargetAtTime(airborne ? 0.14 + spd * 0.30 : spd * 0.08, now, 0.07);
      const rumbleGain = highG ? 0.24 : (ab ? 0.15 : 0);
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(rumbleGain, now, 0.08);
    } else if (vehicleType === 'plane') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      // Cessna piston + propeller blade chop + roaring airspeed wind
      const rpm = 0.22 + spd * 0.78 + (climbing ? 0.18 : 0);
      this.engSubOsc.frequency.setTargetAtTime(44 + rpm * 52, now, 0.07);
      this.engMainOsc.frequency.setTargetAtTime(88 + rpm * 104, now, 0.07);
      this.engHarmOsc.frequency.setTargetAtTime(176 + rpm * 195, now, 0.07);
      this.engFilter.frequency.setTargetAtTime(320 + rpm * 980, now, 0.07);
      this.engPulseOsc.frequency.setTargetAtTime(16 + rpm * 24, now, 0.06);
      this.engPulseDepth.gain.setTargetAtTime(0.32, now, 0.06);
      this.engGain.gain.setTargetAtTime(0.26 + rpm * 0.26, now, 0.07);

      this.rotorLfo.frequency.setTargetAtTime(14 + rpm * 18, now, 0.06);
      this.rotorNoiseFilter.frequency.setTargetAtTime(210 + rpm * 340, now, 0.06);
      this.rotorBusGain.gain.setTargetAtTime(0.14 + rpm * 0.18, now, 0.07);
      this.rotorLfoGain.gain.setTargetAtTime(0.12 + rpm * 0.12, now, 0.07);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.08);

      this.windFilter.frequency.setTargetAtTime(350 + spd * 900, now, 0.08);
      this.windGain.gain.setTargetAtTime(airborne ? 0.12 + spd * 0.24 : spd * 0.08, now, 0.08);
    } else if (vehicleType === 'bike') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      // Single-cylinder punchy motorcycle thump with 4 simulated gears
      const gearRatio = (spd * 3.2) % 1;
      const rev = 0.18 + gearRatio * 0.65 + spd * 0.35;
      this.engSubOsc.frequency.setTargetAtTime(38 + rev * 62, now, 0.05);
      this.engMainOsc.frequency.setTargetAtTime(76 + rev * 124, now, 0.05);
      this.engHarmOsc.frequency.setTargetAtTime(152 + rev * 220, now, 0.05);
      this.engFilter.frequency.setTargetAtTime(340 + rev * 920, now, 0.05);
      this.engPulseOsc.frequency.setTargetAtTime(14 + rev * 26, now, 0.05);
      this.engPulseDepth.gain.setTargetAtTime(0.28, now, 0.05);
      this.engGain.gain.setTargetAtTime(0.22 + rev * 0.22, now, 0.06);

      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.06);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.06);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.06);
      this.windGain.gain.setTargetAtTime(spd * 0.09, now, 0.08);
    } else if (vehicleType === 'auto') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      // Characteristic Bajaj Auto Rickshaw 2-stroke/CNG thrum with flutter pulse
      const gearRatio = (spd * 3.0) % 1;
      const rev = 0.20 + gearRatio * 0.60 + spd * 0.35;
      this.engSubOsc.frequency.setTargetAtTime(48 + rev * 56, now, 0.05);
      this.engMainOsc.frequency.setTargetAtTime(96 + rev * 112, now, 0.05);
      this.engHarmOsc.frequency.setTargetAtTime(192 + rev * 195, now, 0.05);
      this.engFilter.frequency.setTargetAtTime(380 + rev * 860, now, 0.05);
      this.engPulseOsc.frequency.setTargetAtTime(18 + rev * 28, now, 0.05);
      this.engPulseDepth.gain.setTargetAtTime(0.34, now, 0.05);
      this.engGain.gain.setTargetAtTime(0.24 + rev * 0.22, now, 0.06);

      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.06);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.06);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.06);
      this.windGain.gain.setTargetAtTime(spd * 0.10, now, 0.08);
    } else if (vehicleType === 'f1') {
      // Dedicated procedural F1 multi-harmonic engine + ERS whine + wind rush + gear choreography
      this.engGain.gain.setTargetAtTime(0, now, 0.04);
      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.04);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.04);
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.04);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.04);
      this.windGain.gain.setTargetAtTime(0, now, 0.04);
      this.f1Audio.update(dt, extras);
    } else {
      // Car / SUV / Police Jeep / Heavy Highway Truck driven by multi-gear simulated RPM
      const isTruck = vehicleType === 'truck';
      const rpm = Math.max(0.16, Math.min(1.02, extras.rpmNorm ?? (0.16 + ((spd * 3.4) % 1) * 0.58 + spd * 0.28)));
      const load = 0.72 + (extras.throttlePedal ?? 0.4) * 0.28;
      const baseF = isTruck ? 24 : (vehicleType === 'suv' || vehicleType === 'police' ? 32 : 38);
      this.engSubOsc.frequency.setTargetAtTime(baseF + rpm * (isTruck ? 38 : 54), now, 0.04);
      this.engMainOsc.frequency.setTargetAtTime(baseF * 2 + rpm * (isTruck ? 76 : 108), now, 0.04);
      this.engHarmOsc.frequency.setTargetAtTime(baseF * 3 + rpm * (isTruck ? 128 : 185), now, 0.04);
      this.engFilter.frequency.setTargetAtTime((isTruck ? 200 : 260) + rpm * (isTruck ? 680 : 920) * load, now, 0.04);
      this.engPulseOsc.frequency.setTargetAtTime(isTruck ? 12 + rpm * 18 : 16, now, 0.04);
      this.engPulseDepth.gain.setTargetAtTime(isTruck ? 0.18 : 0.06, now, 0.05);
      this.engGain.gain.setTargetAtTime(((isTruck ? 0.26 : 0.19) + rpm * 0.24) * load, now, 0.05);

      this.rotorBusGain.gain.setTargetAtTime(0, now, 0.06);
      this.rotorLfoGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.06);
      this.turbineGain.gain.setTargetAtTime(isTruck && spd > 0.3 ? spd * 0.028 : 0, now, 0.08);
      if (isTruck) this.turbineOsc.frequency.setTargetAtTime(920 + rpm * 580, now, 0.08);
      if (extras.airBrake && (!this._lastAirBrakeAt || performance.now() - this._lastAirBrakeAt > 950)) {
        this._lastAirBrakeAt = performance.now();
        this.playNoiseBurst(0.14, 'highpass', 1900, 0.16);
      }
      this.windFilter.frequency.setTargetAtTime(300 + spd * 520, now, 0.08);
      this.windGain.gain.setTargetAtTime(spd * 0.10, now, 0.08);
    }

    // 2. Tire Screech driven smoothly by slipRatio (drifts, handbrake turns & hard lockup braking)
    const isGroundMotor = vehicleType && vehicleType !== 'cycle' && vehicleType !== 'heli' && (!airborne);
    const slip = extras.slipRatio ?? 0;
    const screechAmt = isGroundMotor && (slip > 0.22 || (spd > 0.35 && (braking || (turning && spd > 0.55))))
      ? Math.min(0.28, Math.max(slip * 0.26, spd * 0.22))
      : 0;
    this.screechFilter.frequency.setTargetAtTime(1380 + spd * 240, now, 0.04);
    this.screechGain.gain.setTargetAtTime(screechAmt, now, 0.04);

    // 3. Police Siren (distance-attenuated or full volume when sirenOn)
    const sirenLevel = typeof sirenProximityGain === 'number' ? sirenProximityGain : (sirenProximityGain ? 1.0 : 0);
    if (sirenLevel > 0.02) {
      this.sirenPhase += dt * 5.2;
      const cycle = (this.sirenPhase * 0.55) % (Math.PI * 2);
      // Alternate Wail and fast Yelp sweeps like real police sirens
      const wail = Math.sin(this.sirenPhase) > 0 ? 1 : -1;
      const pitch = cycle < Math.PI * 1.2
        ? 760 + Math.sin(this.sirenPhase) * 310
        : 840 + wail * 220;
      this.sirenOscA.frequency.setTargetAtTime(pitch, now, 0.025);
      this.sirenOscB.frequency.setTargetAtTime(pitch * 1.007, now, 0.025);
      this.sirenGain.gain.setTargetAtTime(0.32 * Math.min(1, sirenLevel), now, 0.04);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  updateAmbience(dt, { isNight, damDistance, underwater = false, swimming = false }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Chandil Dam spillway waterfall roar when close
    const damVol = underwater ? 0.06 : (damDistance < 140 ? Math.max(0, 1 - damDistance / 140) * 0.30 : 0);
    this.damGain.gain.setTargetAtTime(damVol, now, 0.15);

    if (this.underGain) {
      this.underGain.gain.setTargetAtTime(underwater ? 0.26 : swimming ? 0.10 : 0, now, 0.12);
    }
    if (underwater) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        this.bubbleTimer = 0.65 + Math.random() * 0.8;
        this.playScubaBubble();
      }
    }

    // Occasional night crickets chirp
    if (isNight) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 1.6 + Math.random() * 2.4;
        for (let i = 0; i < 3; i++) {
          setTimeout(() => this.playTone(4150 + i * 90, 0.032, 'sine', 0.045), i * 52);
        }
      }
    }
  }

  playTone(freq, duration = 0.14, type = 'sine', volume = 0.28, endFreq = null) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(Math.max(0.001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst(duration = 0.25, filterType = 'lowpass', freq = 800, volume = 0.35, q = 1.0) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, Math.random() * 0.5);
    src.stop(now + duration + 0.02);
  }

  playIgnition(vehicleType) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (vehicleType === 'cycle') {
      this.playTone(320, 0.06, 'triangle', 0.16, 180);
      return;
    }
    // Starter crank + door thud
    this.playDoorClunk();
    if (vehicleType === 'heli' || vehicleType === 'plane' || vehicleType === 'jet') {
      this.playTone(vehicleType === 'jet' ? 280 : 140, 0.38, 'sawtooth', 0.25, vehicleType === 'jet' ? 680 : 340);
      this.playNoiseBurst(0.28, 'lowpass', vehicleType === 'jet' ? 560 : 380, 0.32);
    } else if (vehicleType === 'bike') {
      if (this.heliThumpGain) this.heliThumpGain.gain.setTargetAtTime(0, now, 0.08);
      setTimeout(() => this.playTone(95, 0.24, 'sawtooth', 0.34, 190), 40);
      setTimeout(() => this.playTone(140, 0.18, 'triangle', 0.28, 75), 140);
    } else if (vehicleType === 'auto') {
      // Classic Bajaj CNG/2-stroke auto starter & peppy putt-putt
      this.playTone(105, 0.08, 'sawtooth', 0.24, 150);
      setTimeout(() => this.playTone(138, 0.20, 'triangle', 0.30, 82), 95);
    } else if (vehicleType === 'truck') {
      // Heavy Tata diesel starter crank + air brake hiss
      this.playTone(54, 0.14, 'sawtooth', 0.32, 62);
      setTimeout(() => this.playTone(60, 0.28, 'sawtooth', 0.36, 48), 150);
      setTimeout(() => this.playNoiseBurst(0.16, 'highpass', 1800, 0.18), 260);
    } else if (vehicleType === 'f1') {
      this.playTone(135, 0.12, 'sawtooth', 0.30, 320);
      setTimeout(() => this.playTone(240, 0.22, 'sawtooth', 0.34, 150), 110);
    } else {
      // Realistic car starter chug-chug-vroom
      this.playTone(75, 0.09, 'sawtooth', 0.26);
      setTimeout(() => this.playTone(82, 0.09, 'sawtooth', 0.28), 95);
      setTimeout(() => this.playTone(130, 0.25, 'sawtooth', 0.35, 65), 190);
    }
  }

  playDoorClunk() {
    if (!this.ctx || this.muted) return;
    this.playTone(115, 0.09, 'triangle', 0.35, 42);
    this.playNoiseBurst(0.06, 'bandpass', 420, 0.22);
  }

  playFootstep(creak = false, sprinting = false, surface = 'asphalt') {
    if (!this.ctx || this.muted) return;
    if (creak) {
      this.playTone(235, 0.11, 'triangle', 0.22, 165);
      this.playNoiseBurst(0.06, 'bandpass', 720, 0.14);
    } else if (surface === 'water') {
      const vol = sprinting ? 0.24 : 0.16;
      this.playNoiseBurst(0.10, 'bandpass', 680, vol, 0.9);
      this.playTone(135, 0.06, 'sine', vol * 0.65, 70);
    } else if (surface === 'bridge') {
      const vol = sprinting ? 0.28 : 0.18;
      this.playTone(148, 0.075, 'triangle', vol, 62);
      this.playNoiseBurst(0.05, 'bandpass', 1220, vol * 0.62);
    } else if (surface === 'grass') {
      const vol = sprinting ? 0.22 : 0.14;
      this.playNoiseBurst(0.065, 'bandpass', 1480, vol, 0.7);
      this.playTone(72, 0.045, 'sine', vol * 0.45, 32);
    } else {
      const vol = sprinting ? 0.26 : 0.17;
      this.playTone(sprinting ? 105 : 88, 0.06, 'sine', vol, 36);
      this.playNoiseBurst(0.045, 'bandpass', sprinting ? 950 : 620, vol * 0.7);
    }
  }

  playBell() {
    if (!this.ctx || this.muted) return;
    this.playTone(1480, 0.28, 'sine', 0.38);
    this.playTone(2960, 0.16, 'sine', 0.18);
    setTimeout(() => {
      this.playTone(1480, 0.32, 'sine', 0.36);
      this.playTone(2960, 0.20, 'sine', 0.18);
    }, 115);
  }

  playTempleBell(volScale = 1.0) {
    if (!this.ctx || this.muted) return;
    const v = Math.max(0.15, Math.min(1.15, volScale));
    // Rich cast-bronze Mandir Ghanta overtones with deep shimmering decay
    this.playTone(440, 1.9, 'sine', 0.34 * v, 437);
    this.playTone(882, 1.65, 'sine', 0.24 * v, 879);
    this.playTone(1318, 1.15, 'triangle', 0.14 * v);
    this.playTone(2110, 0.72, 'sine', 0.08 * v);
    this.playNoiseBurst(0.05, 'bandpass', 1850, 0.14 * v, 1.2);
  }

  playCoinDonate() {
    if (!this.ctx || this.muted) return;
    this.playTone(1950, 0.14, 'sine', 0.26, 2020);
    setTimeout(() => this.playTone(2480, 0.22, 'sine', 0.24, 2520), 75);
  }

  playDrinkPour() {
    if (!this.ctx || this.muted) return;
    this.playTone(2180, 0.08, 'sine', 0.22, 2240);
    setTimeout(() => this.playTone(2720, 0.10, 'sine', 0.20, 2810), 85);
    setTimeout(() => this.playNoiseBurst(0.28, 'bandpass', 2400, 0.16, 1.4), 120);
  }

  playClubPyroWhoosh(volScale = 0.8) {
    if (!this.ctx || this.muted) return;
    const v = Math.max(0.08, Math.min(1.0, volScale));
    this.playNoiseBurst(0.55, 'lowpass', 360, 0.34 * v, 0.7);
    this.playTone(95, 0.42, 'triangle', 0.18 * v, 42);
  }

  playClubCryoHiss(volScale = 0.8) {
    if (!this.ctx || this.muted) return;
    const v = Math.max(0.08, Math.min(1.0, volScale));
    this.playNoiseBurst(0.62, 'highpass', 2900, 0.24 * v, 0.6);
  }

  _venueBank(kind) {
    if (kind === 'wp') {
      return {
        playlist: WATER_PARK_PLAYLIST,
        tracks: this.wpAudioTracks,
        getIndex: () => this.wpTrackIndex,
        setIndex: (v) => { this.wpTrackIndex = v; },
        getGain: () => this.wpMusicGain,
        isPlaying: () => this.wpPlaying,
        setPlaying: (v) => { this.wpPlaying = v; },
        getFailed: () => this._wpAudioFailed,
        setFailed: (v) => { this._wpAudioFailed = v; },
        getListener: () => this._onWPTrackChange,
      };
    }
    return {
      playlist: DJ_PLAYLIST,
      tracks: this.djAudioTracks,
      getIndex: () => this.djTrackIndex,
      setIndex: (v) => { this.djTrackIndex = v; },
      getGain: () => this.clubAudioGain,
      isPlaying: () => this.clubPlaying,
      setPlaying: (v) => { this.clubPlaying = v; },
      getFailed: () => this._djAudioFailed,
      setFailed: (v) => { this._djAudioFailed = v; },
      getListener: () => this._onDJTrackChange,
    };
  }

  _handleVenueTrackEnded(kind, finishedIdx) {
    const b = this._venueBank(kind);
    if (b.getIndex() !== finishedIdx) return;
    const nextIdx = (finishedIdx + 1) % b.playlist.length;
    b.setIndex(nextIdx);
    this._pauseVenueOtherTracks(kind, nextIdx);
    const nextAudio = this._ensureVenueTrackAudio(kind, nextIdx);
    const gain = b.getGain();
    if (nextAudio) {
      try {
        nextAudio.currentTime = 0;
        nextAudio.muted = false;
        const mVol = this.muted || this.musicMuted ? 0 : Math.min(1, this.musicVolume);
        nextAudio.volume = Math.min(1, mVol * Math.max(0, gain));
        if (b.isPlaying() && !this.muted && !this.musicMuted && gain > 0.008) {
          const p = nextAudio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {}
    }
    const cb = b.getListener();
    if (typeof cb === 'function') cb(b.playlist[nextIdx], nextIdx, 'auto');
  }

  _ensureVenueTrackAudio(kind, idx) {
    if (typeof Audio === 'undefined') return null;
    const b = this._venueBank(kind);
    const len = b.playlist.length;
    const i = ((idx % len) + len) % len;
    if (!b.tracks[i]) {
      const track = b.playlist[i];
      const audio = new Audio(track.file);
      audio.preload = 'none';
      audio.loop = false;
      audio.addEventListener('ended', () => this._handleVenueTrackEnded(kind, i));
      audio.addEventListener('error', () => {
        if (b.getIndex() === i) b.setFailed(true);
      });
      b.tracks[i] = audio;
    }
    return b.tracks[i];
  }

  _pauseVenueOtherTracks(kind, keepIdx = -1) {
    const b = this._venueBank(kind);
    for (let i = 0; i < b.tracks.length; i++) {
      const a = b.tracks[i];
      if (!a || i === keepIdx) continue;
      try {
        if (!a.paused) a.pause();
        a.currentTime = 0;
        a.volume = 0;
      } catch (_) {}
    }
  }

  _syncVenueTrackVolume(kind) {
    const b = this._venueBank(kind);
    const active = b.tracks[b.getIndex()];
    if (!active) return;
    const gain = b.getGain();
    const duck = this._voiceDuckScale ?? 1.0;
    const mVol = this.muted || this.musicMuted ? 0 : Math.min(1, this.musicVolume * duck);
    const targetVol = Math.min(1, mVol * gain);
    if (Math.abs((active.volume ?? 0) - targetVol) > 0.01) {
      active.volume = targetVol;
    }
    if ((this.muted || this.musicMuted || gain <= 0.008) && !active.paused) {
      try { active.pause(); } catch (_) {}
    }
  }

  _tryPlayAudioThrottled(audio, key) {
    if (!audio || !audio.paused) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._audioRetryAt = this._audioRetryAt || {};
    if (now - (this._audioRetryAt[key] || 0) < 1000) return;
    this._audioRetryAt[key] = now;
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  // Lazy on-demand venue streaming — never preloads MP3 assets before player enters the venue
  _warmUpVenueTracks() {}

  _playVenueTrack(kind, index = 0) {
    const b = this._venueBank(kind);
    const len = b.playlist.length;
    const idx = ((Number(index) || 0) % len + len) % len;
    b.setIndex(idx);
    b.setFailed(false);
    this._pauseVenueOtherTracks(kind, idx);
    const active = this._ensureVenueTrackAudio(kind, idx);
    const effectiveGain = b.getGain() > 0.008 ? b.getGain() : 0;
    const mVol = this.muted || this.musicMuted ? 0 : Math.min(1, this.musicVolume);
    if (effectiveGain > 0 && mVol > 0) b.setPlaying(true);
    if (active) {
      try {
        active.currentTime = 0;
        active.muted = false;
        active.volume = Math.min(1, mVol * effectiveGain);
        if (effectiveGain > 0.008 && mVol > 0) {
          const p = active.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {}
    }
    const cb = b.getListener();
    if (typeof cb === 'function') cb(b.playlist[idx], idx, 'manual');
    return b.playlist[idx];
  }

  _handleDJTrackEnded(finishedIdx) { this._handleVenueTrackEnded('dj', finishedIdx); }
  _ensureDJTrackAudio(idx) { return this._ensureVenueTrackAudio('dj', idx); }
  _pauseOtherDJTracks(keepIdx = -1) { this._pauseVenueOtherTracks('dj', keepIdx); }
  _syncDJTrackVolume() { this._syncVenueTrackVolume('dj'); }
  _syncWaterParkTrackVolume() { this._syncVenueTrackVolume('wp'); }
  warmUpDJTracks() { this._warmUpVenueTracks('dj'); }
  warmUpWaterParkTracks() { this._warmUpVenueTracks('wp'); }
  setDJTrackChangeListener(cb) { this._onDJTrackChange = typeof cb === 'function' ? cb : null; }
  setWaterParkTrackChangeListener(cb) { this._onWPTrackChange = typeof cb === 'function' ? cb : null; }

  getDJPlaylistState() {
    const current = DJ_PLAYLIST[this.djTrackIndex] || DJ_PLAYLIST[0];
    return {
      tracks: DJ_PLAYLIST,
      activeIndex: this.djTrackIndex,
      activeTrack: current,
      playing: this.clubPlaying,
      gain: Number((this.clubAudioGain ?? 0).toFixed(3)),
    };
  }

  getWaterParkPlaylistState() {
    const current = WATER_PARK_PLAYLIST[this.wpTrackIndex] || WATER_PARK_PLAYLIST[0];
    return {
      tracks: WATER_PARK_PLAYLIST,
      activeIndex: this.wpTrackIndex,
      activeTrack: current,
      playing: this.wpPlaying,
      gain: Number((this.wpMusicGain ?? 0).toFixed(3)),
    };
  }

  playDJTrack(index = 0) { return this._playVenueTrack('dj', index); }
  playWaterParkTrack(index = 0) { return this._playVenueTrack('wp', index); }

  updateWaterParkAudio(edgeDist = 999, rainDanceDist = 999) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this._lastWpAudioMs || 0) < 100) return;
    this._lastWpAudioMs = now;
    // Strictly scoped ONLY inside Water Park perimeter (edgeDist < 18m -> silent across rest of map & DJ Club!)
    const boundaryGain = edgeDist >= 18 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 18), 1.45);
    const stageBoost = edgeDist <= 0.1 && rainDanceDist < 28 ? 0.62 + 0.38 * Math.max(0, 1 - rainDanceDist / 28) : 0.62;
    const gain = Math.min(1.0, boundaryGain * stageBoost);
    this.wpMusicGain = gain;
    if (this.muted || this.musicMuted || gain <= 0.008) {
      this.wpPlaying = false;
      this._syncWaterParkTrackVolume();
      return;
    }
    this.wpPlaying = true;
    const mVol = Math.min(1, this.musicVolume);
    const active = this._ensureVenueTrackAudio('wp', this.wpTrackIndex);
    if (active && !this._wpAudioFailed) {
      this._pauseVenueOtherTracks('wp', this.wpTrackIndex);
      active.muted = false;
      const targetVol = Math.min(1, mVol * (this._voiceDuckScale ?? 1.0) * gain);
      if (Math.abs((active.volume ?? 0) - targetVol) > 0.01) active.volume = targetVol;
      this._tryPlayAudioThrottled(active, 'wp');
    }
  }

  updateDJClubAudio(dt, edgeDist = 999) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this._lastDjAudioMs || 0) < 100) return;
    this._lastDjAudioMs = now;
    const gain = edgeDist >= 38 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 38), 1.45);
    this.clubAudioGain = gain;
    if (this.muted || this.musicMuted || gain <= 0.008) {
      this.clubPlaying = false;
      this._syncDJTrackVolume();
      return;
    }
    this.clubPlaying = true;
    const mVol = Math.min(1, this.musicVolume);

    const active = this._ensureDJTrackAudio(this.djTrackIndex);
    if (active && !this._djAudioFailed) {
      this._pauseOtherDJTracks(this.djTrackIndex);
      active.muted = false;
      const targetVol = Math.min(1, mVol * (this._voiceDuckScale ?? 1.0) * gain);
      if (Math.abs((active.volume ?? 0) - targetVol) > 0.01) active.volume = targetVol;
      this._tryPlayAudioThrottled(active, 'dj');
      return;
    }

    if (!this.ctx) return;
    // Headless / WebAudio-only fallback beat when HTMLAudio is unavailable (e.g. Node unit suite)
    const stepDur = 60 / 128 / 4;
    this._clubStepTimer += Math.min(dt, 0.15);
    let safety = 0;
    while (this._clubStepTimer >= stepDur && safety < 2) {
      this._clubStepTimer -= stepDur;
      safety++;
      const step = this._clubStep % 16;
      const bar = Math.floor(this._clubStep / 16) % 4;
      this._clubStep = (this._clubStep + 1) % 64;

      const bassRoots = [55.0, 49.0, 65.41, 61.74];
      const leadNotes = [440, 0, 523.25, 440, 659.25, 0, 587.33, 523.25, 440, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25];

      if (step % 4 === 0) {
        this.playTone(138, 0.16, 'sine', 0.34 * gain, 38);
      }
      if (step % 4 === 2) {
        this.playTone(bassRoots[bar], 0.14, 'sawtooth', 0.16 * gain, bassRoots[bar] * 0.96);
        this.playNoiseBurst(0.055, 'highpass', 6200, 0.12 * gain, 0.9);
      }
      if (step === 4 || step === 12) {
        this.playNoiseBurst(0.11, 'bandpass', 1750, 0.19 * gain, 1.1);
      }
      const mel = leadNotes[step];
      if (mel > 0) {
        this.playTone(mel, 0.14, 'triangle', 0.11 * gain);
      }
    }
  }

  playHorn(vehicleType = 'car') {
    if (!this.ctx || this.muted) return;
    if (vehicleType === 'bike') {
      // Sharp single-tone commuter scooter/bike beep
      this.playTone(620, 0.2, 'sawtooth', 0.34);
      this.playTone(1240, 0.18, 'triangle', 0.14);
    } else if (vehicleType === 'auto') {
      // Peppy double-chirp Bajaj auto-rickshaw klaxon
      this.playTone(580, 0.14, 'sawtooth', 0.32);
      this.playTone(760, 0.14, 'triangle', 0.22);
      setTimeout(() => {
        this.playTone(580, 0.18, 'sawtooth', 0.34);
        this.playTone(760, 0.18, 'triangle', 0.24);
      }, 145);
    } else if (vehicleType === 'truck') {
      // Iconic multi-tone Indian Highway Air Horn ("Hawa Horn")
      this.playTone(220, 0.22, 'sawtooth', 0.38);
      this.playTone(277, 0.22, 'sawtooth', 0.34);
      this.playTone(330, 0.22, 'sawtooth', 0.30);
      setTimeout(() => {
        this.playTone(277, 0.16, 'sawtooth', 0.34);
        this.playTone(349, 0.16, 'sawtooth', 0.30);
      }, 190);
      setTimeout(() => {
        this.playTone(220, 0.34, 'sawtooth', 0.40);
        this.playTone(277, 0.34, 'sawtooth', 0.36);
        this.playTone(440, 0.34, 'sawtooth', 0.26);
        this.playNoiseBurst(0.14, 'bandpass', 1850, 0.14);
      }, 360);
    } else {
      // Loud dual-tone brass car horn (392Hz + 494Hz)
      this.playTone(392, 0.28, 'sawtooth', 0.34);
      this.playTone(494, 0.28, 'sawtooth', 0.30);
    }
  }

  playFighterCannon() {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.resumeIfNeeded?.();
    // Punchy rotary-cannon burst ("brrrt") — tight pulsed transient + low mechanical thump
    this.playTone(92, 0.045, 'triangle', 0.28, 48);
    this.playNoiseBurst(0.038, 'bandpass', 1100, 0.32, 1.3);
    this.playTone(2400, 0.018, 'square', 0.07, 1400);
  }

  playMissileLaunch() {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.resumeIfNeeded?.();
    // 1. Pneumatic pylon release clunk/thump
    this.playTone(115, 0.08, 'triangle', 0.26, 52);
    this.playNoiseBurst(0.05, 'bandpass', 320, 0.20, 1.2);
    // 2. Stage-2 ignition pop + pressurized screaming rocket whoosh (at +140ms)
    const tid = setTimeout(() => {
      if (!this.ctx || this.muted) return;
      this.playTone(165, 0.16, 'sawtooth', 0.24, 72);
      this.playNoiseBurst(0.62, 'bandpass', 1250, 0.44, 0.6);
    }, 140);
    this._trackedTimers?.add?.(tid);
  }

  playLockBeep(locked = false) {
    if (!this.ctx || this.muted) return;
    if (locked) {
      this.playTone(1480, 0.07, 'square', 0.14, 1520);
    } else {
      this.playTone(860, 0.045, 'sine', 0.14, 1060);
    }
  }

  playLandChirp() {
    if (!this.ctx || this.muted) return;
    this.playNoiseBurst(0.11, 'bandpass', 2200, 0.22, 1.8);
    this.playTone(120, 0.14, 'sine', 0.24, 48);
  }

  playExplosion(dist = 20) {
    if (!this.ctx || this.muted) return;
    const atten = Math.max(0.18, Math.min(1.0, 1.0 - dist / 460));
    const delayMs = Math.min(450, Math.round((dist / 340) * 1000));
    const fire = () => {
      if (!this.ctx || this.muted) return;
      this.playTone(78, 0.85, 'triangle', 0.60 * atten, 20);
      this.playNoiseBurst(1.15, 'lowpass', 260, 0.72 * atten, 0.55);
      const tid2 = setTimeout(() => {
        if (this.ctx && !this.muted) this.playNoiseBurst(0.65, 'bandpass', 850, 0.30 * atten, 0.7);
      }, 65);
      this._trackedTimers?.add?.(tid2);
    };
    if (delayMs > 18) {
      const tid1 = setTimeout(fire, delayMs);
      this._trackedTimers?.add?.(tid1);
    } else {
      fire();
    }
  }

  playSmsPing() {
    if (!this.ctx || this.muted) return;
    this.playTone(880, 0.11, 'sine', 0.26);
    setTimeout(() => this.playTone(1174.66, 0.18, 'sine', 0.26), 90);
  }

  playCrash(intensity = 1) {
    if (!this.ctx || this.muted) return;
    const mag = Math.max(0.4, Math.min(2.0, intensity));
    // 1. Sub-bass impact thud (heavy chassis slam)
    this.playTone(125, 0.26, 'sine', Math.min(0.65, 0.42 * mag), 26);
    // 2. Mid-range metallic bumper/fender crunch
    this.playNoiseBurst(0.32, 'bandpass', 780, Math.min(0.68, 0.46 * mag), 0.75);
    this.playTone(280, 0.14, 'square', Math.min(0.32, 0.18 * mag), 95);
    // 3. Shattering glass tinkle for severe impacts
    if (mag >= 0.8) {
      setTimeout(() => this.playNoiseBurst(0.18, 'highpass', 3200, Math.min(0.38, 0.22 * mag)), 35);
      setTimeout(() => this.playTone(3650, 0.08, 'sine', 0.12, 2400), 65);
    }
  }

  playSplash() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastSplashTime < 650) return;
    this.lastSplashTime = now;
    this.playNoiseBurst(0.42, 'bandpass', 620, 0.44, 0.6);
    this.playTone(150, 0.18, 'sine', 0.28, 55);
  }

  playTippingBucketSplash() {
    if (!this.ctx || this.muted) return;
    this.playNoiseBurst(1.05, 'lowpass', 740, 0.54, 0.45);
    setTimeout(() => this.playNoiseBurst(0.75, 'bandpass', 1200, 0.36, 0.65), 80);
    this.playTone(115, 0.34, 'sine', 0.30, 42);
  }

  playWaterSlideWhoosh(speed = 10) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this._wpSlideAudioAt < 165) return;
    this._wpSlideAudioAt = now;
    const intensity = Math.min(1, Math.max(0.25, speed / 17));
    this.playNoiseBurst(0.22, 'bandpass', 780 + speed * 48, 0.22 * intensity, 0.8);
  }

  updateWaterParkAmbience(dt, edgeDist = 999, waveCycle = 0.5, rainDanceDist = 999) {
    this.updateWaterParkAudio(edgeDist, rainDanceDist);
    const gain = edgeDist >= 22 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 22), 1.35);
    this.waterParkAudioGain = gain;
    if (!this.ctx || this.muted || gain <= 0.02) return;
    this._wpSurfTimer += dt;
    if (this._wpSurfTimer >= 1.35) {
      this._wpSurfTimer = 0;
      const lvl = (0.08 + waveCycle * 0.10) * gain;
      this.playNoiseBurst(0.95, 'lowpass', 480 + waveCycle * 260, lvl, 0.4);
    }
  }

  playBumperBoing(impactSpd = 1.0) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - (this._lastBumperAt || 0) < 200) return;
    this._lastBumperAt = now;
    const mag = Math.min(1.4, Math.max(0.5, impactSpd));
    // Rubber bumper collision thump + arc-spark zap + classic Dodgem bounce tone
    this.playTone(115, 0.14, 'sine', 0.30 * mag, 48);
    this.playTone(210, 0.16, 'triangle', 0.24 * mag, 420);
    this.playNoiseBurst(0.11, 'bandpass', 2200, 0.26 * mag, 2.4);
  }

  playCoasterLiftClack(vol = 1.0) {
    if (!this.ctx || this.muted) return;
    this.playTone(760, 0.028, 'square', 0.14 * vol, 320);
    this.playTone(185, 0.055, 'triangle', 0.18 * vol, 95);
    this.playNoiseBurst(0.032, 'bandpass', 1450, 0.16 * vol, 2.8);
  }

  playCoasterBrakeRelease(vol = 0.85) {
    if (!this.ctx || this.muted) return;
    this.playNoiseBurst(0.42, 'bandpass', 2100, 0.22 * vol, 1.4);
    this.playTone(280, 0.09, 'triangle', 0.14 * vol, 140);
  }

  updateCoasterAudio(dt, { edgeDist = 999, isRiding = false, phase = 'idle', speed = 0, speedNorm = 0 } = {}) {
    if (!this.ctx || !this.coasterRoarGain || !this.coasterWindGain) return;
    const now = this.ctx.currentTime;
    const spatial = isRiding ? 1.0 : (edgeDist >= 75 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 75), 1.4) * 0.42);
    if (this.muted || spatial <= 0.02 || phase === 'idle') {
      this.coasterRoarGain.gain.setTargetAtTime(0, now, 0.09);
      this.coasterWindGain.gain.setTargetAtTime(0, now, 0.09);
      return;
    }

    if (phase === 'lift') {
      this.coasterRoarFilter.frequency.setTargetAtTime(160, now, 0.10);
      this.coasterRoarGain.gain.setTargetAtTime(0.06 * spatial, now, 0.10);
      this.coasterWindGain.gain.setTargetAtTime(0.015 * spatial, now, 0.10);
      this._coasterLiftTimer = (this._coasterLiftTimer || 0) + dt;
      if (this._coasterLiftTimer >= 0.23) {
        this._coasterLiftTimer = 0;
        this.playCoasterLiftClack(spatial);
      }
    } else if (phase === 'fast') {
      this.coasterRoarFilter.frequency.setTargetAtTime(190 + speedNorm * 520, now, 0.08);
      this.coasterRoarGain.gain.setTargetAtTime((0.10 + speedNorm * 0.26) * spatial, now, 0.08);
      this.coasterWindFilter.frequency.setTargetAtTime(480 + speedNorm * 1900, now, 0.08);
      this.coasterWindGain.gain.setTargetAtTime((0.04 + speedNorm * 0.25) * spatial, now, 0.08);
    } else {
      this.coasterRoarFilter.frequency.setTargetAtTime(210, now, 0.08);
      this.coasterRoarGain.gain.setTargetAtTime(0.07 * spatial, now, 0.08);
      this.coasterWindGain.gain.setTargetAtTime(0.02 * spatial, now, 0.08);
    }

    if (phase !== this._prevCoasterPhase) {
      if (phase === 'brake' || (this._prevCoasterPhase === 'brake' && phase === 'lift')) {
        this.playCoasterBrakeRelease(spatial);
      }
      this._prevCoasterPhase = phase;
    }
  }

  playDropTowerCue(stage, vol = 0.8) {
    if (!this.ctx || this.muted || vol <= 0.05) return;
    if (stage === 'lock') {
      // Top release latch clunk + high-altitude suspense warning tone + air-release hiss
      this.playTone(185, 0.14, 'square', 0.18 * vol, 110);
      this.playTone(880, 0.22, 'sine', 0.20 * vol);
      setTimeout(() => {
        this.playTone(1175, 0.28, 'sine', 0.22 * vol);
        this.playNoiseBurst(0.35, 'highpass', 1800, 0.12 * vol, 0.9);
      }, 240);
    } else if (stage === 'drop') {
      // Pneumatic release pop + roaring 112 km/h wind rush + copper eddy-current magnetic brake whine!
      this.playNoiseBurst(1.45, 'bandpass', 1100, 0.38 * vol, 0.65);
      this.playTone(480, 0.95, 'sawtooth', 0.15 * vol, 95);
      setTimeout(() => {
        this.playTone(320, 0.72, 'triangle', 0.22 * vol, 85);
        this.playNoiseBurst(0.45, 'lowpass', 520, 0.24 * vol, 0.85);
      }, 980);
    } else if (stage === 'climb') {
      this.playTone(118, 0.45, 'triangle', 0.12 * vol, 195);
      this.playTone(236, 0.22, 'sine', 0.05 * vol, 260);
    } else if (stage === 'latch') {
      this.playTone(145, 0.16, 'square', 0.14 * vol, 95);
    }
  }

  updateCarouselAudio(dt, distToCarousel = 999) {
    const gain = distToCarousel >= 38 ? 0 : Math.pow(Math.max(0, 1 - distToCarousel / 38), 1.35);
    if (!this.ctx || this.muted || gain <= 0.03) return;
    this._carouselTimer = (this._carouselTimer || 0) + dt;
    if (this._carouselTimer >= 0.44) {
      this._carouselTimer = 0;
      const waltz = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99, 659.25];
      this._carouselIdx = ((this._carouselIdx || 0) + 1) % waltz.length;
      const f = waltz[this._carouselIdx];
      this.playTone(f, 0.32, 'triangle', 0.055 * gain);
      this.playTone(f * 1.5, 0.22, 'sine', 0.025 * gain);
    }
  }

  updatePirateShipAndRangerAudio(dt, swingVelNorm = 0, edgeDist = 999) {
    const gain = edgeDist >= 52 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 52), 1.4);
    if (!this.ctx || this.muted || gain <= 0.04 || swingVelNorm < 0.78) return;
    const now = performance.now();
    if (now - (this._lastSwingWhooshAt || 0) < 1150) return;
    this._lastSwingWhooshAt = now;
    this.playNoiseBurst(0.55, 'bandpass', 480 + swingVelNorm * 320, 0.14 * gain, 0.65);
  }

  updateFerrisAudio(dt, heightNorm = 0, riding = false) {
    if (!this.ctx || this.muted || !riding) return;
    this._ferrisAudioTimer = (this._ferrisAudioTimer || 0) + dt;
    if (this._ferrisAudioTimer >= 0.95) {
      this._ferrisAudioTimer = 0;
      // Subtle high-altitude breeze as cabin rises 20m..40m + gentle hydraulic drive hum near bottom station
      if (heightNorm > 0.35) {
        this.playNoiseBurst(0.90, 'bandpass', 260 + heightNorm * 420, 0.045 * heightNorm, 0.65);
      } else {
        this.playTone(72, 0.45, 'triangle', 0.032, 74);
      }
    }
  }

  updateAmusementParkAmbience(dt, edgeDist = 999) {
    const gain = edgeDist >= 58 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 58), 1.35);
    this.amusementAudioGain = gain;
    if (!this.ctx || this.muted || gain <= 0.02) return;
    this._ampMelodyTimer = (this._ampMelodyTimer || 0) + dt;
    if (this._ampMelodyTimer >= 1.95) {
      this._ampMelodyTimer = 0;
      this.playNoiseBurst(0.85, 'bandpass', 520, 0.048 * gain, 0.7);
    }
  }

  playLandingThud(intensity = 1) {
    if (!this.ctx || this.muted) return;
    const mag = Math.max(0.4, Math.min(1.5, intensity));
    this.playTone(95, 0.16, 'sine', 0.34 * mag, 34);
    this.playNoiseBurst(0.14, 'lowpass', 380, 0.26 * mag, 0.8);
  }

  playScubaBubble() {
    if (!this.ctx || this.muted) return;
    const f = 260 + Math.random() * 240;
    this.playTone(f, 0.11, 'sine', 0.18, f * 2.1);
    setTimeout(() => this.playTone(f * 1.25, 0.09, 'sine', 0.14, f * 2.5), 70);
  }

  playPoliceDispatch() {
    if (!this.ctx || this.muted) return;
    // Realistic police dispatch radio chirp + alert
    this.playTone(1350, 0.06, 'sine', 0.28);
    setTimeout(() => this.playTone(1050, 0.08, 'square', 0.18), 75);
    setTimeout(() => this.playNoiseBurst(0.12, 'bandpass', 2200, 0.22, 2.5), 160);
  }

  playAlert() {
    if (!this.ctx || this.muted) return;
    this.playTone(620, 0.13, 'square', 0.25);
    setTimeout(() => this.playTone(460, 0.20, 'square', 0.25), 145);
  }

  playRomanceChime() {
    if (!this.ctx || this.muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
      setTimeout(() => this.playTone(note, 0.42, 'sine', 0.24), i * 115);
    });
  }

  _clearSpeechTimers() {
    if (this._speechFallbackTimer) {
      clearTimeout(this._speechFallbackTimer);
      this._speechFallbackTimer = null;
    }
    if (this._speakQueueTimer) {
      clearTimeout(this._speakQueueTimer);
      this._speakQueueTimer = null;
    }
    if (this._speechKeepAliveTimer) {
      clearInterval(this._speechKeepAliveTimer);
      this._speechKeepAliveTimer = null;
    }
  }

  speakPhrase(text, { rate = 0.96, pitch = 1.0, volume = 0.94, gender = null, mood = 'neutral', rig = null, isCharacter = false } = {}) {
    try {
      if (isCharacter && !this.characterVoiceEnabled) return false;
      this._clearSpeechTimers();
      if (this._activeSpeakRig && typeof this._activeSpeakRig.setSpeaking === 'function') {
        this._activeSpeakRig.setSpeaking(false);
      }
      this._activeSpeakRig = null;

      if (this.muted || typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        this.isSpeaking = false;
        this._duckSFX(false);
        return false;
      }

      const cleanText = this._formatNaturalSpeech(text);
      if (!cleanText) return false;
      this.lastSpokenPhrase = cleanText;

      const targetGender = gender || (pitch > 1.08 ? 'female' : 'male');
      const hasDevanagari = /[\u0900-\u097F]/.test(cleanText);
      const hasHinglish = /\b(namaste|beta|aao|haan|bolo|bhai|didi|papa|maa|ram|shri|chai|garam|kaise|kya|chalo|badhiya|mandir|ghar|theek|aapka|tum|hum)\b/i.test(cleanText);
      const voice = this._pickBestVoice(targetGender, hasDevanagari, hasHinglish);
      const u = new window.SpeechSynthesisUtterance(cleanText);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang || 'en-IN';
      } else {
        u.lang = 'en-IN';
      }

      // Smooth uninterrupted delivery with unmodified natural voice formants (no DSP pitch distortion!)
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const baseRate = mood === 'angry' ? 1.02 : mood === 'sad' ? 0.94 : 0.97;
      const finalRate = clamp(rate ? (rate + baseRate) * 0.5 : baseRate, 0.93, 1.02);
      const finalPitch = voice ? 1.0 : clamp(pitch, 0.96, 1.05);
      u.rate = finalRate;
      u.pitch = finalPitch;
      u.volume = Math.min(1, volume * this.volume);

      this.isSpeaking = true;
      this._activeSpeakRig = rig || null;
      if (rig && typeof rig.setSpeaking === 'function') rig.setSpeaking(true);

      let startedSpeech = false;
      const finish = () => {
        this._clearSpeechTimers();
        this.isSpeaking = false;
        this.speechEndTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        this._duckSFX(false);
        this.resumeIfNeeded();
        if (typeof window !== 'undefined' && window.__chandilActiveUtterance === u) {
          window.__chandilActiveUtterance = null;
        }
        if (this._activeSpeakRig && typeof this._activeSpeakRig.setSpeaking === 'function') {
          this._activeSpeakRig.setSpeaking(false);
        }
        this._activeSpeakRig = null;
      };

      u.onstart = () => {
        startedSpeech = true;
        this._duckSFX(true);
      };
      u.onend = finish;
      u.onerror = finish;
      if (typeof window !== 'undefined') {
        window.__chandilActiveUtterance = u; // Prevent Chromium GC mid-sentence cutoff!
      }

      const synth = window.speechSynthesis;
      const startUtterance = () => {
        try {
          if (synth.paused && typeof synth.resume === 'function') synth.resume();
          synth.speak(u);
          // If browser/preview drops TTS silently without firing onstart within 500ms, release speaking lock immediately!
          const estMs = Math.min(9500, Math.max(2000, cleanText.length * 76));
          this._speechFallbackTimer = setTimeout(finish, estMs);
          setTimeout(() => {
            if (!startedSpeech && !synth.speaking) finish();
          }, 600);
        } catch (_) {
          finish();
        }
      };

      // Chromium stalls/stutters if cancel() and speak() fire in the exact same tick!
      const wasBusy = !!(synth.speaking || synth.pending);
      if (wasBusy && typeof synth.cancel === 'function') {
        synth.cancel();
        this._speakQueueTimer = setTimeout(startUtterance, 55);
      } else {
        startUtterance();
      }
      return true;
    } catch (_) {
      this.isSpeaking = false;
      this._duckSFX(false);
      return false;
    }
  }

  playSchoolBell(doubleBell = false) {
    if (!this.ctx || this.muted) return;
    const strikeRing = (delayMs) => {
      setTimeout(() => {
        for (let k = 0; k < 6; k++) {
          setTimeout(() => {
            this.playTone(985, 0.11, 'triangle', 0.22);
            this.playTone(1480, 0.11, 'sine', 0.18);
            this.playTone(2210, 0.09, 'sine', 0.12);
          }, k * 70);
        }
      }, delayMs);
    };
    strikeRing(0);
    if (doubleBell) strikeRing(650);
  }

  playAssemblyCommand(kind, text = '') {
    if (!this.ctx || this.muted) return;
    if (kind === 'whistle') {
      this.playTone(2450, 0.18, 'sine', 0.28, 2650);
    } else if (kind === 'jai_crowd') {
      // Unanimous student playground cheer burst behind "Bharat Mata Ki, Jai!"
      this.playTone(190, 0.48, 'sawtooth', 0.28, 295);
      this.playTone(380, 0.48, 'triangle', 0.26, 520);
      this.playNoiseBurst(0.48, 'bandpass', 1150, 0.56, 1.4);
    } else if (text) {
      this.speakPhrase(text, { rate: 0.94, pitch: 1.05, volume: 0.96 });
      this.playTone(540, 0.09, 'sine', 0.16);
    }
  }

  playDoorKnock() {
    if (!this.ctx || this.muted) return;
    [0, 170, 340].forEach((ms) => {
      setTimeout(() => {
        this.playTone(135, 0.06, 'sine', 0.34, 65);
        this.playNoiseBurst(0.05, 'bandpass', 420, 0.24, 2.2);
      }, ms);
    });
  }

  warmUpVandeAudio() {}

  _ensureVandeAudio() {
    if (typeof Audio === 'undefined') return null;
    if (!this.vandeAudio) {
      this.vandeAudio = new Audio('./audio/vande_mataram.mp3');
      this.vandeAudio.preload = 'none';
      this.vandeAudio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(this.vandeAudio.duration) && this.vandeAudio.duration > 10) {
          this.vandeDuration = this.vandeAudio.duration;
        }
      });
      this.vandeAudio.addEventListener('ended', () => {
        this.vandePlaying = false;
        this.vandeEnded = true;
      });
    }
    return this.vandeAudio;
  }

  playVandeMataramVerse() {
    this.vandeEnded = false;
    this.vandePlaying = true;
    const audio = this._ensureVandeAudio();
    if (audio) {
      try {
        audio.muted = false;
        audio.pause();
        audio.currentTime = 0;
        audio.volume = this.muted ? 0 : Math.min(1, this.volume * this.vandeSpatialGain);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
      } catch (_) {}
    }
  }

  updateVandeSpatialAudio(edgeDist = 0, active = true) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this._lastVandeAudioMs || 0) < 100) return;
    this._lastVandeAudioMs = now;
    // Audible strictly inside & right at College boundary (0m -> 1.0, fades out completely by 22m!)
    const gain = !active || edgeDist >= 22 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 22), 1.4);
    this.vandeSpatialGain = gain;
    if (!this.vandeAudio) return;
    if (this.muted || this.musicMuted || gain <= 0.005 || !active) {
      this.vandeAudio.volume = 0;
      if (this.vandePlaying && !this.vandeAudio.paused) {
        try { this.vandeAudio.pause(); } catch (_) {}
      }
    } else {
      const targetVol = Math.min(1, this.musicVolume * gain);
      if (Math.abs((this.vandeAudio.volume ?? 0) - targetVol) > 0.01) this.vandeAudio.volume = targetVol;
      if (this.vandePlaying && !this.vandeEnded) {
        this._tryPlayAudioThrottled(this.vandeAudio, 'vande');
      }
    }
  }

  stopVandeMataram() {
    this.vandePlaying = false;
    this.vandeEnded = false;
    this.vandeSpatialGain = 0;
    if (this.vandeAudio) {
      try {
        this.vandeAudio.pause();
        this.vandeAudio.currentTime = 0;
        this.vandeAudio.volume = 0;
      } catch (_) {}
    }
  }

  _ensureRamBhajanAudio() {
    if (typeof Audio === 'undefined') return null;
    if (!this.ramBhajanAudio) {
      this.ramBhajanAudio = new Audio('./audio/ram_bhajan.mp3');
      this.ramBhajanAudio.preload = 'none';
      this.ramBhajanAudio.loop = true;
    }
    return this.ramBhajanAudio;
  }

  warmUpRamBhajanAudio() {}

  updateRamBhajanSpatialAudio(edgeDist = 999) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this._lastRamAudioMs || 0) < 100) return;
    this._lastRamAudioMs = now;
    // Strictly audible ONLY inside Ayodhya Shri Ram Mandir & within 32m perimeter! Completely silent elsewhere on the map!
    const gain = edgeDist >= 32 ? 0 : Math.pow(Math.max(0, 1 - edgeDist / 32), 1.45);
    this.ramBhajanSpatialGain = gain;
    if (this.muted || this.musicMuted || gain <= 0.005) {
      this.ramBhajanPlaying = false;
      if (this.ramBhajanAudio) {
        this.ramBhajanAudio.volume = 0;
        if (!this.ramBhajanAudio.paused) {
          try { this.ramBhajanAudio.pause(); } catch (_) {}
        }
      }
      return;
    }
    const audio = this._ensureRamBhajanAudio();
    this.ramBhajanPlaying = true;
    if (!audio) return;
    const targetVol = Math.min(1, this.musicVolume * gain);
    if (Math.abs((audio.volume ?? 0) - targetVol) > 0.01) audio.volume = targetVol;
    if (audio.paused) {
      audio.muted = false;
      this._tryPlayAudioThrottled(audio, 'ram');
    }
  }

  stopRamBhajanAudio() {
    this.ramBhajanPlaying = false;
    this.ramBhajanSpatialGain = 0;
    if (this.ramBhajanAudio) {
      try {
        this.ramBhajanAudio.pause();
        this.ramBhajanAudio.currentTime = 0;
        this.ramBhajanAudio.volume = 0;
      } catch (_) {}
    }
  }

  playTeacherTeaching(subject, lectureLine, rig = null) {
    if (!this.ctx || this.muted) return;
    // Soft chalk writing taps on board + smooth teacher explanation
    for (let i = 0; i < 3; i++) {
      setTimeout(() => this.playNoiseBurst(0.04, 'bandpass', 2600, 0.14, 3.2), i * 160);
    }
    const fem = /Mrs\.|Miss\s|Shukla|Mahato|Sen|Verma/i.test(lectureLine || '');
    const spoke = this.speakPhrase(lectureLine || `${subject} class in session`, { rate: 0.96, gender: fem ? 'female' : 'male', mood: 'neutral', volume: 0.80, rig, isCharacter: true });
    if (!spoke) {
      this.playTone(230, 0.14, 'triangle', 0.14, 290);
      setTimeout(() => this.playTone(270, 0.14, 'triangle', 0.12, 220), 180);
    }
  }

  playCanteenEat() {
    if (!this.ctx || this.muted) return;
    this.playTone(880, 0.08, 'sine', 0.22);
    setTimeout(() => this.playNoiseBurst(0.12, 'bandpass', 1400, 0.22, 1.8), 110);
    setTimeout(() => this.playTone(1174, 0.14, 'sine', 0.24), 240);
  }

  playTrainHorn(attenuation = 1.0, chordVariant = 0) {
    if (!this.ctx || this.muted || attenuation <= 0.03) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTrainHornTime < 1400) return;
    this.lastTrainHornTime = nowMs;
    const v = Math.min(0.46, 0.36 * attenuation);

    // Authentic Indian Railways WDP-4 / WAP-7 Pressurized Multi-Chime Air Horn
    // Uses warm brass throat filter + air valve whoosh + subtle upward scoop & sub pipe resonance
    const chords = [
      [155.56, 311.13, 392.00, 493.88], // Deep soulful WDP-4 / WAP-7 chord
      [146.83, 293.66, 369.99, 440.00], // Heavy WAG / Express chord
      [164.81, 329.63, 415.30, 523.25], // MEMU / Shatabdi high chord
    ];
    const notes = chords[chordVariant % chords.length];

    const blast = (delayMs, durSec) => {
      setTimeout(() => {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime;
        // Compressed air valve puff on horn opening
        this.playNoiseBurst(0.16, 'bandpass', 1450, v * 0.24, 1.4);

        const throat = this.ctx.createBiquadFilter();
        throat.type = 'lowpass';
        throat.frequency.setValueAtTime(1080, t);
        throat.Q.value = 1.15;

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.001, t);
        env.gain.exponentialRampToValueAtTime(v, t + 0.045);
        env.gain.setValueAtTime(v * 0.92, t + Math.max(0.06, durSec - 0.14));
        env.gain.exponentialRampToValueAtTime(0.0008, t + durSec);

        throat.connect(env);
        env.connect(this.sfxBus);

        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const mix = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : idx === 1 ? 'sawtooth' : 'sawtooth';
          const startF = freq * 0.955;
          osc.frequency.setValueAtTime(startF, t);
          osc.frequency.exponentialRampToValueAtTime(freq, t + 0.048);
          // Natural slight pitch settle at horn release
          osc.frequency.setValueAtTime(freq, t + Math.max(0.06, durSec - 0.12));
          osc.frequency.exponentialRampToValueAtTime(freq * 0.982, t + durSec);
          mix.gain.value = idx === 0 ? 0.36 : idx === 1 ? 0.42 : idx === 2 ? 0.32 : 0.24;
          osc.connect(mix);
          mix.connect(throat);
          osc.start(t);
          osc.stop(t + durSec + 0.04);
        });
      }, delayMs);
    };

    blast(0, 0.64);
    blast(860, 1.25);
  }

  playTurboPop() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (this._lastTurboPop && now - this._lastTurboPop < 280) return;
    this._lastTurboPop = now;
    this.playNoiseBurst(0.11, 'bandpass', 420, 0.20, 1.1);
    this.playTone(95, 0.09, 'triangle', 0.16, 48);
  }

  playAirBrakeRelease(attenuation = 1.0) {
    if (!this.ctx || this.muted || attenuation <= 0.04) return;
    const v = Math.min(0.28, 0.22 * attenuation);
    // Iconic Indian Railways platform stop pneumatic air-valve discharge ("Pshhhhhh... Clack!")
    this.playNoiseBurst(0.95, 'highpass', 1800, v, 0.7);
    setTimeout(() => {
      if (!this.ctx || this.muted) return;
      this.playTone(145, 0.07, 'square', v * 0.4, 92);
    }, 140);
  }

  playTrainBrakes(attenuation = 1.0) {
    if (!this.ctx || this.muted || attenuation <= 0.05) return;
    const vol = Math.min(0.30, 0.24 * attenuation);
    // Air-brake pneumatic release hiss + steel wheel flange squeal
    this.playNoiseBurst(0.85, 'bandpass', 2350, vol, 1.35);
    this.playTone(2780, 0.52, 'sawtooth', vol * 0.22, 2410);
  }

  playCrossingBell(attenuation = 1.0) {
    if (!this.ctx || this.muted || attenuation <= 0.04) return;
    const v = Math.min(0.26, 0.22 * attenuation);
    // Metallic Fatak warning bell ("Ting-Ting")
    this.playTone(1480, 0.14, 'triangle', v);
    this.playTone(2240, 0.12, 'sine', v * 0.55);
    setTimeout(() => {
      if (!this.ctx || this.muted) return;
      this.playTone(1520, 0.16, 'triangle', v * 0.85);
    }, 180);
  }

  playPlatformBell(attenuation = 1.0) {
    if (!this.ctx || this.muted || attenuation <= 0.04) return;
    const v = Math.min(0.24, 0.20 * attenuation);
    // Authentic brass Railway Platform gong bell ("Tunn... Tunn!")
    const ring = (delay) => {
      setTimeout(() => {
        if (!this.ctx || this.muted) return;
        this.playTone(680, 0.55, 'sine', v);
        this.playTone(1024, 0.42, 'triangle', v * 0.45);
        this.playTone(1360, 0.35, 'sine', v * 0.3);
      }, delay);
    };
    ring(0);
    ring(360);
  }

  updatePlatformAudio(dt, distToNearestPlatform, trainState = 'cruising', stationName = '') {
    if (!this.ctx || !this.platformGain || this.muted) return;
    const now = this.ctx.currentTime;
    const PLATFORM_RADIUS = 42;
    if (distToNearestPlatform > PLATFORM_RADIUS) {
      this.platformGain.gain.setTargetAtTime(0, now, 0.12);
      this.platformEventTimer = 2.0;
      return;
    }

    const att = Math.pow(Math.max(0, 1 - distToNearestPlatform / PLATFORM_RADIUS), 1.4);
    this.platformGain.gain.setTargetAtTime(0.072 * att, now, 0.18);

    this.platformEventTimer -= dt;
    if (this.platformEventTimer <= 0 && !this.isSpeaking && !this._paSpeechTimer) {
      this.platformEventTimer = 11.5 + Math.random() * 4.5;
      this.platformEventIndex++;
      this.playPlatformBell(att);
    }
  }

  playRailwayAnnouncement(text, { urgent = false, volumeScale = 1.0 } = {}) {
    if (!text) return false;
    const nowMs = Date.now();
    if (!urgent && text === this.lastAnnouncementText && nowMs - this.lastPAAnnouncementTime < 4500) {
      return false;
    }
    this.lastAnnouncementText = text;
    this.lastPAAnnouncementTime = nowMs;
    if (this.muted) return false;
    const chimeGain = Math.max(0.08, Math.min(0.28, 0.24 * volumeScale));
    if (this.ctx) {
      // Iconic Indian Railways 4-note PA Station Chime ("Ding-Dong-Ding-Dong")
      const notes = [523.25, 659.25, 783.99, 659.25];
      notes.forEach((n, idx) => {
        setTimeout(() => {
          if (!this.ctx || this.muted) return;
          this.playTone(n, 0.36, 'sine', chimeGain);
          this.playTone(n * 2, 0.24, 'triangle', chimeGain * 0.34);
        }, idx * 230);
      });
    }
    if (this._paSpeechTimer) clearTimeout(this._paSpeechTimer);
    this._paSpeechTimer = setTimeout(() => {
      this._paSpeechTimer = null;
      this.speakPhrase(text, {
        gender: 'female',
        rate: urgent ? 1.02 : 0.96,
        pitch: 1.04,
        volume: Math.max(0.35, Math.min(0.96, 0.94 * volumeScale)),
      });
    }, 1020);
    return true;
  }

  playRailClack(attenuation = 1.0, onTrain = false) {
    if (!this.ctx || this.muted || attenuation <= 0.03) return;
    const vol = Math.min(0.30, (onTrain ? 0.25 : 0.20) * attenuation);
    const thump = onTrain ? 68 : 96;
    // Authentic 4-axle Indian Railways "dug-dug... dug-dug" bogie cadence over rail joints
    const hits = [0, 95, 310, 405];
    hits.forEach((ms, idx) => {
      const f = idx % 2 === 0 ? thump : thump * 0.94;
      if (ms === 0) {
        this.playTone(f, 0.06, 'triangle', vol, 42);
        this.playNoiseBurst(0.04, 'bandpass', onTrain ? 480 : 640, vol * 0.68, 1.5);
      } else {
        setTimeout(() => {
          if (!this.ctx || this.muted) return;
          this.playTone(f, 0.055, 'triangle', vol * (idx >= 2 ? 0.88 : 0.96), 40);
          this.playNoiseBurst(0.038, 'bandpass', onTrain ? 460 : 600, vol * 0.62, 1.5);
        }, ms);
      }
    });
  }

  updateTrainAudio(dt, speedAbs, distToPlayer, { braking = false, onTrain = false } = {}) {
    if (!this.ctx || !this.trainGain || this.muted) return;
    const now = this.ctx.currentTime;
    const baseAtt = Math.pow(Math.max(0, 1 - distToPlayer / 115), 1.3);
    const att = onTrain ? Math.max(0.75, baseAtt) : baseAtt;
    if (att <= 0.02) {
      this.trainGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.trainTurboGain) this.trainTurboGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.trainRumbleGain) this.trainRumbleGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const spdNorm = Math.min(1.0, speedAbs / 24);
    const isStopped = speedAbs < 0.4;
    const freq = 42 + spdNorm * 46;
    this.trainHumOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.trainHarmOsc.frequency.setTargetAtTime(freq * 2.02, now, 0.08);
    if (this.trainChugLfo) this.trainChugLfo.frequency.setTargetAtTime(isStopped ? 2.5 : 4.5 + spdNorm * 9.5, now, 0.12);
    if (this.trainFilter) {
      this.trainFilter.frequency.setTargetAtTime(onTrain ? 210 + spdNorm * 80 : 270 + spdNorm * 150, now, 0.1);
    }
    const humBase = isStopped ? 0.022 : 0.055;
    this.trainGain.gain.setTargetAtTime((humBase + spdNorm * (onTrain ? 0.16 : 0.22)) * att, now, 0.1);
    if (this.trainTurboOsc && this.trainTurboGain) {
      this.trainTurboOsc.frequency.setTargetAtTime(590 + spdNorm * 410, now, 0.1);
      this.trainTurboGain.gain.setTargetAtTime(isStopped ? 0 : spdNorm * 0.042 * att, now, 0.12);
    }
    if (this.trainRumbleFilter && this.trainRumbleGain) {
      this.trainRumbleFilter.frequency.setTargetAtTime(onTrain ? 190 + spdNorm * 180 : 240 + spdNorm * 220, now, 0.12);
      this.trainRumbleGain.gain.setTargetAtTime(isStopped ? 0 : (0.02 + spdNorm * (onTrain ? 0.18 : 0.24)) * att, now, 0.12);
    }

    if (speedAbs > 1.8) {
      this.railClackTimer += speedAbs * dt;
      if (this.railClackTimer >= 11.8) {
        this.railClackTimer = 0;
        this.playRailClack(att, onTrain);
      }
    }
    if (braking && speedAbs > 1.5) {
      this.trainBrakeSquealTimer -= dt;
      if (this.trainBrakeSquealTimer <= 0) {
        this.trainBrakeSquealTimer = 1.9;
        this.playTrainBrakes(att * 0.75);
      }
    } else {
      this.trainBrakeSquealTimer = 0.4;
    }
  }

  playAirportAnnouncement(text, { urgent = false, volumeScale = 1.0 } = {}) {
    if (!text) return false;
    const nowMs = Date.now();
    if (!urgent && text === this.lastAnnouncementText && nowMs - this.lastPAAnnouncementTime < 4500) {
      return false;
    }
    this.lastAnnouncementText = text;
    this.lastPAAnnouncementTime = nowMs;
    if (this.muted) return false;
    const chimeGain = Math.max(0.08, Math.min(0.26, 0.22 * volumeScale));
    if (this.ctx) {
      const notes = [587.33, 739.99, 880.0];
      notes.forEach((n, idx) => {
        setTimeout(() => {
          if (!this.ctx || this.muted) return;
          this.playTone(n, 0.34, 'sine', chimeGain);
          this.playTone(n * 2, 0.2, 'triangle', chimeGain * 0.28);
        }, idx * 240);
      });
    }
    if (this._paSpeechTimer) clearTimeout(this._paSpeechTimer);
    this._paSpeechTimer = setTimeout(() => {
      this._paSpeechTimer = null;
      this.speakPhrase(text, {
        gender: 'female',
        rate: urgent ? 1.0 : 0.95,
        pitch: 1.04,
        volume: Math.max(0.35, Math.min(0.92, 0.90 * volumeScale)),
      });
    }, 900);
    return true;
  }

  updateAirTrafficAudio(distToJet, jetSpeed, jetPhase, distToPatrolHeli) {
    if (!this.ctx || !this.jetRoarGain || this.muted) return;
    const now = this.ctx.currentTime;
    const jetAtt = Math.pow(Math.max(0, 1 - distToJet / 280), 1.45);
    const activeJet = jetPhase !== 'parked';
    const spdNorm = Math.min(1.0, jetSpeed / 65);
    if (jetAtt > 0.02) {
      const powerBoost = jetPhase === 'takeoff_roll' || jetPhase === 'climb' ? 1.25 : 0.85;
      this.jetRoarFilter.frequency.setTargetAtTime((activeJet ? 280 + spdNorm * 650 : 160), now, 0.14);
      this.jetRoarGain.gain.setTargetAtTime((activeJet ? 0.05 + spdNorm * 0.24 * powerBoost : 0.014) * jetAtt, now, 0.14);
      this.jetSpoolOsc.frequency.setTargetAtTime(620 + spdNorm * 540, now, 0.12);
      this.jetSpoolGain.gain.setTargetAtTime((activeJet ? 0.018 + spdNorm * 0.032 : 0.008) * jetAtt, now, 0.14);
    } else {
      this.jetRoarGain.gain.setTargetAtTime(0, now, 0.15);
      this.jetSpoolGain.gain.setTargetAtTime(0, now, 0.15);
    }

    const heliAtt = Math.pow(Math.max(0, 1 - distToPatrolHeli / 195), 1.4);
    if (this.ambHeliGain && this.ambHeliLfoDepth) {
      if (heliAtt > 0.02) {
        this.ambHeliGain.gain.setTargetAtTime(0.14 * heliAtt, now, 0.12);
        this.ambHeliLfoDepth.gain.setTargetAtTime(0.11 * heliAtt, now, 0.12);
      } else {
        this.ambHeliGain.gain.setTargetAtTime(0, now, 0.15);
        this.ambHeliLfoDepth.gain.setTargetAtTime(0, now, 0.15);
      }
    }
  }

  getDebugState() {
    if (!this.ctx) return { initialized: false, muted: this.muted, lastAnnouncementText: this.lastAnnouncementText };
    return {
      initialized: true,
      state: this.ctx.state,
      muted: this.muted,
      musicMuted: this.musicMuted,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
      volume: this.volume,
      activeVehicleType: this.activeVehicleType,
      engineGain: Number(this.engGain.gain.value.toFixed(3)),
      engineFreq: Number(this.engMainOsc.frequency.value.toFixed(1)),
      rotorGain: Number(this.rotorBusGain.gain.value.toFixed(3)),
      windGain: Number(this.windGain.gain.value.toFixed(3)),
      screechGain: Number(this.screechGain.gain.value.toFixed(3)),
      sirenGain: Number(this.sirenGain.gain.value.toFixed(3)),
      trainGain: Number(this.trainGain.gain.value.toFixed(3)),
      jetGain: Number((this.jetRoarGain?.gain.value ?? 0).toFixed(3)),
      platformGain: Number((this.platformGain?.gain.value ?? 0).toFixed(3)),
      coasterRoarGain: Number((this.coasterRoarGain?.gain.value ?? 0).toFixed(3)),
      amusementAudioGain: Number((this.amusementAudioGain ?? 0).toFixed(3)),
      sfxBusGain: Number(this.sfxBus.gain.value.toFixed(3)),
      masterGain: Number(this.master.gain.value.toFixed(3)),
      lastAnnouncementText: this.lastAnnouncementText,
      lastSpokenPhrase: this.lastSpokenPhrase || '',
      vandePlaying: this.vandePlaying,
      vandeEnded: this.vandeEnded,
      vandeSpatialGain: Number((this.vandeSpatialGain ?? 0).toFixed(3)),
      ramBhajanPlaying: this.ramBhajanPlaying,
      ramBhajanSpatialGain: Number((this.ramBhajanSpatialGain ?? 0).toFixed(3)),
      clubPlaying: this.clubPlaying,
      clubAudioGain: Number((this.clubAudioGain ?? 0).toFixed(3)),
      djTrackIndex: this.djTrackIndex,
      djTrackNumber: (DJ_PLAYLIST[this.djTrackIndex]?.number ?? 1),
      djTrackTitle: DJ_PLAYLIST[this.djTrackIndex]?.title || '',
      djTrackCount: DJ_PLAYLIST.length,
      wpPlaying: this.wpPlaying,
      wpMusicGain: Number((this.wpMusicGain ?? 0).toFixed(3)),
      wpTrackIndex: this.wpTrackIndex,
      wpTrackNumber: (WATER_PARK_PLAYLIST[this.wpTrackIndex]?.number ?? 1),
      wpTrackTitle: WATER_PARK_PLAYLIST[this.wpTrackIndex]?.title || '',
      wpTrackCount: WATER_PARK_PLAYLIST.length,
    };
  }
}
