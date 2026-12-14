import * as THREE from 'three';
import { smilerTexture } from './textures.js';

// Le "Souriant" : deux yeux et un sourire qui brillent dans le noir.
// Il est attiré par la lumière. Pour le faire reculer : lampe éteinte, le fixer, sans courir.

let texture = null;

export class Entities {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.timer = 20;
    this.config = { max: 0 };
  }

  setLevel(config) {
    this.clear();
    this.config = config;
    this.timer = config.intervalle ? config.intervalle[0] * 0.6 : Infinity;
  }

  clear() {
    for (const e of this.list) e.sprite.removeFromParent();
    this.list = [];
  }

  spawn(player) {
    if (!texture) texture = smilerTexture();
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, opacity: 0 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.1, 0.7, 1);
    // apparaît derrière ou sur le côté du joueur, à bonne distance
    const angle = player.yaw + Math.PI + (Math.random() - 0.5) * 2.2;
    const dist = 16 + Math.random() * 8;
    sprite.position.set(player.pos.x - Math.sin(angle) * dist, 1.55, player.pos.z - Math.cos(angle) * dist);
    this.scene.add(sprite);
    this.list.push({ sprite, mat, state: 'guette', t: 0, flee: 0, life: 50 + Math.random() * 30 });
  }

  // Renvoie { caught, nearest } — nearest = distance de l'entité la plus proche
  update(dt, player, flashlightOn, running) {
    const cfg = this.config;
    let nearest = Infinity;
    let caught = false;
    if (cfg.max > 0) {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.list.length < cfg.max) this.spawn(player);
        const [a, b] = cfg.intervalle;
        this.timer = a + Math.random() * (b - a);
      }
    }

    const fwd = player.forward;
    for (const e of this.list) {
      const p = e.sprite.position;
      const dx = player.pos.x - p.x;
      const dz = player.pos.z - p.z;
      const dist = Math.max(0.001, Math.hypot(dx, dz));
      e.t += dt;
      e.life -= dt;

      // Le joueur regarde-t-il dans sa direction ?
      const toE = new THREE.Vector3(p.x - player.pos.x, 0, p.z - player.pos.z).normalize();
      const facing = toE.x * fwd.x + toE.z * fwd.z; // 1 = en plein dans l'axe
      // Regard soutenu dans le noir, sans courir : il finit par se retirer
      const staring = !flashlightOn && !running && facing > 0.85 && dist < 14;
      e.stare = staring ? (e.stare || 0) + dt : Math.max(0, (e.stare || 0) - dt);
      if (flashlightOn && dist < 18) e.state = 'chasse';
      if (e.stare > 3 && e.state !== 'fuite') {
        e.state = 'fuite';
        e.flee = 1.4;
      }

      if (e.state === 'fuite') {
        e.flee -= dt;
        p.x -= (dx / dist) * dt * 3;
        p.z -= (dz / dist) * dt * 3;
        e.mat.opacity = Math.max(0, e.mat.opacity - dt * 1.2);
        if (e.flee <= 0) e.dead = true;
      } else {
        // fondu d'apparition
        e.mat.opacity = Math.min(1, e.mat.opacity + dt * 0.5);
        if (e.state === 'guette' && (dist < 14 || e.t > 8)) e.state = 'chasse';
        if (e.state === 'chasse') {
          // plus rapide quand on lui tourne le dos
          // la lumière l'excite ; le regarder dans le noir le freine
          const speed = cfg.vitesse * (flashlightOn ? 1.35 : staring ? 0.2 : 1);
          p.x += (dx / dist) * speed * dt;
          p.z += (dz / dist) * speed * dt;
        }
        if (dist < 0.9) caught = true;
        if (e.life <= 0 && dist > 12) e.dead = true;
      }
      // tremblement inquiétant
      e.sprite.position.y = 1.55 + Math.sin(e.t * 9) * 0.015;
      e.sprite.material.rotation = Math.sin(e.t * 3.1) * 0.03;
      if (!e.dead) nearest = Math.min(nearest, dist);
    }

    for (const e of this.list.filter((x) => x.dead)) {
      e.sprite.removeFromParent();
      e.mat.dispose();
    }
    this.list = this.list.filter((x) => !x.dead);
    return { caught, nearest, count: this.list.length };
  }
}
