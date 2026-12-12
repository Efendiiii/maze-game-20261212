// maze.js — maze generation and grid queries.
// One job: build the labyrinth and answer questions about it
// (open cells, shortest paths, farthest cells, dead ends).
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  // Grid uses 1 = wall, 0 = floor. Size is always odd.
  // Cells are (x, y) with x = column, y = row.
  function generate(size, rng, loopFraction) {
    var loopFrac = Math.max(0, Math.min(0.5, loopFraction || 0));
    var grid = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) row.push(1);
      grid.push(row);
    }

    // Recursive backtracker on the odd lattice.
    var stack = [[1, 1]];
    grid[1][1] = 0;
    var dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    while (stack.length) {
      var cur = stack[stack.length - 1];
      var options = [];
      for (var i = 0; i < dirs.length; i++) {
        var nx = cur[0] + dirs[i][0];
        var ny = cur[1] + dirs[i][1];
        if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && grid[ny][nx] === 1) {
          options.push([nx, ny, cur[0] + dirs[i][0] / 2, cur[1] + dirs[i][1] / 2]);
        }
      }
      if (!options.length) {
        stack.pop();
        continue;
      }
      var pick = options[rng.int(options.length)];
      grid[pick[3]][pick[2]] = 0;
      grid[pick[1]][pick[0]] = 0;
      stack.push([pick[0], pick[1]]);
    }

    // Punch loops so the maze is not a single tree: remove a fraction of
    // the walls that separate two floor cells.
    var walls = [];
    for (var wy = 1; wy < size - 1; wy++) {
      for (var wx = 1; wx < size - 1; wx++) {
        if (grid[wy][wx] !== 1) continue;
        var horiz = grid[wy][wx - 1] === 0 && grid[wy][wx + 1] === 0;
        var vert = grid[wy - 1][wx] === 0 && grid[wy + 1][wx] === 0;
        if (horiz || vert) walls.push([wx, wy]);
      }
    }
    walls = rng.shuffle(walls);
    var toRemove = Math.floor(walls.length * loopFrac);
    for (var w = 0; w < toRemove; w++) {
      grid[walls[w][1]][walls[w][0]] = 0;
    }
    return grid;
  }

  function isOpen(grid, x, y) {
    return (
      x >= 0 && y >= 0 && y < grid.length && x < grid[0].length && grid[y][x] === 0
    );
  }

  function neighbors4(grid, x, y) {
    var out = [];
    var d = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < d.length; i++) {
      var nx = x + d[i][0];
      var ny = y + d[i][1];
      if (isOpen(grid, nx, ny)) out.push([nx, ny]);
    }
    return out;
  }

  // BFS distances from (sx, sy) over open cells. Returns a 2D array
  // with -1 for unreachable cells.
  function bfsDistances(grid, sx, sy) {
    var size = grid.length;
    var dist = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) row.push(-1);
      dist.push(row);
    }
    if (!isOpen(grid, sx, sy)) return dist;
    dist[sy][sx] = 0;
    var queue = [[sx, sy]];
    var head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var nbs = neighbors4(grid, cur[0], cur[1]);
      for (var i = 0; i < nbs.length; i++) {
        var nx = nbs[i][0];
        var ny = nbs[i][1];
        if (dist[ny][nx] === -1) {
          dist[ny][nx] = dist[cur[1]][cur[0]] + 1;
          queue.push([nx, ny]);
        }
      }
    }
    return dist;
  }

  // BFS shortest path from (sx, sy) to (tx, ty). Returns a list of
  // cells excluding the start, or null when unreachable.
  function bfsPath(grid, sx, sy, tx, ty) {
    if (!isOpen(grid, tx, ty)) return null;
    var size = grid.length;
    var prev = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) row.push(null);
      prev.push(row);
    }
    var queue = [[sx, sy]];
    prev[sy][sx] = [-1, -1];
    var head = 0;
    var found = false;
    while (head < queue.length && !found) {
      var cur = queue[head++];
      var nbs = neighbors4(grid, cur[0], cur[1]);
      for (var i = 0; i < nbs.length; i++) {
        var nx = nbs[i][0];
        var ny = nbs[i][1];
        if (prev[ny][nx] === null) {
          prev[ny][nx] = [cur[0], cur[1]];
          if (nx === tx && ny === ty) {
            found = true;
            break;
          }
          queue.push([nx, ny]);
        }
      }
    }
    if (!found && !(sx === tx && sy === ty)) return null;
    var path = [];
    var cx = tx;
    var cy = ty;
    while (!(cx === sx && cy === sy)) {
      path.push([cx, cy]);
      var p = prev[cy][cx];
      cx = p[0];
      cy = p[1];
    }
    path.reverse();
    return path;
  }

  // Cells sorted by BFS distance from (sx, sy), farthest first.
  function farthestCells(grid, sx, sy) {
    var dist = bfsDistances(grid, sx, sy);
    var cells = [];
    for (var y = 0; y < grid.length; y++) {
      for (var x = 0; x < grid.length; x++) {
        if (dist[y][x] > 0) cells.push({ x: x, y: y, d: dist[y][x] });
      }
    }
    cells.sort(function (a, b) {
      return b.d - a.d;
    });
    return cells;
  }

  // Dead ends: open cells with exactly one open neighbour.
  function deadEnds(grid) {
    var out = [];
    for (var y = 1; y < grid.length - 1; y++) {
      for (var x = 1; x < grid.length - 1; x++) {
        if (grid[y][x] === 0 && neighbors4(grid, x, y).length === 1) {
          out.push([x, y]);
        }
      }
    }
    return out;
  }

  GILDED.Maze = {
    generate: generate,
    isOpen: isOpen,
    neighbors4: neighbors4,
    bfsDistances: bfsDistances,
    bfsPath: bfsPath,
    farthestCells: farthestCells,
    deadEnds: deadEnds
  };
})();
