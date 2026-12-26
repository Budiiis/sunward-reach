// Procedural WebAudio synthesizer: wind & coastal ambience, footsteps, vehicle hum, chimes, and discovery fanfares.

export function createAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.28;
      master.connect(ctx.destination);
      setupAmbience();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setupAmbience() {
    if (!ctx || !master) return;
    // Soft filtered pink-ish breeze noise
    const bufSize = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.8;

    windGain = ctx.createGain();
    windGain.gain.value = 0.09;

    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    noise.start();

    // Subtle vehicle cruise hum
    humOsc = ctx.createOscillator();
    humOsc.type = 'triangle';
    humOsc.frequency.value = 72;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    humOsc.connect(humGain);
    humGain.connect(master);
    humOsc.start();
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.2, delay = 0) {
    const ac = ensure();
    if (!ac || !master) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master && ctx) {
        master.gain.setTargetAtTime(muted ? 0 : 0.28, ctx.currentTime, 0.04);
      }
      return muted;
    },
    playStep(surface) {
      const f = surface === 'stone' ? 190 : surface === 'water' ? 320 : 130;
      tone(f + Math.random() * 25, 0.055, surface === 'water' ? 'sine' : 'triangle', 0.07);
    },
    playPickup(kind) {
      if (kind === 'shard' || kind === 'relic') {
        tone(587.3, 0.16, 'sine', 0.16, 0);
        tone(880, 0.22, 'triangle', 0.16, 0.07);
        tone(1174.6, 0.28, 'sine', 0.14, 0.14);
      } else if (kind === 'herb') {
        tone(440, 0.14, 'sine', 0.14, 0);
        tone(659.2, 0.2, 'sine', 0.14, 0.06);
      } else {
        tone(784, 0.11, 'triangle', 0.15, 0);
        tone(1046.5, 0.16, 'triangle', 0.14, 0.05);
      }
    },
    playDiscovery() {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => tone(n, 0.36, 'triangle', 0.18, i * 0.09));
    },
    playQuestComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, 0.45, 'sine', 0.2, i * 0.11));
    },
    playHeal() {
      tone(523.25, 0.2, 'sine', 0.15, 0);
      tone(659.25, 0.26, 'sine', 0.15, 0.08);
    },
    playUi(high = true) {
      tone(high ? 520 : 380, 0.08, 'triangle', 0.11);
    },
    setVehicleHum(type, intensity) {
      if (!ctx || !humGain || !humOsc || muted) return;
      const now = ctx.currentTime;
      if (!type || intensity <= 0.02) {
        humGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }
      humOsc.frequency.setTargetAtTime(type === 'boat' ? 58 + intensity * 26 : 82 + intensity * 65, now, 0.08);
      humGain.gain.setTargetAtTime(0.05 * intensity, now, 0.08);
    },
  };
}
