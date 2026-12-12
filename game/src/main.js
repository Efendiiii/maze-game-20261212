// main.js — game state, the loop, level flow and the autopilot.
// One job: boot the game and run it. Rendering lives in render.js,
// input in input.js, sound in audio.js.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});
  var CFG = GILDED.Config;

  function parseQuery() {
    var out = {};
    var q = window.location.search.replace(/^\?/, '');
    if (!q) return out;
    var parts = q.split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    }
    return out;
  }

  function loadBest() {
    try {
      var raw = window.localStorage.getItem('gilded-best');
      if (raw) {
        var arr = JSON.parse(raw);
        if (arr && arr.length === 5) return arr;
      }
    } catch (e) {
      /* storage unavailable (hosted page) — keep in-memory bests only */
    }
    return [null, null, null, null, null];
  }

  function saveBest(best) {
    try {
      window.localStorage.setItem('gilded-best', JSON.stringify(best));
    } catch (e) {
      /* ignore */
    }
  }

  function createGame(canvas) {
    var ctx = canvas.getContext('2d');
    var audio = GILDED.Audio.create();
    var query = parseQuery();
    var baseSeed = query.seed ? parseInt(query.seed, 10) || 7 : 7;

    var state = {
      screen: 'title',
      mode: 'normal',
      levelIndex: 0,
      levelDef: CFG.levels[0],
      grid: null,
      size: 15,
      tilePx: 32,
      offsetX: 0,
      offsetY: CFG.hudH,
      player: null,
      keys: [],
      keysTaken: 0,
      gate: { x: 1, y: 1, open: false },
      spikes: [],
      chests: [],
      guardians: [],
      score: 0,
      timeMs: 0,
      levelTimeMs: 0,
      levelBestMs: null,
      timeLeftMs: 0,
      bestTimes: loadBest(),
      toast: null,
      shake: 0,
      buttons: [],
      seed: baseSeed,
      autopilot: null,
      guardianRng: null,
      guardiansFrozen: false,
      lastSpikeAt: 0
    };

    function computeLayout() {
      var size = state.size;
      var tile = Math.min(
        44,
        Math.floor((CFG.viewW - 32) / size),
        Math.floor((CFG.viewH - CFG.hudH - 32) / size)
      );
      state.tilePx = tile;
      state.offsetX = Math.floor((CFG.viewW - size * tile) / 2);
      state.offsetY = CFG.hudH + Math.floor((CFG.viewH - CFG.hudH - size * tile) / 2);
      if (state.player) state.player.tilePx = tile;
    }

    function placeLevelObjects(rng) {
      var grid = state.grid;
      var size = state.size;
      var start = { x: 1, y: 1 };
      var far = GILDED.Maze.farthestCells(grid, start.x, start.y);
      // Gate at the farthest cell.
      state.gate = { x: far[0].x, y: far[0].y, open: false };
      // Three keys at far, spread-out cells (skip the gate cell).
      var keys = [];
      var used = {};
      used[far[0].x + ',' + far[0].y] = true;
      used['1,1'] = true;
      for (var i = 0; i < far.length && keys.length < CFG.keysPerLevel; i++) {
        var c = far[i];
        var key = c.x + ',' + c.y;
        if (used[key]) continue;
        // Spread keys: no two keys within 4 cells of each other.
        var ok = true;
        for (var j = 0; j < keys.length; j++) {
          if (Math.abs(keys[j].x - c.x) + Math.abs(keys[j].y - c.y) < 4) ok = false;
        }
        if (!ok) continue;
        used[key] = true;
        keys.push({ x: c.x, y: c.y, taken: false });
      }
      // Fallback: if spread rule starved us, take the next farthest cells.
      for (var k = 0; k < far.length && keys.length < CFG.keysPerLevel; k++) {
        var ck = far[k].x + ',' + far[k].y;
        if (!used[ck]) {
          used[ck] = true;
          keys.push({ x: far[k].x, y: far[k].y, taken: false });
        }
      }
      state.keys = keys;
      state.keysTaken = 0;
      // Spikes on random open cells, never on start/gate/keys.
      var spikes = [];
      var blocked = {};
      blocked['1,1'] = true;
      blocked[state.gate.x + ',' + state.gate.y] = true;
      for (var s = 0; s < keys.length; s++) blocked[keys[s].x + ',' + keys[s].y] = true;
      var tries = 0;
      while (spikes.length < state.levelDef.spikes && tries < 400) {
        tries++;
        var sx = 1 + rng.int(size - 2);
        var sy = 1 + rng.int(size - 2);
        if (grid[sy][sx] !== 0) continue;
        if (blocked[sx + ',' + sy]) continue;
        blocked[sx + ',' + sy] = true;
        spikes.push([sx, sy]);
      }
      state.spikes = spikes;
      // Chests in dead ends (bonus), never on start/gate/keys/spikes.
      var ends = GILDED.Maze.deadEnds(grid);
      ends = rng.shuffle(ends);
      var chests = [];
      for (var c2 = 0; c2 < ends.length && chests.length < state.levelDef.chests; c2++) {
        var e = ends[c2];
        if (blocked[e[0] + ',' + e[1]]) continue;
        blocked[e[0] + ',' + e[1]] = true;
        chests.push({ x: e[0], y: e[1], opened: false });
      }
      state.chests = chests;
      // Guardians spawn away from the start corner.
      var avoid = [{ x: 1, y: 1 }, { x: state.gate.x, y: state.gate.y }];
      for (var g = 0; g < keys.length; g++) avoid.push({ x: keys[g].x, y: keys[g].y });
      state.guardians = GILDED.Guardians.spawn(grid, state.levelDef.guardians, rng, avoid);
    }

    function startLevel(index) {
      var def = CFG.levels[index];
      state.levelIndex = index;
      state.levelDef = def;
      state.size = def.size;
      var rng = GILDED.Random.makeRng(state.seed * 1000 + index * 77 + 13);
      state.grid = GILDED.Maze.generate(def.size, rng, CFG.loopFraction);
      computeLayout();
      state.player = GILDED.Player.create(1, 1, state.tilePx);
      state.player.hearts = CFG.startHearts;
      state.player.tilePx = state.tilePx;
      GILDED.Player.resetExplored(state.player, def.size);
      placeLevelObjects(rng);
      state.levelTimeMs = 0;
      state.timeLeftMs = def.timeAttackSecs * 1000;
      state.levelBestMs = state.bestTimes[index];
      state.toast = null;
      state.shake = 0;
      state.autopilot = null;
      state.guardianRng = GILDED.Random.makeRng(state.seed * 131 + index * 17 + 5);
      state.screen = 'play';
      GILDED.Player.reveal(state.player, state.grid, CFG.torchRadius);
    }

    function start(mode) {
      state.mode = mode || 'normal';
      state.score = 0;
      state.timeMs = 0;
      state.bestTimes = loadBest();
      audio.unlock();
      startLevel(0);
    }

    function toTitle() {
      state.screen = 'title';
      state.buttons = [];
      state.bestTimes = loadBest();
    }

    function levelComplete() {
      var bonus = CFG.scoreLevelBonus;
      if (state.mode === 'normal') {
        bonus += Math.max(0, Math.floor((state.levelDef.timeAttackSecs * 1000 - state.levelTimeMs) / 1000)) * CFG.scoreSecondBonus;
      }
      state.score += bonus;
      var best = state.bestTimes[state.levelIndex];
      if (!best || state.levelTimeMs < best) {
        state.bestTimes[state.levelIndex] = state.levelTimeMs;
        saveBest(state.bestTimes);
      }
      state.levelBestMs = state.bestTimes[state.levelIndex];
      state.screen = 'levelcomplete';
      audio.win();
    }

    function nextLevel() {
      if (state.levelIndex + 1 >= CFG.levels.length) {
        state.screen = 'campaignwin';
        return;
      }
      startLevel(state.levelIndex + 1);
    }

    function gameOver(reason) {
      state.screen = 'gameover';
      state.gameOverReason = reason || 'hearts';
      audio.lose();
    }

    function hurtPlayer() {
      var now = performance.now();
      if (now < state.player.invulnerableUntil) return;
      state.player.hearts -= 1;
      state.shake = 10;
      audio.hurt();
      if (state.player.hearts <= 0) {
        gameOver('hearts');
        return;
      }
      respawnPlayer();
      state.player.invulnerableUntil = now + 2000;
      setToast('Ouch! A heart lost — back to the entrance.');
    }

    function respawnPlayer() {
      var p = state.player;
      p.cellX = 1;
      p.cellY = 1;
      p.px = (1 + 0.5) * state.tilePx;
      p.py = (1 + 0.5) * state.tilePx;
      p.targetX = 1;
      p.targetY = 1;
      p.moving = false;
      p.path = null;
      state.autopilot = null;
    }

    function setToast(text) {
      state.toast = { text: text, alpha: 1 };
    }

    function onCellEnter(x, y, now) {
      // Keys.
      for (var i = 0; i < state.keys.length; i++) {
        var k = state.keys[i];
        if (!k.taken && k.x === x && k.y === y) {
          k.taken = true;
          state.keysTaken += 1;
          state.score += CFG.scoreKey;
          audio.key();
          if (state.keysTaken >= CFG.keysPerLevel) {
            state.gate.open = true;
            audio.gate();
            setToast('THE GATE IS OPEN!  Run for the golden gate.');
          } else {
            setToast('Relic key ' + state.keysTaken + '/' + CFG.keysPerLevel + '  •  +' + CFG.scoreKey);
          }
          break;
        }
      }
      // Chests.
      for (var j = 0; j < state.chests.length; j++) {
        var c = state.chests[j];
        if (!c.opened && c.x === x && c.y === y) {
          c.opened = true;
          state.score += CFG.scoreChest;
          if (state.mode === 'timeattack') state.timeLeftMs += 15000;
          audio.chest();
          setToast('Bonus chest!  +' + CFG.scoreChest + (state.mode === 'timeattack' ? '  •  +15s' : ''));
          break;
        }
      }
      // Spikes.
      for (var s = 0; s < state.spikes.length; s++) {
        if (state.spikes[s][0] === x && state.spikes[s][1] === y) {
          if (now - state.lastSpikeAt > 900) {
            state.lastSpikeAt = now;
            audio.spike();
            hurtPlayer();
          }
          break;
        }
      }
      // Gate.
      if (state.gate.open && state.gate.x === x && state.gate.y === y) {
        levelComplete();
      }
    }

    function tryStep(dir) {
      var p = state.player;
      var dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      var dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      var nx = p.cellX + dx;
      var ny = p.cellY + dy;
      if (GILDED.Maze.isOpen(state.grid, nx, ny)) {
        p.targetX = nx;
        p.targetY = ny;
        p.moving = true;
        p.facing = dir;
        return true;
      }
      return false;
    }

    function updatePlayer(dt, now) {
      var p = state.player;
      var speed = CFG.playerSpeed * state.tilePx; // px per second
      if (!p.moving) {
        // Idle: keyboard first, then the click-to-move path.
        var dir = input.currentDirection();
        if (dir) {
          p.path = null;
          state.autopilot = null;
          tryStep(dir);
        } else if (p.path && p.pathIndex < p.path.length) {
          var next = p.path[p.pathIndex];
          var dx = next[0] - p.cellX;
          var dy = next[1] - p.cellY;
          if (dx === 1) p.facing = 'right';
          else if (dx === -1) p.facing = 'left';
          else if (dy === 1) p.facing = 'down';
          else if (dy === -1) p.facing = 'up';
          p.targetX = next[0];
          p.targetY = next[1];
          p.moving = true;
          p.pathIndex += 1;
        } else if (state.autopilot && state.autopilot.path && state.autopilot.index < state.autopilot.path.length) {
          var an = state.autopilot.path[state.autopilot.index];
          var adx = an[0] - p.cellX;
          var ady = an[1] - p.cellY;
          if (adx === 1) p.facing = 'right';
          else if (adx === -1) p.facing = 'left';
          else if (ady === 1) p.facing = 'down';
          else if (ady === -1) p.facing = 'up';
          p.targetX = an[0];
          p.targetY = an[1];
          p.moving = true;
          state.autopilot.index += 1;
        }
        return;
      }
      // Moving toward the target cell center.
      var tx = (p.targetX + 0.5) * state.tilePx;
      var ty = (p.targetY + 0.5) * state.tilePx;
      var ddx = tx - p.px;
      var ddy = ty - p.py;
      var dist = Math.sqrt(ddx * ddx + ddy * ddy);
      var step = speed * dt;
      if (dist <= step || dist < 0.5) {
        p.px = tx;
        p.py = ty;
        var moved = p.cellX !== p.targetX || p.cellY !== p.targetY;
        p.cellX = p.targetX;
        p.cellY = p.targetY;
        p.moving = false;
        if (moved) {
          p.steps += 1;
          if (p.steps % 2 === 0) audio.step();
          GILDED.Player.reveal(p, state.grid, CFG.torchRadius);
          onCellEnter(p.cellX, p.cellY, now);
        }
        // Chain the next step without waiting a frame.
        updatePlayer(0, now);
        return;
      }
      p.px += (ddx / dist) * step;
      p.py += (ddy / dist) * step;
      GILDED.Player.reveal(p, state.grid, CFG.torchRadius);
    }

    function update(dt, now) {
      if (state.screen !== 'play') return;
      state.timeMs += dt * 1000;
      state.levelTimeMs += dt * 1000;
      if (state.mode === 'timeattack') {
        state.timeLeftMs -= dt * 1000;
        if (state.timeLeftMs <= 0) {
          state.timeLeftMs = 0;
          gameOver('time');
          return;
        }
      }
      if (state.toast) {
        state.toast.alpha -= dt * 0.45;
        if (state.toast.alpha <= 0) state.toast = null;
      }
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
      updatePlayer(dt, now);
      if (state.screen !== 'play') return;
      if (!state.guardiansFrozen) {
        var caught = GILDED.Guardians.update(
          state.guardians, state.grid, state.player, dt, CFG, state.guardianRng, now
        );
        if (caught) hurtPlayer();
      }
    }

    // ---- autopilot (shots + self-test): walk real paths, real rules ----
    // Path that avoids spike cells when possible (autopilot is careful).
    function pathAvoidingSpikes(sx, sy, tx, ty) {
      var grid2 = state.grid.map(function (row) { return row.slice(); });
      for (var i = 0; i < state.spikes.length; i++) {
        grid2[state.spikes[i][1]][state.spikes[i][0]] = 1;
      }
      var path = GILDED.Maze.bfsPath(grid2, sx, sy, tx, ty);
      if (path) return path;
      return GILDED.Maze.bfsPath(state.grid, sx, sy, tx, ty);
    }

    function walkPath(path, maxFrames) {
      if (!path || !path.length) return 0;
      var target = path[path.length - 1];
      state.autopilot = { path: path, index: 0 };
      var frames = 0;
      var limit = maxFrames || 20000;
      var lastProgress = 0;
      var lastIndex = 0;
      var lastSteps = state.player.steps;
      while (state.screen === 'play' && frames < limit) {
        update(1 / 60, performance.now());
        frames++;
        var ap = state.autopilot;
        if (!ap) {
          // Interrupted mid-walk (hurt + respawn clears the autopilot):
          // resume toward the same target instead of giving up the path.
          if (state.player.cellX === target[0] && state.player.cellY === target[1]) break;
          var retry = pathAvoidingSpikes(state.player.cellX, state.player.cellY, target[0], target[1]);
          if (!retry || !retry.length) break;
          state.autopilot = { path: retry, index: 0 };
          lastProgress = 0;
          continue;
        }
        var idx = ap.index;
        if (idx !== lastIndex || state.player.steps !== lastSteps) {
          lastIndex = idx;
          lastSteps = state.player.steps;
          lastProgress = 0;
        } else {
          lastProgress++;
        }
        // Done when the whole path was started and the player stopped.
        if (idx >= path.length && !state.player.moving) break;
        // Stuck (no progress for 3 simulated seconds) — give up the path.
        if (lastProgress > 180) break;
      }
      state.autopilot = null;
      return frames;
    }

    function fastForwardToKeys(n) {
      var walked = [];
      for (var i = 0; i < n; i++) {
        var remaining = state.keys.filter(function (k) { return !k.taken; });
        if (!remaining.length) break;
        // Nearest remaining key by BFS length (avoiding spikes).
        var best = null;
        var bestPath = null;
        for (var j = 0; j < remaining.length; j++) {
          var path = pathAvoidingSpikes(state.player.cellX, state.player.cellY, remaining[j].x, remaining[j].y);
          if (path && (!bestPath || path.length < bestPath.length)) {
            best = remaining[j];
            bestPath = path;
          }
        }
        if (!bestPath) break;
        walkPath(bestPath);
        walked.push({ key: best, steps: state.player.steps, keysTaken: state.keysTaken });
        if (state.screen !== 'play') break;
      }
      return walked;
    }

    function fastForwardWin() {
      fastForwardToKeys(CFG.keysPerLevel);
      if (state.screen !== 'play') return { won: false, reason: 'left play during keys', screen: state.screen };
      var path = pathAvoidingSpikes(state.player.cellX, state.player.cellY, state.gate.x, state.gate.y);
      if (!path) return { won: false, reason: 'no path to gate' };
      walkPath(path);
      return {
        won: state.screen === 'levelcomplete',
        screen: state.screen,
        steps: state.player.steps,
        timeMs: state.timeMs,
        hearts: state.player.hearts
      };
    }

    function movePlayerToPhotoCell() {
      // Central open cell (for the cover framing), reached by a real walk.
      var cx = Math.floor(state.size / 2);
      var cy = Math.floor(state.size / 2);
      var best = null;
      var bestD = 1e9;
      for (var y = 1; y < state.size - 1; y++) {
        for (var x = 1; x < state.size - 1; x++) {
          if (state.grid[y][x] !== 0) continue;
          var d = Math.abs(x - cx) + Math.abs(y - cy);
          if (d < bestD) {
            bestD = d;
            best = { x: x, y: y };
          }
        }
      }
      if (!best) return;
      var path = pathAvoidingSpikes(state.player.cellX, state.player.cellY, best.x, best.y);
      if (path) walkPath(path);
    }

    // Walk toward the golden gate but stop `keepAway` cells short, so the
    // gate is lit by the torch and reads in the frame (cover framing).
    // A real walk: keys on the way are really picked up, the gate may
    // really open — the screenshot shows the true game state.
    function moveTowardGate(keepAway) {
      var path = pathAvoidingSpikes(state.player.cellX, state.player.cellY, state.gate.x, state.gate.y);
      if (!path || path.length <= keepAway) return;
      walkPath(path.slice(0, path.length - keepAway));
    }

    // ---- input wiring ----
    var input = GILDED.Input.create(canvas, {
      onEnter: function () {
        audio.unlock();
        if (state.screen === 'title') start(state.mode);
        else if (state.screen === 'levelcomplete') nextLevel();
        else if (state.screen === 'gameover') startLevel(state.levelIndex);
        else if (state.screen === 'campaignwin') start(state.mode);
        else if (state.screen === 'pause') state.screen = 'play';
      },
      onPause: function () {
        if (state.screen === 'play') state.screen = 'pause';
        else if (state.screen === 'pause') state.screen = 'play';
      },
      onMute: function () {
        var m = audio.toggleMute();
        setToast(m ? 'Muted' : 'Sound on');
      },
      onRestart: function () {
        if (state.screen === 'play' || state.screen === 'pause') startLevel(state.levelIndex);
      },
      onMode: function (mode) {
        if (state.screen === 'title') {
          state.mode = mode;
          start(mode);
        }
      },
      onClick: function (x, y) {
        audio.unlock();
        // Buttons first (title / panels).
        var buttons = state.buttons || [];
        for (var i = 0; i < buttons.length; i++) {
          var b = buttons[i];
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            audio.click();
            if (b.id === 'mode-normal') start('normal');
            else if (b.id === 'mode-timeattack') start('timeattack');
            else if (b.id === 'resume') state.screen = 'play';
            else if (b.id === 'next') nextLevel();
            else if (b.id === 'retry') startLevel(state.levelIndex);
            else if (b.id === 'again') start(state.mode);
            else if (b.id === 'menu') toTitle();
            return;
          }
        }
        // Otherwise: click-to-move in play.
        if (state.screen !== 'play') return;
        var cell = GILDED.Render.cellFromPoint(state, x, y);
        if (!cell) return;
        if (!GILDED.Maze.isOpen(state.grid, cell.x, cell.y)) return;
        var path = GILDED.Maze.bfsPath(state.grid, state.player.cellX, state.player.cellY, cell.x, cell.y);
        if (path && path.length) {
          state.player.path = path;
          state.player.pathIndex = 0;
          state.autopilot = null;
        }
      }
    });

    // ---- boot + loop ----
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt, now);
      GILDED.Render.draw(ctx, state, now);
      window.requestAnimationFrame(frame);
    }

    var game = {
      state: state,
      start: start,
      toTitle: toTitle,
      startLevel: startLevel,
      nextLevel: nextLevel,
      update: update,
      fastForwardToKeys: fastForwardToKeys,
      fastForwardWin: fastForwardWin,
      movePlayerToPhotoCell: movePlayerToPhotoCell,
      moveTowardGate: moveTowardGate,
      canvas: canvas
    };

    // URL-driven modes for the shot driver / self-test.
    if (query.shot) {
      state.guardiansFrozen = true;
      var prepared = GILDED.Shots.prepare(game, query.shot);
      window.__shot = prepared;
      GILDED.Render.draw(ctx, state, performance.now());
      document.title = 'shot-ready:' + query.shot;
    } else if (query.selftest) {
      state.guardiansFrozen = false;
      var result = GILDED.Shots.selftest(game);
      window.__selftest = result;
      GILDED.Render.draw(ctx, state, performance.now());
      document.title = result.pass ? 'selftest-pass' : 'selftest-fail';
    }

    window.requestAnimationFrame(frame);
    return game;
  }

  function boot() {
    var canvas = document.getElementById('game');
    canvas.width = CFG.viewW;
    canvas.height = CFG.viewH;
    var game = createGame(canvas);
    window.GILDED.game = game;
    return game;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  GILDED.Main = { boot: boot, createGame: createGame };
})();
