const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// A janela é um quadrado transparente; o bichinho ocupa só o miolo (PET).
// O espaço em volta serve para a roda de opções, as falas e os efeitos.
const WIN_W = 300;
const WIN_H = 300;
const PET = { l: 92, t: 108, r: 208, b: 222 }; // caixa do pet dentro da janela
const SNAP_DIST = 48;
const MARGIN = 2;
const SHORTCUT = 'CommandOrControl+Alt+N';
const DEBUG = !!process.env.NIMBO_DEBUG;
// modo dev (npm run dev): libera todas as skins de temporada para teste, sem gravar como conquista
const DEV = process.argv.includes('--dev') || !!process.env.NIMBO_DEV;

let win = null;
let tray = null;
let config = { x: null, y: null, opacity: 1 };
let drag = null;
let snapAnim = null;
let parkedPos = null;   // posição antes de abrir a roda perto da borda

const configPath = () => path.join(app.getPath('userData'), 'janela.json');
const petPath = () => path.join(app.getPath('userData'), 'pet.json');

function loadJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function saveJSON(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (e) { console.error('Falha ao salvar', file, e); }
}
function saveConfig() {
  if (win && !win.isDestroyed() && !parkedPos) {
    const [x, y] = win.getPosition();
    config.x = x; config.y = y;
  }
  saveJSON(configPath(), config);
}

// ---------- geometria ----------

const petRect = (x, y) => ({ x: x + PET.l, y: y + PET.t, width: PET.r - PET.l, height: PET.b - PET.t });
const workAreaFor = (x, y) => screen.getDisplayMatching(petRect(x, y)).workArea;

// mantém o pet (não a janela inteira) dentro da área útil do monitor
function clampPet(x, y) {
  const wa = workAreaFor(x, y);
  return {
    x: Math.min(Math.max(x, wa.x - PET.l), wa.x + wa.width - PET.r),
    y: Math.min(Math.max(y, wa.y - PET.t), wa.y + wa.height - PET.b),
  };
}

// mantém a janela inteira visível (para a roda e o minijogo não ficarem cortados)
function clampWindow(x, y) {
  const wa = workAreaFor(x, y);
  return {
    x: Math.min(Math.max(x, wa.x), wa.x + wa.width - WIN_W),
    y: Math.min(Math.max(y, wa.y), wa.y + wa.height - WIN_H),
  };
}

function initialPosition() {
  if (Number.isFinite(config.x) && Number.isFinite(config.y)) {
    const r = petRect(config.x, config.y);
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const visible = screen.getAllDisplays().some(({ workArea: wa }) =>
      cx >= wa.x && cx <= wa.x + wa.width && cy >= wa.y && cy <= wa.y + wa.height);
    if (visible) return clampPet(config.x, config.y);
  }
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - PET.r - 24, y: wa.y + wa.height - PET.b - 12 };
}

// encosta o pet na borda/canto mais próximo, se estiver a menos de SNAP_DIST
function snapTarget(x, y) {
  const wa = workAreaFor(x, y);
  const p = petRect(x, y);
  let tx = x, ty = y, edge = null;
  const left = p.x - wa.x;
  const right = wa.x + wa.width - (p.x + p.width);
  const top = p.y - wa.y;
  const bottom = wa.y + wa.height - (p.y + p.height);
  if (left < SNAP_DIST) { tx = wa.x + MARGIN - PET.l; edge = 'left'; }
  else if (right < SNAP_DIST) { tx = wa.x + wa.width - MARGIN - PET.r; edge = 'right'; }
  if (top < SNAP_DIST) { ty = wa.y + MARGIN - PET.t; edge = edge ? `top-${edge}` : 'top'; }
  else if (bottom < SNAP_DIST) { ty = wa.y + wa.height - MARGIN - PET.b; edge = edge ? `bottom-${edge}` : 'bottom'; }
  if (edge === 'top' || edge === 'bottom') {
    const mid = wa.x + (wa.width - p.width) / 2 - PET.l;
    if (Math.abs(x - mid) < SNAP_DIST) tx = Math.round(mid);
  }
  if (edge === 'left' || edge === 'right') {
    const mid = wa.y + (wa.height - p.height) / 2 - PET.t;
    if (Math.abs(y - mid) < SNAP_DIST) ty = Math.round(mid);
  }
  const c = clampPet(tx, ty);
  return { x: c.x, y: c.y, edge };
}

function setPos(x, y) {
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: WIN_W, height: WIN_H });
}

// diz à interface que pedaço da janela está dentro da tela (para o balão não sumir)
function sendVisible() {
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  const wa = workAreaFor(x, y);
  win.webContents.send('visible-rect', {
    l: Math.max(0, wa.x - x), t: Math.max(0, wa.y - y),
    r: Math.min(WIN_W, wa.x + wa.width - x), b: Math.min(WIN_H, wa.y + wa.height - y),
  });
}

function animateTo(tx, ty, done) {
  clearInterval(snapAnim);
  const [sx, sy] = win.getPosition();
  const finish = () => { sendVisible(); done && done(); };
  if (sx === tx && sy === ty) { finish(); return; }
  const start = Date.now();
  const dur = 160;
  snapAnim = setInterval(() => {
    if (!win || win.isDestroyed()) return clearInterval(snapAnim);
    const t = Math.min(1, (Date.now() - start) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    setPos(sx + (tx - sx) * e, sy + (ty - sy) * e);
    if (t >= 1) { clearInterval(snapAnim); finish(); }
  }, 10);
}

// ---------- arrastar ----------

function startDrag(offX, offY) {
  stopDrag(false);
  clearInterval(snapAnim);
  parkedPos = null;
  drag = { offX, offY, lastEdge: undefined };
  drag.timer = setInterval(() => {
    if (!win || win.isDestroyed()) return;
    const p = screen.getCursorScreenPoint();
    const x = p.x - drag.offX, y = p.y - drag.offY;
    setPos(x, y);
    const { edge } = snapTarget(x, y);
    if (edge !== drag.lastEdge) {
      drag.lastEdge = edge;
      win.webContents.send('snap-hint', edge);
    }
  }, 8);
}

function stopDrag(snap = true) {
  if (!drag) return;
  clearInterval(drag.timer);
  drag = null;
  if (!snap || !win) return;
  const [x, y] = win.getPosition();
  const t = snapTarget(x, y);
  win.webContents.send('snap-hint', null);
  animateTo(t.x, t.y, () => {
    if (t.edge) win.webContents.send('snapped', t.edge);
    saveConfig();
  });
}

// roda aberta ou minijogo: traz a janela inteira para dentro da tela e depois devolve
function unpark() {
  if (!parkedPos || !win) return;
  const p = parkedPos;
  parkedPos = null;
  animateTo(p.x, p.y, saveConfig);
}
function park() {
  if (!win || drag) return;
  const [x, y] = win.getPosition();
  const c = clampWindow(x, y);
  if (c.x === x && c.y === y) return;
  if (!parkedPos) parkedPos = { x, y };
  animateTo(c.x, c.y);
}

// ---------- janela, bandeja, atalho ----------

function iconImage() {
  const img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png'));
  return img.isEmpty() ? nativeImage.createEmpty() : img;
}

function createWindow() {
  const pos = initialPosition();
  win = new BrowserWindow({
    x: pos.x, y: pos.y, width: WIN_W, height: WIN_H,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    icon: iconImage(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(config.opacity);
  // o vazio em volta do pet deixa os cliques passarem para o que está atrás
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  if (DEBUG) win.webContents.on('console-message', e => console.log('[ui]', e.message));
  win.once('ready-to-show', () => win.showInactive());
  win.webContents.on('did-finish-load', sendVisible);
  win.on('blur', () => win.webContents.send('blur'));
  win.on('close', e => {
    if (!app.isQuitting) { e.preventDefault(); hideWindow(); }
  });
}

function showWindow() {
  if (!win) return;
  win.showInactive();
  win.setAlwaysOnTop(true, 'screen-saver');
  win.webContents.send('visibility', true);
  buildTrayMenu();
}
function hideWindow() {
  if (!win) return;
  stopDrag(false);
  unpark();
  win.hide();
  win.webContents.send('visibility', false);
  buildTrayMenu();
}
function toggleWindow() { win && win.isVisible() ? hideWindow() : showWindow(); }

const OPACITY_LEVELS = [1, 0.85, 0.7, 0.55, 0.4];
function setOpacity(v) {
  config.opacity = Math.min(1, Math.max(0.25, Number(v) || 1));
  if (win) win.setOpacity(config.opacity);
  saveConfig();
  buildTrayMenu();
  return config.opacity;
}
function cycleOpacity() {
  const i = OPACITY_LEVELS.findIndex(l => Math.abs(l - config.opacity) < 0.03);
  return setOpacity(OPACITY_LEVELS[(i + 1) % OPACITY_LEVELS.length]);
}

function moveToCorner(corner) {
  if (!win) return;
  showWindow();
  parkedPos = null;
  const [x, y] = win.getPosition();
  const wa = workAreaFor(x, y);
  const L = wa.x + MARGIN - PET.l, R = wa.x + wa.width - MARGIN - PET.r;
  const T = wa.y + MARGIN - PET.t, B = wa.y + wa.height - MARGIN - PET.b;
  const map = { 'top-left': [L, T], 'top-right': [R, T], 'bottom-left': [L, B], 'bottom-right': [R, B] };
  const [tx, ty] = map[corner];
  animateTo(tx, ty, () => { saveConfig(); win.webContents.send('snapped', corner); });
}

async function resetPet() {
  const { response } = await dialog.showMessageBox({
    type: 'question', buttons: ['Recomeçar', 'Cancelar'], defaultId: 1, cancelId: 1,
    title: 'Nimbo Zen', message: 'Recomeçar o pet do zero?', detail: 'O pet atual e o progresso dele vão embora.',
  });
  if (response === 0 && win) win.webContents.send('reset');
}

function buildTrayMenu() {
  if (!tray) return;
  const visible = win && win.isVisible();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: visible ? 'Esconder o Nimbo' : 'Mostrar o Nimbo', accelerator: SHORTCUT, click: toggleWindow },
    { type: 'separator' },
    {
      label: 'Opacidade',
      submenu: OPACITY_LEVELS.map(l => ({
        label: `${Math.round(l * 100)}%`, type: 'radio',
        checked: Math.abs(config.opacity - l) < 0.03,
        click: () => setOpacity(l),
      })),
    },
    {
      label: 'Levar para o canto',
      submenu: [
        { label: 'Superior esquerdo', click: () => moveToCorner('top-left') },
        { label: 'Superior direito', click: () => moveToCorner('top-right') },
        { label: 'Inferior esquerdo', click: () => moveToCorner('bottom-left') },
        { label: 'Inferior direito', click: () => moveToCorner('bottom-right') },
      ],
    },
    ...(DEV ? [{ label: 'Modo dev: todas as skins liberadas', enabled: false }, { type: 'separator' }] : []),
    { label: 'Caderninho do Nimbo', click: () => openCaderno() },
    { label: 'Salto Estelar', click: openJogo },
    { label: 'Raio Fofo (batalha)', click: openBatalha },
    { label: 'Recomeçar pet…', click: resetPet },
    { type: 'separator' },
    { label: 'Sair', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}

function createTray() {
  tray = new Tray(iconImage().resize({ width: 16, height: 16 }));
  tray.setToolTip(`Nimbo Zen (${SHORTCUT.replace('CommandOrControl', 'Ctrl')} mostra/esconde)`);
  tray.on('click', toggleWindow);
  buildTrayMenu();
}

// ---------- clima (Open-Meteo: gratuito, sem conta; só recebe cidade/coordenadas) ----------

let weather = null;
let weatherTimer = null;

// códigos WMO -> os 4 tipos do Nimbo
function weatherKind(code) {
  if (code <= 1) return 'sol';
  if (code === 2) return 'sol-nuvens';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'chuva';
  return 'nublado'; // 3, nevoeiro, neve
}
// sem cidade: só dia/noite pelo relógio
const clockWeather = () => {
  const h = new Date().getHours();
  return { kind: null, isDay: h >= 6 && h < 18, temp: null, place: null, updated: Date.now(), source: 'relogio' };
};

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Nimbo-pet/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function geocode(query) {
  const q = String(query || '').trim().slice(0, 80);
  if (!q) return [];
  const data = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=pt&format=json`);
  return (data.results || []).map(r => ({
    name: r.name, admin: r.admin1 || '', country: r.country || '', cc: r.country_code || '',
    lat: r.latitude, lon: r.longitude,
  }));
}

async function refreshWeather() {
  clearTimeout(weatherTimer);
  weatherTimer = setTimeout(refreshWeather, 15 * 60 * 1000);
  const loc = config.location;
  if (!loc) { weather = clockWeather(); broadcastWeather(); return weather; }
  try {
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
      '&current=temperature_2m,weather_code,is_day&timezone=auto');
    const c = d.current;
    weather = {
      kind: weatherKind(c.weather_code), code: c.weather_code, isDay: c.is_day === 1,
      temp: c.temperature_2m, place: loc.name, updated: Date.now(), source: 'open-meteo',
    };
    config.lastWeather = weather;
    saveJSON(configPath(), config);
  } catch (e) {
    DEBUG && console.log('clima falhou', e.message);
    // sem internet: usa o último clima conhecido (se for recente) ou só o relógio
    const lw = config.lastWeather;
    weather = lw && Date.now() - lw.updated < 3 * 3600 * 1000 ? { ...lw, stale: true } : { ...clockWeather(), place: loc.name };
    weatherTimer && clearTimeout(weatherTimer);
    weatherTimer = setTimeout(refreshWeather, 3 * 60 * 1000);
  }
  broadcastWeather();
  return weather;
}
function broadcastWeather() {
  const data = { ...weather, location: config.location || null };
  if (win && !win.isDestroyed()) win.webContents.send('weather', data);
  if (caderno && !caderno.isDestroyed()) caderno.webContents.send('weather', data);
}

// ---------- janelas extras: Caderninho e Salto Estelar ----------

let caderno = null;
let jogo = null;
let batalha = null;
let lastPet = null;

function openExtra(file, w, h, opts = {}) {
  const [x, y] = win ? win.getPosition() : [0, 0];
  const wa = workAreaFor(x, y);
  const extra = new BrowserWindow({
    width: w, height: h,
    // bottom: encostada no rodapé da área útil, logo acima da barra de tarefas
    x: Math.round(wa.x + (wa.width - w) / 2),
    y: Math.round(opts.bottom ? wa.y + wa.height - h - 2 : wa.y + (wa.height - h) / 2),
    frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: false, hasShadow: false, show: false, alwaysOnTop: true, icon: iconImage(),
    title: opts.title || 'Nimbo Zen',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  extra.setAlwaysOnTop(true, 'floating');
  extra.loadFile(path.join(__dirname, file));
  if (DEBUG) extra.webContents.on('console-message', e => console.log(`[${file}]`, e.message));
  extra.once('ready-to-show', () => { extra.show(); extra.focus(); });
  return extra;
}
function openCaderno(tab) {
  if (caderno && !caderno.isDestroyed()) {
    caderno.show(); caderno.focus();
    if (tab) caderno.webContents.send('show-tab', tab);
    return;
  }
  caderno = openExtra('caderno.html', 440, 600, { title: 'Caderninho do Nimbo' });
  caderno.webContents.once('did-finish-load', () => {
    if (tab) caderno.webContents.send('show-tab', tab);
    broadcastWeather();
  });
  caderno.on('closed', () => { caderno = null; });
}
function openJogo() {
  if (jogo && !jogo.isDestroyed()) { jogo.show(); jogo.focus(); return; }
  jogo = openExtra('jogo.html', 420, 640, { title: 'Salto Estelar' });
  jogo.on('closed', () => { jogo = null; if (win) win.webContents.send('game-closed'); });
}
function openBatalha() {
  if (batalha && !batalha.isDestroyed()) { batalha.show(); batalha.focus(); return; }
  batalha = openExtra('batalha.html', 646, 136, { title: 'Raio Fofo', bottom: true });
  batalha.on('closed', () => { batalha = null; if (win) win.webContents.send('game-closed'); });
}
const toPet = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
const toCaderno = (ch, data) => { if (caderno && !caderno.isDestroyed()) caderno.webContents.send(ch, data); };

// ---------- IPC ----------
ipcMain.on('open-caderno', (_e, tab) => openCaderno(tab));
ipcMain.on('open-jogo', openJogo);
ipcMain.on('open-batalha', openBatalha);
ipcMain.on('close-self', e => { const w = BrowserWindow.fromWebContents(e.sender); if (w && w !== win) w.close(); });
ipcMain.handle('get-pet', () => lastPet || loadJSON(petPath(), null));
// Caderninho muda nomes -> o pet aplica e salva
ipcMain.on('pet-update', (_e, data) => toPet('pet-update', data));
// fim de partida do Salto Estelar -> o pet registra recorde e ganha recompensa
ipcMain.on('game-result', (_e, data) => toPet('game-result', data));
// clima
ipcMain.handle('geocode', async (_e, q) => { try { return await geocode(q); } catch (e) { return { error: e.message }; } });
ipcMain.handle('set-location', async (_e, loc) => {
  if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lon)) {
    config.location = { name: String(loc.name).slice(0, 60), admin: String(loc.admin || '').slice(0, 60), country: String(loc.country || '').slice(0, 60), lat: loc.lat, lon: loc.lon };
  } else {
    config.location = null;
    config.lastWeather = null;
  }
  saveJSON(configPath(), config);
  return { ...(await refreshWeather()), location: config.location };
});
ipcMain.handle('get-weather', () => ({ ...(weather || clockWeather()), location: config.location || null }));

ipcMain.on('drag-start', (_e, { offX, offY }) => { DEBUG && console.log('drag-start', offX, offY); startDrag(offX, offY); });
ipcMain.on('drag-end', () => { DEBUG && console.log('drag-end'); stopDrag(true); });
ipcMain.on('capture-mouse', (_e, on) => {
  if (!win) return;
  DEBUG && console.log('capture', on);
  win.setIgnoreMouseEvents(!on, { forward: true });
});
ipcMain.on('park', park);
ipcMain.on('unpark', unpark);
ipcMain.on('hide', hideWindow);
ipcMain.handle('cycle-opacity', cycleOpacity);
ipcMain.handle('get-config', () => ({
  opacity: config.opacity, shortcut: SHORTCUT.replace('CommandOrControl', 'Ctrl'), pet: PET, win: [WIN_W, WIN_H], dev: DEV,
  username: (() => { try { return require('os').userInfo().username; } catch { return ''; } })(),
}));
ipcMain.handle('load-pet', () => loadJSON(petPath(), null));
ipcMain.on('save-pet', (_e, data) => {
  lastPet = data;
  saveJSON(petPath(), data);
  toCaderno('pet-changed', data);
});

// ---------- ciclo de vida ----------

// pasta de dados alternativa (testes), para não mexer no pet de verdade
// os dados continuam em %APPDATA%\Nimbo mesmo com o app chamado "Nimbo Zen" (não perde o pet salvo)
app.setPath('userData', process.env.NIMBO_DATA || path.join(app.getPath('appData'), 'Nimbo'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
  app.whenReady().then(() => {
    config = { ...config, ...loadJSON(configPath(), {}) };
    createWindow();
    createTray();
    win.webContents.once('did-finish-load', () => refreshWeather());
    if (!globalShortcut.register(SHORTCUT, toggleWindow)) {
      console.warn('Não consegui registrar o atalho', SHORTCUT);
    }
    const refit = () => {
      if (!win) return;
      const [x, y] = win.getPosition();
      const t = snapTarget(x, y);
      setPos(t.x, t.y);
      sendVisible();
      saveConfig();
    };
    screen.on('display-removed', refit);
    screen.on('display-metrics-changed', refit);
  });
  app.on('before-quit', () => { app.isQuitting = true; saveConfig(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', e => e.preventDefault());
}
