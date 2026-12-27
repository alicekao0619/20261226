/* sfx.js：用程式合成的音效，不需要音檔。想換成自己的音檔，可以改用 p5.sound 的 loadSound()。 */
const Sfx = (() => {
  let ac = null, muted = false;
  function ctx() { if (!ac) { try { ac = typeof getAudioContext === 'function' ? getAudioContext() : new AudioContext(); } catch (e) { return null; } } if (ac && ac.state !== 'running') ac.resume(); return ac; }
  function tone(f0, f1, dur, type = 'square', vol = .08, delay = 0) {
    const a = !muted && ctx(); if (!a) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol = .2, freq = 500) {
    const a = !muted && ctx(); if (!a) return; const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  const S = {
    unlock: () => ctx(), click: () => tone(520, 700, .06), type: () => tone(330, 300, .025, 'square', .018),
    fall: () => tone(1500, 160, 1.05, 'sine', .14), thud: () => { noise(.35, .5, 260); tone(120, 40, .3, 'sine', .3); },
    get: () => { tone(700, 900, .07); tone(1050, 1200, .09, 'square', .07, .07); }, hurt: () => { tone(260, 90, .25, 'sawtooth', .1); },
    right: () => [523, 659, 784].forEach((f, i) => tone(f, f, .13, 'square', .07, i * .09)), wrong: () => { tone(300, 280, .16, 'square', .07); tone(220, 200, .24, 'square', .07, .16); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .16, 'square', .07, i * .12)), lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * .97, .24, 'triangle', .12, i * .2)),
    jump: () => tone(300, 640, .15), whack: () => { noise(.09, .35, 1400); tone(420, 160, .1); }, shoot: () => tone(900, 500, .05, 'square', .025), boom: () => noise(.3, .3, 600),
    phone: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1100 : 880, i % 2 ? 1100 : 880, .08, 'square', .05, i * .09); }, dark: () => { tone(110, 45, 1.3, 'sawtooth', .13); noise(.9, .2, 200); }, magic: () => { tone(500, 1500, .35, 'triangle', .1); tone(750, 2100, .35, 'triangle', .06, .08); }
  };
  S.toggle = () => (muted = !muted); return S;
})();
