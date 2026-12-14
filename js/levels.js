import * as THREE from 'three';
import { box, flat, cylinder } from './geom.js';
import * as T from './textures.js';

// Matériau texturé (Lambert : rapide et un peu "rétro")
const tex = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, ...extra });
const col = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function disc(x, y, z, r) {
  const g = new THREE.CircleGeometry(r, 14);
  g.rotateX(-Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

// ===========================================================================
// LEVEL 0 — Le Lobby
// ===========================================================================
const level0 = {
  id: 0,
  code: 'LEVEL 0',
  nom: 'The Lobby',
  intro: 'Moquette humide. Papier peint jaune. Le bourdonnement des néons ne s\'arrête jamais.',
  cell: 3.2,
  hauteur: 2.8,
  murs: 0.3,
  variation: 0.55,
  portes: 0.35,
  piliers: 0.05,
  pilierTaille: 0.5,
  porte: { largeur: 1.3, hauteur: 2.25 },
  tileMur: 1.6,
  tileSol: 2.2,
  tilePlafond: 1.2,
  fond: 0x9c8c4e,
  fog: { near: 4, far: 34 },
  hemi: { ciel: 0xfff3c8, sol: 0x8a7a40, intensite: 1.0 },
  pointLight: { color: 0xfff2cc, intensite: 1.6, distance: 8, nombre: 6 },
  lumieres: { pas: 1, absentes: 0.12, eteintes: 0.06, clignote: 0.05 },
  objets: { eau: 0.012, pile: 0.006, note: 0.012 },
  // Pas de porte au Level 0 : on en sort en « noclippant » à travers un mur instable.
  sortie: { type: 'noclip', chance: 0.16 },
  entites: { max: 0 },
  santePerte: 0.05,
  surface: 'moquette',
  ambiance: { hum: 1, hiss: 0.8, rumble: 0.1, gouttes: 0.1, metal: 0, electrique: 0, pas: 0.25 },

  materials() {
    return {
      sol: tex(T.carpetLobby()),
      plafond: tex(T.ceilingTiles()),
      mur: tex(T.wallpaperLobby()),
      pilier: tex(T.wallpaperLobby()),
      lumOn: new THREE.MeshBasicMaterial({ color: 0xfffbe6 }),
      lumOff: col(0x6e6a58),
      lumFlick: new THREE.MeshBasicMaterial({ color: 0xfffbe6 }),
      tache: new THREE.MeshLambertMaterial({ map: T.stainTexture(), transparent: true, depthWrite: false }),
    };
  },

  lampe(add, key, x, z, H) {
    add(key, box(x, H - 0.02, z, 1.2, 0.04, 0.6));
  },

  decor(c) {
    if (c.r < 0.07) {
      const s = 1 + c.rng() * 1.4;
      add2(c, 'tache', flat(c.x0 + c.cs * (0.3 + c.rng() * 0.4), 0.006, c.z0 + c.cs * (0.3 + c.rng() * 0.4), s, s, s));
    }
  },
};

function add2(c, key, geo) {
  c.add(key, geo);
}

// ===========================================================================
// LEVEL 1 — Zone habitable
// ===========================================================================
const level1 = {
  id: 1,
  code: 'LEVEL 1',
  nom: 'Zone habitable',
  intro: 'Un entrepôt de béton noyé de brume. Des caisses de ravitaillement, des flaques, et des coupures de courant.',
  cell: 4.2,
  hauteur: 4.2,
  murs: 0.22,
  variation: 0.5,
  portes: 0.45,
  piliers: 0.3,
  pilierTaille: 0.8,
  porte: { largeur: 1.6, hauteur: 2.6 },
  tileMur: 2.5,
  tileSol: 3,
  tilePlafond: 2,
  fond: 0x2b2d2e,
  fog: { near: 1.5, far: 26 },
  hemi: { ciel: 0xd6e2ea, sol: 0x3a3a36, intensite: 0.22 },
  pointLight: { color: 0xe8f2ff, intensite: 3.2, distance: 11, nombre: 6 },
  lumieres: { pas: 1, absentes: 0.35, eteintes: 0.18, clignote: 0.1 },
  objets: { eau: 0.015, pile: 0.014, note: 0.01 },
  sortie: { chance: 0.14, texte: 'MAINTENANCE', fond: '#0b3a16', encre: '#7dff95', cadre: 0x4a4a46 },
  entites: { max: 1, intervalle: [35, 60], vitesse: 1.7 },
  santePerte: 0.09,
  surface: 'beton',
  ambiance: { hum: 0.6, hiss: 0.5, rumble: 0.5, gouttes: 1, metal: 0.3, electrique: 0, pas: 0.4 },

  materials() {
    return {
      sol: tex(T.concreteFloor()),
      plafond: tex(T.darkCeiling([70, 70, 68])),
      mur: tex(T.concreteWall()),
      pilier: tex(T.concreteWall()),
      danger: tex(T.hazardTexture()),
      lumOn: new THREE.MeshBasicMaterial({ color: 0xeef6ff }),
      lumOff: col(0x555a5e),
      lumFlick: new THREE.MeshBasicMaterial({ color: 0xeef6ff }),
      cadre: col(0x3c3f42),
      caisse: tex(T.crateTexture()),
      flaque: new THREE.MeshPhongMaterial({ color: 0x1e2224, shininess: 90, specular: 0x667788, transparent: true, opacity: 0.85 }),
      baril: col(0x2f5d8a),
    };
  },

  lampe(add, key, x, z, H, r) {
    const alongX = r < 0.5;
    const [w, d] = alongX ? [2.4, 0.14] : [0.14, 2.4];
    add('cadre', box(x, H - 0.03, z, alongX ? 2.5 : 0.26, 0.05, alongX ? 0.26 : 2.5));
    add(key, box(x, H - 0.09, z, w, 0.06, d));
  },

  decorPilier(add, x, z, p) {
    add('danger', box(x, 0.45, z, p + 0.02, 0.5, p + 0.02, 1, 0.5));
  },

  decor(c) {
    const { x0, z0, cs, rng } = c;
    if (c.r < 0.09) {
      // pile de caisses
      const n = 1 + Math.floor(rng() * 3);
      const bx = x0 + cs * (0.25 + rng() * 0.5);
      const bz = z0 + cs * (0.25 + rng() * 0.5);
      for (let i = 0; i < n; i++) {
        const s = 0.7 + rng() * 0.3;
        const ox = i === 2 ? 0 : (i - 0.5) * 0.95;
        const y = i === 2 ? 0.75 + s / 2 : s / 2;
        c.add('caisse', box(bx + ox, y, bz, s, s, s, s, s));
      }
      const half = n >= 2 ? 1.0 : 0.45;
      c.boxes.push({ minX: bx - half, maxX: bx + half, minZ: bz - 0.5, maxZ: bz + 0.5 });
    } else if (c.r < 0.16) {
      const r = 0.6 + rng() * 1.1;
      c.add('flaque', disc(x0 + cs * (0.3 + rng() * 0.4), 0.008, z0 + cs * (0.3 + rng() * 0.4), r));
    } else if (c.r < 0.2) {
      const bx = x0 + cs * (0.2 + rng() * 0.6);
      const bz = z0 + cs * (0.2 + rng() * 0.6);
      c.add('baril', cylinder(bx, 0.45, bz, 0.3, 0.9, 'y', 12));
      c.boxes.push({ minX: bx - 0.3, maxX: bx + 0.3, minZ: bz - 0.3, maxZ: bz + 0.3 });
    }
  },
};

// ===========================================================================
// LEVEL 2 — Les tuyaux
// ===========================================================================
const level2 = {
  id: 2,
  code: 'LEVEL 2',
  nom: 'Pipe Dreams',
  intro: 'Des couloirs de service étroits et brûlants. Les tuyaux sifflent. Quelque chose cogne au loin.',
  cell: 2.4,
  hauteur: 2.7,
  murs: 0.5,
  variation: 0.35,
  portes: 0.5,
  piliers: 0.0,
  pilierTaille: 0.4,
  porte: { largeur: 1.0, hauteur: 2.05 },
  tileMur: 1.4,
  tileSol: 1.2,
  tilePlafond: 1.5,
  fond: 0x140f0b,
  fog: { near: 1, far: 22 },
  hemi: { ciel: 0xffb070, sol: 0x201510, intensite: 0.12 },
  pointLight: { color: 0xffa04a, intensite: 2.6, distance: 7, nombre: 6 },
  lumieres: { pas: 2, absentes: 0.25, eteintes: 0.2, clignote: 0.15 },
  objets: { eau: 0.018, pile: 0.022, note: 0.012 },
  sortie: { chance: 0.12, texte: 'SERVICE', fond: '#2b2400', encre: '#ffd23c', cadre: 0x3a3028 },
  entites: { max: 2, intervalle: [25, 45], vitesse: 2.1 },
  santePerte: 0.13,
  surface: 'metal',
  ambiance: { hum: 0.3, hiss: 1.2, rumble: 1, gouttes: 0.6, metal: 1, electrique: 0, pas: 0.5 },

  materials() {
    return {
      sol: tex(T.grateFloor()),
      plafond: tex(T.darkCeiling([44, 38, 34])),
      mur: tex(T.rustyMetal()),
      pilier: tex(T.rustyMetal()),
      lumOn: new THREE.MeshBasicMaterial({ color: 0xffc27a }),
      lumOff: col(0x3a3028),
      lumFlick: new THREE.MeshBasicMaterial({ color: 0xffc27a }),
      cadre: col(0x1e1b18),
      tuyau: col(0x6d6358),
      tuyauRouille: col(0x7a4a2a),
      vanne: col(0xa8322a),
    };
  },

  lampe(add, key, x, z, H) {
    add('cadre', cylinder(x, H - 0.2, z, 0.012, 0.4, 'y', 4));
    add('cadre', box(x, H - 0.43, z, 0.16, 0.06, 0.16));
    add(key, box(x, H - 0.5, z, 0.1, 0.1, 0.1));
  },

  decor(c) {
    const { x0, z0, cs, H, rng } = c;
    const heights = [H - 0.28, H - 0.5];
    const pipe = (alongX, fixed) => {
      heights.forEach((y, i) => {
        const r = i === 0 ? 0.09 : 0.06;
        const key = (c.gx + c.gz + i) % 3 === 0 ? 'tuyauRouille' : 'tuyau';
        if (alongX) c.add(key, cylinder(x0 + cs / 2, y, fixed, r, cs, 'x', 8));
        else c.add(key, cylinder(fixed, y, z0 + cs / 2, r, cs, 'z', 8));
      });
    };
    // tuyaux le long des murs de la case
    if (c.w) pipe(false, x0 + 0.24);
    if (c.wE) pipe(false, x0 + cs - 0.24);
    if (c.s) pipe(true, z0 + 0.24);
    if (c.sN) pipe(true, z0 + cs - 0.24);
    // tuyau vertical dans un coin
    if (c.r < 0.12 && (c.w || c.s)) {
      const px = x0 + 0.3;
      const pz = z0 + 0.3;
      c.add('tuyau', cylinder(px, H / 2, pz, 0.11, H, 'y', 8));
      c.boxes.push({ minX: px - 0.12, maxX: px + 0.12, minZ: pz - 0.12, maxZ: pz + 0.12 });
      if (rng() < 0.6) {
        const v = new THREE.TorusGeometry(0.12, 0.025, 6, 12);
        v.translate(px, 1.3, pz + 0.13);
        c.add('vanne', v);
      }
    }
  },
};

// ===========================================================================
// LEVEL 3 — Station électrique
// ===========================================================================
const level3 = {
  id: 3,
  code: 'LEVEL 3',
  nom: 'Station électrique',
  intro: 'Des murs de briques, des armoires électriques qui grésillent. La lumière rouge ne rassure personne.',
  cell: 3.0,
  hauteur: 3.2,
  murs: 0.42,
  variation: 0.5,
  portes: 0.45,
  piliers: 0.08,
  pilierTaille: 0.5,
  porte: { largeur: 1.2, hauteur: 2.2 },
  tileMur: 1.5,
  tileSol: 1.6,
  tilePlafond: 1.5,
  fond: 0x0c0606,
  fog: { near: 1, far: 22 },
  hemi: { ciel: 0xff6050, sol: 0x100808, intensite: 0.08 },
  pointLight: { color: 0xff3b2a, intensite: 3, distance: 9, nombre: 6 },
  lumieres: { pas: 2, absentes: 0.2, eteintes: 0.25, clignote: 0.2 },
  objets: { eau: 0.02, pile: 0.025, note: 0.014 },
  sortie: { chance: 0.1, texte: 'ASCENSEUR', fond: '#3a0606', encre: '#ff5a4a', cadre: 0x2a2220 },
  entites: { max: 3, intervalle: [18, 35], vitesse: 2.5 },
  santePerte: 0.17,
  surface: 'carrelage',
  ambiance: { hum: 1.2, hiss: 0.6, rumble: 0.6, gouttes: 0.2, metal: 0.3, electrique: 1, pas: 0.6 },

  materials() {
    return {
      sol: tex(T.tileFloor()),
      plafond: tex(T.darkCeiling([34, 30, 30])),
      mur: tex(T.brickWall()),
      pilier: tex(T.brickWall()),
      lumOn: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
      lumOff: col(0x3a2020),
      lumFlick: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
      cadre: col(0x202020),
      armoire: tex(T.electricPanel()),
      cable: col(0x111111),
      danger: tex(T.hazardTexture()),
      transfo: col(0x5a6058),
    };
  },

  lampe(add, key, x, z, H) {
    add('cadre', box(x, H - 0.03, z, 0.55, 0.06, 0.3));
    add(key, box(x, H - 0.1, z, 0.45, 0.1, 0.2));
  },

  decor(c) {
    const { x0, z0, cs, H, rng } = c;
    if (c.w === 1 && c.r < 0.35) {
      // armoire électrique contre le mur ouest
      const n = 1 + Math.floor(rng() * 2);
      for (let i = 0; i < n; i++) {
        const z = z0 + cs * (0.3 + i * 0.4);
        c.add('armoire', box(x0 + 0.33, 0.9, z, 0.45, 1.8, 0.9, 0.45, 1.8));
        c.boxes.push({ minX: x0 + 0.1, maxX: x0 + 0.56, minZ: z - 0.45, maxZ: z + 0.45 });
      }
    } else if (c.r < 0.5) {
      // câbles qui pendent du plafond
      const n = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const len = 0.4 + rng() * 1.2;
        c.add('cable', cylinder(x0 + cs * rng(), H - len / 2, z0 + cs * rng(), 0.015, len, 'y', 4));
      }
    } else if (c.r < 0.56 && !c.w && !c.s) {
      const bx = x0 + cs / 2;
      const bz = z0 + cs / 2;
      c.add('transfo', box(bx, 0.6, bz, 1.0, 1.2, 0.8));
      c.add('danger', box(bx, 1.05, bz, 1.02, 0.16, 0.82, 1, 0.16));
      c.boxes.push({ minX: bx - 0.5, maxX: bx + 0.5, minZ: bz - 0.4, maxZ: bz + 0.4 });
    }
    // câbles au sol
    if (c.r > 0.85) {
      c.add('cable', cylinder(x0 + cs / 2, 0.03, z0 + cs * rng(), 0.03, cs, 'x', 5));
    }
  },
};

// ===========================================================================
// LEVEL 4 — Bureaux abandonnés
// ===========================================================================
const level4 = {
  ...level0,
  id: 4,
  code: 'LEVEL 4',
  nom: 'Bureaux abandonnés',
  intro: 'Des bureaux vides, silencieux, presque rassurants. De l\'eau d\'amande un peu partout.',
  cell: 3.6,
  hauteur: 3,
  murs: 0.2,
  portes: 0.55,
  piliers: 0.15,
  fond: 0x8d9294,
  fog: { near: 6, far: 36 },
  hemi: { ciel: 0xf2f6ff, sol: 0x55585c, intensite: 0.8 },
  pointLight: { color: 0xf4f8ff, intensite: 1.6, distance: 9, nombre: 6 },
  lumieres: { pas: 1, absentes: 0.15, eteintes: 0.04, clignote: 0.02 },
  objets: { eau: 0.06, pile: 0.012, note: 0.012 },
  sortie: { chance: 0.08, texte: 'SORTIE ?', fond: '#0b3a16', encre: '#7dff95', cadre: 0x55585c },
  santePerte: 0.03,
  ambiance: { hum: 0.5, hiss: 0.5, rumble: 0.15, gouttes: 0, metal: 0, electrique: 0, pas: 0.25 },

  materials() {
    return {
      ...level0.materials(),
      sol: tex(T.carpetLobby(), { color: 0x66707a }),
      mur: col(0xbfc2bd),
      pilier: col(0xa9ada8),
      bureau: col(0x7a5a3c),
      ecran: col(0x16181a),
    };
  },

  decor(c) {
    if (c.r >= 0.14) return;
    const x = c.x0 + c.cs / 2;
    const z = c.z0 + c.cs / 2;
    c.add('bureau', box(x, 0.74, z, 1.4, 0.06, 0.7));
    for (const dx of [-0.65, 0.65]) c.add('bureau', box(x + dx, 0.36, z, 0.05, 0.72, 0.65));
    c.add('ecran', box(x, 1.02, z - 0.15, 0.5, 0.34, 0.05));
    c.boxes.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.35, maxZ: z + 0.35 });
  },
};

export const LEVELS = [level0, level1, level2, level3, level4];
