// Caderninho do Nimbo: perfil, crescimento, cuidados e recordes.
import { STAGES, STATS, STAT_INFO, XP_SOURCES, MAX_LEVEL, progress, xpForLevel as xpFor, weatherLabel } from './growth.js';
import { renderStagePortraits } from './nimbo3d.js';

const api = window.nimbo;
const $ = s => document.querySelector(s);
const portraits = renderStagePortraits(STAGES);
let pet = null;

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
  $('#h-name').textContent = pet.name;
  $('#portrait').src = portraits[pr.stage.id];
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

function renderAll() {
  if (!pet) return;
  renderPerfil(); renderCrescer(); renderCuidar(); renderRecordes();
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
  $('#kbd').textContent = cfg.shortcut;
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
