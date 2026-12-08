export type FootstepMaterial = 'grass' | 'stone' | 'wood' | 'sand' | 'snow';

export interface AudioController {
  click: () => void;
  step: (material?: FootstepMaterial) => void;
  mine: () => void;
  chop: () => void;
  fish: () => void;
  cook: () => void;
  fire: () => void;
  craft: () => void;
  hit: (heavy?: boolean) => void;
  bow: () => void;
  spell: () => void;
  eat: () => void;
  coin: () => void;
  levelUp: (level?: number) => void;
  rare: () => void;
  hazard: () => void;
  setHubAmbiance: (inSafeHub: boolean) => void;
  unlockFromGesture: () => void;
  dispose: () => void;
}

export function createAudioFX(isMuted: () => boolean): AudioController {
  let ctx: AudioContext | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let unlocked = false;
  let inHub = false;
  let hubLoopId: number | null = null;
  let hubNoteIdx = 0;
  const timers = new Set<number>();

  // Gentle medieval D-Dorian / Haven harp motif (Hz)
  const HUB_MELODY = [
    293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63,
    293.66, 440.0, 587.33, 523.25, 440.0, 349.23, 392.0, 329.63,
  ];

  function ensure(): AudioContext | null {
    const Win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    if (!ctx && (Win.AudioContext || Win.webkitAudioContext)) {
      const Ctor = Win.AudioContext || Win.webkitAudioContext;
      if (Ctor) ctx = new Ctor();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getNoiseBuffer(c: AudioContext): AudioBuffer {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * 0.4);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuf = buf;
    return buf;
  }

  function tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08,
    slideTo?: number,
  ) {
    if (isMuted()) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function noiseBurst(
    dur: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    vol: number,
  ) {
    if (isMuted()) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + dur);
  }

  function schedule(fn: () => void, delayMs: number) {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, delayMs);
    timers.add(id);
  }

  function startHubLoopIfReady() {
    if (hubLoopId !== null || !inHub || !unlocked) return;
    hubLoopId = window.setInterval(() => {
      if (!inHub || isMuted() || !ctx || ctx.state !== 'running') return;
      const freq = HUB_MELODY[hubNoteIdx % HUB_MELODY.length];
      hubNoteIdx = (hubNoteIdx + 1) % HUB_MELODY.length;
      // Soft plucked harp voice + warm octave pad every 4th note
      tone(freq, 0.72, 'sine', 0.016, freq * 0.996);
      if (hubNoteIdx % 4 === 1) {
        tone(freq * 0.5, 1.35, 'triangle', 0.012);
      }
    }, 920);
  }

  function stopHubLoop() {
    if (hubLoopId !== null) {
      window.clearInterval(hubLoopId);
      hubLoopId = null;
    }
  }

  return {
    unlockFromGesture: () => {
      unlocked = true;
      ensure();
      startHubLoopIfReady();
    },
    setHubAmbiance: (inSafeHub: boolean) => {
      inHub = inSafeHub;
      if (inHub) startHubLoopIfReady();
      else stopHubLoop();
    },
    click: () => tone(520, 0.04, 'square', 0.03, 420),
    step: (material: FootstepMaterial = 'grass') => {
      if (material === 'stone') {
        tone(260 + Math.random() * 40, 0.035, 'triangle', 0.024, 150);
        noiseBurst(0.03, 'highpass', 1800, 1.2, 0.018);
      } else if (material === 'wood') {
        tone(175 + Math.random() * 25, 0.045, 'triangle', 0.03, 95);
        noiseBurst(0.035, 'bandpass', 720, 2.2, 0.016);
      } else if (material === 'sand') {
        noiseBurst(0.06, 'bandpass', 1100 + Math.random() * 250, 0.9, 0.024);
      } else if (material === 'snow') {
        noiseBurst(0.065, 'highpass', 2400, 0.7, 0.022);
        tone(110 + Math.random() * 20, 0.04, 'sine', 0.016, 75);
      } else {
        // Soft meadow grass step
        noiseBurst(0.045, 'bandpass', 850 + Math.random() * 180, 1.1, 0.018);
        tone(125 + Math.random() * 18, 0.035, 'triangle', 0.016, 82);
      }
    },
    mine: () => {
      // Crisp metallic pickaxe clink on stone
      const base = 1040 + Math.random() * 180;
      tone(base, 0.09, 'triangle', 0.055, base * 0.78);
      schedule(() => tone(base * 1.48, 0.06, 'sine', 0.032), 18);
      noiseBurst(0.045, 'highpass', 2600, 1.5, 0.028);
    },
    chop: () => {
      // Resonant wooden axe thud
      tone(195 + Math.random() * 30, 0.095, 'sawtooth', 0.055, 88);
      noiseBurst(0.055, 'bandpass', 520, 1.6, 0.038);
    },
    fish: () => {
      // Water splash & bobber plunk
      tone(360, 0.14, 'sine', 0.045, 620);
      noiseBurst(0.11, 'bandpass', 1450, 1.1, 0.026);
    },
    cook: () => {
      // Warm sizzling hearth/pan crackle
      noiseBurst(0.24, 'highpass', 3200, 0.9, 0.032);
      schedule(() => noiseBurst(0.16, 'bandpass', 4200, 1.4, 0.024), 110);
      tone(310, 0.06, 'sine', 0.02, 390);
    },
    fire: () => {
      // Spark strike & kindling catch
      noiseBurst(0.14, 'highpass', 2800, 1.0, 0.036);
      tone(420, 0.08, 'sawtooth', 0.035, 190);
      schedule(() => noiseBurst(0.22, 'bandpass', 1200, 0.8, 0.028), 90);
    },
    craft: () => {
      tone(440, 0.07, 'triangle', 0.06, 560);
      schedule(() => tone(660, 0.08, 'triangle', 0.05), 55);
    },
    hit: (heavy = false) =>
      tone(heavy ? 180 : 280, heavy ? 0.14 : 0.08, 'sawtooth', heavy ? 0.1 : 0.06, 70),
    bow: () => tone(420, 0.1, 'triangle', 0.06, 190),
    spell: () => tone(540, 0.16, 'sine', 0.06, 860),
    eat: () => tone(310, 0.08, 'sine', 0.05, 480),
    coin: () => {
      tone(1174.66, 0.07, 'sine', 0.045);
      schedule(() => tone(1567.98, 0.12, 'sine', 0.05), 55);
    },
    levelUp: (level = 2) => {
      // Distinct classic RPG fanfares by milestone group
      if (level >= 50 && (level % 25 === 0 || level >= 99)) {
        // Grand mastery brass/harp fanfare
        const notes = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        notes.forEach((f, i) => {
          schedule(() => {
            tone(f, i === notes.length - 1 ? 0.65 : 0.22, 'triangle', 0.085);
            tone(f * 0.5, i === notes.length - 1 ? 0.65 : 0.2, 'sine', 0.05);
          }, i * 85);
        });
      } else if (level % 10 === 0 || level === 5) {
        // Milestone fanfare (Lv.5, 10, 20, 30, 40...)
        const notes = [440.0, 554.37, 659.25, 880.0, 1108.73, 1318.51];
        notes.forEach((f, i) => {
          schedule(() => {
            tone(f, i === notes.length - 1 ? 0.48 : 0.2, 'triangle', 0.08);
          }, i * 78);
        });
      } else {
        // Classic crisp level-up chime
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          schedule(() => tone(f, i === 3 ? 0.36 : 0.2, 'triangle', 0.075), i * 80),
        );
      }
    },
    rare: () => {
      [587.33, 739.99, 880, 1174.66].forEach((f, i) =>
        schedule(() => tone(f, 0.28, 'sine', 0.09), i * 95),
      );
    },
    hazard: () => tone(115, 0.28, 'sawtooth', 0.1, 52),
    dispose: () => {
      stopHubLoop();
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
