import * as THREE from 'three';
import { mulberry32 } from './rng.js';

// Toutes les textures sont dessinées en code (canvas) : aucun fichier image à charger.

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Bruit par pixel autour d'une couleur
function noiseFill(ctx, w, h, [r, g, b], amount, rand) {
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    img.data[i] = r + n;
    img.data[i + 1] = g + n;
    img.data[i + 2] = b + n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function blotches(ctx, w, h, count, color, maxR, rand, alpha = 0.15) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = maxR * (0.3 + rand() * 0.7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    // dessiné 4 fois pour que la texture se répète sans couture
    for (const [dx, dy] of [[0, 0], [w, 0], [0, h], [w, h], [-w, 0], [0, -h], [-w, -h], [w, -h], [-w, h]]) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- Level 0
export function wallpaperLobby() {
  const rand = mulberry32(11);
  const [c, ctx] = canvas(256, 512);
  noiseFill(ctx, 256, 512, [200, 180, 98], 14, rand);
  // bandes verticales et petits motifs
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = 'rgba(150,128,60,0.35)';
    ctx.fillRect(x, 0, 3, 512);
    ctx.fillStyle = 'rgba(160,140,70,0.25)';
    for (let y = 8; y < 512; y += 22) {
      ctx.beginPath();
      ctx.moveTo(x + 10, y);
      ctx.lineTo(x + 16, y + 6);
      ctx.lineTo(x + 22, y);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(150,130,60,0.3)';
      ctx.stroke();
    }
  }
  // traces d'humidité qui montent du sol
  for (let i = 0; i < 6; i++) {
    const x = rand() * 256;
    const g = ctx.createLinearGradient(0, 512, 0, 300 + rand() * 120);
    g.addColorStop(0, 'rgba(110,90,40,0.35)');
    g.addColorStop(1, 'rgba(110,90,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 20 - rand() * 30, 300, 40 + rand() * 60, 212);
  }
  blotches(ctx, 256, 512, 5, '120,100,50', 60, rand, 0.12);
  // plinthe
  ctx.fillStyle = '#7d6c36';
  ctx.fillRect(0, 490, 256, 22);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 488, 256, 2);
  return toTexture(c);
}

export function carpetLobby() {
  const rand = mulberry32(12);
  const [c, ctx] = canvas(256);
  noiseFill(ctx, 256, 256, [150, 132, 78], 30, rand);
  blotches(ctx, 256, 256, 6, '90,75,40', 90, rand, 0.22);
  return toTexture(c);
}

export function ceilingTiles() {
  const rand = mulberry32(13);
  const [c, ctx] = canvas(256);
  noiseFill(ctx, 256, 256, [214, 207, 180], 10, rand);
  ctx.fillStyle = 'rgba(120,110,80,0.25)';
  for (let i = 0; i < 400; i++) ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  ctx.strokeStyle = '#a49c80';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  blotches(ctx, 256, 256, 2, '150,120,60', 50, rand, 0.25);
  return toTexture(c);
}

// ---------------------------------------------------------------- Level 1
export function concreteWall() {
  const rand = mulberry32(21);
  const [c, ctx] = canvas(256, 512);
  noiseFill(ctx, 256, 512, [138, 138, 132], 22, rand);
  blotches(ctx, 256, 512, 8, '90,90,85', 80, rand, 0.2);
  // lignes de coffrage
  ctx.fillStyle = 'rgba(70,70,65,0.35)';
  for (let y = 0; y < 512; y += 128) ctx.fillRect(0, y, 256, 2);
  ctx.fillRect(0, 0, 2, 512);
  // trous de banches
  ctx.fillStyle = 'rgba(40,40,38,0.6)';
  for (let y = 64; y < 512; y += 128) {
    for (let x = 64; x < 256; x += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // coulures
  for (let i = 0; i < 10; i++) {
    const x = rand() * 256;
    const y = rand() * 200;
    const g = ctx.createLinearGradient(0, y, 0, y + 200);
    g.addColorStop(0, 'rgba(60,55,45,0.25)');
    g.addColorStop(1, 'rgba(60,55,45,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 3 + rand() * 5, 200);
  }
  return toTexture(c);
}

export function concreteFloor() {
  const rand = mulberry32(22);
  const [c, ctx] = canvas(256);
  noiseFill(ctx, 256, 256, [108, 107, 100], 26, rand);
  blotches(ctx, 256, 256, 6, '60,60,55', 70, rand, 0.25);
  // fissures
  ctx.strokeStyle = 'rgba(30,30,28,0.55)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    let x = rand() * 256;
    let y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      x += (rand() - 0.5) * 22;
      y += (rand() - 0.5) * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return toTexture(c);
}

export function darkCeiling(base = [70, 70, 68]) {
  const rand = mulberry32(23 + base[0]);
  const [c, ctx] = canvas(128);
  noiseFill(ctx, 128, 128, base, 18, rand);
  return toTexture(c);
}

export function crateTexture() {
  const rand = mulberry32(24);
  const [c, ctx] = canvas(128);
  noiseFill(ctx, 128, 128, [150, 112, 70], 20, rand);
  ctx.strokeStyle = 'rgba(70,45,20,0.7)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(120, 120);
  ctx.stroke();
  return toTexture(c, false);
}

export function hazardTexture() {
  const [c, ctx] = canvas(128, 32);
  ctx.fillStyle = '#d9b62c';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#1e1e1e';
  for (let x = -32; x < 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 16, 32);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 16, 0);
    ctx.fill();
  }
  return toTexture(c);
}

// ---------------------------------------------------------------- Level 2
export function rustyMetal() {
  const rand = mulberry32(31);
  const [c, ctx] = canvas(256, 512);
  noiseFill(ctx, 256, 512, [84, 76, 68], 24, rand);
  blotches(ctx, 256, 512, 14, '120,60,25', 60, rand, 0.3);
  ctx.strokeStyle = 'rgba(20,18,16,0.7)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += 128) ctx.strokeRect(2, y + 2, 252, 124);
  ctx.fillStyle = 'rgba(30,28,25,0.8)';
  for (let y = 0; y < 512; y += 128) {
    for (const x of [12, 244]) {
      for (const yy of [12, 116]) {
        ctx.beginPath();
        ctx.arc(x, y + yy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const g = ctx.createLinearGradient(0, y, 0, y + 120);
    g.addColorStop(0, 'rgba(130,60,20,0.4)');
    g.addColorStop(1, 'rgba(130,60,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 4, 120);
  }
  return toTexture(c);
}

export function grateFloor() {
  const rand = mulberry32(32);
  const [c, ctx] = canvas(128);
  ctx.fillStyle = '#141210';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#4a443c';
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 5, 128);
    ctx.fillRect(0, i, 128, 5);
  }
  ctx.fillStyle = 'rgba(120,60,20,0.25)';
  for (let i = 0; i < 30; i++) ctx.fillRect(rand() * 128, rand() * 128, 6, 6);
  return toTexture(c);
}

// ---------------------------------------------------------------- Level 3
export function brickWall() {
  const rand = mulberry32(41);
  const [c, ctx] = canvas(256, 512);
  ctx.fillStyle = '#2a2220';
  ctx.fillRect(0, 0, 256, 512);
  const bh = 32;
  const bw = 64;
  for (let row = 0; row < 512 / bh; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -bw; x < 256 + bw; x += bw) {
      const shade = 70 + rand() * 30;
      ctx.fillStyle = `rgb(${shade + 25},${shade * 0.55},${shade * 0.5})`;
      ctx.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  blotches(ctx, 256, 512, 10, '10,8,8', 90, rand, 0.45);
  return toTexture(c);
}

export function tileFloor() {
  const rand = mulberry32(42);
  const [c, ctx] = canvas(128);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#3b3a38' : '#2c2b2a';
      ctx.fillRect(x * 64, y * 64, 64, 64);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let i = 0; i < 300; i++) ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
  return toTexture(c);
}

export function electricPanel() {
  const rand = mulberry32(43);
  const [c, ctx] = canvas(128, 256);
  noiseFill(ctx, 128, 256, [96, 102, 92], 16, rand);
  ctx.strokeStyle = '#2b2e2a';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 116, 244);
  ctx.fillStyle = '#e3c12d';
  ctx.beginPath();
  ctx.moveTo(64, 40);
  ctx.lineTo(90, 86);
  ctx.lineTo(38, 86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚡', 64, 80);
  ctx.fillStyle = '#2b2e2a';
  for (let i = 0; i < 4; i++) ctx.fillRect(24, 120 + i * 28, 80, 6);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(98, 220, 10, 10);
  return toTexture(c, false);
}

// ---------------------------------------------------------------- Divers
export function signTexture(text, bg = '#0d3b16', fg = '#6dff8a') {
  const [c, ctx] = canvas(256, 96);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = fg;
  ctx.font = 'bold 44px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 50);
  return toTexture(c, false);
}

export function smilerTexture() {
  const [c, ctx] = canvas(256, 160);
  ctx.clearRect(0, 0, 256, 160);
  ctx.shadowColor = 'rgba(255,255,240,0.9)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fffbe8';
  // yeux
  for (const x of [88, 168]) {
    ctx.beginPath();
    ctx.ellipse(x, 48, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // sourire plein de dents
  ctx.beginPath();
  ctx.moveTo(40, 92);
  ctx.quadraticCurveTo(128, 162, 216, 92);
  ctx.quadraticCurveTo(128, 128, 40, 92);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 3;
  for (let x = 56; x < 206; x += 13) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 2, 128);
    ctx.stroke();
  }
  const t = toTexture(c, false);
  return t;
}

export function labelTexture() {
  const [c, ctx] = canvas(128, 64);
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#7a5a2c';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EAU', 64, 26);
  ctx.fillText("D'AMANDE", 64, 46);
  return toTexture(c, false);
}

export function stainTexture() {
  const rand = mulberry32(51);
  const [c, ctx] = canvas(128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(60,45,20,0.55)');
  g.addColorStop(0.7, 'rgba(60,45,20,0.25)');
  g.addColorStop(1, 'rgba(60,45,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    const r = 45 + rand() * 18;
    ctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  ctx.fill();
  return toTexture(c, false);
}
