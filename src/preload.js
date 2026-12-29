const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nimbo', {
  // janela do pet
  dragStart: (offX, offY) => ipcRenderer.send('drag-start', { offX, offY }),
  dragEnd: () => ipcRenderer.send('drag-end'),
  captureMouse: on => ipcRenderer.send('capture-mouse', on),
  park: () => ipcRenderer.send('park'),
  unpark: () => ipcRenderer.send('unpark'),
  hide: () => ipcRenderer.send('hide'),
  cycleOpacity: () => ipcRenderer.invoke('cycle-opacity'),
  getConfig: () => ipcRenderer.invoke('get-config'),
  loadPet: () => ipcRenderer.invoke('load-pet'),
  savePet: data => ipcRenderer.send('save-pet', data),
  openCaderno: tab => ipcRenderer.send('open-caderno', tab),
  openJogo: () => ipcRenderer.send('open-jogo'),
  openBatalha: () => ipcRenderer.send('open-batalha'),
  // Caderninho e jogo
  getPet: () => ipcRenderer.invoke('get-pet'),
  updatePet: data => ipcRenderer.send('pet-update', data),
  gameResult: data => ipcRenderer.send('game-result', data),
  closeSelf: () => ipcRenderer.send('close-self'),
  // clima
  geocode: q => ipcRenderer.invoke('geocode', q),
  setLocation: loc => ipcRenderer.invoke('set-location', loc),
  getWeather: () => ipcRenderer.invoke('get-weather'),
  on: (channel, fn) => {
    const allowed = ['snap-hint', 'snapped', 'visibility', 'blur', 'reset', 'visible-rect',
      'pet-update', 'game-result', 'game-closed', 'pet-changed', 'show-tab', 'weather'];
    if (allowed.includes(channel)) ipcRenderer.on(channel, (_e, v) => fn(v));
  },
});
