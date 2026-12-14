import * as THREE from 'three';
import { World } from './world.js';
import { LEVELS } from './levels.js';
import { Player } from './player.js';
import { Entities } from './entities.js';
import { AudioEngine } from './audio.js';
import { PostFX } from './postfx.js';
import { HUD } from './hud.js';
import { noteFor, notesCount } from './notes.js';

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x000000, 3, 30);
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 80);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
scene.add(hemi);

// Lampes du plafond les plus proches (pool fixe : pas de recompilation de shaders)
const POOL = 6;
const pool = [];
for (let i = 0; i < POOL; i++) {
  const l = new THREE.PointLight(0xffffff, 0, 8, 1);
  scene.add(l);
  pool.push({ light: l, src: null });
}

// Lampe torche
const flashlight = new THREE.SpotLight(0xfff4dd, 0, 20, 0.48, 0.45, 1);
flashlight.position.set(0.15, -0.12, 0);
flashlight.target.position.set(0, 0, -1);
camera.add(flashlight);
camera.add(flashlight.target);

const postfx = new PostFX(renderer, scene, camera);

// ---------------------------------------------------------------------------
// État
// ---------------------------------------------------------------------------
const hud = new HUD();
const audio = new AudioEngine();
const player = new Player(camera);
const entities = new Entities(scene);
const keys = new Set();

let state = 'title'; // title | playing | paused | reading | transition | dead | end
let world = null;
let level = LEVELS[0];
let levelIndex = 0;
let sanity = 100;
let battery = 100;
let water = 0;
let flashOn = false;
let elapsed = 0; // temps total de la cassette
let levelTime = 0;
let tension = 0;
let poolTimer = 0;
let lastExit = null;
let nearestEntity = null;
let progress = loadProgress();

const settings = loadSettings();
applySettings();

// ---------------------------------------------------------------------------
// Progression & options (localStorage)
// ---------------------------------------------------------------------------
function loadProgress() {
  try {
    return { maxLevel: 0, notes: [], ...JSON.parse(localStorage.getItem('noclip-progress') || '{}') };
  } catch {
    return { maxLevel: 0, notes: [] };
  }
}

function saveProgress() {
  try {
    localStorage.setItem('noclip-progress', JSON.stringify(progress));
  } catch {
    /* rien */
  }
}

function loadSettings() {
  const def = { sens: 1, bright: 1, quality: 0.75, vhs: true };
  try {
    return { ...def, ...JSON.parse(localStorage.getItem('noclip-settings') || '{}') };
  } catch {
    return def;
  }
}

function applySettings() {
  player.sensitivity = 0.0022 * settings.sens;
  renderer.toneMappingExposure = settings.bright;
  postfx.enabled = settings.vhs;
  resize();
  document.getElementById('opt-sens').value = settings.sens;
  document.getElementById('opt-bright').value = settings.bright;
  document.getElementById('opt-quality').value = String(settings.quality);
  document.getElementById('opt-vhs').checked = settings.vhs;
  document.getElementById('opt-vol').value = audio.volume;
  try {
    localStorage.setItem('noclip-settings', JSON.stringify(settings));
  } catch {
    /* rien */
  }
}

document.getElementById('opt-sens').oninput = (e) => { settings.sens = Number(e.target.value); applySettings(); };
document.getElementById('opt-bright').oninput = (e) => { settings.bright = Number(e.target.value); applySettings(); };
document.getElementById('opt-quality').onchange = (e) => { settings.quality = Number(e.target.value); applySettings(); };
document.getElementById('opt-vhs').onchange = (e) => { settings.vhs = e.target.checked; applySettings(); };
document.getElementById('opt-vol').oninput = (e) => audio.setVolume(Number(e.target.value));

// ---------------------------------------------------------------------------
// Niveaux
// ---------------------------------------------------------------------------
function loadLevel(index) {
  levelIndex = index;
  level = LEVELS[index];
  if (world) world.dispose();
  world = new World(scene, level, Math.floor(Math.random() * 1e9));

  scene.fog.color.setHex(level.fond);
  scene.fog.near = level.fog.near;
  scene.fog.far = level.fog.far;
  scene.background.setHex(level.fond);
  hemi.color.setHex(level.hemi.ciel);
  hemi.groundColor.setHex(level.hemi.sol);
  // Three.js (r155+) utilise des unités physiques : x π pour retrouver des valeurs « classiques »
  hemi.intensity = level.hemi.intensite * Math.PI;
  for (const p of pool) {
    p.light.color.setHex(level.pointLight.color);
    p.light.distance = level.pointLight.distance;
    p.light.intensity = 0;
    p.src = null;
  }
  camera.far = level.fog.far + 10;
  camera.updateProjectionMatrix();

  const c = level.cell / 2;
  player.spawn(c, c, Math.floor(Math.random() * 4) * (Math.PI / 2));
  world.update(player.pos.x, player.pos.z);
  entities.setLevel(level.entites);
  audio.setLevel(level.ambiance);
  hud.setLevel(level);
  levelTime = 0;
  lastExit = null;
  poolTimer = 0;

  if (index > progress.maxLevel) {
    progress.maxLevel = index;
    saveProgress();
  }
}

function startRun(index = 0) {
  audio.ensure();
  sanity = 100;
  battery = 100;
  water = index > 0 ? 1 : 0;
  flashOn = false;
  elapsed = 0;
  player.distance = 0;
  loadLevel(index);
  hud.showScreen(null);
  hud.levelCard(level);
  state = 'transition';
  setTimeout(() => {
    if (state === 'transition') state = 'playing';
  }, 1800);
  lockPointer();
}

function nextLevel() {
  if (levelIndex >= LEVELS.length - 1) {
    finish();
    return;
  }
  state = 'transition';
  audio.staticBurst(1.4);
  postfx.glitch = 1.2;
  setTimeout(() => {
    loadLevel(levelIndex + 1);
    hud.levelCard(level);
    sanity = Math.min(100, sanity + 25);
    setTimeout(() => {
      if (state === 'transition') state = 'playing';
    }, 1800);
  }, 450);
}

function die(kind) {
  state = 'dead';
  flashOn = false;
  document.exitPointerLock?.();
  const stats = statsText();
  if (kind === 'entite') {
    audio.scream();
    postfx.glitch = 2;
    hud.death('SIGNAL PERDU', 'Quelque chose souriait dans le noir. Il t\'a rattrapé.', stats);
  } else {
    audio.staticBurst(2);
    hud.death('ESPRIT ÉPUISÉ', 'Le bourdonnement a fini par tout recouvrir. Tu t\'es assis contre un mur et tu n\'as plus bougé.', stats);
  }
}

function finish() {
  state = 'end';
  document.exitPointerLock?.();
  audio.staticBurst(2.5);
  hud.end(statsText());
}

function statsText() {
  const min = Math.floor(elapsed / 60);
  const sec = Math.floor(elapsed % 60);
  return `Temps : ${min} min ${String(sec).padStart(2, '0')} · Distance : ${Math.round(player.distance)} m · `
    + `Niveau atteint : ${level.code} · Notes trouvées : ${progress.notes.length}/${notesCount()}`;
}

function toMenu() {
  state = 'title';
  document.exitPointerLock?.();
  hud.showScreen('title');
  hud.renderLevelSelect(progress.maxLevel, (i) => startRun(i));
}

// ---------------------------------------------------------------------------
// Entrées
// ---------------------------------------------------------------------------
function lockPointer() {
  const p = renderer.domElement.requestPointerLock?.();
  if (p && p.catch) p.catch(() => { /* le navigateur refuse parfois juste après Échap */ });
}

document.getElementById('btn-start').onclick = () => startRun(0);
document.getElementById('btn-resume').onclick = () => {
  hud.showScreen(null);
  state = 'playing';
  lockPointer();
};
document.getElementById('btn-quit').onclick = toMenu;
document.getElementById('btn-retry').onclick = () => {
  const i = levelIndex;
  startRun(i);
};
document.getElementById('btn-menu').onclick = toMenu;
document.getElementById('btn-again').onclick = () => startRun(0);
document.getElementById('btn-end-menu').onclick = toMenu;
document.getElementById('note').onclick = closeNote;

renderer.domElement.addEventListener('click', () => {
  if (state === 'playing' && document.pointerLockElement !== renderer.domElement) lockPointer();
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked && (state === 'playing' || state === 'reading')) {
    if (state === 'reading') closeNote();
    state = 'paused';
    hud.showScreen('pause');
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement && state === 'playing') {
    player.look(e.movementX, e.movementY);
  }
});

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyM') audio.toggleMute();
  if (state === 'reading' && (e.code === 'KeyE' || e.code === 'Escape')) {
    closeNote();
    return;
  }
  if (state !== 'playing') return;
  if (e.code === 'KeyF') {
    if (battery > 0) {
      flashOn = !flashOn;
      audio.click();
    } else {
      hud.message('La lampe est vide.');
    }
  } else if (e.code === 'KeyE') {
    tryReadNote();
  } else if (e.code === 'KeyR') {
    if (water > 0 && sanity < 100) {
      water--;
      sanity = Math.min(100, sanity + 35);
      audio.pickup('eau');
      hud.message('Tu bois l\'eau d\'amande. Ton esprit s\'éclaircit.');
    } else if (water === 0) {
      hud.message('Tu n\'as pas d\'eau d\'amande.');
    }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function nearestNote() {
  return world.itemsNear(player.pos.x, player.pos.z, 1.7).find((n) => n.item.kind === 'note');
}

function tryReadNote() {
  const n = nearestNote();
  if (!n) return;
  const note = noteFor(level.id, n.item.noteIndex);
  world.collect(n.item);
  audio.pickup('note');
  if (!progress.notes.includes(note.id)) {
    progress.notes.push(note.id);
    saveProgress();
  }
  hud.showNote(note);
  state = 'reading';
}

function closeNote() {
  hud.hideNote();
  if (state === 'reading') state = 'playing';
}

// ---------------------------------------------------------------------------
// Taille
// ---------------------------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * (settings?.quality ?? 0.75));
  renderer.setSize(w, h);
  postfx?.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------------------
// Boucle
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function updateLightPool(dt) {
  poolTimer -= dt;
  if (poolTimer <= 0) {
    poolTimer = 0.15;
    const near = world.nearestLights(player.pos.x, player.pos.z, POOL);
    pool.forEach((p, i) => {
      p.src = near[i] || null;
      if (p.src) p.light.position.set(p.src.x, level.hauteur - 0.35, p.src.z);
    });
  }
  const base = level.pointLight.intensite * Math.PI;
  for (const p of pool) {
    if (!p.src) {
      p.light.intensity = 0;
      continue;
    }
    const on = !p.src.flick || world.flickerOn;
    // les lumières faiblissent quand une entité approche
    p.light.intensity = on ? base * (1 - tension * 0.5) : 0;
  }
}

function play(dt) {
  levelTime += dt;
  elapsed += dt;

  player.update(dt, keys, world);
  world.update(player.pos.x, player.pos.z);

  // Lampe torche
  if (flashOn) {
    battery = Math.max(0, battery - dt * 1.0);
    if (battery <= 0) {
      flashOn = false;
      hud.message('La lampe s\'éteint…');
      audio.click();
    }
  }
  flashlight.intensity = flashOn ? 7 * Math.PI * (battery < 15 && Math.random() < 0.08 ? 0.2 : 1) : 0;

  // Entités
  const ent = entities.update(dt, player, flashOn, keys.has('ShiftLeft') || keys.has('ShiftRight'));
  nearestEntity = ent.count ? entities.list.reduce((a, e) => {
    const d = Math.hypot(e.sprite.position.x - player.pos.x, e.sprite.position.z - player.pos.z);
    return !a || d < a.dist ? { x: e.sprite.position.x, z: e.sprite.position.z, dist: d } : a;
  }, null) : null;
  const targetTension = nearestEntity ? Math.max(0, 1 - nearestEntity.dist / 14) : 0;
  tension += (targetTension - tension) * Math.min(1, dt * 2);
  if (ent.caught) {
    die('entite');
    return;
  }

  // Lumières
  world.animate(elapsed, tension);
  updateLightPool(dt);

  // Santé mentale
  const nearLight = pool[0].src ? pool[0].src.dist : 99;
  let drain = level.santePerte;
  if (!flashOn && nearLight > level.cell * 1.6) drain += 0.25; // dans le noir
  if (nearestEntity && nearestEntity.dist < 12) drain += (1 - nearestEntity.dist / 12) * 2;
  sanity -= drain * dt;
  if (sanity <= 0) {
    sanity = 0;
    die('folie');
    return;
  }

  // Objets
  for (const { item } of world.itemsNear(player.pos.x, player.pos.z, 1.0)) {
    if (item.kind === 'eau') {
      world.collect(item);
      water++;
      audio.pickup('eau');
      hud.message('+1 eau d\'amande  [R] pour boire');
    } else if (item.kind === 'pile') {
      world.collect(item);
      battery = Math.min(100, battery + 45);
      audio.pickup('pile');
      hud.message('Pile récupérée : lampe rechargée');
    }
  }
  hud.prompt(nearestNote() ? '[E] Lire la note' : '');

  // Sortie
  lastExit = world.nearestExit(player.pos.x, player.pos.z);
  if (lastExit && lastExit.dist < 0.75) {
    nextLevel();
  }
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (state === 'playing') play(dt);
  else if (world && (state === 'transition' || state === 'reading')) {
    world.animate(elapsed, tension);
    updateLightPool(0);
  }

  // effets sonores et visuels
  audio.update(dt, { x: player.pos.x, z: player.pos.z, yaw: player.yaw }, {
    playing: state === 'playing',
    exit: lastExit,
    entityPos: nearestEntity,
    entityDist: nearestEntity?.dist ?? 99,
    sanity,
    flickerOn: world ? world.flickerOn : true,
  });
  if (state === 'playing' || state === 'reading') {
    hud.update({ battery, flashlight: flashOn, sanity, stamina: player.stamina, water, elapsed });
  }

  if (world) {
    const madness = Math.max(0, 1 - sanity / 60);
    postfx.render(time, madness * madness * 0.9 + tension * 0.35, dt);
  } else {
    renderer.clear();
  }
}

// Pas du joueur
player.onStep = (running) => audio.footstep(level.surface, running);

// ---------------------------------------------------------------------------
toMenu();
loop();

// Accès pour le débogage dans la console : window.noclip
window.noclip = {
  get world() { return world; }, player, entities, audio,
  goto: (i) => startRun(i),
  get state() { return state; },
};
