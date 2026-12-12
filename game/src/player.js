// player.js — the explorer: movement, torch light and fog of war.
// One job: the player entity and what it reveals of the maze.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  function createPlayer(startX, startY, tilePx) {
    return {
      // Position in pixels (center of the current cell, smoothly moving).
      px: (startX + 0.5) * tilePx,
      py: (startY + 0.5) * tilePx,
      cellX: startX,
      cellY: startY,
      // Current movement target cell (null when idle).
      targetX: startX,
      targetY: startY,
      moving: false,
      facing: 'down',
      hearts: 3,
      invulnerableUntil: 0,
      // Click-to-move path: list of cells, excluding the current one.
      path: null,
      pathIndex: 0,
      steps: 0,
      // Explored cells: explored[y][x] = true once seen.
      explored: null,
      torchFlicker: 0
    };
  }

  function resetExplored(player, size) {
    var explored = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) row.push(false);
      explored.push(row);
    }
    player.explored = explored;
  }

  // Mark every cell within torch radius as explored. Line of sight is
  // approximated by radius only: walls do not block the reveal, the
  // radius itself is what keeps distant cells dark.
  function reveal(player, grid, radius) {
    if (!player.explored || !grid) return;
    var r = Math.ceil(radius);
    var cx = player.cellX;
    var cy = player.cellY;
    for (var y = cy - r; y <= cy + r; y++) {
      for (var x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || y >= grid.length || x >= grid.length) continue;
        var dx = x - cx;
        var dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) {
          player.explored[y][x] = true;
        }
      }
    }
  }

  function exploredCount(player) {
    if (!player.explored) return 0;
    var n = 0;
    for (var y = 0; y < player.explored.length; y++) {
      for (var x = 0; x < player.explored[y].length; x++) {
        if (player.explored[y][x]) n++;
      }
    }
    return n;
  }

  function exploredFraction(player, grid) {
    if (!player.explored) return 0;
    var open = 0;
    var seen = 0;
    for (var y = 0; y < grid.length; y++) {
      for (var x = 0; x < grid.length; x++) {
        if (grid[y][x] === 0) {
          open++;
          if (player.explored[y][x]) seen++;
        }
      }
    }
    return open ? seen / open : 0;
  }

  GILDED.Player = {
    create: createPlayer,
    resetExplored: resetExplored,
    reveal: reveal,
    exploredCount: exploredCount,
    exploredFraction: exploredFraction
  };
})();
