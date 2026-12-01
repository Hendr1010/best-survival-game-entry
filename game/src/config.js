// SENJA TERAKHIR — Last Ember: tuning constants for the survival game.
// One job: every number the simulation and the renderer agree on.
export const CONFIG = {
  canvasW: 1280,
  canvasH: 720,
  worldW: 2400,
  worldH: 1600,
  tickHz: 60,
  // A full day lasts 240 seconds: morning 0.00-0.45, dusk 0.45-0.62,
  // night 0.62-0.95, dawn 0.95-1.00. Survive to dawn of day 2 to win.
  dayLengthSec: 240,
  startTime: 0.12,
  playerSpeed: 3.1, // px per tick
  playerRadius: 18,
  interactRange: 120, // px from the player
  swingCooldownTicks: 21, // ~0.35 s per axe swing
  treeSwings: 3,
  rockSwings: 3,
  woodPerTree: 3,
  stonePerRock: 3,
  berryPerBush: 2,
  bushRegrowSec: 60,
  rabbitHits: 2,
  meatPerRabbit: 2,
  wolfHits: 3,
  meatPerWolf: 3,
  wolfBiteDamage: 8,
  wolfBiteCooldownTicks: 120,
  wolfSpeed: 2.6,
  wolfChaseRange: 520,
  wolfAttackRange: 34,
  rabbitSpeed: 1.9,
  rabbitFleeRange: 130,
  campfireCost: { wood: 5, stone: 3 },
  fenceCost: { wood: 3 },
  campfireLight: 210,
  torchLight: 140,
  wolfKeepOut: 195, // wolves will not enter this radius of a lit campfire
  hungerMax: 100,
  hungerDrainPerSec: 100 / 300, // empty stomach after ~5 minutes
  starveDamagePerSec: 2,
  berryHunger: 18,
  cookedHunger: 45,
  cookedHeal: 8,
  cookRange: 140, // must stand this close to a campfire to cook
  maxWolvesNight: 3,
  scorePerGather: 10,
  scorePerWolf: 50,
  scorePerBuild: 25,
  scorePerDay: 1000,
};

export const COSTS = {
  campfire: { wood: 5, stone: 3, label: 'Api Unggun' },
  fence: { wood: 3, stone: 0, label: 'Pagar Kayu' },
};
