(function () {
  'use strict';

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  var masterGain = null;
  var muted = false;

  try {
    var stored = localStorage.getItem('slide_sound_muted');
    if (stored !== null) {
      muted = stored === 'true';
    }
  } catch (e) {
    muted = false;
  }

  function isMuted() {
    return muted;
  }

  function init() {
    if (!AudioCtx) return;
    try {
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.15;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
    } catch (e) {
      ctx = null;
    }
  }

  function setupListeners() {
    var handler = function () {
      init();
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('touchstart', handler);
      window.removeEventListener('click', handler);
    };
    window.addEventListener('pointerdown', handler, { once: true });
    window.addEventListener('touchstart', handler, { once: true });
    window.addEventListener('click', handler, { once: true });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupListeners);
    } else {
      setupListeners();
    }
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem('slide_sound_muted', muted ? 'true' : 'false');
    } catch (e) {}
    updateMuteBtn();
    return muted;
  }

  function canPlay() {
    return ctx && ctx.state === 'running' && !muted && (typeof document === 'undefined' || !document.hidden);
  }

  function playSlide(index, direction) {
    init();
    if (!canPlay()) return;

    var now = ctx.currentTime;

    // Whoosh (ruído filtrado com varredura de frequência)
    try {
      var bufferSize = Math.floor(ctx.sampleRate * 0.3);
      var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      var noise = ctx.createBufferSource();
      noise.buffer = buffer;

      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';

      var dir = Number(direction) || 0;
      var startFreq = dir > 0 ? 300 : 1200;
      var endFreq = dir > 0 ? 1200 : 300;
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 10), now + 0.3);

      var noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.3, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(masterGain);

      noise.start(now);
      noise.stop(now + 0.3);
    } catch (e) {}

    // Nota senoidal em escala pentatônica conforme index (0 a 8)
    try {
      var scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99];
      var idx = Math.max(0, Math.min(scale.length - 1, Math.round(Number(index) || 0)));
      var freq = scale[idx];

      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      var noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(0.5, now + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      osc.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(now);
      osc.stop(now + 0.52);
    } catch (e) {}
  }

  function playTick() {
    init();
    if (!canPlay()) return;

    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.03);

      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(now);
      osc.stop(now + 0.03);
    } catch (e) {}
  }

  function updateMuteBtn() {
    if (typeof document === 'undefined') return;
    var btn = document.getElementById('muteBtn');
    if (!btn) return;
    btn.setAttribute('aria-label', muted ? 'Ativar som' : 'Desativar som');
    btn.innerHTML = muted
      ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
  }

  function injectUI() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('muteBtn')) return;

    var style = document.createElement('style');
    style.textContent = [
      '#muteBtn {',
      '  position: fixed;',
      '  top: calc(env(safe-area-inset-top, 0px) + 48px);',
      '  right: 12px;',
      '  width: 40px;',
      '  height: 40px;',
      '  border-radius: 50%;',
      '  border: 1px solid rgba(255, 255, 255, 0.2);',
      '  background: rgba(255, 255, 255, 0.1);',
      '  backdrop-filter: blur(8px);',
      '  -webkit-backdrop-filter: blur(8px);',
      '  color: inherit;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  cursor: pointer;',
      '  z-index: 1000;',
      '  transition: background 0.2s, transform 0.1s;',
      '  padding: 0;',
      '  outline: none;',
      '}',
      '#muteBtn:hover { background: rgba(255, 255, 255, 0.2); }',
      '#muteBtn:active { transform: scale(0.95); }'
    ].join('\n');
    document.head.appendChild(style);

    var btn = document.createElement('button');
    btn.id = 'muteBtn';
    btn.type = 'button';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleMute();
    });
    document.body.appendChild(btn);
    updateMuteBtn();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectUI);
    } else {
      injectUI();
    }
  }

  function playCreature() {
    init();
    if (!canPlay()) return;
    var now = ctx.currentTime;
    try {
      var variation = Math.floor(Math.random() * 8);
      if (typeof window.lastCreatureSound !== 'undefined' && variation === window.lastCreatureSound) {
        variation = (variation + 1) % 8;
      }
      window.lastCreatureSound = variation;

      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      gain.connect(masterGain);
      osc.connect(gain);

      var duration = 0.4;
      var f1 = 100, f2 = 100;

      switch (variation) {
        case 0: // Grunhido curto
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(80, now);
          osc.frequency.linearRampToValueAtTime(120, now + 0.1);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          duration = 0.2; break;
        case 1: // Guincho agudo
          osc.type = 'sine';
          osc.frequency.setValueAtTime(800, now);
          osc.frequency.exponentialRampToValueAtTime(1600, now + 0.2);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          duration = 0.3; break;
        case 2: // Grave borbulhante
          osc.type = 'square';
          osc.frequency.setValueAtTime(40, now);
          osc.frequency.linearRampToValueAtTime(60, now + 0.4);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.linearRampToValueAtTime(0.05, now + 0.2);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
          duration = 0.4; break;
        case 3: // Nasal engraçada
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.linearRampToValueAtTime(400, now + 0.1);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          duration = 0.3; break;
        case 4: // Rugido
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(60, now);
          osc.frequency.exponentialRampToValueAtTime(100, now + 0.5);
          gain.gain.setValueAtTime(0.25, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
          duration = 0.6; break;
        case 5: // Surpresa
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, now);
          osc.frequency.linearRampToValueAtTime(800, now + 0.05);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          duration = 0.2; break;
        case 6: // Gemido descendente
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(600, now);
          osc.frequency.exponentialRampToValueAtTime(200, now + 0.7);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
          duration = 0.8; break;
        case 7: // Duas notas
          osc.type = 'sine';
          osc.frequency.setValueAtTime(200, now);
          osc.frequency.setValueAtTime(400, now + 0.15);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          duration = 0.3; break;
      }

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {}
  }

  if (typeof window !== 'undefined') {
    window.SlideSound = {
      init: init,
      playSlide: playSlide,
      playTick: playTick,
      playCreature: playCreature,
      toggleMute: toggleMute,
      isMuted: isMuted
    };
  }
})();
