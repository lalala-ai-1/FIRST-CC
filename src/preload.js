const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  toggleTimer: () => ipcRenderer.send('toggle-timer'),
  resetTimer: () => ipcRenderer.send('reset-timer'),
  skipSession: () => ipcRenderer.send('skip-session'),

  onTimerUpdate: (callback) => {
    ipcRenderer.on('timer-update', (event, state) => callback(state));
  },
  onPlaySound: (callback) => {
    ipcRenderer.on('play-sound', () => callback());
  },

  getTimerState: () => ipcRenderer.invoke('get-timer-state')
});
