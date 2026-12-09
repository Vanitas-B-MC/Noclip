import * as THREE from 'three';

// Géométries avec UV en mètres : la texture garde la même taille quelle que soit la taille de l'objet.

// Boîte centrée en (x, y, z). tileU/tileV = taille (m) d'une répétition de texture.
export function box(x, y, z, w, h, d, tileU = 1, tileV = tileU) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // ordre des faces : +x, -x, +y, -y, +z, -z (4 sommets chacune)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * (du / tileU), uv.getY(i) * (dv / tileV));
    }
  }
  g.translate(x, y, z);
  return g;
}

// Plan horizontal (sol ou plafond)
export function flat(x, y, z, w, d, tile = 1, facingDown = false) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(facingDown ? Math.PI / 2 : -Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
  g.translate(x, y, z);
  return g;
}

// Cylindre entre deux hauteurs (vertical) ou couché le long d'un axe
export function cylinder(x, y, z, r, len, axis = 'y', seg = 8) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

// Plaque verticale tournée vers +z (ou tournée de `rotY`)
export function plate(x, y, z, w, h, rotY = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}
