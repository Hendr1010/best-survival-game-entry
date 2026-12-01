// SENJA TERAKHIR — Last Ember: procedural WebAudio sounds.
// One job: tiny synthesized blips (chop, pickup, bite, fire, win).
// No audio files, no network. Silent until the first user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let fireTimer = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  function noise(dur, gain, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass || 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.06, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(ac.destination);
    src.start(t0);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    chop() { noise(0.09, 0.12, 900); tone(140, 0.08, 'triangle', 0.06, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.07, 990); },
    bite() { tone(180, 0.18, 'sawtooth', 0.1, 60); noise(0.12, 0.08, 500); },
    build() { tone(220, 0.12, 'triangle', 0.08, 330); tone(330, 0.14, 'triangle', 0.06, 440); },
    cook() { noise(0.2, 0.05, 2400); tone(520, 0.12, 'sine', 0.05, 780); },
    eat() { tone(440, 0.08, 'sine', 0.06, 550); },
    wolf() { tone(220, 0.4, 'sawtooth', 0.05, 110); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.08), i * 130)); },
    lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 160)); },
    startFireLoop() {
      if (fireTimer || muted) return;
      fireTimer = setInterval(() => noise(0.3, 0.015, 800), 700);
    },
    stopFireLoop() {
      if (fireTimer) { clearInterval(fireTimer); fireTimer = null; }
    },
  };
}
