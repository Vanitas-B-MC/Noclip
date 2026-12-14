import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, hashInt, mulberry32, noise2 } from './rng.js';
import { box, flat, cylinder } from './geom.js';
import { signTexture, labelTexture } from './textures.js';

export const CHUNK = 8; // cases par côté de chunk
const WALL = 0.2; // épaisseur des murs
const SPAWN_SAFE = 1; // cases autour du départ sans mur

// Types d'arêtes
const OPEN = 0;
const FULL = 1;
const DOOR = 2;

// Ressources partagées pour les objets à ramasser
const bottleGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.26, 10);
const capGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8);
const batteryGeo = new THREE.BoxGeometry(0.08, 0.16, 0.08);
const noteGeo = new THREE.PlaneGeometry(0.24, 0.3);
noteGeo.rotateX(-Math.PI / 2);
const SHARED_GEOS = new Set([bottleGeo, capGeo, batteryGeo, noteGeo]);
let itemMats = null;
function getItemMats() {
  if (!itemMats) {
    const label = labelTexture();
    itemMats = {
      bottle: new THREE.MeshLambertMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.75 }),
      label: new THREE.MeshLambertMaterial({ map: label }),
      cap: new THREE.MeshLambertMaterial({ color: 0x3a7bd5 }),
      battery: new THREE.MeshLambertMaterial({ color: 0x2b2b2b, emissive: 0x112211 }),
      batteryTop: new THREE.MeshBasicMaterial({ color: 0x7dff6b }),
      note: new THREE.MeshLambertMaterial({ color: 0xf2ecd9, emissive: 0x222018, side: THREE.DoubleSide }),
    };
  }
  return itemMats;
}

export class World {
  constructor(scene, level, seed) {
    this.scene = scene;
    this.level = level;
    this.seed = seed;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.mats = level.materials();
    this.chunks = new Map();
    this.collected = new Set();
    this.size = CHUNK * level.cell;
    this.flickerOn = true;
    this.exitMats = this.makeExitMaterials();
  }

  // ------------------------------------------------------------ Règles
  density(gx, gz) {
    const L = this.level;
    const n = noise2(gx * 0.09, gz * 0.09, this.seed + 7);
    return Math.min(0.85, Math.max(0.04, L.murs + (n - 0.5) * L.variation));
  }

  // Case de sortie d'un chunk (ou null) : déterministe pour que les voisins soient d'accord
  exitCell(cx, cz) {
    if ((cx === 0 && cz === 0) || hash(cx, cz, this.seed, 77) >= this.level.sortie.chance) return null;
    return [Math.floor(hash(cx, cz, this.seed, 78) * CHUNK), Math.floor(hash(cx, cz, this.seed, 79) * CHUNK)];
  }

  isExitCell(gx, gz) {
    const cx = Math.floor(gx / CHUNK);
    const cz = Math.floor(gz / CHUNK);
    const e = this.exitCell(cx, cz);
    return !!e && e[0] === gx - cx * CHUNK && e[1] === gz - cz * CHUNK;
  }

  // Arête ouest ('w') ou sud ('s') de la case (gx, gz)
  edge(gx, gz, dir) {
    if (Math.abs(gx) <= SPAWN_SAFE && Math.abs(gz) <= SPAWN_SAFE) return OPEN;
    // la case de sortie est toujours ouverte (sinon elle pourrait être inaccessible)
    if (this.isExitCell(gx, gz) || (dir === 'w' ? this.isExitCell(gx - 1, gz) : this.isExitCell(gx, gz - 1))) return OPEN;
    const salt = dir === 'w' ? 1 : 3;
    if (hash(gx, gz, this.seed, salt) >= this.density(gx, gz)) return OPEN;
    return hash(gx, gz, this.seed, salt + 1) < this.level.portes ? DOOR : FULL;
  }

  // Une case contient-elle des murs sur ses 4 côtés (cellule fermée) ?
  cellClosed(gx, gz) {
    return this.edge(gx, gz, 'w') === FULL && this.edge(gx + 1, gz, 'w') === FULL
      && this.edge(gx, gz, 's') === FULL && this.edge(gx, gz + 1, 's') === FULL;
  }

  // ------------------------------------------------------------ Chunks
  update(px, pz, radius = 2) {
    const ccx = Math.floor(px / this.size);
    const ccz = Math.floor(pz / this.size);
    // chunk le plus proche manquant : on en construit un par image pour éviter les saccades
    let best = null;
    let bestD = Infinity;
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const k = `${ccx + dx},${ccz + dz}`;
        if (this.chunks.has(k)) continue;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = [ccx + dx, ccz + dz];
        }
      }
    }
    if (best) this.buildChunk(best[0], best[1]);
    // le chunk du joueur et ses voisins directs sont construits immédiatement
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!this.chunks.has(`${ccx + dx},${ccz + dz}`)) this.buildChunk(ccx + dx, ccz + dz);
      }
    }
    for (const [k, ch] of this.chunks) {
      if (Math.abs(ch.cx - ccx) > radius + 1 || Math.abs(ch.cz - ccz) > radius + 1) {
        this.disposeChunk(ch);
        this.chunks.delete(k);
      }
    }
  }

  buildChunk(cx, cz) {
    const L = this.level;
    const cs = L.cell;
    const H = L.hauteur;
    const size = this.size;
    const ox = cx * size;
    const oz = cz * size;
    const group = new THREE.Group();
    const geos = {};
    const add = (key, geo) => (geos[key] ||= []).push(geo);
    const boxes = [];
    const lights = [];
    const items = [];
    const exits = [];
    const dark = [];
    const rng = mulberry32(hashInt(cx, cz, this.seed, 99));

    add('sol', flat(ox + size / 2, 0, oz + size / 2, size, size, L.tileSol));
    add('plafond', flat(ox + size / 2, H, oz + size / 2, size, size, L.tilePlafond, true));

    const exitCell = this.exitCell(cx, cz);

    for (let i = 0; i < CHUNK; i++) {
      for (let j = 0; j < CHUNK; j++) {
        const gx = cx * CHUNK + i;
        const gz = cz * CHUNK + j;
        const x0 = gx * cs;
        const z0 = gz * cs;
        const w = this.edge(gx, gz, 'w');
        const s = this.edge(gx, gz, 's');
        if (w) this.wall(add, boxes, x0, z0, 'z', w === DOOR);
        if (s) this.wall(add, boxes, x0, z0, 'x', s === DOOR);

        const nearSpawn = Math.abs(gx) <= SPAWN_SAFE && Math.abs(gz) <= SPAWN_SAFE;
        const isExit = exitCell && exitCell[0] === i && exitCell[1] === j;

        // Pilier au coin de la case si aucun mur n'y arrive
        if (!nearSpawn && hash(gx, gz, this.seed, 5) < L.piliers
          && !w && !s && !this.edge(gx - 1, gz, 's') && !this.edge(gx, gz - 1, 'w')) {
          const p = L.pilierTaille;
          add('pilier', box(x0, H / 2, z0, p, H, p, L.tileMur, H));
          boxes.push({ minX: x0 - p / 2, maxX: x0 + p / 2, minZ: z0 - p / 2, maxZ: z0 + p / 2 });
          L.decorPilier?.(add, x0, z0, p, H);
        }

        // Lumières
        const cxm = x0 + cs / 2;
        const czm = z0 + cs / 2;
        const lum = L.lumieres;
        const onGrid = ((gx % lum.pas) + lum.pas) % lum.pas === 0 && ((gz % lum.pas) + lum.pas) % lum.pas === 0;
        if (onGrid && hash(gx, gz, this.seed, 11) > lum.absentes) {
          const r = hash(gx, gz, this.seed, 12);
          const state = nearSpawn ? 'on' : r < lum.eteintes ? 'off' : r < lum.eteintes + lum.clignote ? 'flick' : 'on';
          const key = state === 'on' ? 'lumOn' : state === 'off' ? 'lumOff' : 'lumFlick';
          L.lampe(add, key, cxm, czm, H, hash(gx, gz, this.seed, 13));
          if (state !== 'off') lights.push({ x: cxm, z: czm, flick: state === 'flick', warm: hash(gx, gz, this.seed, 14) });
          else dark.push({ x: cxm, z: czm });
        } else {
          dark.push({ x: cxm, z: czm });
        }

        if (isExit) {
          const ex = this.makeExit(cxm, czm, Math.floor(hash(gx, gz, 3) * 4) * (Math.PI / 2));
          group.add(ex);
          exits.push({ x: cxm, z: czm });
          continue;
        }
        if (nearSpawn) continue;

        // Décor propre au niveau
        L.decor?.({
          add, boxes, rng, x0, z0, cs, H, gx, gz, w, s,
          wE: this.edge(gx + 1, gz, 'w'), sN: this.edge(gx, gz + 1, 's'),
          r: hash(gx, gz, this.seed, 21),
        });

        // Objets à ramasser
        const ri = hash(gx, gz, this.seed, 31);
        let kind = null;
        if (ri < L.objets.eau) kind = 'eau';
        else if (ri < L.objets.eau + L.objets.pile) kind = 'pile';
        else if (ri < L.objets.eau + L.objets.pile + L.objets.note) kind = 'note';
        if (kind) {
          const key = `${L.id}:${gx}:${gz}`;
          if (!this.collected.has(key)) {
            const px = x0 + cs * (0.3 + hash(gx, gz, 32) * 0.4);
            const pz = z0 + cs * (0.3 + hash(gx, gz, 33) * 0.4);
            const mesh = this.makeItem(kind);
            mesh.position.set(px, 0, pz);
            group.add(mesh);
            items.push({ key, kind, x: px, z: pz, mesh, noteIndex: hashInt(gx, gz, this.seed, 34) });
          }
        }
      }
    }

    for (const [key, list] of Object.entries(geos)) {
      const merged = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, this.mats[key]);
      group.add(mesh);
    }

    this.group.add(group);
    this.chunks.set(`${cx},${cz}`, { cx, cz, group, boxes, lights, items, exits, dark });
  }

  // Mur sur l'arête ouest (axe z) ou sud (axe x) de la case dont le coin est (x0, z0)
  wall(add, boxes, x0, z0, axis, door) {
    const L = this.level;
    const cs = L.cell;
    const H = L.hauteur;
    // segment le long de l'arête, de `from` à `to` (en mètres depuis le coin), entre y0 et y1
    const seg = (from, to, y0, y1, collide) => {
      const len = to - from;
      if (len <= 0.01) return;
      const mid = (from + to) / 2;
      const h = y1 - y0;
      const cx = axis === 'x' ? x0 + mid : x0;
      const cz = axis === 'x' ? z0 : z0 + mid;
      const w = axis === 'x' ? len : WALL;
      const d = axis === 'x' ? WALL : len;
      add('mur', box(cx, y0 + h / 2, cz, w, h, d, L.tileMur, H));
      if (collide) boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
    };
    const e = WALL / 2; // on déborde un peu aux extrémités pour fermer les angles
    if (!door) {
      seg(-e, cs + e, 0, H, true);
      return;
    }
    const gap = L.porte.largeur;
    const dh = Math.min(L.porte.hauteur, H - 0.25);
    const a = (cs - gap) / 2;
    seg(-e, a, 0, H, true);
    seg(cs - a, cs + e, 0, H, true);
    seg(a, cs - a, dh, H, false); // linteau : on passe dessous
  }

  // ------------------------------------------------------------ Sorties
  makeExitMaterials() {
    const s = this.level.sortie;
    if (s.type === 'noclip') {
      // copie légèrement « fausse » du papier peint
      return { glitch: new THREE.MeshLambertMaterial({ map: this.mats.mur.map.clone(), emissive: 0x2a2408, side: THREE.DoubleSide }) };
    }
    return {
      frame: new THREE.MeshLambertMaterial({ color: s.cadre }),
      void: new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }),
      sign: new THREE.MeshBasicMaterial({ map: signTexture(s.texte, s.fond, s.encre), fog: false }),
    };
  }

  makeExit(x, z, rot) {
    const m = this.exitMats;
    const g = new THREE.Group();
    if (this.level.sortie.type === 'noclip') {
      const H = this.level.hauteur;
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, H), m.glitch));
      g.children[0].position.y = H / 2;
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      return g;
    }
    const frame = mergeGeometries([
      box(-0.68, 1.15, 0, 0.16, 2.3, 0.3),
      box(0.68, 1.15, 0, 0.16, 2.3, 0.3),
      box(0, 2.36, 0, 1.52, 0.16, 0.3),
      box(0, 1.15, -0.2, 1.52, 2.3, 0.1),
    ]);
    g.add(new THREE.Mesh(frame, m.frame));
    const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.28), m.void);
    voidPlane.position.set(0, 1.14, 0.02);
    g.add(voidPlane);
    const back = voidPlane.clone();
    back.rotation.y = Math.PI;
    back.position.z = -0.27;
    g.add(back);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.28), m.sign);
    sign.position.set(0, 2.62, 0.16);
    g.add(sign);
    const sign2 = sign.clone();
    sign2.rotation.y = Math.PI;
    sign2.position.z = -0.31;
    g.add(sign2);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    g.userData.exit = true;
    return g;
  }

  // ------------------------------------------------------------ Objets
  makeItem(kind) {
    const m = getItemMats();
    const g = new THREE.Group();
    if (kind === 'eau') {
      const b = new THREE.Mesh(bottleGeo, m.bottle);
      b.position.y = 0.13;
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.1, 10, 1, true), m.label);
      label.position.y = 0.12;
      const cap = new THREE.Mesh(capGeo, m.cap);
      cap.position.y = 0.285;
      g.add(b, label, cap);
    } else if (kind === 'pile') {
      const b = new THREE.Mesh(batteryGeo, m.battery);
      b.position.y = 0.08;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.04), m.batteryTop);
      top.position.y = 0.17;
      g.add(b, top);
    } else {
      const n = new THREE.Mesh(noteGeo, m.note);
      n.position.y = 0.01;
      n.rotation.y = Math.random() * Math.PI;
      g.add(n);
    }
    g.userData.kind = kind;
    return g;
  }

  collect(item) {
    this.collected.add(item.key);
    item.mesh.removeFromParent();
    for (const ch of this.chunks.values()) {
      const i = ch.items.indexOf(item);
      if (i >= 0) ch.items.splice(i, 1);
    }
  }

  // ------------------------------------------------------------ Requêtes
  chunksAround(x, z, r = 1) {
    const ccx = Math.floor(x / this.size);
    const ccz = Math.floor(z / this.size);
    const out = [];
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const ch = this.chunks.get(`${ccx + dx},${ccz + dz}`);
        if (ch) out.push(ch);
      }
    }
    return out;
  }

  collidersNear(x, z, range = 2) {
    const out = [];
    for (const ch of this.chunksAround(x, z, 1)) {
      for (const b of ch.boxes) {
        if (b.maxX < x - range || b.minX > x + range || b.maxZ < z - range || b.minZ > z + range) continue;
        out.push(b);
      }
    }
    return out;
  }

  nearestLights(x, z, n) {
    const list = [];
    for (const ch of this.chunksAround(x, z, 1)) {
      for (const l of ch.lights) list.push({ l, d: (l.x - x) ** 2 + (l.z - z) ** 2 });
    }
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, n).map((e) => ({ ...e.l, dist: Math.sqrt(e.d) }));
  }

  nearestExit(x, z) {
    let best = null;
    let bd = Infinity;
    for (const ch of this.chunksAround(x, z, 2)) {
      for (const e of ch.exits) {
        const d = Math.hypot(e.x - x, e.z - z);
        if (d < bd) {
          bd = d;
          best = { ...e, dist: d };
        }
      }
    }
    return best;
  }

  itemsNear(x, z, range) {
    const out = [];
    for (const ch of this.chunksAround(x, z, 1)) {
      for (const it of ch.items) {
        const d = Math.hypot(it.x - x, it.z - z);
        if (d < range) out.push({ item: it, dist: d });
      }
    }
    return out.sort((a, b) => a.dist - b.dist);
  }

  // Animation des objets (petite rotation) et clignotement des lampes
  animate(time, tension) {
    const flickRate = 0.12 + tension * 0.5;
    const n = Math.sin(time * 37.1) * Math.sin(time * 13.7 + 1.3);
    this.flickerOn = !(n > 1 - flickRate * 1.4);
    this.mats.lumFlick.color.copy(this.flickerOn ? this.mats.lumOn.color : this.mats.lumOff.color);
    // le mur « noclip » tressaute par à-coups
    const g = this.exitMats.glitch;
    if (g) g.map.offset.set(Math.sin(time * 9) > 0.6 ? Math.random() * 0.15 : 0, Math.sin(time * 2.3) * 0.02);
    for (const ch of this.chunks.values()) {
      for (const it of ch.items) {
        if (it.kind !== 'note') {
          it.mesh.rotation.y = time * 1.2;
          it.mesh.position.y = 0.05 + Math.sin(time * 2 + it.x) * 0.02;
        }
      }
    }
  }

  disposeChunk(ch) {
    ch.group.removeFromParent();
    ch.group.traverse((o) => {
      if (o.isMesh && !SHARED_GEOS.has(o.geometry)) o.geometry.dispose();
    });
  }

  dispose() {
    for (const ch of this.chunks.values()) this.disposeChunk(ch);
    this.chunks.clear();
    this.group.removeFromParent();
    for (const m of Object.values(this.mats)) {
      m.map?.dispose();
      m.dispose();
    }
    for (const m of Object.values(this.exitMats)) {
      m.map?.dispose();
      m.dispose();
    }
  }
}

// Collision cercle (joueur) contre boîtes alignées
export function resolveCollisions(pos, radius, boxes) {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const b of boxes) {
      const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (radius - d);
        pos.z += (dz / d) * (radius - d);
      } else {
        // centre à l'intérieur de la boîte : sortie par le côté le plus proche
        const pushes = [
          [b.minX - radius - pos.x, 0], [b.maxX + radius - pos.x, 0],
          [0, b.minZ - radius - pos.z], [0, b.maxZ + radius - pos.z],
        ];
        pushes.sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]));
        pos.x += pushes[0][0];
        pos.z += pushes[0][1];
      }
      moved = true;
    }
    if (!moved) break;
  }
}
