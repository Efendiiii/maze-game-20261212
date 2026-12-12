// input.js — keyboard and mouse input.
// One job: turn raw events into game intents (held directions, clicks,
// single-press actions). The game wires its own handlers in.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  var KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right'
  };

  function createInput(canvas, handlers) {
    var held = { up: false, down: false, left: false, right: false };
    var order = []; // most-recent-first pressed directions

    function press(dir) {
      if (held[dir]) return;
      held[dir] = true;
      order.unshift(dir);
    }

    function release(dir) {
      held[dir] = false;
      var i = order.indexOf(dir);
      if (i !== -1) order.splice(i, 1);
    }

    function currentDirection() {
      for (var i = 0; i < order.length; i++) {
        if (held[order[i]]) return order[i];
      }
      return null;
    }

    function onKeyDown(e) {
      var dir = KEYMAP[e.code];
      if (dir) {
        press(dir);
        e.preventDefault();
        return;
      }
      if (e.code === 'Enter') {
        if (handlers.onEnter) handlers.onEnter();
        e.preventDefault();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (handlers.onPause) handlers.onPause();
      } else if (e.code === 'KeyM') {
        if (handlers.onMute) handlers.onMute();
      } else if (e.code === 'KeyR') {
        if (handlers.onRestart) handlers.onRestart();
      } else if (e.code === 'Digit1') {
        if (handlers.onMode) handlers.onMode('normal');
      } else if (e.code === 'Digit2') {
        if (handlers.onMode) handlers.onMode('timeattack');
      }
    }

    function onKeyUp(e) {
      var dir = KEYMAP[e.code];
      if (dir) {
        release(dir);
        e.preventDefault();
      }
    }

    function onMouseDown(e) {
      if (handlers.onClick) {
        var rect = canvas.getBoundingClientRect();
        var x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        var y = ((e.clientY - rect.top) / rect.height) * canvas.height;
        handlers.onClick(x, y);
      }
    }

    function onBlur() {
      held.up = held.down = held.left = held.right = false;
      order = [];
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    // Right-click does nothing in the game; keep the menu from popping
    // over the maze.
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('blur', onBlur);

    return {
      currentDirection: currentDirection,
      held: held,
      // Test hooks: pretend a key is held, or release everything.
      testPress: press,
      testRelease: release,
      testClear: onBlur
    };
  }

  GILDED.Input = { create: createInput };
})();
