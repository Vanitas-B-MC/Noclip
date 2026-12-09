import * as THREE from 'three';
import { resolveCollisions } from './world.js';

const EYE = 1.62;
const RADIUS = 0.3;
const WALK = 2.7;
const RUN = 5.0;

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector2();
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.0022;
    this.stamina = 100;
    this.exhausted = false;
    this.bob = 0;
    this.stepPhase = 0;
    this.distance = 0;
    this.moving = false;
    this.running = false;
    this.onStep = null; // rappel pour le son des pas
    this.camera.rotation.order = 'YXZ';
  }

  spawn(x, z, yaw = 0) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.stamina = 100;
    this.exhausted = false;
    this.apply(0);
  }

  look(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
  }

  update(dt, keys, world) {
    const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const wantsRun = keys.has('ShiftLeft') || keys.has('ShiftRight');
    this.moving = fwd !== 0 || side !== 0;

    // Endurance
    if (this.stamina <= 0) this.exhausted = true;
    if (this.exhausted && this.stamina > 35) this.exhausted = false;
    this.running = wantsRun && this.moving && fwd >= 0 && !this.exhausted;
    if (this.running) this.stamina = Math.max(0, this.stamina - 22 * dt);
    else this.stamina = Math.min(100, this.stamina + (this.moving ? 9 : 16) * dt);

    // Déplacement (avec un peu d'inertie)
    const speed = this.running ? RUN : WALK;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let tx = (-sin * fwd + cos * side);
    let tz = (-cos * fwd - sin * side);
    const len = Math.hypot(tx, tz);
    if (len > 0) {
      tx = (tx / len) * speed;
      tz = (tz / len) * speed;
    }
    const k = 1 - Math.exp(-dt * 10);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.y += (tz - this.vel.y) * k;

    const before = this.pos.clone();
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    resolveCollisions(this.pos, RADIUS, world.collidersNear(this.pos.x, this.pos.z));

    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    this.distance += moved;

    // Balancement de la tête + pas
    const stepLen = this.running ? 0.85 : 0.7;
    if (moved > 0.0005) {
      this.stepPhase += moved / stepLen;
      if (this.stepPhase >= 1) {
        this.stepPhase -= 1;
        this.onStep?.(this.running);
      }
      this.bob += moved * (Math.PI / stepLen);
    }
    this.apply(dt);
  }

  apply() {
    const bobAmp = this.running ? 0.05 : 0.03;
    const speed = this.vel.length();
    const amp = Math.min(1, speed / WALK) * bobAmp;
    this.camera.position.set(
      this.pos.x + Math.cos(this.bob) * amp * 0.5 * Math.cos(this.yaw),
      EYE + Math.abs(Math.sin(this.bob)) * amp,
      this.pos.z - Math.cos(this.bob) * amp * 0.5 * Math.sin(this.yaw),
    );
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob) * amp * 0.04);
  }

  get forward() {
    return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
}
