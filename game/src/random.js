// random.js — seeded RNG (mulberry32) plus small helpers.
// One job: deterministic randomness, so screenshots and replays are stable.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRng(seed) {
    var next = mulberry32(seed);
    return {
      next: next,
      // Integer in [0, n). Degenerate n guards callers that pass a
      // computed (possibly empty) count.
      int: function (n) {
        if (!n || n <= 0) return 0;
        return Math.floor(next() * n);
      },
      // Integer in [min, max] inclusive.
      range: function (min, max) {
        return min + Math.floor(next() * (max - min + 1));
      },
      // Pick one element of an array.
      pick: function (arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      // Fisher-Yates shuffle, returns a new array.
      shuffle: function (arr) {
        var out = arr.slice();
        for (var i = out.length - 1; i > 0; i--) {
          var j = Math.floor(next() * (i + 1));
          var tmp = out[i];
          out[i] = out[j];
          out[j] = tmp;
        }
        return out;
      }
    };
  }

  GILDED.Random = { mulberry32: mulberry32, makeRng: makeRng };
})();
