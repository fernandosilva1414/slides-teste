(function() {
  'index strict';

  let audioCtx = null;
  let masterGain = null;
  let isPlaying = false;
  let timerId = null;
  let arpeggioTimerId = null;

  // Acordes suaves (Am, F, C, G em oitava média - frequências em Hz)
  const chords = [
    [220.00, 261.63, 329.63], // Am (A3, C4, E4)
    [174.61, 220.00, 261.63], // F  (F3, A3, C4)
    [130.81, 164.81, 196.00], // C  (C3, E3, G3)
    [196.00, 246.94, 293.66]  // G  (G3, B3, D4)
  ];

  // Escala pentatônica para o arpejo leve (A minor pentatonic)
  const arpNotes = [220.00, 261.63, 293.66, 329.63, 392.00, 440.00];

  function isMuted() {
    if (window.SlideSound && typeof window.SlideSound.isMuted === 'function') {
      return window.SlideSound.isMuted();
    }
    return false;
  }

  function updateVolume() {
    if (!masterGain || !audioCtx) return;
    const now = audioCtx.currentTime;
    const targetGain = isMuted() ? 0.0001 : 0.05;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(targetGain, now, 0.2);
  }

  function initAudio() {
    if (audioCtx) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();

      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);

      // Fade-in inicial de 3s ao começar
      masterGain.gain.setTargetAtTime(isMuted() ? 0.0001 : 0.05, audioCtx.currentTime, 0.8);

      startMusicLoop();
      startArpeggioLoop();

      // Pausar/Retomar baseado em document.hidden
      document.addEventListener('visibilitychange', () => {
        if (!audioCtx) return;
        if (document.hidden) {
          if (audioCtx.state === 'running') {
            audioCtx.suspend();
          }
        } else {
          if (audioCtx.state === 'suspended' && !isMuted()) {
            audioCtx.resume();
          }
        }
      });

    } catch (e) {
      console.warn("Web Audio API não suportada ou bloqueada:", e);
    }
  }

  function playChord(frequencies, duration) {
    if (!audioCtx || audioCtx.state !== 'running') return;

    const now = audioCtx.currentTime;
    const chordGain = audioCtx.createGain();

    // Envelope tipo "pad" (attack longo, release longo)
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.04, now + 2.0);
    chordGain.gain.setValueAtTime(0.04, now + duration - 2.0);
    chordGain.gain.linearRampToValueAtTime(0.0001, now + duration);

    chordGain.connect(masterGain);

    const oscillators = [];

    frequencies.forEach(freq => {
      // 3 ondas senoidais levemente desafinadas por nota
      [-3, 0, 3].forEach(detuneCents => {
        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detuneCents, now);
        osc.connect(chordGain);
        osc.start(now);
        osc.stop(now + duration);
        oscillators.push(osc);
      });
    });

    // Limpeza após o termo da nota
    setTimeout(() => {
      oscillators.forEach(osc => {
        try { osc.disconnect(); } catch(e){}
      });
      try { chordGain.disconnect(); } catch(e){}
    }, (duration + 0.5) * 1000);
  }

  function playArpeggioNote() {
    if (!audioCtx || audioCtx.state !== 'running' || isMuted()) return;

    const now = audioCtx.currentTime;
    const freq = arpNotes[Math.floor(Math.random() * arpNotes.length)];

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.015, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 1.3);

    setTimeout(() => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch(e){}
    }, 1400);
  }

  function startMusicLoop() {
    let chordIndex = 0;
    const chordDuration = 6.0; // 6s por acorde

    // Agendamento com lookahead simples
    function schedule() {
      if (!audioCtx) return;
      playChord(chords[chordIndex], chordDuration);
      chordIndex = (chordIndex + 1) % chords.length;
    }

    schedule();
    timerId = setInterval(schedule, chordDuration * 1000);
  }

  function startArpeggioLoop() {
    arpeggioTimerId = setInterval(() => {
      playArpeggioNote();
    }, 1500); // Nota curta a cada 1.5s
  }

  // Listener global para a primeira interação do usuário para desbloquear o AudioContext
  const unlockEvents = ['pointerdown', 'touchstart', 'keydown'];
  function handleUserGesture() {
    if (!audioCtx) {
      initAudio();
    } else if (audioCtx.state === 'suspended' && !isMuted()) {
      audioCtx.resume();
    }
    unlockEvents.forEach(evt => document.removeEventListener(evt, handleUserGesture));
  }

  unlockEvents.forEach(evt => document.addEventListener(evt, handleUserGesture, { once: true }));

  // Monitorar clique no botão de mute (#muteBtn)
  document.addEventListener('click', (e) => {
    if (e.target.closest('#muteBtn')) {
      setTimeout(() => {
        updateVolume();
        if (!isMuted() && audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
      }, 0);
    }
  });

  // Exportar API global
  window.SlideMusic = {
    init: initAudio,
    setMuted: (muted) => {
      updateVolume();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      // Pronto para interações
    });
  }
})();
