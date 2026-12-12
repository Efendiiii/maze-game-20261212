// guardians.js — the stone sentinels that patrol the labyrinth.
// One job: guardian movement (patrol waypoints, chase when close)
// and collision with the player.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  function createGuardian(x, y, rng) {
    return {
      cellX: x,
      cellY: y,
      px: (x + 0.5),
      py: (y + 0.5),
      // Position in tile units (fractional while moving).
      tx: x,
      ty: y,
      target: null,
      pause: 0,
      repathAt: 0, // next time (performance.now ms) a chase re-paths
      phase: rng.next() * Math.PI * 2,
      speedMul: 0.85 + rng.next() * 0.3
    };
  }

  function spawnGuardians(grid, count, rng, avoidCells) {
    var open = [];
    for (var y = 1; y < grid.length - 1; y++) {
      for (var x = 1; x < grid.length - 1; x++) {
        if (grid[y][x] === 0) open.push([x, y]);
      }
    }
    open = rng.shuffle(open);
    var out = [];
    var avoid = {};
    for (var i = 0; i < avoidCells.length; i++) {
      avoid[avoidCells[i][0] + ',' + avoidCells[i][1]] = true;
    }
    for (var j = 0; j < open.length && out.length < count; j++) {
      var c = open[j];
      if (avoid[c[0] + ',' + c[1]]) continue;
      // Keep guardians away from the start corner.
      if (Math.abs(c[0] - 1) + Math.abs(c[1] - 1) < 6) continue;
      out.push(createGuardian(c[0], c[1], rng));
    }
    return out;
  }

  function pickWaypoint(g, grid, rng) {
    var nbs = GILDED.Maze.neighbors4(grid, g.cellX, g.cellY);
    if (!nbs.length) return;
    var next = rng.pick(nbs);
    g.target = { x: next[0], y: next[1] };
  }

  // Move guardians one step. Returns 'caught' when one touches the player.
  function update(guardians, grid, player, dt, cfg, rng, now) {
    var caught = false;
    for (var i = 0; i < guardians.length; i++) {
      var g = guardians[i];
      if (g.pause > 0) {
        g.pause -= dt;
        continue;
      }
      var pdx = player.cellX - g.cellX;
      var pdy = player.cellY - g.cellY;
      var dist = Math.sqrt(pdx * pdx + pdy * pdy);
      var chasing = dist <= cfg.chaseRadius;
      var speed = (chasing ? cfg.guardianChaseSpeed : cfg.guardianPatrolSpeed) * g.speedMul;

      // Chase: re-path toward the player every 500 ms so a guardian
      // follows a runner instead of marching to a stale cell. Patrol
      // keeps its single waypoint until it arrives.
      if (chasing && (!g.target || now >= (g.repathAt || 0))) {
        var path = GILDED.Maze.bfsPath(grid, g.cellX, g.cellY, player.cellX, player.cellY);
        if (path && path.length) {
          g.target = { x: path[0][0], y: path[0][1] };
          g.repathAt = now + 500;
        } else {
          pickWaypoint(g, grid, rng);
        }
      } else if (!g.target) {
        pickWaypoint(g, grid, rng);
      }

      if (g.target) {
        var gx = g.target.x + 0.5;
        var gy = g.target.y + 0.5;
        var dx = gx - g.px;
        var dy = gy - g.py;
        var d = Math.sqrt(dx * dx + dy * dy);
        var step = speed * dt; // tiles this frame
        if (d <= step || d < 0.01) {
          g.px = gx;
          g.py = gy;
          g.cellX = g.target.x;
          g.cellY = g.target.y;
          g.target = null;
          g.pause = chasing ? 0 : 0.25 + rng.next() * 0.5;
        } else {
          g.px += (dx / d) * step;
          g.py += (dy / d) * step;
        }
      }

      // Touch check: guardian position (tile units) against the player's
      // position converted from pixels to tile units.
      var ptx = player.px / player.tilePx;
      var pty = player.py / player.tilePx;
      var ddx = g.px - ptx;
      var ddy = g.py - pty;
      if (ddx * ddx + ddy * ddy < 0.55 * 0.55) caught = true;
    }
    return caught;
  }

  GILDED.Guardians = {
    create: createGuardian,
    spawn: spawnGuardians,
    update: update
  };
})();
