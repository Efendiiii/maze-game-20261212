// config.js — all numbers, level definitions and the palette for
// THE GILDED LABYRINTH. One job: constants, nothing else.
(function () {
  'use strict';

  var GILDED = window.GILDED || (window.GILDED = {});

  GILDED.Config = {
    viewW: 1280,
    viewH: 800,
    hudH: 72,
    // Levels grow: 15x15 -> 31x31. guardians, spikes and chests scale up.
    levels: [
      { size: 15, guardians: 2, spikes: 6, chests: 3, timeAttackSecs: 150 },
      { size: 19, guardians: 2, spikes: 8, chests: 3, timeAttackSecs: 180 },
      { size: 23, guardians: 3, spikes: 12, chests: 4, timeAttackSecs: 210 },
      { size: 27, guardians: 3, spikes: 16, chests: 4, timeAttackSecs: 240 },
      { size: 31, guardians: 4, spikes: 20, chests: 5, timeAttackSecs: 270 }
    ],
    keysPerLevel: 3,
    startHearts: 3,
    // Player speed in tiles per second.
    playerSpeed: 5.4,
    // Torch radius in tiles (fog of war).
    torchRadius: 4.6,
    // Guardian speed in tiles per second (patrol / chase).
    guardianPatrolSpeed: 1.9,
    guardianChaseSpeed: 3.1,
    chaseRadius: 4.5,
    // Extra loops punched into the perfect maze (fraction of walls).
    loopFraction: 0.09,
    // Score values.
    scoreKey: 100,
    scoreChest: 50,
    scoreLevelBonus: 250,
    scoreSecondBonus: 5,

    palette: {
      pageBg: '#0d0a07',
      floorA: '#271d12',
      floorB: '#201710',
      floorEdge: '#171008',
      wallTop: '#8a6f3c',
      wallFace: '#5a4a28',
      wallEdge: '#332712',
      gold: '#f5c542',
      goldDim: '#a8821f',
      emerald: '#2fae7d',
      emeraldDim: '#1d6f50',
      torch: '#ffb347',
      torchGlow: 'rgba(255, 179, 71, 0.20)',
      player: '#e8b34b',
      playerDark: '#8a6420',
      hat: '#7a4a1f',
      guardian: '#7d8a7a',
      guardianEye: '#ff5a4e',
      spike: '#9aa3ad',
      chest: '#8a5a24',
      chestGold: '#f5c542',
      gate: '#f5c542',
      gateLocked: '#6e5a2a',
      key: '#ffd94a',
      hudBg: '#141009',
      hudText: '#f2e3b3',
      hudDim: '#b39b62',
      title: '#f5c542',
      danger: '#ff5a4e',
      fogUnexplored: 'rgba(5, 3, 1, 0.90)',
      fogExplored: 'rgba(5, 3, 1, 0.45)'
    }
  };
})();
