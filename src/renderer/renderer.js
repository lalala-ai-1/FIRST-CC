const timerText = document.getElementById('timerText');
const sessionLabel = document.getElementById('sessionLabel');
const progressRing = document.getElementById('progressRing');
const btnStartPause = document.getElementById('btnStartPause');
const btnReset = document.getElementById('btnReset');
const btnSkip = document.getElementById('btnSkip');
const completedCount = document.getElementById('completedCount');
const pomodoroIndicators = document.getElementById('pomodoroIndicators');

const CIRCUMFERENCE = 2 * Math.PI * 90;

const alertSound = new Audio('../assets/notification.wav');

const sessionLabels = {
  work: '工作',
  shortBreak: '短休息',
  longBreak: '长休息'
};

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateUI(state) {
  timerText.textContent = formatTime(state.timeRemaining);

  sessionLabel.textContent = sessionLabels[state.currentSession];
  sessionLabel.className = `session-label ${state.currentSession}`;

  const progress = state.timeRemaining / state.totalDuration;
  const offset = CIRCUMFERENCE * (1 - progress);
  progressRing.style.strokeDashoffset = offset;
  progressRing.className.baseVal = `progress-ring-fill ${state.currentSession}`;

  if (state.isRunning) {
    btnStartPause.textContent = '暂停';
    btnStartPause.classList.add('running');
  } else {
    btnStartPause.textContent = '开始';
    btnStartPause.classList.remove('running');
  }

  completedCount.textContent = state.completedPomodoros;

  const dots = pomodoroIndicators.querySelectorAll('.dot');
  const filled = state.completedPomodoros % 4;
  dots.forEach((dot, i) => {
    dot.classList.toggle('filled', i < filled);
  });
}

btnStartPause.addEventListener('click', () => {
  if (window.pomodoroAPI) window.pomodoroAPI.toggleTimer();
});

btnReset.addEventListener('click', () => {
  if (window.pomodoroAPI) window.pomodoroAPI.resetTimer();
});

btnSkip.addEventListener('click', () => {
  if (window.pomodoroAPI) window.pomodoroAPI.skipSession();
});

if (window.pomodoroAPI) {
  window.pomodoroAPI.onTimerUpdate((state) => updateUI(state));

  window.pomodoroAPI.onPlaySound(() => {
    alertSound.play().catch(() => {});
  });

  window.pomodoroAPI.getTimerState().then((state) => updateUI(state));
}
