// All sound is synthesised with WebAudio: no audio files, nothing loaded over the network.
// The context is created lazily on the first user gesture, so a screenshot run stays silent.

let ctx = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain, filterFreq, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export function createAudio() {
  return {
    /** Unlock the context from a user gesture. */
    unlock() {
      const ac = audio();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    /** Short thump when the ball is kicked. */
    kick(power = 0.5) {
      tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.2);
      noise(0.06, 0.12, 900);
    },
    /** Referee whistle: one blast, or two for full time. */
    whistle(double = false) {
      tone(2350, 0.28, 'square', 0.06);
      tone(2470, 0.28, 'square', 0.05);
      if (double) {
        tone(2350, 0.3, 'square', 0.06, 0.4);
        tone(2470, 0.3, 'square', 0.05, 0.4);
      }
    },
    /** Crowd roar on a goal: filtered noise swell plus a rising chirp. */
    cheer() {
      noise(1.4, 0.22, 1100);
      noise(1.0, 0.12, 2400, 0.1);
      tone(660, 0.5, 'sine', 0.05, 0.05);
      tone(880, 0.6, 'sine', 0.05, 0.15);
    },
    /** Soft click on a pass. */
    pass() {
      tone(520, 0.05, 'sine', 0.08);
    },
  };
}
