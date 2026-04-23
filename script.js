// ── CHARACTER SETS ──
const charSets = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers:   '0123456789',
  symbols:   '!@#$%^&*()-_=+[]{}|;:,.<>?'
};

const state = { uppercase:true, lowercase:true, numbers:true, symbols:true };

// ── HISTORY & EXPIRY STATE ──
const MAX_HISTORY      = 5;
let passwordHistory    = [];
let selectedExpiryDays = 30;
let currentExpiryDate  = null;

// ── DOM REFERENCES ──
const lengthSlider    = document.getElementById('length-slider');
const lengthValue     = document.getElementById('length-value');
const passwordOut     = document.getElementById('password-output');
const generateBtn     = document.getElementById('generate-btn');
const copyBtn         = document.getElementById('copy-btn');
const refreshBtn      = document.getElementById('refresh-btn');
const strengthText    = document.getElementById('strength-text');
const toast           = document.getElementById('toast');
const segments        = ['s1','s2','s3','s4'].map(id => document.getElementById(id));
const historyList     = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const expiryDateText  = document.getElementById('expiry-date-text');
const expiryCountdown = document.getElementById('expiry-countdown');

// ── GENERATE PASSWORD ──
function generatePassword() {
  let pool = '';
  Object.keys(charSets).forEach(key => { if (state[key]) pool += charSets[key]; });
  if (!pool) return;

  const len = parseInt(lengthSlider.value);
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  const password = Array.from(arr).map(n => pool[n % pool.length]).join('');

  passwordOut.classList.remove('flash');
  void passwordOut.offsetWidth;
  passwordOut.classList.add('flash');
  passwordOut.textContent = password;

  updateStrength(password);
  setExpiry();
  addToHistory(password);
}

// ── STRENGTH ──
function updateStrength(pw) {
  let score = 0;
  if (pw.length >= 10) score++;
  if (pw.length >= 16) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const level  = score <= 1 ? 1 : score <= 2 ? 2 : score <= 3 ? 3 : 4;
  const colors = ['','#ff6b6b','#ffa94d','#ffd43b','#00f5c4'];
  const labels = ['','WEAK','FAIR','GOOD','STRONG'];

  segments.forEach((seg, i) => {
    seg.style.background = i < level ? colors[level] : 'var(--border)';
  });
  strengthText.textContent = labels[level];
  strengthText.style.color = colors[level];
}

// ── EXPIRY ──
function setExpiry() {
  if (selectedExpiryDays === 0) {
    currentExpiryDate = null;
    expiryDateText.textContent = 'Expires on: No expiry set';
    expiryCountdown.className = 'expiry-countdown';
    return;
  }
  const now = new Date();
  currentExpiryDate = new Date(now.getTime() + selectedExpiryDays * 24 * 60 * 60 * 1000);
  const formatted = currentExpiryDate.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  expiryDateText.textContent = 'Expires on: ' + formatted;
  updateCountdown();
}

function updateCountdown() {
  if (!currentExpiryDate) return;
  const daysLeft = Math.ceil((currentExpiryDate - new Date()) / (1000 * 60 * 60 * 24));
  expiryCountdown.className = 'expiry-countdown visible';
  if (daysLeft <= 0) {
    expiryCountdown.textContent = 'EXPIRED';
    expiryCountdown.classList.add('danger');
  } else if (daysLeft <= 3) {
    expiryCountdown.textContent = daysLeft + 'd left';
    expiryCountdown.classList.add('danger');
  } else if (daysLeft <= 10) {
    expiryCountdown.textContent = daysLeft + 'd left';
    expiryCountdown.classList.add('warn');
  } else {
    expiryCountdown.textContent = daysLeft + 'd left';
  }
}

document.querySelectorAll('.expiry-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.expiry-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedExpiryDays = parseInt(btn.dataset.days);
    if (passwordOut.textContent !== 'Click generate...') setExpiry();
  });
});

// ── HISTORY ──
function addToHistory(password) {
  const timeStr = new Date().toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
  passwordHistory.unshift({ password, time: timeStr });
  if (passwordHistory.length > MAX_HISTORY) passwordHistory.length = MAX_HISTORY;
  renderHistory();
}

function renderHistory() {
  if (passwordHistory.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No passwords generated yet</div>';
    return;
  }
  historyList.innerHTML = passwordHistory.map((entry, i) =>
    '<div class="history-item" data-index="' + i + '">' +
      '<span class="history-index">' + (i + 1) + '</span>' +
      '<span class="history-pw">' + maskPw(entry.password) + '</span>' +
      '<span class="history-time">' + entry.time + '</span>' +
      '<button class="history-copy-btn" data-pw="' + entry.password + '" title="Copy">' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="9" y="9" width="13" height="13" rx="2"/>' +
          '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
        '</svg>' +
      '</button>' +
    '</div>'
  ).join('');

  // Hover to reveal
  document.querySelectorAll('.history-item').forEach((item, i) => {
    const span = item.querySelector('.history-pw');
    item.addEventListener('mouseenter', () => { span.textContent = passwordHistory[i].password; });
    item.addEventListener('mouseleave', () => { span.textContent = maskPw(passwordHistory[i].password); });
  });

  // Copy from history
  document.querySelectorAll('.history-copy-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(btn.dataset.pw);
        showToast('History password copied!');
      } catch { showToast('Failed to copy'); }
    });
  });
}

function maskPw(pw) {
  if (pw.length <= 4) return '\u2022\u2022\u2022\u2022';
  return pw.slice(0, 4) + '\u2022'.repeat(Math.min(pw.length - 4, 10));
}

clearHistoryBtn.addEventListener('click', () => {
  passwordHistory = [];
  renderHistory();
  showToast('History cleared!');
});

// ── SLIDER ──
function updateSliderFill() {
  const pct = ((lengthSlider.value - lengthSlider.min) / (lengthSlider.max - lengthSlider.min)) * 100;
  lengthSlider.style.background =
    'linear-gradient(to right, var(--accent) ' + pct + '%, var(--border) ' + pct + '%)';
}

lengthSlider.addEventListener('input', () => {
  lengthValue.textContent = lengthSlider.value;
  updateSliderFill();
  if (passwordOut.textContent !== 'Click generate...') generatePassword();
});

// ── TOGGLES ──
document.querySelectorAll('.toggle-item').forEach(item => {
  item.addEventListener('click', () => {
    const key = item.dataset.key;
    const activeCount = Object.values(state).filter(Boolean).length;
    if (state[key] && activeCount === 1) return;
    state[key] = !state[key];
    item.classList.toggle('active', state[key]);
    if (passwordOut.textContent !== 'Click generate...') generatePassword();
  });
});

// ── COPY (main) ──
copyBtn.addEventListener('click', async () => {
  const text = passwordOut.textContent;
  if (!text || text === 'Click generate...') return;
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.classList.add('copied');
    showToast('Copied to clipboard!');
    setTimeout(() => copyBtn.classList.remove('copied'), 1500);
  } catch { showToast('Failed to copy'); }
});

// ── TOAST ──
function showToast(msg) {
  toast.textContent = msg || 'Copied!';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

// ── INIT ──
generateBtn.addEventListener('click', generatePassword);
refreshBtn.addEventListener('click', generatePassword);
updateSliderFill();
renderHistory();
generatePassword();