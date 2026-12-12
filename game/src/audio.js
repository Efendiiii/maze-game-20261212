// audio.js — synthesized sound effects with WebAudio. No audio files,
// no network. One job: make noise when the game asks for it.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  function createAudio() {
    var ctx = null;
    var muted = false;
    var master = null;
    var stepAlt = false; // alternate footstep pitch so steps sound like walking

    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
      }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return ctx;
    }

    function tone(freq, dur, type, vol, slideTo, delay) {
      if (muted) return;
      var c = ensure();
      if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }

    function noise(dur, vol, lowpass, delay) {
      if (muted) return;
      var c = ensure();
      if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var len = Math.max(1, Math.floor(c.sampleRate * dur));
      var buf = c.createBuffer(1, len, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource();
      src.buffer = buf;
      var gain = c.createGain();
      gain.gain.value = vol || 0.15;
      var filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass || 1200;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    }

    return {
      unlock: ensure,
      toggleMute: function () {
        muted = !muted;
        return muted;
      },
      isMuted: function () {
        return muted;
      },
      step: function () {
        stepAlt = !stepAlt;
        tone(stepAlt ? 190 : 150, 0.05, 'triangle', 0.05, 140);
      },
      key: function () {
        tone(880, 0.12, 'sine', 0.22);
        tone(1318, 0.18, 'sine', 0.2, null, 0.09);
      },
      chest: function () {
        tone(523, 0.1, 'square', 0.12);
        tone(784, 0.16, 'square', 0.12, null, 0.08);
      },
      gate: function () {
        tone(392, 0.25, 'sine', 0.2);
        tone(523, 0.25, 'sine', 0.2, null, 0.12);
        tone(659, 0.4, 'sine', 0.22, null, 0.24);
      },
      hurt: function () {
        tone(160, 0.25, 'sawtooth', 0.2, 70);
        noise(0.18, 0.18, 700);
      },
      spike: function () {
        tone(220, 0.12, 'sawtooth', 0.16, 90);
      },
      click: function () {
        tone(660, 0.06, 'sine', 0.15);
      },
      win: function () {
        var notes = [523, 659, 784, 1046, 1318];
        for (var i = 0; i < notes.length; i++) {
          tone(notes[i], 0.28, 'sine', 0.2, null, i * 0.11);
        }
      },
      lose: function () {
        tone(330, 0.3, 'sine', 0.18, 220);
        tone(220, 0.5, 'sine', 0.18, 110, 0.25);
      }
    };
  }

  GILDED.Audio = { create: createAudio };
})();
