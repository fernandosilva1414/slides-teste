// Música de fundo ambiente, gerada por código (v3)
(function () {
  'use strict';

  var MASTER_VOLUME = 0.6;
  var ctx = null;
  var master = null;
  var started = false;
  var lastMuted = null;
  var suspendTimer = null;

  var chords = [
    [220.00, 261.63, 329.63], // Am
    [174.61, 220.00, 261.63], // F
    [130.81, 164.81, 196.00], // C
    [196.00, 246.94, 293.66]  // G
  ];
  var arpNotes = [220.00, 261.63, 293.66, 329.63, 392.00, 440.00];

  function isMuted() {
    var s = window.SlideSound;
    if (!s) return false;
    try {
      if (typeof s.isMuted === 'function') return !!s.isMuted();
      if (typeof s.muted === 'boolean') return s.muted;
    } catch (e) {}
    return false;
  }

  function setVolume(muted) {
    if (!ctx || !master) return;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, now, 0.12);
  }

  // Aplica o estado de mudo: no mudo, baixa a zero e suspende o contexto (silêncio total)
  function applyMute() {
    if (!ctx) return;
    var muted = isMuted();
    clearTimeout(suspendTimer);
    if (muted) {
      setVolume(true);
      suspendTimer = setTimeout(function () {
        if (isMuted() && ctx.state === 'running') ctx.suspend();
      }, 700);
    } else {
      if (ctx.state === 'suspended' && !document.hidden) {
        try { ctx.resume(); } catch (e) {}
      }
      setVolume(false);
    }
  }

  function playChord(freqs, duration) {
    if (!ctx || ctx.state !== 'running' || isMuted()) return;
    var now = ctx.currentTime;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 2.0);
    g.gain.setValueAtTime(0.04, now + duration - 2.0);
    g.gain.linearRampToValueAtTime(0.0001, now + duration);
    g.connect(master);
    var oscs = [];
    freqs.forEach(function (f) {
      [-3, 0, 3].forEach(function (cents) {
        var o = ctx.createOscillator();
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
    if (!ctx || ctx.state !== 'running' || isMuted()) return;
    var now = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(arpNotes[Math.floor(Math.random() * arpNotes.length)], now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    o.connect(g);
    g.connect(master);
    o.start(now);
    o.stop(now + 1.3);
    setTimeout(function () {
      try { o.disconnect(); g.disconnect(); } catch (e) {}
    }, 1500);
  }

  // Começa as repetições só quando o áudio estiver realmente rodando
  function onRunning() {
    if (started) return;
    started = true;
    lastMuted = isMuted();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.setTargetAtTime(lastMuted ? 0 : MASTER_VOLUME, ctx.currentTime, 0.8);

    var index = 0;
    function nextChord() {
      playChord(chords[index], 8);   // cada acorde dura 8 s...
      index = (index + 1) % chords.length;
    }
    nextChord();
    setInterval(nextChord, 6000);    // ...e um novo começa a cada 6 s
    setInterval(playArp, 1500);

    // Vigia o mudo a cada 250 ms, sem depender de eventos de clique
    setInterval(function () {
      var m = isMuted();
      if (m !== lastMuted) {
        lastMuted = m;
        applyMute();
      }
    }, 250);
  }

  function create() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.connect(ctx.destination);
      ctx.onstatechange = function () {
        if (ctx.state === 'running') onRunning();
      };
    } catch (e) {
      console.warn('Web Audio indisponível:', e);
      ctx = null;
    }
  }

  // Chamado em CADA gesto válido: cria o áudio e tenta retomá-lo até funcionar
  function ensure() {
    if (!ctx) create();
    if (!ctx) return;
    if (ctx.state === 'suspended' && !isMuted() && !document.hidden) {
      var p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(function () {
        if (ctx.state === 'running') onRunning();
      }, function () {});
    }
    if (ctx.state === 'running') onRunning();
  }

  // No Android, só estes eventos contam como "gesto" para liberar áudio
  // (touchstart e pointerdown de toque NÃO contam)
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, ensure, { passive: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) {
      if (ctx.state === 'running') ctx.suspend();
    } else if (!isMuted() && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) {}
    }
  });

  window.SlideMusic = { version: 'v3', refresh: applyMute };
})();
