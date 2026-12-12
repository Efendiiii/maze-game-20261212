// shots.js — screenshot scenes and the self-test.
// One job: drive the real game (autopilot walks real paths, picks up
// real keys) into the exact state each screenshot needs, and verify
// the game plays end to end. Nothing here is faked: the autopilot
// uses the same movement, pickup and gate rules as a human player.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  // Prepare a named scene. The game must already exist (window.GILDED.game).
  // Scenes: 'start' (title), 'cover' (level 2, 2/3 keys, map ~40% filled),
  // 'key' (3rd key just taken, gate open), 'win' (level complete screen).
  function prepare(game, name) {
    if (name === 'start') {
      game.toTitle();
      return { scene: 'start' };
    }
    if (name === 'cover') {
      game.startLevel(1);
      var walked = game.fastForwardToKeys(2);
      // Move the explorer to a central open cell so the maze, the gate
      // and the minimap all read in one frame, then walk toward the
      // gate until it is lit by the torch — the gate must be visible
      // in the cover, not lost in the dark. Clear the pickup toast
      // so no banner overlaps the cover framing.
      game.movePlayerToPhotoCell();
      game.moveTowardGate(3);
      game.state.toast = null;
      return { scene: 'cover', walked: walked };
    }
    if (name === 'key') {
      game.startLevel(1);
      var took = game.fastForwardToKeys(3);
      game.state.toast = { text: 'THE GATE IS OPEN!', alpha: 1 };
      return { scene: 'key', took: took };
    }
    if (name === 'win') {
      game.startLevel(0);
      var won = game.fastForwardWin();
      return { scene: 'win', won: won };
    }
    game.toTitle();
    return { scene: 'start' };
  }

  // Scripted end-to-end playthrough on level 1 with the real rules:
  // title -> start -> walk to all 3 keys -> walk to the open gate ->
  // level complete. Returns a pass/fail record the driver reads.
  function selftest(game) {
    var log = [];
    try {
      game.toTitle();
      if (game.state.screen !== 'title') {
        return { pass: false, log: 'selftest: title screen missing' };
      }
      game.start('normal');
      if (game.state.screen !== 'play') {
        return { pass: false, log: 'selftest: did not reach play after start' };
      }
      var t0 = game.state.timeMs;
      var won = game.fastForwardWin();
      log.push('fastForwardWin=' + JSON.stringify(won));
      if (game.state.screen !== 'levelcomplete') {
        return { pass: false, log: 'selftest: no level complete; ' + log.join(' ') };
      }
      if (!(game.state.timeMs > t0)) {
        return { pass: false, log: 'selftest: clock did not run' };
      }
      if (!(game.state.player.steps > 0)) {
        return { pass: false, log: 'selftest: step counter stayed 0' };
      }
      if (game.state.keysTaken !== 3) {
        return { pass: false, log: 'selftest: keysTaken=' + game.state.keysTaken };
      }
      if (!game.state.gate.open) {
        return { pass: false, log: 'selftest: gate never opened' };
      }
      return {
        pass: true,
        log:
          'menu->play->3 keys->gate->levelcomplete, clock ' +
          GILDED.Render.fmtTime(game.state.timeMs) +
          ', steps ' +
          game.state.player.steps +
          ', hearts ' +
          game.state.player.hearts +
          ', map explored ' +
          Math.round(GILDED.Player.exploredFraction(game.state.player, game.state.grid) * 100) +
          '%'
      };
    } catch (err) {
      return { pass: false, log: 'selftest exception: ' + (err && err.message) };
    }
  }

  GILDED.Shots = { prepare: prepare, selftest: selftest };
})();
