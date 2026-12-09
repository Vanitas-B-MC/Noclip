import { LEVELS } from './levels.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['title', 'pause', 'dead', 'end'];

export class HUD {
  constructor() {
    this.lastClock = '';
    this.promptText = '';
  }

  showScreen(name) {
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== name);
    $('hud').classList.toggle('hidden', name !== null);
    // les options vivent dans l'écran visible
    const slot = name && document.querySelector(`.slot[data-slot="${name}"]`);
    if (slot) slot.appendChild($('options'));
    $('options').classList.toggle('hidden', !slot);
  }

  renderLevelSelect(maxLevel, onPick) {
    const el = $('level-select');
    el.innerHTML = '';
    if (maxLevel <= 0) return;
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.textContent = `${L.code} · ${L.nom}`;
      b.disabled = i > maxLevel;
      b.onclick = () => onPick(i);
      el.appendChild(b);
    });
  }

  setLevel(L) {
    $('level-tag').textContent = `${L.code} — ${L.nom.toUpperCase()}`;
  }

  update({ battery, flashlight, sanity, stamina, water, elapsed }) {
    $('bar-sanity').querySelector('i').style.width = `${Math.max(0, sanity)}%`;
    $('bar-sanity').classList.toggle('low', sanity < 30);
    $('bar-stamina').querySelector('i').style.width = `${stamina}%`;
    $('bar-stamina').classList.toggle('full', stamina >= 99.5);
    $('battery').querySelector('.bat i').style.width = `${battery}%`;
    $('battery-pct').textContent = `${Math.ceil(battery)}%`;
    $('battery').classList.toggle('on', flashlight);
    $('battery').classList.toggle('low', battery < 20);
    $('water-count').textContent = water;

    // horodatage façon caméscope
    const s = Math.floor(elapsed);
    const txt = `AM ${String(3 + Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (txt !== this.lastClock) {
      $('clock').textContent = `${txt}   JAN. 12 1996`;
      this.lastClock = txt;
    }
  }

  prompt(text) {
    if (text === this.promptText) return;
    this.promptText = text;
    $('prompt').textContent = text || '';
  }

  message(text) {
    const d = document.createElement('div');
    d.textContent = text;
    $('messages').appendChild(d);
    setTimeout(() => d.remove(), 4000);
    while ($('messages').children.length > 3) $('messages').firstChild.remove();
  }

  showNote(note) {
    $('note-title').textContent = note.titre;
    $('note-text').textContent = note.texte;
    $('note').classList.remove('hidden');
  }

  hideNote() {
    $('note').classList.add('hidden');
  }

  get noteOpen() {
    return !$('note').classList.contains('hidden');
  }

  levelCard(L) {
    const card = $('card');
    $('card-code').textContent = L.code;
    $('card-name').textContent = L.nom.toUpperCase();
    $('card-intro').textContent = L.intro;
    card.classList.remove('hidden');
    // relance l'animation CSS
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    clearTimeout(this.cardTimer);
    this.cardTimer = setTimeout(() => card.classList.add('hidden'), 3600);
  }

  death(title, text, stats) {
    $('dead-title').textContent = title;
    $('dead-text').textContent = text;
    $('dead-stats').textContent = stats;
    this.showScreen('dead');
  }

  end(stats) {
    $('end-stats').textContent = stats;
    this.showScreen('end');
  }
}
