const { app, BrowserWindow, Tray, Menu, ipcMain, Notification } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;

const WORK_DURATION = 25 * 60;
const SHORT_BREAK = 5 * 60;
const LONG_BREAK = 15 * 60;
const POMODOROS_BEFORE_LONG_BREAK = 4;

const timerState = {
  timeRemaining: WORK_DURATION,
  isRunning: false,
  currentSession: 'work',
  completedPomodoros: 0,
  totalDuration: WORK_DURATION
};

let timerInterval = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 360,
    height: 480,
    minWidth: 300,
    minHeight: 400,
    resizable: true,
    title: 'Pomodoro Timer',
    backgroundColor: '#1a1a2e',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = process.platform === 'darwin'
    ? path.join(__dirname, '..', 'assets', 'tray-iconTemplate.png')
    : path.join(__dirname, '..', 'assets', 'tray-icon.png');

  tray = new Tray(iconPath);
  tray.setToolTip('Pomodoro Timer');

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => showWindow() },
    { type: 'separator' },
    { label: '开始/暂停', click: () => toggleTimer() },
    { label: '重置', click: () => resetTimer() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } }
  ]);

  tray.setContextMenu(contextMenu);
  updateTrayLabel();

  tray.on('double-click', () => showWindow());
}

function showWindow() {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getDurationForSession(session) {
  switch (session) {
    case 'work': return WORK_DURATION;
    case 'shortBreak': return SHORT_BREAK;
    case 'longBreak': return LONG_BREAK;
    default: return WORK_DURATION;
  }
}

function sendTimerUpdate() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('timer-update', { ...timerState });
  }
}

function updateTrayLabel() {
  const label = formatTime(timerState.timeRemaining);
  if (process.platform === 'darwin' && tray) {
    tray.setTitle(label);
  }
  if (tray) {
    const sessionLabels = { work: '工作', shortBreak: '短休息', longBreak: '长休息' };
    tray.setToolTip(`番茄钟 - ${sessionLabels[timerState.currentSession]}: ${label}`);
  }
}

function startTimer() {
  if (timerState.isRunning) return;
  timerState.isRunning = true;
  timerInterval = setInterval(() => {
    timerState.timeRemaining--;
    sendTimerUpdate();
    updateTrayLabel();
    if (timerState.timeRemaining <= 0) {
      onSessionComplete();
    }
  }, 1000);
  sendTimerUpdate();
}

function pauseTimer() {
  timerState.isRunning = false;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  sendTimerUpdate();
}

function resetTimer() {
  pauseTimer();
  timerState.timeRemaining = getDurationForSession(timerState.currentSession);
  timerState.totalDuration = timerState.timeRemaining;
  sendTimerUpdate();
  updateTrayLabel();
}

function toggleTimer() {
  if (timerState.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function onSessionComplete() {
  pauseTimer();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('play-sound');
  }

  showNotification();

  if (timerState.currentSession === 'work') {
    timerState.completedPomodoros++;
    if (timerState.completedPomodoros % POMODOROS_BEFORE_LONG_BREAK === 0) {
      timerState.currentSession = 'longBreak';
    } else {
      timerState.currentSession = 'shortBreak';
    }
  } else {
    timerState.currentSession = 'work';
  }

  timerState.timeRemaining = getDurationForSession(timerState.currentSession);
  timerState.totalDuration = timerState.timeRemaining;
  sendTimerUpdate();
  updateTrayLabel();
}

function skipSession() {
  pauseTimer();
  if (timerState.currentSession === 'work') {
    timerState.currentSession = 'shortBreak';
  } else {
    timerState.currentSession = 'work';
  }
  timerState.timeRemaining = getDurationForSession(timerState.currentSession);
  timerState.totalDuration = timerState.timeRemaining;
  sendTimerUpdate();
  updateTrayLabel();
}

function showNotification() {
  const sessionNames = { work: '工作', shortBreak: '短休息', longBreak: '长休息' };
  const nextMessages = {
    work: '开始专注！',
    shortBreak: '休息一下吧。',
    longBreak: '享受长休息！'
  };

  const nextSession = timerState.currentSession;
  const notification = new Notification({
    title: `${sessionNames[timerState.currentSession]}结束`,
    body: nextMessages[nextSession],
    silent: false
  });

  notification.show();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    if (process.platform === 'darwin') {
      app.dock.bounce('critical');
    }
  }
}

// IPC handlers
ipcMain.handle('get-timer-state', () => {
  return { ...timerState };
});

ipcMain.on('toggle-timer', () => toggleTimer());
ipcMain.on('reset-timer', () => resetTimer());
ipcMain.on('skip-session', () => skipSession());

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // Keep running in tray
});

app.on('before-quit', () => {
  app.isQuitting = true;
});
