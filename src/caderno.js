// Caderninho do Nimbo: perfil, crescimento, cuidados e recordes.
import { STAGES, STATS, STAT_INFO, XP_SOURCES, MAX_LEVEL, progress, xpForLevel as xpFor, weatherLabel } from './growth.js';
import { renderPortraits, setBrightness, getBrightness } from './nimbo3d.js';
import {
  COLORS, colorHex, SLOTS, activeSeason, nextSeason, seasonTiers, seasonStart, seasonEnd,
  allRewards, timeLeft, fmtDay, equippedSkins, ownedSkins,
} from './seasons.js';
let DEV = false;

const api = window.nimbo;
const $ = s => document.querySelector(s);
let pet = null;

// retratos 3D com a cor escolhida e as skins vestidas (guardados por combinação)
const portraitCache = new Map();
function portrait(stageId, { color, skins = {}, t, zoom, dy } = {}) {
  const st = STAGES[stageId];
  const hex = color || colorHex(pet.color, st.color);
  const key = `${stageId}|${hex}|${JSON.stringify(skins)}|${t ?? ''}|${zoom ?? ''}|${dy ?? ''}|${getBrightness()}`;
  if (!portraitCache.has(key)) portraitCache.set(key, renderPortraits([{ stage: stageId, scale: st.scale, color: hex, skins, t, zoom, dy }])[0]);
  return portraitCache.get(key);
}
// várias de uma vez num contexto só (mais rápido)
function warmPortraits(items) {
  const miss = items.filter(it => !portraitCache.has(it.key));
  if (!miss.length) return;
  renderPortraits(miss.map(it => it.spec)).forEach((url, i) => portraitCache.set(miss[i].key, url));
}
function stagePortraits() {
  const items = STAGES.map(st => {
    const hex = colorHex(pet.color, st.color);
    return { key: `${st.id}|${hex}|{}||||${getBrightness()}`, spec: { stage: st.id, scale: st.scale, color: hex } };
  });
  warmPortraits(items);
  return items.map(it => portraitCache.get(it.key));
}

const fmtDate = ts => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function moodText(p) {
  if (p.sleeping) return 'Dormindo tranquilo. Zzz…';
  const low = STATS.filter(s => p[s] < 25).map(s => STAT_INFO[s].label.toLowerCase());
  if (low.length) return `Precisa de atenção: ${low.join(', ')} baixa${low.length > 1 ? 's' : ''}.`;
  const avg = STATS.reduce((a, s) => a + p[s], 0) / STATS.length;
  if (avg > 80) return 'Felicíssimo! Está crescendo rapidinho.';
  if (avg > 55) return 'Contente e crescendo.';
  return 'Meio desanimado. Com tudo acima de 55% em média, ele volta a crescer.';
}

function renderPerfil() {
  const pr = progress(pet.xp);
  setBrightness(pet.brightness ?? 1);
  if (document.activeElement !== $('#bright')) $('#bright').value = Math.round((pet.brightness ?? 1) * 100);
  $('#bright-val').textContent = `${Math.round((pet.brightness ?? 1) * 100)}%`;
  $('#h-name').textContent = pet.name;
  $('#portrait').src = portrait(pr.stage.id, { skins: equippedSkins(pet, DEV) });
  const c = COLORS.find(x => x.id === (pet.color ?? null)) || COLORS[0];
  $('#color-name').textContent = c.name;
  document.querySelectorAll('#colors .sw').forEach(b => b.classList.toggle('on', b.dataset.id === String(c.id)));
  if (document.activeElement !== $('#in-name')) $('#in-name').value = pet.name;
  if (document.activeElement !== $('#in-owner')) $('#in-owner').value = pet.owner || '';
  $('#lv').textContent = pr.level;
  $('#stage-name').textContent = pr.stage.name;
  $('#stage-range').textContent = `fase ${pr.stage.id + 1} de ${STAGES.length}`;
  $('#xp-fill').style.width = `${Math.round(pr.pct * 100)}%`;
  $('#xp-text').textContent = pr.max
    ? `Nível máximo! ${Math.floor(pet.xp)} XP de carinho no total.`
    : `${pr.cur} / ${pr.need} XP para o nível ${pr.level + 1} · nível máximo: ${MAX_LEVEL}`;
  $('#mood').textContent = moodText(pet);
  $('#stats').innerHTML = STATS.map(s => {
    const v = Math.round(pet[s]);
    const color = v < 25 ? '#ff6b81' : STAT_INFO[s].color;
    return `<div class="stat"><span>${STAT_INFO[s].label}</span><div class="bar"><i style="width:${v}%;background:${color}"></i></div><span>${v}%</span></div>`;
  }).join('');
  const days = Math.max(1, Math.ceil((Date.now() - (pet.born || Date.now())) / 86400000));
  $('#facts').innerHTML = [
    [days === 1 ? '1 dia' : `${days} dias`, 'juntos'],
    [pet.cares || 0, 'carinhos'],
    [pet.meals || 0, 'lanchinhos'],
    [pet.baths || 0, 'banhos de chuva'],
    [pet.jumps || 0, 'partidas de Salto'],
    [`${Math.floor(pet.xp)} XP`, 'no total'],
  ].map(([b, t]) => `<div class="fact"><b>${esc(b)}</b>${t}</div>`).join('');
}

function renderCrescer() {
  const pr = progress(pet.xp);
  const portraits = stagePortraits();
  $('#timeline').innerHTML = STAGES.map(s => {
    const state = s.id < pr.stage.id ? 'done' : s.id === pr.stage.id ? 'current' : 'locked';
    const range = s.from === s.to ? `nível ${s.from}` : `níveis ${s.from}–${s.to}`;
    let tag = 'Conquistada';
    if (state === 'current') tag = 'Fase atual';
    if (state === 'locked') {
      const need = Math.max(0, Math.ceil(xpFor(s.from) - pet.xp));
      tag = `Faltam ${need} XP`;
    }
    const name = state === 'locked' && s.id > pr.stage.id + 1 ? '???' : s.name;
    return `<li class="st-card ${state}">
      <img src="${portraits[s.id]}" alt="">
      <div><h4>${name}<small>${range}</small></h4>
        <p>${state === 'locked' && name === '???' ? 'Continue cuidando para descobrir.' : `${s.look}. ${s.desc}`}</p>
        <span class="tag">${tag}</span></div></li>`;
  }).join('');
  $('#xp-table').innerHTML = '<tr><th>Ação</th><th>XP</th></tr>' +
    XP_SOURCES.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
}

function renderCuidar() {
  $('#care-stats').innerHTML = STATS.map(s =>
    `<div class="care"><i style="background:${STAT_INFO[s].color}"></i><div><b>${STAT_INFO[s].label}.</b> ${STAT_INFO[s].how}</div></div>`).join('');
}

function renderRecordes() {
  const list = pet.scores || [];
  $('#no-scores').style.display = list.length ? 'none' : '';
  $('#scores').innerHTML = list.length
    ? '<tr><th>#</th><th>Pontos</th><th>Estrelas</th><th>Altura</th><th>Quem</th><th>Data</th></tr>' +
      list.map((r, i) => `<tr class="${i === 0 ? 'gold' : ''}"><td>${i + 1}</td><td>${r.score}</td><td>${r.stars}</td>
        <td>${r.height} m</td><td>${esc(r.owner || '—')}</td><td>${fmtDate(r.date)}</td></tr>`).join('')
    : '';
  const bl = pet.battles || [];
  $('#no-battles').style.display = bl.length ? 'none' : '';
  $('#battles').innerHTML = bl.length
    ? '<tr><th>#</th><th>Pontos</th><th>Asteroides</th><th>Distância</th><th>Quem</th><th>Data</th></tr>' +
      bl.map((r, i) => `<tr class="${i === 0 ? 'gold' : ''}"><td>${i + 1}</td><td>${r.score}</td><td>${r.hits}</td>
        <td>${r.meters} m</td><td>${esc(r.owner || '—')}</td><td>${fmtDate(r.date)}</td></tr>`).join('')
    : '';
  $('#best-catch').textContent = pet.best ? `Recorde: ${pet.best} estrelas em 12 segundos.` : 'Ainda sem recorde.';
}

// ---------- temporada ----------
function rewardCard(r, { state, tag, wear }) {
  return `<li class="${state}">
    <img src="${r.img}" alt="">
    <div><h4>${esc(r.name)}<small>${SLOTS[r.slot]}</small></h4>
      ${r.desc ? `<p>${esc(r.desc)}</p>` : ''}
      <span class="tag">${tag}</span></div>
    ${wear ? `<button class="btn wear" data-wear="${r.id}" data-slot="${r.slot}">${wear}</button>` : ''}
  </li>`;
}
function renderTemporada() {
  const pr = progress(pet.xp);
  const owned = ownedSkins(pet, DEV);
  const eq = equippedSkins(pet, DEV);
  const s = activeSeason();
  // miniatura: câmera mais perto da peça (rosto, roupa, cabeça) ou aberta (efeito)
  const FRAME = { face: { zoom: 1.9, dy: -2 }, body: { zoom: 1.7, dy: -22 }, head: { zoom: 1.5, dy: 28 }, effect: { zoom: 0.95, dy: 8 } };
  const preview = r => portrait(pr.stage.id, { skins: { [r.slot]: r.id }, t: r.slot === 'effect' ? 1.3 : 0.5, ...FRAME[r.slot] });
  const wearBtn = r => (owned.has(r.id) ? (eq[r.slot] === r.id ? 'Tirar' : 'Vestir') : '');

  if (s) {
    const tiers = seasonTiers(s);
    const pts = Math.floor((pet.seasons && pet.seasons[s.id]) || 0);
    const goal = tiers[tiers.length - 1].points;
    const span = seasonEnd(s) - seasonStart(s);
    const elapsed = Math.min(1, Math.max(0, (Date.now() - seasonStart(s)) / span));
    const marks = tiers.map(t => `<b style="left:${(t.points / goal) * 100}%"></b>`).join('');
    const lockMsg = pr.max ? '' : `<small>🔒 Os pontos começam no nível 30. Faltam ${Math.max(0, Math.ceil(xpFor(MAX_LEVEL) - pet.xp))} XP.</small>`;
    $('#season-card').innerHTML = `
      <h3>✨ ${esc(s.name)}</h3>
      <p>${esc(s.theme)}</p>
      <div class="dates"><span>${fmtDay(s.start)} → ${fmtDay(s.end)}</span><span class="pill">${timeLeft(s)}</span></div>
      <div class="sbar"><i style="width:${Math.min(100, (pts / goal) * 100)}%"></i>${marks}</div>
      <small>${pts} / ${goal} pontos · ${Math.round(elapsed * 100)}% da temporada já passou</small>${lockMsg}
      ${DEV ? '<small class="dev">🛠 Modo dev: todas as skins liberadas para teste (não é gravado).</small>' : ''}`;
    $('#season-rewards').innerHTML = tiers.map(r => {
      const have = owned.has(r.id);
      const tag = have ? (eq[r.slot] === r.id ? 'Conquistada ✓ · vestindo' : 'Conquistada ✓ · guardada') : pr.max ? `Faltam ${Math.max(0, r.points - pts)} pontos (${r.points})` : `${r.points} pontos · nível 30`;
      return rewardCard({ ...r, img: preview(r) }, { state: have ? 'owned' : 'locked', tag, wear: wearBtn(r) });
    }).join('');
  } else {
    const nx = nextSeason();
    $('#season-card').innerHTML = `<h3>Sem temporada agora</h3>
      <p>${nx ? `A próxima, ${esc(nx.name)}, começa em ${fmtDay(nx.start)}.` : 'Logo chega uma temporada nova.'}</p>`;
    $('#season-rewards').innerHTML = '';
  }

  $('#unwear').classList.toggle('hidden', !Object.keys(eq).length);

  const inSeason = new Set(s ? s.rewards.map(r => r.id) : []);
  const past = allRewards().filter(r => owned.has(r.id) && !inSeason.has(r.id));
  $('#wardrobe-note').textContent = past.length ? '' : 'As skins de temporadas que já acabaram aparecem aqui.';
  $('#wardrobe').innerHTML = past.map(r =>
    rewardCard({ ...r, desc: '', img: preview(r) }, { state: 'owned', tag: r.seasonName, wear: wearBtn(r) })).join('');
}

function setupTemporada() {
  $('#unwear').addEventListener('click', () => {
    pet.equip = {};
    api.updatePet({ equip: {} });
    renderPerfil(); renderTemporada();
  });
  $('#temporada').addEventListener('click', e => {
    const b = e.target.closest('[data-wear]');
    if (!b) return;
    const equip = { ...equippedSkins(pet, DEV) };
    if (equip[b.dataset.slot] === b.dataset.wear) delete equip[b.dataset.slot];
    else equip[b.dataset.slot] = b.dataset.wear;
    pet.equip = equip;
    api.updatePet({ equip });
    renderPerfil(); renderTemporada();
  });
}

function setupBrightness() {
  const el = $('#bright');
  let t;
  el.addEventListener('input', () => {
    pet.brightness = Number(el.value) / 100;
    $('#bright-val').textContent = `${el.value}%`;
    clearTimeout(t);
    // o pet muda na hora; os retratos são refeitos quando a mão para
    api.updatePet({ brightness: pet.brightness });
    t = setTimeout(renderAll, 180);
  });
  $('#bright-reset').addEventListener('click', () => { el.value = 100; el.dispatchEvent(new Event('input')); });
}

function setupColors() {
  const row = $('#colors');
  COLORS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'sw' + (c.id ? '' : ' stage');
    b.title = c.name;
    b.dataset.id = String(c.id);
    if (c.hex) b.style.background = c.hex;
    b.addEventListener('click', () => {
      pet.color = c.id;
      api.updatePet({ color: c.id });
      renderAll();
    });
    row.appendChild(b);
  });
}

function renderAll() {
  if (!pet) return;
  renderPerfil(); renderCrescer(); renderCuidar(); renderRecordes(); renderTemporada();
}

function showTab(id) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === id));
}


// ---------- clima ----------
let weather = null;
function renderClima() {
  const w = weather;
  const lb = weatherLabel(w);
  if (lb) {
    $('#wx-icon').textContent = lb.icon;
    $('#wx-text').textContent = lb.text;
    $('#wx-temp').textContent = lb.temp;
  } else {
    $('#wx-icon').textContent = w && !w.isDay ? '🌙' : '🕒';
    $('#wx-text').textContent = w && w.location ? 'Sem conexão agora' : `Só pelo relógio · ${w && !w.isDay ? 'noite' : 'dia'}`;
    $('#wx-temp').textContent = '';
  }
  const loc = w && w.location;
  const when = w && w.updated ? new Date(w.updated).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  $('#wx-place').textContent = loc
    ? `${loc.name}${loc.admin ? `, ${loc.admin}` : ''}${loc.country ? ` · ${loc.country}` : ''}${when ? ` · atualizado ${when}` : ''}${w.stale ? ' (último conhecido)' : ''}`
    : 'Escolha sua cidade para ele acompanhar o clima daí.';
  $('#city-clear').style.display = loc ? '' : 'none';
}
function setupClima() {
  const msg = t => { $('#city-msg').textContent = t; };
  const results = $('#city-results');
  $('#city-form').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('#city-in').value.trim();
    results.innerHTML = '';
    if (!q) return;
    msg('Procurando…');
    const found = await api.geocode(q);
    if (!Array.isArray(found)) { msg('Não consegui buscar agora. Confira a internet.'); return; }
    if (!found.length) { msg('Nenhuma cidade encontrada com esse nome.'); return; }
    msg('Qual delas?');
    found.forEach(r => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.name;
      const sm = document.createElement('small');
      sm.textContent = ` ${[r.admin, r.country].filter(Boolean).join(', ')}`;
      b.appendChild(sm);
      b.addEventListener('click', async () => {
        msg('Olhando o céu daí…');
        results.innerHTML = '';
        weather = await api.setLocation(r);
        renderClima();
        msg('Pronto! O Nimbo já está acompanhando o clima.');
        $('#city-in').value = '';
      });
      li.appendChild(b);
      results.appendChild(li);
    });
  });
  $('#city-clear').addEventListener('click', async () => {
    weather = await api.setLocation(null);
    renderClima();
    msg('Ok, agora é só dia e noite pelo relógio.');
  });
}

async function init() {
  pet = await api.getPet();
  if (!pet) pet = { name: 'Nimbo', owner: '', xp: 0, fome: 80, energia: 90, alegria: 80, limpeza: 100, scores: [] };
  const cfg = await api.getConfig();
  DEV = !!cfg.dev;
  $('#kbd').textContent = cfg.shortcut;
  setupColors();
  setupBrightness();
  setupTemporada();
  renderAll();
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('#close').addEventListener('click', () => api.closeSelf());
  window.addEventListener('keydown', e => { if (e.key === 'Escape') api.closeSelf(); });
  $('#play').addEventListener('click', () => api.openJogo());
  $('#play-battle').addEventListener('click', () => api.openBatalha());
  let t;
  const push = () => { clearTimeout(t); t = setTimeout(() => api.updatePet({ name: $('#in-name').value, owner: $('#in-owner').value }), 400); };
  $('#in-name').addEventListener('input', push);
  $('#in-owner').addEventListener('input', push);
  api.on('pet-changed', p => { pet = p; renderAll(); });
  api.on('show-tab', showTab);
  api.on('weather', w => { weather = w; renderClima(); });
  setupClima();
  if (api.getWeather) { weather = await api.getWeather(); renderClima(); }
}

init();
