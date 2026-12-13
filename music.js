// Música de fundo ambiente, gerada por código (v2)
(function () {
  'use strict';

  var MASTER_VOLUME = 0.6;   // volume geral da música
  var audioCtx = null;
  var masterGain = null;
  var chordTimer = null;
  var arpTimer = null;
  var lastMuted = null;

  // Am, F, C, G (frequências em Hz)
  var chords = [
    [220.00, 261.63, 329.63],
    [174.61, 220.00, 261.63],
    [130.81, 164.81, 196.00],
    [196.00, 246.94, 293.66]
  ];
  var arpNotes = [220.00, 261.63, 293.66, 329.63, 392.00, 440.00];

  // Lê o estado de mudo do sound.js, aceitando função ou propriedade
  function isMuted() {
    var s = window.SlideSound;
    if (!s) return false;
    try {
      if (typeof s.isMuted === 'function') return !!s.isMuted();
      if (typeof s.muted === 'boolean') return s.muted;
    } catch (e) {}
    return false;
  }

  function applyVolume() {
    if (!audioCtx || !masterGain) return;
    var now = audioCtx.currentTime;
    var target = isMuted() ? 0.0001 : MASTER_VOLUME;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
    masterGain.gain.setTargetAtTime(target, now, 0.15);
  }

  // Verifica o mudo a cada 250 ms: não depende de cliques nem de ordem de eventos
  function watchMute() {
    setInterval(function () {
      var m = isMuted();
      if (m !== lastMuted) {
        lastMuted = m;
        applyVolume();
      }
    }, 250);
  }

  function playChord(freqs, duration) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    var now = audioCtx.currentTime;
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 2.0);
    g.gain.setValueAtTime(0.04, now + duration - 2.0);
    g.gain.linearRampToValueAtTime(0.0001, now + duration);
    g.connect(masterGain);

    var oscs = [];
    freqs.forEach(function (f) {
      [-3, 0, 3].forEach(function (cents) {
        var o = audioCtx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now);
        o.detune.setValueAtTime(cents, now);
        o.connect(g);
        o.start(now);
        o.stop(now + duration);
        oscs.push(o);
      });
    });
    setTimeout(function () {
      oscs.forEach(function (o) { try { o.disconnect(); } catch (e) {} });
      try { g.disconnect(); } catch (e) {}
    }, (duration + 0.5) * 1000);
  }

  function playArp() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;
    var now = audioCtx.currentTime;
    var f = arpNotes[Math.floor(Math.random() * arpNotes.length)];
    var o = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + 1.3);
    setTimeout(function () {
      try { o.disconnect(); g.disconnect(); } catch (e) {}
    }, 1500);
  }

  function startLoops() {
    var index = 0;
    var CHORD_LEN = 8;     // cada acorde dura 8 s...
    var STEP = 6;          // ...e um novo começa a cada 6 s (sobrepõe 2 s, sem buraco)
    function next() {
      playChord(chords[index], CHORD_LEN);
      index = (index + 1) % chords.length;
    }
    next();
    chordTimer = setInterval(next, STEP * 1000);
    arpTimer = setInterval(playArp, 1500);
  }

  function init() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended' && !document.hidden) audioCtx.resume();
      return;
    }
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
      lastMuted = isMuted();
      masterGain.gain.setTargetAtTime(lastMuted ? 0.0001 : MASTER_VOLUME, audioCtx.currentTime, 0.8);
      startLoops();
      watchMute();

      document.addEventListener('visibilitychange', function () {
        if (!audioCtx) return;
        if (document.hidden) {
          if (audioCtx.state === 'running') audioCtx.suspend();
        } else if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
      });
    } catch (e) {
      console.warn('Web Audio indisponível:', e);
    }
  }

  // O navegador só libera áudio depois de um gesto do usuário
  var unlockEvents = ['pointerdown', 'touchstart', 'keydown'];
  function onGesture() {
    unlockEvents.forEach(function (ev) { document.removeEventListener(ev, onGesture); });
    init();
  }
  unlockEvents.forEach(function (ev) {
    document.addEventListener(ev, onGesture, { passive: true });
  });

  window.SlideMusic = { init: init, refresh: applyVolume };
})();
