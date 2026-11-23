/* 回憶僑大 NTNU Linkou Days - chiptune sound effects and an original background loop (WebAudio). */
(function () {
  'use strict';
  let ac = null, master = null, musicGain = null, sfxGain = null, noise = null;
  let muted = false, timer = null, step = 0, nextTime = 0;
  const VOL = 0.16;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : VOL; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.42; musicGain.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

  function tone(freq, start, dur, type, out, vol, slideTo) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    o.connect(g); g.connect(out);
    o.start(start); o.stop(start + dur + 0.03);
  }
  function hat(start, vol) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 6000;
    g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0008, start + 0.05);
    s.connect(f); f.connect(g); g.connect(musicGain);
    s.start(start); s.stop(start + 0.06);
  }

  function play(name) {
    if (!ac || muted) return;
    const t = ac.currentTime + 0.005;
    switch (name) {
      case 'select': tone(784, t, 0.05, 'square', sfxGain, 0.18); tone(1175, t + 0.05, 0.07, 'square', sfxGain, 0.18); break;
      case 'cursor': tone(1320, t, 0.03, 'square', sfxGain, 0.12); break;
      case 'bump': tone(130, t, 0.09, 'square', sfxGain, 0.22, 90); break;
      case 'door': tone(660, t, 0.08, 'square', sfxGain, 0.18); tone(440, t + 0.08, 0.12, 'square', sfxGain, 0.18, 300); break;
      case 'chat': tone(1568, t, 0.04, 'triangle', sfxGain, 0.25); tone(2093, t + 0.04, 0.05, 'triangle', sfxGain, 0.2); break;
      case 'emote': tone(880, t, 0.05, 'triangle', sfxGain, 0.3, 1320); break;
      case 'join': [67, 72].forEach((n, i) => tone(mtof(n), t + i * 0.08, 0.12, 'triangle', sfxGain, 0.3)); break;
      case 'pick': tone(988, t, 0.04, 'square', sfxGain, 0.14); break;
      case 'buzz': tone(110, t, 0.18, 'square', sfxGain, 0.22, 80); break;
      case 'serve': [79, 84, 88].forEach((n, i) => tone(mtof(n), t + i * 0.05, 0.09, 'square', sfxGain, 0.18)); break;
      case 'tick': tone(660, t, 0.06, 'square', sfxGain, 0.18); break;
      case 'go': tone(1320, t, 0.2, 'square', sfxGain, 0.2); break;
      case 'end': [72, 76, 79, 84].forEach((n, i) => tone(mtof(n), t + i * 0.1, 0.16, 'triangle', sfxGain, 0.3)); break;
      case 'bell': [64, 60, 62, 55, 55, 62, 64, 60].forEach((n, i) => tone(mtof(n + 12), t + i * 0.2, 0.32, 'triangle', sfxGain, 0.22)); break;
      case 'whistle': tone(2350, t, 0.09, 'square', sfxGain, 0.14); tone(2350, t + 0.12, 0.22, 'square', sfxGain, 0.14, 2200); break;   // caught one!
      case 'hiss': [0, 0.13, 0.26].forEach(d => tone(2600, t + d, 0.1, 'square', sfxGain, 0.05, 1900)); break;   // a snake!
      case 'bite': tone(240, t, 0.05, 'square', sfxGain, 0.3, 90); tone(150, t + 0.06, 0.14, 'square', sfxGain, 0.3, 60); break;
      case 'clunk': tone(1500, t, 0.04, 'square', sfxGain, 0.12); tone(120, t + 0.14, 0.12, 'square', sfxGain, 0.26, 70); break;   // a drink drops out
      case 'munch': [0, 0.11, 0.22].forEach(d => tone(190, t + d, 0.06, 'square', sfxGain, 0.18, 120)); break;
      case 'gulp': [0, 0.16].forEach(d => tone(560, t + d, 0.1, 'triangle', sfxGain, 0.3, 260)); break;
      case 'spotted': tone(520, t, 0.05, 'square', sfxGain, 0.16, 980); tone(980, t + 0.06, 0.06, 'square', sfxGain, 0.12); break;     // a smoker saw you
    }
  }

  // An original 8-bar loop: C - Am - F - G - C - Em - F/G - C
  const _ = 0;
  const MEL = [
    76, _, 79, _, 84, _, 79, 76,   81, _, 79, 76, _, _, 72, 74,
    77, _, 81, _, 84, _, 81, 77,   79, _, _, _, 74, 76, 77, 74,
    76, _, 79, _, 84, _, 86, 84,   83, _, 79, _, 76, _, 79, 83,
    81, _, 77, 81, 79, _, 74, 71,  72, _, 76, 79, 84, _, _, _
  ];
  const BASS = [48, 55, 48, 55, 45, 52, 45, 52, 41, 48, 41, 48, 43, 50, 43, 50,
    48, 55, 48, 55, 40, 47, 40, 47, 41, 48, 43, 50, 48, 55, 48, 48];
  const EIGHTH = 60 / 128 / 2;

  function schedule() {
    while (nextTime < ac.currentTime + 0.25) {
      const i = step % 64;
      const n = MEL[i];
      if (n) tone(mtof(n), nextTime, EIGHTH * 1.6, 'square', musicGain, 0.07);
      if (i % 2 === 0) tone(mtof(BASS[(i >> 1) % 32]), nextTime, EIGHTH * 1.8, 'triangle', musicGain, 0.28);
      if (i % 2 === 1) hat(nextTime, 0.05);
      nextTime += EIGHTH;
      step++;
    }
  }
  function startMusic() {
    if (!ac || timer) return;
    nextTime = ac.currentTime + 0.1;
    timer = setInterval(schedule, 60);
  }
  function stopMusic() { if (timer) clearInterval(timer); timer = null; }
  function setMuted(v) {
    muted = !!v;
    if (master) master.gain.value = muted ? 0 : VOL;
  }

  window.SFX = { init, play, startMusic, stopMusic, setMuted, isMuted: () => muted };
})();
