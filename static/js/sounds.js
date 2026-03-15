/* sounds.js — Web Audio API chiptune sound engine */
const sounds = (() => {
  let ctx = null;
  let musicNodes = [];
  let musicRunning = false;
  let enabled = true;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function beep({ freq = 440, type = 'square', duration = 0.08, gain = 0.18, delay = 0 } = {}) {
    if (!enabled) return;
    const c   = getCtx();
    const osc = c.createOscillator();
    const g   = c.createGain();
    osc.connect(g);
    g.connect(c.destination);
    osc.type      = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    g.gain.setValueAtTime(gain, c.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + duration + 0.02);
  }

  function playNotes(notes, baseDelay = 0) {
    // notes: [{freq, duration, delay, type, gain}]
    notes.forEach(n => beep({ ...n, delay: (n.delay || 0) + baseDelay }));
  }

  const sounds = {
    setEnabled(val) { enabled = val; if (!val) stopMusic(); },

    move() {
      beep({ freq: 220, type: 'square', duration: 0.04, gain: 0.10 });
    },

    rotate() {
      beep({ freq: 330, type: 'square', duration: 0.05, gain: 0.12 });
      beep({ freq: 440, type: 'square', duration: 0.04, gain: 0.08, delay: 0.03 });
    },

    lock() {
      beep({ freq: 160, type: 'sawtooth', duration: 0.08, gain: 0.22 });
      beep({ freq: 110, type: 'square',   duration: 0.06, gain: 0.15, delay: 0.04 });
    },

    drop() {
      [440, 330, 220, 150].forEach((f, i) => {
        beep({ freq: f, type: 'sawtooth', duration: 0.04, gain: 0.15, delay: i * 0.018 });
      });
    },

    lineClear() {
      playNotes([
        { freq: 440, duration: 0.08, gain: 0.20 },
        { freq: 550, duration: 0.08, gain: 0.20, delay: 0.07 },
        { freq: 660, duration: 0.08, gain: 0.20, delay: 0.14 },
        { freq: 880, duration: 0.14, gain: 0.22, delay: 0.21 },
      ]);
    },

    tetris() {
      // Fanfare for 4-line clear
      playNotes([
        { freq: 523, type: 'square', duration: 0.08, gain: 0.22 },
        { freq: 659, type: 'square', duration: 0.08, gain: 0.22, delay: 0.08 },
        { freq: 784, type: 'square', duration: 0.08, gain: 0.22, delay: 0.16 },
        { freq: 1047,type: 'square', duration: 0.16, gain: 0.25, delay: 0.24 },
        { freq: 784, type: 'square', duration: 0.08, gain: 0.20, delay: 0.40 },
        { freq: 1047,type: 'square', duration: 0.30, gain: 0.28, delay: 0.48 },
      ]);
    },

    levelUp() {
      [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => {
        beep({ freq: f, type: 'square', duration: 0.09, gain: 0.18, delay: i * 0.06 });
      });
    },

    gameOver() {
      [880, 784, 659, 523, 392, 330, 262, 196].forEach((f, i) => {
        beep({ freq: f, type: 'sawtooth', duration: 0.14, gain: 0.22, delay: i * 0.10 });
      });
    },

    startMusic() {
      if (musicRunning || !enabled) return;
      musicRunning = true;
      // Simple 8-bit loop — Tetris-inspired arcade theme
      // Each note: [freq, duration_beats]
      const BPM   = 148;
      const BEAT  = 60 / BPM;
      const MELODY = [
        [659,1],[494,0.5],[523,0.5],[587,1],[523,0.5],[494,0.5],
        [440,1],[440,0.5],[523,0.5],[659,1],[587,0.5],[523,0.5],
        [494,1.5],[523,0.5],[587,1],[659,1],
        [523,1],[440,1],[440,2],

        [587,0.75],[698,0.5],[880,1],[784,0.75],[698,0.5],
        [659,1.5],[523,0.5],[659,1],[587,0.5],[523,0.5],
        [494,1],[494,0.5],[523,0.5],[587,1],[659,1],
        [523,1],[440,1],[440,2],
      ];

      const c      = getCtx();
      let   t      = c.currentTime + 0.1;
      const loopMs = MELODY.reduce((s, [, d]) => s + d * BEAT, 0) * 1000;

      const schedule = () => {
        if (!musicRunning || !enabled) return;
        const startT = t;
        MELODY.forEach(([freq, beats]) => {
          const dur = beats * BEAT;
          const osc = c.createOscillator();
          const g   = c.createGain();
          osc.connect(g);
          g.connect(c.destination);
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.06, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.85);
          osc.start(t);
          osc.stop(t + dur);
          musicNodes.push(osc);
          t += dur;
        });
        // Schedule next loop
        const delay = (t - c.currentTime) * 1000 - loopMs * 0.05;
        setTimeout(schedule, Math.max(loopMs - 100, delay));
      };

      schedule();
    },

    stopMusic() {
      musicRunning = false;
      musicNodes.forEach(n => { try { n.stop(); } catch {} });
      musicNodes = [];
    },
  };

  return sounds;
})();
