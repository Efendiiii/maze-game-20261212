// render.js — everything drawn on the canvas: the maze, the entities,
// the HUD, the minimap and every screen.
// One job: turn game state into pixels. No logic, no input.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  function cellHash(x, y) {
    var h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }

  function fmtTime(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawButton(ctx, b, now) {
    var pal = GILDED.Config.palette;
    var hover = b.hover;
    ctx.save();
    ctx.fillStyle = hover ? '#3d2f16' : '#2a2113';
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.gold;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    ctx.restore();
  }

  // ---- world ----

  function drawMaze(ctx, st) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    var ox = st.offsetX;
    var oy = st.offsetY;
    var size = st.size;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var px = ox + x * t;
        var py = oy + y * t;
        if (st.grid[y][x] === 1) {
          // Stone wall block: dark face, lighter top edge, gold flecks.
          ctx.fillStyle = pal.wallFace;
          ctx.fillRect(px, py, t, t);
          ctx.fillStyle = pal.wallTop;
          ctx.fillRect(px, py, t, Math.max(2, t * 0.16));
          ctx.fillStyle = pal.wallEdge;
          ctx.fillRect(px, py + t - Math.max(2, t * 0.12), t, Math.max(2, t * 0.12));
          var h = cellHash(x, y);
          if (h > 0.72) {
            ctx.fillStyle = 'rgba(245, 197, 66, 0.5)';
            ctx.fillRect(px + t * 0.3, py + t * 0.35, t * 0.14, t * 0.14);
            ctx.fillRect(px + t * 0.6, py + t * 0.6, t * 0.1, t * 0.1);
          } else if (h > 0.45) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.fillRect(px + t * 0.25, py + t * 0.3, t * 0.5, t * 0.4);
          }
        } else {
          // Floor tile with a checker tint and a speck of texture.
          ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
          ctx.fillRect(px, py, t, t);
          var hf = cellHash(x + 100, y + 100);
          if (hf > 0.8) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
            ctx.fillRect(px + t * 0.2, py + t * 0.2, t * 0.22, t * 0.22);
          }
          ctx.fillStyle = pal.floorEdge;
          ctx.fillRect(px, py + t - 1, t, 1);
          ctx.fillRect(px + t - 1, py, 1, t);
        }
      }
    }
  }

  function drawSpikes(ctx, st) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    for (var i = 0; i < st.spikes.length; i++) {
      var s = st.spikes[i];
      var px = st.offsetX + s[0] * t;
      var py = st.offsetY + s[1] * t;
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(px + t * 0.1, py + t * 0.55, t * 0.8, t * 0.35);
      ctx.fillStyle = pal.spike;
      for (var k = 0; k < 3; k++) {
        var bx = px + t * (0.2 + k * 0.28);
        ctx.beginPath();
        ctx.moveTo(bx - t * 0.09, py + t * 0.62);
        ctx.lineTo(bx, py + t * 0.18);
        ctx.lineTo(bx + t * 0.09, py + t * 0.62);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawChests(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    for (var i = 0; i < st.chests.length; i++) {
      var c = st.chests[i];
      var px = st.offsetX + c.x * t;
      var py = st.offsetY + c.y * t;
      ctx.save();
      ctx.translate(px + t / 2, py + t / 2);
      if (c.opened) {
        ctx.globalAlpha = 0.55;
      }
      ctx.fillStyle = pal.chest;
      roundRect(ctx, -t * 0.3, -t * 0.16, t * 0.6, t * 0.42, 3);
      ctx.fill();
      ctx.fillStyle = pal.chestGold;
      ctx.fillRect(-t * 0.04, -t * 0.16, t * 0.08, t * 0.42);
      if (!c.opened) {
        ctx.fillStyle = pal.gold;
        ctx.beginPath();
        ctx.arc(0, -t * 0.02, t * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawKeys(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    for (var i = 0; i < st.keys.length; i++) {
      var k = st.keys[i];
      if (k.taken) continue;
      var bob = Math.sin(now / 300 + i * 1.7) * t * 0.08;
      var cx = st.offsetX + (k.x + 0.5) * t;
      var cy = st.offsetY + (k.y + 0.5) * t + bob;
      var r = t * 0.26;
      ctx.save();
      ctx.shadowColor = pal.key;
      ctx.shadowBlur = t * 0.5;
      ctx.fillStyle = pal.key;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.7, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.7, cy);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawGate(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    var g = st.gate;
    var cx = st.offsetX + (g.x + 0.5) * t;
    var cy = st.offsetY + (g.y + 0.5) * t;
    ctx.save();
    if (g.open) {
      var pulse = 0.6 + 0.4 * Math.sin(now / 240);
      ctx.shadowColor = pal.gold;
      ctx.shadowBlur = t * 0.9 * pulse;
    } else {
      // Locked gate must still read as "the exit" from across the maze:
      // gold-dim pillars and a slowly pulsing outline around its cell.
      var lpulse = 0.3 + 0.2 * Math.sin(now / 400);
      ctx.strokeStyle = 'rgba(245, 197, 66, ' + lpulse.toFixed(3) + ')';
      ctx.lineWidth = Math.max(2, t * 0.06);
      ctx.strokeRect(cx - t * 0.48, cy - t * 0.48, t * 0.96, t * 0.96);
    }
    // Arch: two pillars and a lintel. Locked pillars are gold-dim, not
    // mud, so the gate is findable even before it opens.
    ctx.fillStyle = g.open ? pal.gold : pal.goldDim;
    ctx.fillRect(cx - t * 0.42, cy - t * 0.34, t * 0.16, t * 0.68);
    ctx.fillRect(cx + t * 0.26, cy - t * 0.34, t * 0.16, t * 0.68);
    ctx.fillRect(cx - t * 0.42, cy - t * 0.42, t * 0.84, t * 0.16);
    ctx.shadowBlur = 0;
    // Doorway: dark when locked, glowing gold when open.
    if (g.open) {
      var grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 0.5);
      grad.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
      grad.addColorStop(1, 'rgba(245, 197, 66, 0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy + t * 0.06, t * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#191008';
      ctx.fillRect(cx - t * 0.26, cy - t * 0.26, t * 0.52, t * 0.6);
      // Three keyholes showing progress.
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = i < st.keysTaken ? pal.gold : '#4a3a1a';
        ctx.beginPath();
        ctx.arc(cx - t * 0.16 + i * t * 0.16, cy - t * 0.1, t * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGuardians(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    for (var i = 0; i < st.guardians.length; i++) {
      var g = st.guardians[i];
      var cx = st.offsetX + g.px * t;
      var cy = st.offsetY + g.py * t;
      var r = t * 0.3;
      var bob = Math.sin(now / 400 + g.phase) * t * 0.03;
      ctx.save();
      ctx.translate(cx, cy + bob);
      // Stone body.
      ctx.fillStyle = pal.guardian;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.8, 0, Math.PI);
      ctx.fill();
      // Crack.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = Math.max(1, t * 0.04);
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.5);
      ctx.lineTo(-r * 0.1, 0);
      ctx.lineTo(-r * 0.35, r * 0.5);
      ctx.stroke();
      // Glowing eyes.
      ctx.fillStyle = pal.guardianEye;
      ctx.shadowColor = pal.guardianEye;
      ctx.shadowBlur = t * 0.3;
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.32, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    var p = st.player;
    var cx = st.offsetX + p.px;
    var cy = st.offsetY + p.py;
    var r = t * 0.3;
    ctx.save();
    // Blink while invulnerable.
    if (now < p.invulnerableUntil && Math.floor(now / 120) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    // Torch glow behind the player.
    var flick = 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 47);
    var glowR = t * cfgTorchPx(st) * flick;
    var grad = ctx.createRadialGradient(cx, cy, r, cx, cy, glowR);
    grad.addColorStop(0, 'rgba(255, 179, 71, 0.28)');
    grad.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = pal.player;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.playerDark;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.3, r * 0.75, 0, Math.PI);
    ctx.fill();
    // Explorer hat: wide brim + dome.
    ctx.fillStyle = pal.hat;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.28, r * 1.05, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.32, r * 0.55, Math.PI, 0);
    ctx.fill();
    // Torch flame in hand.
    var fx = cx + r * 0.75;
    var fy = cy - r * 0.1 + Math.sin(now / 130) * 2;
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.moveTo(fx, fy - r * 0.55);
    ctx.quadraticCurveTo(fx + r * 0.3, fy, fx, fy + r * 0.25);
    ctx.quadraticCurveTo(fx - r * 0.3, fy, fx, fy - r * 0.55);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(fx, fy - r * 0.05, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function cfgTorchPx(st) {
    return st.tilePx * 4.6;
  }

  function drawFog(ctx, st) {
    var pal = GILDED.Config.palette;
    var t = st.tilePx;
    var p = st.player;
    var radius = GILDED.Config.torchRadius;
    for (var y = 0; y < st.size; y++) {
      for (var x = 0; x < st.size; x++) {
        var explored = p.explored && p.explored[y][x];
        var dx = x - p.cellX;
        var dy = y - p.cellY;
        var d = Math.sqrt(dx * dx + dy * dy);
        var px = st.offsetX + x * t;
        var py = st.offsetY + y * t;
        if (!explored) {
          ctx.fillStyle = pal.fogUnexplored;
          ctx.fillRect(px, py, t + 1, t + 1);
        } else if (d > radius) {
          ctx.fillStyle = pal.fogExplored;
          ctx.fillRect(px, py, t + 1, t + 1);
        }
      }
    }
  }

  // ---- HUD + minimap ----

  function drawHud(ctx, st) {
    var pal = GILDED.Config.palette;
    var W = GILDED.Config.viewW;
    ctx.save();
    ctx.fillStyle = pal.hudBg;
    ctx.fillRect(0, 0, W, GILDED.Config.hudH);
    ctx.fillStyle = pal.gold;
    ctx.fillRect(0, GILDED.Config.hudH - 2, W, 2);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.hudText;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('LEVEL ' + (st.levelIndex + 1) + '/5', 20, 26);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = pal.hudDim;
    ctx.fillText(st.mode === 'timeattack' ? 'TIME ATTACK' : 'NORMAL', 20, 52);

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.hudText;
    ctx.font = 'bold 24px Georgia, serif';
    var timeText = st.mode === 'timeattack' ? fmtTime(st.timeLeftMs) : fmtTime(st.timeMs);
    if (st.mode === 'timeattack' && st.timeLeftMs < 30000) ctx.fillStyle = pal.danger;
    ctx.fillText('TIME ' + timeText, W / 2 - 130, 36);
    ctx.fillStyle = pal.hudText;
    ctx.fillText('STEPS ' + st.player.steps, W / 2 + 60, 36);

    ctx.textAlign = 'right';
    // Keys: three diamonds, well clear of the KEYS text to their right.
    var kx = W - 420;
    ctx.fillStyle = pal.key;
    for (var i = 0; i < 3; i++) {
      ctx.save();
      if (i >= st.keysTaken) ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(kx + i * 30, 24);
      ctx.lineTo(kx + i * 30 + 8, 36);
      ctx.lineTo(kx + i * 30, 48);
      ctx.lineTo(kx + i * 30 - 8, 36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = pal.hudText;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('KEYS ' + st.keysTaken + '/3', W - 220, 36);
    // Hearts.
    ctx.font = '22px Georgia, serif';
    var hearts = '';
    for (var h = 0; h < 3; h++) hearts += h < st.player.hearts ? '♥' : '♡';
    ctx.fillStyle = pal.danger;
    ctx.fillText(hearts, W - 110, 36);
    ctx.fillStyle = pal.hudDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('SCORE ' + st.score, W - 20, 58);
    ctx.restore();
  }

  function drawMinimap(ctx, st) {
    var pal = GILDED.Config.palette;
    var size = st.size;
    var cell = size <= 19 ? 6 : size <= 27 ? 5 : 4;
    var w = size * cell;
    var h = size * cell;
    var x0 = GILDED.Config.viewW - w - 14;
    var y0 = GILDED.Config.hudH + 12;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 4, 0.85)';
    ctx.strokeStyle = pal.goldDim;
    ctx.lineWidth = 1;
    roundRect(ctx, x0 - 6, y0 - 6, w + 12, h + 12, 6);
    ctx.fill();
    ctx.stroke();
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (st.grid[y][x] === 1) continue;
        var explored = st.player.explored && st.player.explored[y][x];
        ctx.fillStyle = explored ? '#8a6f2f' : '#241b10';
        ctx.fillRect(x0 + x * cell, y0 + y * cell, cell - 1, cell - 1);
      }
    }
    // Gate.
    ctx.fillStyle = st.gate.open ? pal.gold : pal.gateLocked;
    ctx.fillRect(x0 + st.gate.x * cell, y0 + st.gate.y * cell, cell, cell);
    // Keys.
    ctx.fillStyle = pal.key;
    for (var i = 0; i < st.keys.length; i++) {
      if (st.keys[i].taken) continue;
      ctx.fillRect(x0 + st.keys[i].x * cell, y0 + st.keys[i].y * cell, cell, cell);
    }
    // Guardians.
    ctx.fillStyle = pal.guardianEye;
    for (var j = 0; j < st.guardians.length; j++) {
      ctx.fillRect(
        x0 + Math.floor(st.guardians[j].px) * cell,
        y0 + Math.floor(st.guardians[j].py) * cell,
        cell,
        cell
      );
    }
    // Player.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + (st.player.cellX + 0.5) * cell, y0 + (st.player.cellY + 0.5) * cell, cell * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.hudDim;
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAP', x0 + w / 2, y0 + h + 16);
    ctx.restore();
  }

  function drawToast(ctx, st) {
    if (!st.toast || !st.toast.text) return;
    var pal = GILDED.Config.palette;
    ctx.save();
    ctx.globalAlpha = Math.min(1, st.toast.alpha);
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    var w = ctx.measureText(st.toast.text).width + 44;
    var x = (GILDED.Config.viewW - w) / 2;
    var y = GILDED.Config.hudH + 18;
    ctx.fillStyle = 'rgba(10, 7, 4, 0.85)';
    ctx.strokeStyle = pal.gold;
    roundRect(ctx, x, y, w, 40, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.gold;
    ctx.textBaseline = 'middle';
    ctx.fillText(st.toast.text, GILDED.Config.viewW / 2, y + 21);
    ctx.restore();
  }

  // ---- screens ----

  function drawTitle(ctx, st, now) {
    var pal = GILDED.Config.palette;
    var W = GILDED.Config.viewW;
    var H = GILDED.Config.viewH;
    ctx.save();
    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, W, H);
    // Temple silhouette: concentric arches.
    ctx.strokeStyle = 'rgba(245, 197, 66, 0.16)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.62, 120 + i * 46, Math.PI, 0);
      ctx.stroke();
    }
    // Torch glows at the sides.
    for (var s = -1; s <= 1; s += 2) {
      var fx = W / 2 + s * 420;
      var grad = ctx.createRadialGradient(fx, 300, 4, fx, 300, 150);
      grad.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
      grad.addColorStop(1, 'rgba(255, 179, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, 300, 150, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.title;
    ctx.font = 'bold 74px Georgia, serif';
    ctx.shadowColor = pal.gold;
    ctx.shadowBlur = 24;
    ctx.fillText('THE GILDED', W / 2, 190);
    ctx.fillText('LABYRINTH', W / 2, 268);
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.hudDim;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Five levels. Three relics each. One golden gate.', W / 2, 316);
    ctx.fillStyle = pal.hudText;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('WASD / Arrows to move  •  Click a tile to walk there  •  P pause  •  M mute  •  R restart', W / 2, 380);
    ctx.fillText('Collect 3 relic keys to open the golden gate. Dodge the stone guardians and the spikes.', W / 2, 410);
    // Mode buttons.
    st.buttons = [];
    var b1 = { id: 'mode-normal', label: '▶  NORMAL', x: W / 2 - 300, y: 460, w: 280, h: 56 };
    var b2 = { id: 'mode-timeattack', label: 'TIME ATTACK', x: W / 2 + 20, y: 460, w: 280, h: 56 };
    st.buttons.push(b1, b2);
    drawButton(ctx, b1, now);
    drawButton(ctx, b2, now);
    ctx.fillStyle = pal.hudDim;
    ctx.font = '16px Georgia, serif';
    // Unplayed levels have no best time yet — show a dash, never 00:00.
    var best = st.bestTimes && st.bestTimes.length
      ? 'Best times: ' + st.bestTimes.map(function (b, i) { return 'L' + (i + 1) + ' ' + (b ? fmtTime(b) : '—'); }).join('  ·  ')
      : 'No best times yet — be the first to escape.';
    ctx.fillText(best, W / 2, 560);
    ctx.fillStyle = pal.hudDim;
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Press ENTER to start  •  1 Normal  •  2 Time Attack', W / 2, 600);
    ctx.restore();
  }

  function drawPanel(ctx, st, title, lines, buttons, now) {
    var pal = GILDED.Config.palette;
    var W = GILDED.Config.viewW;
    var H = GILDED.Config.viewH;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 1, 0.72)';
    ctx.fillRect(0, 0, W, H);
    var pw = 560;
    var ph = 150 + lines.length * 36 + (buttons.length ? 90 : 20);
    var px = (W - pw) / 2;
    var py = (H - ph) / 2;
    ctx.fillStyle = '#1a130a';
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.title;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(title, W / 2, py + 64);
    ctx.fillStyle = pal.hudText;
    ctx.font = '21px Georgia, serif';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], W / 2, py + 116 + i * 36);
    }
    st.buttons = [];
    var bw = 240;
    var total = buttons.length * (bw + 20) - 20;
    var bx = (W - total) / 2;
    for (var j = 0; j < buttons.length; j++) {
      var b = { id: buttons[j].id, label: buttons[j].label, x: bx + j * (bw + 20), y: py + ph - 76, w: bw, h: 52 };
      st.buttons.push(b);
      drawButton(ctx, b, now);
    }
    ctx.restore();
  }

  function drawWorld(ctx, st, now) {
    ctx.save();
    if (st.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
    }
    drawMaze(ctx, st);
    drawSpikes(ctx, st);
    drawChests(ctx, st, now);
    drawKeys(ctx, st, now);
    drawGate(ctx, st, now);
    drawGuardians(ctx, st, now);
    drawPlayer(ctx, st, now);
    drawFog(ctx, st);
    ctx.restore();
    drawHud(ctx, st);
    drawMinimap(ctx, st);
    drawToast(ctx, st);
  }

  function draw(ctx, st, now) {
    var pal = GILDED.Config.palette;
    ctx.clearRect(0, 0, GILDED.Config.viewW, GILDED.Config.viewH);
    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, GILDED.Config.viewW, GILDED.Config.viewH);
    if (st.screen === 'title') {
      drawTitle(ctx, st, now);
      return;
    }
    drawWorld(ctx, st, now);
    if (st.screen === 'pause') {
      drawPanel(ctx, st, 'PAUSED', ['Take a breath, explorer.', 'P or click RESUME to continue.'], [{ id: 'resume', label: '▶  RESUME' }], now);
    } else if (st.screen === 'levelcomplete') {
      drawPanel(
        ctx, st, 'LEVEL COMPLETE',
        [
          'Time  ' + fmtTime(st.levelTimeMs) + '   •   Steps  ' + st.player.steps + '   •   Score  ' + st.score,
          st.levelBestMs ? 'Best time this level: ' + fmtTime(st.levelBestMs) : 'First clear of this level!'
        ],
        [{ id: 'next', label: 'NEXT LEVEL  ▶' }],
        now
      );
    } else if (st.screen === 'gameover') {
      drawPanel(
        ctx, st, 'THE TEMPLE CLAIMS YOU',
        ['Out of hearts on level ' + (st.levelIndex + 1) + '.', 'Score ' + st.score + '  •  The relics wait for another run.'],
        [{ id: 'retry', label: '↻  TRY AGAIN' }, { id: 'menu', label: 'MENU' }],
        now
      );
    } else if (st.screen === 'campaignwin') {
      drawPanel(
        ctx, st, 'THE GOLDEN RELIC IS YOURS',
        [
          'All five levels escaped. Total time ' + fmtTime(st.timeMs) + '.',
          'Steps ' + st.player.steps + '  •  Final score ' + st.score
        ],
        [{ id: 'again', label: '↻  PLAY AGAIN' }, { id: 'menu', label: 'MENU' }],
        now
      );
    }
  }

  // Map a canvas point to a maze cell (null when outside the maze).
  function cellFromPoint(st, x, y) {
    var cx = Math.floor((x - st.offsetX) / st.tilePx);
    var cy = Math.floor((y - st.offsetY) / st.tilePx);
    if (cx < 0 || cy < 0 || cx >= st.size || cy >= st.size) return null;
    return { x: cx, y: cy };
  }

  GILDED.Render = {
    draw: draw,
    fmtTime: fmtTime,
    cellFromPoint: cellFromPoint
  };
})();
