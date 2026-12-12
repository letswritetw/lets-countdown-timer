import * as audio from './audio.js?v=23';
import { SOUNDS } from './audio.js?v=23';
import { Digits } from './digits.js?v=23';
import { createDawn, SUN_START } from './dawn.js?v=23';

/* ==========================================================================
   Helpers
   ========================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = (n) => String(n).padStart(2, '0');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

const PRESETS = [300, 600, 900, 1200];
const MAX_CUSTOM = 8;
const MAX_SECONDS = 24 * 3600 - 1;
const LS = {
  customs: 'lct:customs',
  selected: 'lct:selected',
  sound: 'lct:sound',
  ticks: 'lct:ticks',
  volume: 'lct:volume',
  motto: 'lct:motto',
  doneText: 'lct:doneText',
};
const DEFAULT_MOTTO = '止語養心';
const OLD_DEFAULT_MOTTOS = ['止語養氣']; // saved by earlier versions as the default
const DEFAULT_DONE = '上課了';
const MAX_WORDS = 12;
const clipWords = (v) => [...v].slice(0, MAX_WORDS).join('');

const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch (_) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* private mode */ }
  },
};

const validSec = (s) => Number.isInteger(s) && s > 0 && s <= MAX_SECONDS;

function fmtClock(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function fmtHuman(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (!h && !s) return `${m} 分鐘`;
  if (!h && !m) return `${s} 秒`;
  const out = [];
  if (h) out.push(`${h} 小時`);
  if (m) out.push(`${m} 分`);
  if (s) out.push(`${s} 秒`);
  return out.join(' ');
}

function tileParts(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return { big: s ? `${h}:${pad(m)}:${pad(s)}` : `${h}:${pad(m)}`, unit: '小時' };
  if (!s) return { big: pad(m), unit: '分鐘' };
  if (!m) return { big: pad(s), unit: '秒' };
  return { big: `${m}:${pad(s)}`, unit: '分 · 秒' };
}

const hhmm = new Intl.DateTimeFormat('zh-TW', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const hhmmss = new Intl.DateTimeFormat('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

/* ==========================================================================
   State
   ========================================================================== */
const state = {
  customs: (store.get(LS.customs, []) || []).filter(validSec).slice(0, MAX_CUSTOM),
  selected: store.get(LS.selected, 600),
  sound: store.get(LS.sound, 'bowl'),
  ticks: store.get(LS.ticks, true) !== false,
  volume: Math.max(0, Math.min(100, Number(store.get(LS.volume, 80)) || 0)),
  motto: (() => {
    const v = store.get(LS.motto, DEFAULT_MOTTO);
    if (OLD_DEFAULT_MOTTOS.includes(v)) return DEFAULT_MOTTO;
    return typeof v === 'string' ? clipWords(v) : DEFAULT_MOTTO;
  })(),
  doneText: (() => {
    const v = store.get(LS.doneText, DEFAULT_DONE);
    return typeof v === 'string' ? clipWords(v) : DEFAULT_DONE;
  })(),
};
if (!validSec(state.selected) || (!PRESETS.includes(state.selected) && !state.customs.includes(state.selected))) {
  state.selected = 600;
}
if (!SOUNDS.some((s) => s.id === state.sound)) state.sound = 'bowl';

const persist = () => {
  store.set(LS.customs, state.customs);
  store.set(LS.selected, state.selected);
  store.set(LS.sound, state.sound);
  store.set(LS.ticks, state.ticks);
  store.set(LS.volume, state.volume);
  store.set(LS.motto, state.motto);
  store.set(LS.doneText, state.doneText);
};

/* ==========================================================================
   Elements
   ========================================================================== */
const el = {
  app: $('#app'),
  clock: $('#clock'),
  presets: $('#presets'),
  sounds: $('#sounds'),
  previewHuman: $('#previewHuman'),
  previewEnd: $('#previewEnd'),
  tickToggle: $('#tickToggle'),
  volume: $('#volume'),
  volumeOut: $('#volumeOut'),
  mottoInput: $('#mottoInput'),
  mottoReset: $('#mottoReset'),
  motto: $('#motto'),
  doneInput: $('#doneInput'),
  doneReset: $('#doneReset'),
  doneTitle: $('#doneTitle'),
  startBtn: $('#startBtn'),
  startTime: $('#startTime'),
  startNote: $('#startNote'),

  timer: $('#timer'),
  tStatus: $('#tStatus'),
  tTotal: $('#tTotal'),
  tClock: $('#tClock'),
  tStart: $('#tStart'),
  tEnd: $('#tEnd'),
  tPct: $('#tPct'),
  ruler: $('#ruler'),
  done: $('#done'),
  timerDigitsEl: $('#timerDigits'),
  btnPause: $('#btnPause'),
  pauseLabel: $('#pauseLabel'),
  btnPlus: $('#btnPlus'),
  btnSkip: $('#btnSkip'),
  btnRestart: $('#btnRestart'),
  btnSilence: $('#btnSilence'),
  btnAgain: $('#btnAgain'),
  btnFull: $('#btnFull'),
  fullLabel: $('#fullLabel'),
  btnExit: $('#btnExit'),

  dialog: $('#customDialog'),
  form: $('#customForm'),
  inH: $('#inH'),
  inM: $('#inM'),
  inS: $('#inS'),
  err: $('#customErr'),

  toast: $('#toast'),
  toastMsg: $('#toastMsg'),
  toastAct: $('#toastAct'),
  wipe: $('#wipe'),
  announcer: $('#announcer'),
};

const previewDigits = new Digits($('#previewDigits'));
const timerDigits = new Digits(el.timerDigitsEl);
const dawn = createDawn($('#dawn'), { reducedMotion });

/* The horizon sits halfway between the digits and the progress ruler. */
let horizonCache = null;
function horizonY() {
  if (horizonCache != null) return horizonCache;
  const d = el.timerDigitsEl.getBoundingClientRect();
  const r = el.ruler.getBoundingClientRect();
  if (!d.height || !r.height) return 0.24;
  const mid = (d.bottom - d.height * 0.12 + r.top) / 2;
  horizonCache = Math.max(0.12, Math.min(0.42, 1 - mid / innerHeight));
  return horizonCache;
}
window.addEventListener('resize', () => { horizonCache = null; }, { passive: true });

/* Setup screen: on arrival the moon slips away and the sun comes up,
   settling into a calm early morning. */
const SETUP_DAWN = 0.86;
const SETUP_HORIZON = 0.2;
const SETUP_SUN = 0.07; // sun just clearing the horizon
// On wide layouts the sun comes up in the gap between the two columns
// instead of along the arc, so it never sits behind the setup text.
const setupArc = () => (innerWidth > 600 ? 0 : 1);
const setupAlt = (p) => SUN_START + (SETUP_SUN - SUN_START) * Math.min(1, p / SETUP_DAWN);
let introRaf = 0;
function playSetupDawn({ from = 0, duration = 6000 } = {}) {
  cancelAnimationFrame(introRaf);
  if (reducedMotion || duration <= 0) {
    dawn.set(SETUP_DAWN, { horizon: SETUP_HORIZON, alt: SETUP_SUN, arc: setupArc() });
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    if (T.active) return;
    const x = Math.min(1, (now - t0) / duration);
    const e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const p = from + (SETUP_DAWN - from) * e;
    dawn.set(p, { horizon: SETUP_HORIZON, alt: setupAlt(p), arc: setupArc() });
    if (x < 1) introRaf = requestAnimationFrame(step);
  };
  introRaf = requestAnimationFrame(step);
}

/* ==========================================================================
   Setup screen
   ========================================================================== */
function renderPresets() {
  const items = [
    ...PRESETS.map((s) => ({ s, custom: false })),
    ...state.customs.map((s) => ({ s, custom: true })),
  ];
  el.presets.textContent = '';
  items.forEach(({ s, custom }, idx) => {
    const { big, unit } = tileParts(s);
    const wrap = document.createElement('div');
    wrap.className = `preset${custom ? ' preset--custom' : ''}`;
    wrap.style.setProperty('--i', idx);
    const id = `dur-${s}`;
    wrap.innerHTML = `
      <input class="preset__input" type="radio" name="duration" id="${id}" value="${s}" ${s === state.selected ? 'checked' : ''}>
      <label class="preset__card" for="${id}">
        ${idx < 9 ? `<span class="preset__key mono" aria-hidden="true">${idx + 1}</span>` : ''}
        <span class="preset__big" data-len="${big.length}">${big}</span>
        <span class="preset__unit">${unit}</span>
        ${custom ? '<span class="preset__flag mono">自訂</span>' : ''}
        <span class="sr-only">${fmtHuman(s)}</span>
      </label>
      ${custom ? `<button class="preset__del" type="button" data-del="${s}" aria-label="刪除自訂時間 ${fmtHuman(s)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>` : ''}
    `;
    el.presets.appendChild(wrap);
  });

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'preset preset--add';
  add.id = 'addCustom';
  add.style.setProperty('--i', items.length);
  add.innerHTML = `
    <span class="preset__card">
      <span class="preset__plus" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>
      <span class="preset__unit">自訂</span>
    </span>`;
  add.setAttribute('aria-label', '新增自訂時間');
  el.presets.appendChild(add);
}

function renderSounds() {
  el.sounds.textContent = '';
  SOUNDS.forEach((snd, i) => {
    const id = `snd-${snd.id}`;
    const row = document.createElement('div');
    row.className = 'sound';
    row.style.setProperty('--i', i);
    row.innerHTML = `
      <input class="sound__input" type="radio" name="sound" id="${id}" value="${snd.id}" ${snd.id === state.sound ? 'checked' : ''}>
      <label class="sound__card" for="${id}">
        <span class="sound__dot" aria-hidden="true"></span>
        <span class="sound__text">
          <span class="sound__name">${snd.name}<span class="sound__en mono">${snd.en}</span></span>
        </span>
        <span class="sound__eq" aria-hidden="true">${snd.id === 'none'
          ? '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
          : '<i></i><i></i><i></i><i></i>'}</span>
      </label>`;
    el.sounds.appendChild(row);
  });
}

function updateSelection({ animate = true } = {}) {
  const sec = state.selected;
  previewDigits.set(fmtClock(sec), { dir: 1, instant: !animate });
  el.previewHuman.textContent = fmtHuman(sec);
  el.startTime.textContent = fmtClock(sec);
  el.startBtn.setAttribute('aria-label', `開始倒數 ${fmtHuman(sec)}`);
  updateClock();
}

function updateClock() {
  const now = new Date();
  el.clock.textContent = hhmmss.format(now);
  el.previewEnd.textContent = hhmm.format(new Date(now.getTime() + state.selected * 1000));
  el.tClock.textContent = hhmm.format(now);
}

function select(sec, { animate = true } = {}) {
  if (!validSec(sec)) return;
  const changed = sec !== state.selected;
  state.selected = sec;
  const input = $(`#dur-${sec}`);
  if (input) input.checked = true;
  persist();
  if (changed) updateSelection({ animate });
}

/* -- presets interactions ------------------------------------------------- */
el.presets.addEventListener('change', (e) => {
  if (e.target.name === 'duration') select(Number(e.target.value));
});

el.presets.addEventListener('click', (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    removeCustom(Number(del.dataset.del));
    return;
  }
  if (e.target.closest('#addCustom')) openCustom();
});

function removeCustom(sec) {
  const idx = state.customs.indexOf(sec);
  if (idx < 0) return;
  const wasSelected = state.selected === sec;
  state.customs.splice(idx, 1);
  if (wasSelected) state.selected = 600;
  persist();
  renderPresets();
  if (wasSelected) updateSelection();
  const addBtn = $('#addCustom');
  addBtn && addBtn.focus({ preventScroll: true });

  toast(`已刪除「${fmtHuman(sec)}」`, '復原', () => {
    if (!state.customs.includes(sec)) state.customs.splice(Math.min(idx, state.customs.length), 0, sec);
    state.customs = state.customs.slice(0, MAX_CUSTOM);
    if (wasSelected) state.selected = sec;
    persist();
    renderPresets();
    updateSelection();
  });
}

/* -- sounds --------------------------------------------------------------- */
let eqTimer = 0;
el.sounds.addEventListener('click', (e) => {
  const input = e.target.closest('.sound__input');
  if (!input) return;
  state.sound = input.value;
  persist();
  audio.unlock();
  const len = audio.preview(state.sound);
  $$('.sound', el.sounds).forEach((r) => r.classList.remove('is-playing'));
  clearTimeout(eqTimer);
  if (len > 0) {
    const row = input.closest('.sound');
    row.classList.add('is-playing');
    eqTimer = setTimeout(() => row.classList.remove('is-playing'), len * 1000);
  }
});

/* -- options -------------------------------------------------------------- */
el.tickToggle.checked = state.ticks;
el.tickToggle.addEventListener('change', () => {
  state.ticks = el.tickToggle.checked;
  persist();
});

const paintVolume = () => {
  el.volume.value = String(state.volume);
  el.volumeOut.textContent = String(state.volume);
  el.volume.style.setProperty('--v', `${state.volume}%`);
};
paintVolume();
audio.setVolume(state.volume / 100);
let volPreviewT = 0;
el.volume.addEventListener('input', () => {
  state.volume = Number(el.volume.value);
  paintVolume();
  audio.setVolume(state.volume / 100);
  persist();
  clearTimeout(volPreviewT);
  volPreviewT = setTimeout(() => {
    if (state.sound !== 'none') { audio.unlock(); audio.preview(state.sound); }
  }, 260);
});

/* -- motto: the words above the running digits (empty = hidden) ---------- */
function paintMotto() {
  const text = state.motto.trim();
  el.motto.textContent = text;
  el.motto.hidden = !text;
  el.motto.style.setProperty('--motto-len', String(Math.max(4, [...text].length)));
  el.mottoReset.hidden = state.motto === DEFAULT_MOTTO;
}
el.mottoInput.value = state.motto;
paintMotto();
el.mottoInput.addEventListener('input', () => {
  state.motto = clipWords(el.mottoInput.value);
  paintMotto();
  persist();
});
el.mottoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); el.mottoInput.blur(); }
});
el.mottoReset.addEventListener('click', () => {
  state.motto = DEFAULT_MOTTO;
  el.mottoInput.value = DEFAULT_MOTTO;
  paintMotto();
  persist();
  el.mottoInput.focus();
});

/* -- done text: the big words when time is up (empty = default) ---------- */
const doneWords = () => state.doneText.trim() || DEFAULT_DONE;
function paintDone() {
  const chars = [...doneWords()];
  el.doneTitle.replaceChildren(...chars.map((c, i) => {
    const span = document.createElement('span');
    span.textContent = c;
    span.style.setProperty('--i', String(i));
    return span;
  }));
  el.doneTitle.style.setProperty('--done-len', String(Math.max(3, chars.length)));
  el.doneReset.hidden = state.doneText === DEFAULT_DONE;
}
el.doneInput.value = state.doneText;
paintDone();
el.doneInput.addEventListener('input', () => {
  state.doneText = clipWords(el.doneInput.value);
  paintDone();
  persist();
});
el.doneInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); el.doneInput.blur(); }
});
el.doneReset.addEventListener('click', () => {
  state.doneText = DEFAULT_DONE;
  el.doneInput.value = DEFAULT_DONE;
  paintDone();
  persist();
  el.doneInput.focus();
});

/* ==========================================================================
   Custom duration dialog
   ========================================================================== */
const fields = { h: el.inH, m: el.inM, s: el.inS };
let lastFocus = null;

function readHms() {
  const n = (inp) => Math.max(0, parseInt(inp.value.replace(/\D/g, ''), 10) || 0);
  return n(el.inH) * 3600 + n(el.inM) * 60 + n(el.inS);
}

function writeHms(total) {
  total = Math.max(0, Math.min(MAX_SECONDS, total));
  el.inH.value = pad(Math.floor(total / 3600));
  el.inM.value = pad(Math.floor((total % 3600) / 60));
  el.inS.value = pad(total % 60);
  el.err.textContent = '';
}

function openCustom() {
  lastFocus = document.activeElement;
  const base = PRESETS.includes(state.selected) ? 25 * 60 : state.selected;
  writeHms(base);
  el.err.textContent = '';
  if (typeof el.dialog.showModal === 'function') el.dialog.showModal();
  else el.dialog.setAttribute('open', '');
  requestAnimationFrame(() => { el.inM.focus(); el.inM.select(); });
}

function closeCustom() {
  el.dialog.classList.add('is-closing');
  const finish = () => {
    el.dialog.classList.remove('is-closing');
    if (el.dialog.open) el.dialog.close();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  };
  if (reducedMotion) finish();
  else setTimeout(finish, 220);
}

el.dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeCustom(); });
el.dialog.addEventListener('click', (e) => {
  if (e.target === el.dialog) closeCustom(); // backdrop
  if (e.target.closest('[data-close]')) closeCustom();
});

$$('.hms__field').forEach((field) => {
  const unit = field.dataset.unit;
  const inp = fields[unit];
  const mult = { h: 3600, m: 60, s: 1 }[unit];
  const bump = (d) => writeHms(readHms() + d * mult);

  field.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (b) bump(Number(b.dataset.step));
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); bump(e.shiftKey ? 10 : 1); inp.select(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); bump(e.shiftKey ? -10 : -1); inp.select(); }
  });
  inp.addEventListener('wheel', (e) => {
    if (document.activeElement !== inp) return;
    e.preventDefault();
    bump(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  inp.addEventListener('focus', () => requestAnimationFrame(() => inp.select()));
  inp.addEventListener('input', () => {
    inp.value = inp.value.replace(/\D/g, '');
    el.err.textContent = '';
  });
  inp.addEventListener('blur', () => writeHms(readHms())); // normalises 90 min → 1:30:00
});

$('.quick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-add]');
  if (!b) return;
  const add = Number(b.dataset.add);
  writeHms(add === 0 ? 0 : readHms() + add);
});

el.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const total = readHms();
  if (total <= 0) {
    el.err.textContent = '時間至少要 1 秒喔。';
    el.inM.focus();
    return;
  }
  if (total > MAX_SECONDS) {
    el.err.textContent = '最長可以設定 23 小時 59 分 59 秒。';
    return;
  }
  saveCustom(total);
  closeCustom();
});

function saveCustom(sec) {
  if (PRESETS.includes(sec)) {
    select(sec);
    toast(`「${fmtHuman(sec)}」本來就在選項裡了`);
    return;
  }
  state.customs = [sec, ...state.customs.filter((s) => s !== sec)];
  let dropped = null;
  if (state.customs.length > MAX_CUSTOM) dropped = state.customs.pop();
  state.selected = sec;
  persist();
  renderPresets();
  updateSelection();
  const card = $(`#dur-${sec}`)?.closest('.preset');
  if (card) {
    card.classList.add('is-new');
    setTimeout(() => card.classList.remove('is-new'), 1200);
  }
  toast(dropped
    ? `已儲存「${fmtHuman(sec)}」，並移除最舊的「${fmtHuman(dropped)}」`
    : `已儲存「${fmtHuman(sec)}」，下次直接選用`);
}

/* ==========================================================================
   Toast
   ========================================================================== */
let toastT = 0;
function toast(msg, actLabel, onAct) {
  clearTimeout(toastT);
  el.toastMsg.textContent = msg;
  if (actLabel) {
    el.toastAct.hidden = false;
    el.toastAct.textContent = actLabel;
    el.toastAct.onclick = () => { onAct && onAct(); hideToast(); };
  } else {
    el.toastAct.hidden = true;
    el.toastAct.onclick = null;
  }
  el.toast.classList.add('is-on');
  toastT = setTimeout(hideToast, actLabel ? 5200 : 3200);
}
function hideToast() { el.toast.classList.remove('is-on'); }

/* ==========================================================================
   Fullscreen + wake lock
   ========================================================================== */
const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

function enterFullscreen() {
  if (!fsSupported || isFullscreen()) return;
  const root = document.documentElement;
  try {
    const p = root.requestFullscreen
      ? root.requestFullscreen({ navigationUI: 'hide' })
      : root.webkitRequestFullscreen && root.webkitRequestFullscreen();
    if (p && p.catch) p.catch(() => {});
  } catch (_) { /* ignore */ }
}
function exitFullscreen() {
  if (!isFullscreen()) return;
  try {
    const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen();
    if (p && p.catch) p.catch(() => {});
  } catch (_) { /* ignore */ }
}
const syncFsButton = () => {
  const on = isFullscreen();
  el.btnFull.classList.toggle('is-on', on);
  el.fullLabel.textContent = on ? '離開全螢幕' : '全螢幕';
};
document.addEventListener('fullscreenchange', syncFsButton);
document.addEventListener('webkitfullscreenchange', syncFsButton);
if (!fsSupported) {
  el.btnFull.hidden = true;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  el.startNote.textContent = standalone
    ? '計時畫面會填滿整個螢幕'
    : '小提示：用 Safari「加入主畫面」，就能以全螢幕開啟';
}

let wakeLock = null;
async function lockWake() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (_) { wakeLock = null; }
}
function releaseWake() {
  try { wakeLock && wakeLock.release(); } catch (_) {}
  wakeLock = null;
}

/* ==========================================================================
   Timer engine (wall-clock based, never drifts)
   ========================================================================== */
const T = {
  base: 0,        // ms, the duration that was chosen
  total: 0,       // ms, base + added minutes (for progress)
  endAt: 0,       // epoch ms
  remaining: 0,   // ms (while paused)
  active: false,
  paused: false,
  finished: false,
  finishedAt: 0,
  ringing: false,
  shownSec: -1,
  lastAnnounce: -1,
  startedAt: 0,
};
let ringStopT = 0;

function armAlarm(ms) {
  audio.arm(state.sound, ms / 1000, { ticks: state.ticks });
}

function startTimer(sec) {
  clearTimeout(ringStopT);
  T.base = sec * 1000;
  T.total = T.base;
  T.startedAt = Date.now();
  T.endAt = T.startedAt + T.total;
  T.remaining = T.total;
  T.active = true;
  T.paused = false;
  T.finished = false;
  T.ringing = false;
  T.shownSec = -1;
  T.lastAnnounce = -1;
  armAlarm(T.total);
  el.timer.classList.remove('is-done', 'is-ringing', 'is-paused', 'is-final');
  timerDigits.value = null;
  el.tTotal.textContent = `倒數 ${fmtHuman(sec)}`;
  el.tStart.textContent = hhmm.format(new Date(T.startedAt));
  el.tEnd.textContent = hhmm.format(new Date(T.endAt));
  setStatus('進行中');
  render(true);
  lockWake();
  wake();
}

function remainingMs(now = Date.now()) {
  return T.paused ? T.remaining : Math.max(0, T.endAt - now);
}

function togglePause() {
  if (!T.active || T.finished) return;
  const now = Date.now();
  if (T.paused) {
    T.paused = false;
    T.endAt = now + T.remaining;
    armAlarm(T.remaining);
    el.tEnd.textContent = hhmm.format(new Date(T.endAt));
    setStatus('進行中');
    announce('繼續倒數');
    lockWake();
  } else {
    T.remaining = Math.max(0, T.endAt - now);
    T.paused = true;
    audio.disarm(0.1);
    setStatus('已暫停');
    announce(`已暫停，剩下 ${fmtHuman(Math.ceil(T.remaining / 1000))}`);
  }
  el.timer.classList.toggle('is-paused', T.paused);
  el.pauseLabel.textContent = T.paused ? '繼續' : '暫停';
  el.btnPause.setAttribute('aria-pressed', String(T.paused));
  render(true);
  wake();
}

function addMinute() {
  if (!T.active || T.finished) return;
  T.total += 60000;
  if (T.paused) {
    T.remaining += 60000;
  } else {
    T.endAt += 60000;
    armAlarm(T.endAt - Date.now());
  }
  el.tEnd.textContent = hhmm.format(new Date(T.paused ? Date.now() + T.remaining : T.endAt));
  bumpFx(el.btnPlus);
  render(true);
}

function skipToEnd() {
  if (!T.active || T.finished) return;
  const now = Date.now();
  if (remainingMs(now) <= 10500) return;
  if (T.paused) {
    T.remaining = 10000;
  } else {
    T.endAt = now + 10000;
    armAlarm(10000);
  }
  el.tEnd.textContent = hhmm.format(new Date(now + 10000));
  bumpFx(el.btnSkip);
  announce('跳到最後 10 秒');
  render(true);
  wake();
}

function restart() {
  if (!T.active) return;
  audio.disarm(0.1);
  startTimer(T.base / 1000);
  el.pauseLabel.textContent = '暫停';
  el.btnPause.setAttribute('aria-pressed', 'false');
  announce('重新開始倒數');
}

function finish() {
  if (T.finished) return;
  T.finished = true;
  T.finishedAt = T.endAt;
  T.ringing = state.sound !== 'none';

  if (T.ringing) ensureAlarm();

  el.timer.classList.remove('is-final', 'is-paused');
  el.timer.classList.add('is-done');
  el.timer.classList.toggle('is-ringing', T.ringing);
  setStatus('時間到');
  dawn.set(1, { horizon: horizonY() });
  document.title = `⏰ ${doneWords()} — Let’s Countdown`;
  announce(`時間到：${doneWords()}`);
  if (navigator.vibrate) { try { navigator.vibrate([400, 160, 400, 160, 800]); } catch (_) {} }
  wake();
  clearTimeout(ringStopT);
  ringStopT = setTimeout(() => stopRinging(false), 60000);
  requestAnimationFrame(() => (T.ringing ? el.btnSilence : el.btnAgain).focus({ preventScroll: true }));
}

/* The alarm was pre-scheduled on the audio clock. Make sure it really
   sounds: if the context is suspended or its clock is frozen, wake it up
   and ring now; if that fails, ring through the <audio> fallback. */
function ensureAlarm() {
  const lag = audio.armedIn();
  const scheduledOk = audio.isRunning() && lag != null && lag <= 0.35;
  const go = () => {
    const t1 = audio.clock();
    setTimeout(() => {
      if (T.ringing && audio.clock() - t1 < 0.25) audio.ringFallback(state.sound);
    }, 700);
  };
  if (scheduledOk) { go(); return; }
  audio.resume().then((ok) => {
    if (!T.ringing) return;
    if (ok) { armAlarm(0); go(); } else audio.ringFallback(state.sound);
  });
}

function stopRinging(byUser = true) {
  if (!T.ringing) return;
  T.ringing = false;
  audio.disarm(byUser ? 0.4 : 1.2);
  clearTimeout(ringStopT);
  el.timer.classList.remove('is-ringing');
  if (byUser) el.btnAgain.focus({ preventScroll: true });
}

function setStatus(text) {
  el.tStatus.querySelector('b').textContent = text;
}

function announce(text) {
  el.announcer.textContent = '';
  setTimeout(() => { el.announcer.textContent = text; }, 30);
}

function render(force = false) {
  if (!T.active) return;
  const now = Date.now();

  if (T.finished) {
    el.ruler.style.setProperty('--p', '1');
    el.tPct.textContent = '100%';
    return;
  }

  const rem = remainingMs(now);
  const sec = Math.ceil(rem / 1000);
  const progress = T.total ? 1 - rem / T.total : 0;

  if (sec !== T.shownSec || force) {
    const prev = T.shownSec;
    T.shownSec = sec;
    const str = fmtClock(sec);
    timerDigits.set(str, { dir: prev === -1 || sec < prev ? -1 : 1 });
    el.timerDigitsEl.setAttribute('aria-label', `剩下 ${fmtHuman(Math.max(sec, 0)) || '0 秒'}`);
    document.title = `${T.paused ? '⏸ ' : ''}${str} — Let’s Countdown`;

    el.btnSkip.disabled = sec <= 10;
    const final = !T.paused && sec <= 10 && sec > 0;
    el.timer.classList.toggle('is-final', final);
    if (final && prev !== sec && prev !== -1) {
      el.timerDigitsEl.classList.remove('beat');
      void el.timerDigitsEl.offsetWidth;
      el.timerDigitsEl.classList.add('beat');
    }

    // spoken milestones for screen-reader users
    if (!T.paused && sec > 0 && sec !== T.lastAnnounce) {
      if ((sec % 60 === 0 && sec <= 600) || sec === 30 || sec === 10) {
        T.lastAnnounce = sec;
        announce(`剩下 ${fmtHuman(sec)}`);
      }
    }
  }

  el.ruler.style.setProperty('--p', progress.toFixed(4));
  el.tPct.textContent = `${Math.floor(progress * 100)}%`;
  dawn.set(progress, { horizon: horizonY() });

  if (!T.paused && rem <= 0) finish();
}

/* rAF when visible, interval as a safety net when hidden */
let rafId = 0;
const loop = () => {
  render();
  rafId = requestAnimationFrame(loop);
};
setInterval(() => {
  if (document.hidden) render();
  updateClock();
}, 500);

/* ==========================================================================
   Screen transitions
   ========================================================================== */
let busy = false;

function wipeFrom(x, y, color) {
  const w = el.wipe;
  w.style.setProperty('--x', `${x}px`);
  w.style.setProperty('--y', `${y}px`);
  if (color) w.style.setProperty('--wipe', color);
  if (reducedMotion) return Promise.resolve();
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  w.style.display = 'block';
  const a = w.animate(
    [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${r + 2}px at ${x}px ${y}px)` }],
    { duration: 720, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' },
  );
  return a.finished.catch(() => {});
}

function wipeOut() {
  const w = el.wipe;
  if (reducedMotion) { w.style.display = 'none'; return Promise.resolve(); }
  const a = w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' });
  return a.finished.catch(() => {}).then(() => {
    w.getAnimations().forEach((an) => an.cancel());
    w.style.display = 'none';
  });
}

async function openTimer() {
  if (busy || T.active) return;
  busy = true;
  // user-gesture-bound work first
  enterFullscreen();
  audio.unlock();
  audio.stopPreview();
  audio.primeFallback(state.sound);
  audio.startKeepAlive();

  const r = el.startBtn.getBoundingClientRect();
  startTimer(state.selected);
  await wipeFrom(r.left + r.width - 36, r.top + r.height / 2, '#05070c');

  el.app.hidden = true;
  el.timer.hidden = false;
  horizonCache = null;
  cancelAnimationFrame(introRaf);
  dawn.set(0, { horizon: horizonY() });
  dawn.snap();
  el.timer.classList.add('is-entering');
  cancelAnimationFrame(rafId);
  loop();
  await wipeOut();
  el.timer.classList.remove('is-entering');
  setTimeout(() => { horizonCache = null; }, 800);
  el.btnPause.focus({ preventScroll: true });
  busy = false;
}

async function closeTimer() {
  if (busy || !T.active) return;
  busy = true;
  audio.disarm(0.25);
  audio.stopKeepAlive();
  clearTimeout(ringStopT);
  T.active = false;
  T.ringing = false;
  cancelAnimationFrame(rafId);
  releaseWake();
  exitFullscreen();

  await wipeFrom(innerWidth / 2, innerHeight, '#05070c');
  el.timer.hidden = true;
  dawn.set(0.3, { horizon: SETUP_HORIZON, alt: setupAlt(0.3), arc: setupArc() });
  dawn.snap();
  playSetupDawn({ from: 0.3, duration: 3500 });
  el.timer.classList.remove('is-done', 'is-ringing', 'is-paused', 'is-final', 'is-idle');
  el.pauseLabel.textContent = '暫停';
  el.btnPause.setAttribute('aria-pressed', 'false');
  el.app.hidden = false;
  document.title = 'Let’s Countdown — 倒數計時器';
  updateSelection({ animate: false });
  await wipeOut();
  el.startBtn.focus({ preventScroll: true });
  busy = false;
}

/* ==========================================================================
   Timer view: idle UI, buttons, keyboard
   ========================================================================== */
let idleT = 0;
function wake() {
  el.timer.classList.remove('is-idle');
  clearTimeout(idleT);
  idleT = setTimeout(() => {
    const focusInControls = el.timer.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    if (T.active && !T.paused && !T.finished && !focusInControls) el.timer.classList.add('is-idle');
  }, 2800);
}
['pointermove', 'pointerdown', 'touchstart'].forEach((ev) =>
  el.timer.addEventListener(ev, wake, { passive: true }));

el.timer.addEventListener('pointerdown', (e) => {
  if (T.ringing && !e.target.closest('.ctl')) stopRinging();
});

el.btnPause.addEventListener('click', togglePause);
el.btnPlus.addEventListener('click', addMinute);
el.btnSkip.addEventListener('click', skipToEnd);
el.btnRestart.addEventListener('click', restart);
el.btnSilence.addEventListener('click', () => stopRinging());
el.btnAgain.addEventListener('click', () => { stopRinging(false); restart(); });
el.btnFull.addEventListener('click', () => (isFullscreen() ? exitFullscreen() : enterFullscreen()));
el.btnExit.addEventListener('click', closeTimer);
el.startBtn.addEventListener('click', openTimer);

function bumpFx(node) {
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' && !['radio', 'checkbox', 'range'].includes(e.target.type);
  if (el.dialog.open || typing) return;

  if (T.active) {
    wake();
    if (T.ringing && !['Tab', 'Shift'].includes(e.key)) {
      e.preventDefault();
      stopRinging();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') {
      if (e.target.closest && e.target.closest('button') && k === ' ') return; // let the focused button act
      e.preventDefault();
      T.finished ? restart() : togglePause();
    } else if (k === 'r') {
      e.preventDefault();
      restart();
    } else if (k === 'arrowright') {
      e.preventDefault();
      skipToEnd();
    } else if (k === 'arrowup' || k === '+' || k === '=') {
      e.preventDefault();
      addMinute();
    } else if (k === 'f' && fsSupported) {
      e.preventDefault();
      isFullscreen() ? exitFullscreen() : enterFullscreen();
    } else if (k === 'escape') {
      e.preventDefault();
      closeTimer();
    } else if (k === 'enter' && T.finished && !(e.target.closest && e.target.closest('button'))) {
      e.preventDefault();
      restart();
    }
    return;
  }

  // setup screen
  if (/^[1-9]$/.test(e.key)) {
    const inputs = $$('.preset__input', el.presets);
    const inp = inputs[Number(e.key) - 1];
    if (inp) {
      e.preventDefault();
      select(Number(inp.value));
      inp.closest('.preset').classList.remove('is-pressed');
      void inp.offsetWidth;
      inp.closest('.preset').classList.add('is-pressed');
    }
  } else if (e.key === 'Enter' && (e.target === document.body || e.target.matches('.preset__input, .sound__input'))) {
    e.preventDefault();
    openTimer();
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && T.active && !T.paused && !T.finished) lockWake();
  if (!document.hidden) render(true);
});

/* ==========================================================================
   Little delights
   ========================================================================== */
// magnetic start button
if (finePointer && !reducedMotion) {
  const btn = el.startBtn;
  btn.addEventListener('pointermove', (e) => {
    const r = btn.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    btn.style.setProperty('--mx', `${x * 10}px`);
    btn.style.setProperty('--my', `${y * 8}px`);
  });
  btn.addEventListener('pointerleave', () => {
    btn.style.setProperty('--mx', '0px');
    btn.style.setProperty('--my', '0px');
  });

  // subtle parallax of the big preview digits
  const pv = $('.preview');
  window.addEventListener('pointermove', (e) => {
    if (T.active) return;
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    pv.style.setProperty('--px', `${x * -10}px`);
    pv.style.setProperty('--py', `${y * -6}px`);
  }, { passive: true });
}

// portrait phone hint
const portraitPhone = window.matchMedia('(max-width: 600px) and (orientation: portrait)');

/* ==========================================================================
   Boot
   ========================================================================== */
renderPresets();
renderSounds();
updateSelection({ animate: false });
updateClock();
dawn.set(0, { horizon: SETUP_HORIZON, arc: setupArc() });
dawn.snap();
dawn.start();
playSetupDawn({ duration: 6500 });
document.documentElement.classList.add('is-ready');
// roll the hero digits in after the intro
setTimeout(() => {
  previewDigits.value = null;
  previewDigits.set(fmtClock(state.selected), { dir: 1 });
}, reducedMotion ? 0 : 280);

el.timer.classList.toggle('show-rotate', portraitPhone.matches);
portraitPhone.addEventListener?.('change', (e) => el.timer.classList.toggle('show-rotate', e.matches));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// dev helper: jump to N ms before the end (localhost only)
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
  window.__jump = (ms) => { if (T.active && !T.paused) { T.endAt = Date.now() + ms; armAlarm(ms); } };
}
