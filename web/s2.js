/**
 * s2.js — Date Utilities, App State, Timetable Analyzer, Gestures, Shortcuts & Notifications
 */

function formatDateKey(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getTodayStr() {
  const n = new Date();
  return formatDateKey(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

function getLocalTimezoneOffset() {
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function shiftDate(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return formatDateKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

function daysUntil(fromStr, toStr) {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const t1 = new Date(y1, m1 - 1, d1).getTime();
  const t2 = new Date(y2, m2 - 1, d2).getTime();
  return Math.round((t2 - t1) / 86400000);
}

const _now = new Date();
let TODAY_STR = getTodayStr();

// Storage keys (kept compatible with existing Folio/Vellora user data)
const STORAGE_KEY = 'folio_planner_v2';
const API_KEY_STORAGE = 'folio_gemini_api_key';
const CLIENT_ID_STORAGE = 'folio_google_client_id';
const TOKEN_STORAGE = 'folio_drive_token';
const TOKEN_EXP_STORAGE = 'folio_drive_token_exp';
const LOGGED_IN_STORAGE = 'folio_google_logged_in';
const EMAIL_STORAGE = 'folio_google_email';
const ACCOUNT_LINKS_STORAGE = 'folio_account_links';
const THEME_STORAGE = 'vellora_theme';
const LEGACY_THEME_STORAGE = 'folio_theme';
const MOBILE_DEFAULT_VIEW_STORAGE = 'vellora_mobile_default_view';
const PASSKEY_ENABLED_STORAGE = 'vellora_passkey_enabled';
const PASSKEY_CRED_ID_STORAGE = 'vellora_passkey_cred_id';
const PASSKEY_RELOCK_STORAGE = 'vellora_passkey_relock';
const AGENDA_DEFAULT_MONTHS_STORAGE = 'vellora_agenda_default_months';
const SHOW_SLEEP_ON_HOME_STORAGE = 'vellora_show_sleep_home';
const DRIVE_FILE_NAME = 'folio-planner-data.json';

const APP_VERSION = '1.2.0';
const GITHUB_REPO = 'ryota-1017/Vellora';

const state = {
  currentYear: _now.getFullYear(),
  currentMonth: _now.getMonth() + 1,
  appMode: 'calendar',
  selectedDate: null,
  selectedMobileDay: TODAY_STR,
  mobileDefaultView: localStorage.getItem(MOBILE_DEFAULT_VIEW_STORAGE) || 'agenda',
  mobileHomeView: localStorage.getItem(MOBILE_DEFAULT_VIEW_STORAGE) || 'agenda',
  agendaDefaultMonths: Number(localStorage.getItem(AGENDA_DEFAULT_MONTHS_STORAGE) || '2') || 2,
  agendaMonthsAhead: Number(localStorage.getItem(AGENDA_DEFAULT_MONTHS_STORAGE) || '2') || 2,
  showSleepOnHome: localStorage.getItem(SHOW_SLEEP_ON_HOME_STORAGE) === '1',
  settingsTab: 'display',
  passkeyLockEnabled: localStorage.getItem(PASSKEY_ENABLED_STORAGE) === '1' && Boolean(localStorage.getItem(PASSKEY_CRED_ID_STORAGE)),
  passkeyCredId: localStorage.getItem(PASSKEY_CRED_ID_STORAGE) || '',
  passkeyRelockMode: localStorage.getItem(PASSKEY_RELOCK_STORAGE) || 'startup',
  isAppLocked: localStorage.getItem(PASSKEY_ENABLED_STORAGE) === '1' && Boolean(localStorage.getItem(PASSKEY_CRED_ID_STORAGE)),
  passkeyBusy: false,
  passkeyError: '',
  showPastAgenda: false,
  mobileDailyTab: 'schedule',
  mobileUniTab: 'timetable',
  uniSelectedDay: Math.min(5, (_now.getDay() + 6) % 7),
  uniGridMobile: false,
  paperStyle: 'ruled',
  theme: localStorage.getItem(THEME_STORAGE) || localStorage.getItem(LEGACY_THEME_STORAGE) || 'light',
  modal: null,
  activeCourseSlot: null,
  editingCourseMode: false,
  editingItemId: null,
  quickAddDate: null,
  newAllDay: false,
  detailItemId: null,
  schoolDayModalDate: null,
  expandedSchoolDays: {},
  newCategory: 'personal',
  categoryFilter: 'all',
  categoryOverrides: {},
  customCategoryRules: [],
  searchQuery: '',
  searchCategoryFilter: 'all',
  aiBannerMessage: null,
  undoTrashId: null,
  aiLoading: false,
  uniAiAdvice: null,
  timetableDebugInfo: { included: [], skipped: [], rangeStart: '', rangeEnd: '' },
  geminiApiKey: localStorage.getItem(API_KEY_STORAGE) || '',
  googleClientId: localStorage.getItem(CLIENT_ID_STORAGE) || '',
  googleAccountEmail: localStorage.getItem(EMAIL_STORAGE) || '',
  accountLinks: (() => {
    try { return JSON.parse(localStorage.getItem(ACCOUNT_LINKS_STORAGE) || '{}') || {}; }
    catch (e) { return {}; }
  })(),
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  needsRelogin: false,
  swUpdateReady: false,
  latestRelease: null,
  notificationsEnabled: localStorage.getItem('folio_notifications') === '1',
  driveAccessToken: null,
  driveFileId: null,
  driveSyncStatus: 'disconnected',
  driveLastSynced: null,
  items: [],
  notes: {},
  courses: [],
  completedItemIds: [],
  trashItems: [],
  showCompletedDeadlines: true
};

function timeToMinutes(t) {
  if (!t) return 9999;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

function getDayName(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return ['Sunday・日', 'Monday・月', 'Tuesday・火', 'Wednesday・水', 'Thursday・木', 'Friday・金', 'Saturday・土'][dt.getDay()];
}

function formatTransitionDateLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()];
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} ${dow}`;
}

function isAndroidApp() {
  return typeof window !== 'undefined' && Boolean(window.VelloraNative);
}

window.openLocationInMaps = (locationText, evt) => {
  if (evt && evt.stopPropagation) evt.stopPropagation();
  const loc = String(locationText || '').trim();
  if (!loc) return;
  if (isAndroidApp()) {
    window.location.href = `geo:0,0?q=${encodeURIComponent(loc)}`;
  } else {
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc)}`, '_blank', 'noopener,noreferrer');
  }
};

window.openExternalApp = (target, evt) => {
  if (evt && evt.stopPropagation) evt.stopPropagation();
  const urls = {
    gcal: 'https://calendar.google.com/',
    gtasks: 'https://tasks.google.com/'
  };
  const url = urls[target];
  if (!url) return;
  if (isAndroidApp()) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};

window.setMobileDefaultView = (view) => {
  const next = view === 'calendar' ? 'calendar' : 'agenda';
  state.mobileDefaultView = next;
  localStorage.setItem(MOBILE_DEFAULT_VIEW_STORAGE, next);
  state.mobileHomeView = next;
  if (next === 'agenda') {
    state.agendaMonthsAhead = state.agendaDefaultMonths || 2;
    _shouldScrollAgendaToNow = true;
  }
  render();
};

window.setAgendaDefaultMonths = (months) => {
  const n = [1, 2, 3].includes(Number(months)) ? Number(months) : 2;
  state.agendaDefaultMonths = n;
  state.agendaMonthsAhead = n;
  localStorage.setItem(AGENDA_DEFAULT_MONTHS_STORAGE, String(n));
  render();
};

window.toggleShowSleepOnHome = () => {
  state.showSleepOnHome = !state.showSleepOnHome;
  localStorage.setItem(SHOW_SLEEP_ON_HOME_STORAGE, state.showSleepOnHome ? '1' : '0');
  render();
};

window.setSettingsTab = (tab) => {
  const valid = ['display', 'security', 'integrations', 'data'];
  state.settingsTab = valid.includes(tab) ? tab : 'display';
  render();
};

// ==========================================================================
// Passkey (WebAuthn) App Lock & Startup Verification
// ==========================================================================
function isPasskeySupported() {
  return typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials) &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function' &&
    window.isSecureContext;
}

function bytesToBase64Url(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(str || '').length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function getRandomBytes(len = 32) {
  const arr = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return arr;
}

window.registerPasskeyLock = async () => {
  if (state.passkeyBusy) return;
  if (!isPasskeySupported()) {
    state.aiBannerMessage = 'このブラウザまたは環境ではパスキー（WebAuthn）を利用できません。HTTPS環境または対応ブラウザでお試しください。';
    render();
    return;
  }
  state.passkeyBusy = true;
  state.passkeyError = '';
  render();
  try {
    const rpId = window.location.hostname;
    const userId = getRandomBytes(16);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: getRandomBytes(32),
        rp: { name: 'Vellora', id: rpId },
        user: {
          id: userId,
          name: state.googleAccountEmail || 'vellora-local-user',
          displayName: state.googleAccountEmail || 'Vellora ユーザー'
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred'
        },
        timeout: 60000,
        attestation: 'none'
      }
    });
    if (!cred || !cred.rawId) throw new Error('パスキーの作成がキャンセルされました');
    const credId = bytesToBase64Url(cred.rawId);
    state.passkeyCredId = credId;
    state.passkeyLockEnabled = true;
    state.isAppLocked = false;
    localStorage.setItem(PASSKEY_CRED_ID_STORAGE, credId);
    localStorage.setItem(PASSKEY_ENABLED_STORAGE, '1');
    if (typeof triggerHaptic === 'function') triggerHaptic(14);
    state.aiBannerMessage = 'パスキーを登録し、起動後の本人確認をONにしました。';
  } catch (e) {
    const msg = (e && e.name === 'NotAllowedError')
      ? 'パスキー登録がキャンセルされました。'
      : `パスキー登録に失敗しました（${(e && e.message) || '非対応端末の可能性があります'}）`;
    state.aiBannerMessage = msg;
  } finally {
    state.passkeyBusy = false;
    render();
  }
};

window.togglePasskeyLock = async () => {
  if (state.passkeyBusy) return;
  if (!state.passkeyLockEnabled) {
    if (state.passkeyCredId) {
      state.passkeyLockEnabled = true;
      localStorage.setItem(PASSKEY_ENABLED_STORAGE, '1');
      state.aiBannerMessage = '起動後のパスキー本人確認をONにしました。';
      render();
    } else {
      await window.registerPasskeyLock();
    }
  } else {
    state.passkeyLockEnabled = false;
    state.isAppLocked = false;
    localStorage.setItem(PASSKEY_ENABLED_STORAGE, '0');
    state.aiBannerMessage = '起動後のパスキー本人確認をOFFにしました。';
    render();
  }
};

window.removePasskeyLock = () => {
  state.passkeyLockEnabled = false;
  state.passkeyCredId = '';
  state.isAppLocked = false;
  localStorage.removeItem(PASSKEY_ENABLED_STORAGE);
  localStorage.removeItem(PASSKEY_CRED_ID_STORAGE);
  state.aiBannerMessage = '登録済みのパスキーを削除しました。';
  render();
};

window.setPasskeyRelockMode = (mode) => {
  const valid = ['startup', '1min', '5min'];
  state.passkeyRelockMode = valid.includes(mode) ? mode : 'startup';
  localStorage.setItem(PASSKEY_RELOCK_STORAGE, state.passkeyRelockMode);
  render();
};

window.lockAppNow = () => {
  if (!state.passkeyLockEnabled || !state.passkeyCredId) {
    state.aiBannerMessage = '先にパスキーを登録してONにしてください。';
    render();
    return;
  }
  state.modal = null;
  state.isAppLocked = true;
  state.passkeyError = '';
  render();
};

window.unlockWithPasskey = async () => {
  if (!state.isAppLocked || state.passkeyBusy) return;
  if (!isPasskeySupported() || !state.passkeyCredId) {
    state.passkeyError = 'この環境ではパスキー認証を実行できません。';
    render();
    return;
  }
  state.passkeyBusy = true;
  state.passkeyError = '';
  render();
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: getRandomBytes(32),
        rpId: window.location.hostname,
        allowCredentials: [{
          id: base64UrlToBytes(state.passkeyCredId),
          type: 'public-key'
        }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!assertion) throw new Error('認証が完了しませんでした');
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    const lockEl = document.getElementById('vellora-lock-screen');
    if (lockEl) {
      lockEl.classList.add('is-unlocking');
      setTimeout(() => {
        state.isAppLocked = false;
        state.passkeyBusy = false;
        state.passkeyError = '';
        render();
      }, 220);
      return;
    }
    state.isAppLocked = false;
    state.passkeyError = '';
  } catch (e) {
    state.passkeyError = (e && e.name === 'NotAllowedError')
      ? '本人確認がキャンセルされました。もう一度お試しください。'
      : '本人確認に失敗しました。もう一度お試しください。';
  } finally {
    if (state.isAppLocked) {
      state.passkeyBusy = false;
      render();
    }
  }
};

window.resetPasskeyAndWipeData = () => {
  if (!confirm('パスキーを解除できない場合、この端末に保存されている予定・設定データをすべて消去して初期化します。よろしいですか？')) return;
  try { localStorage.clear(); } catch (e) {}
  window.location.reload();
};

let _hiddenAt = 0;
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => {
    if (!state.passkeyLockEnabled || !state.passkeyCredId) return;
    if (document.hidden) {
      _hiddenAt = Date.now();
    } else if (!state.isAppLocked && _hiddenAt > 0) {
      const elapsedMs = Date.now() - _hiddenAt;
      _hiddenAt = 0;
      const thresholdMs = state.passkeyRelockMode === '1min'
        ? 60000
        : state.passkeyRelockMode === '5min'
          ? 300000
          : Infinity;
      if (elapsedMs >= thresholdMs) {
        state.isAppLocked = true;
        state.passkeyError = '';
        render();
      }
    }
  });
}

window.loadMoreAgenda = () => {
  state.agendaMonthsAhead = (state.agendaMonthsAhead || 2) + 2;
  _animateCardsNextRender = true;
  render();
  if (state.driveAccessToken && state.agendaMonthsAhead > 4 && typeof window.syncWithGoogleDrive === 'function') {
    window.syncWithGoogleDrive(true);
  }
};

function getCalendarWeeks(year, month) {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ dateStr: null, dayNumber: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ dateStr: formatDateKey(year, month, d), dayNumber: d });
  }
  while (cells.length % 7 !== 0 || cells.length < 35) {
    cells.push({ dateStr: null, dayNumber: null });
  }
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push({ days: cells.slice(i, i + 7) });
  }
  return weeks;
}

function isBirthdayItem(it) {
  if (!it) return false;
  const text = `${it.title || ''} ${it.memo || ''}`;
  return /誕生日|バースデー|birthday|bday|🎂|🎉|happy\s*birthday|生誕/i.test(text);
}

// Offline Japanese National Holiday calculator (cached per year)
const _jpHolidayCache = new Map();
function getJapaneseHolidaysForYear(year) {
  if (_jpHolidayCache.has(year)) return _jpHolidayCache.get(year);
  const map = new Map();
  const add = (m, d, name) => map.set(formatDateKey(year, m, d), name);
  const nthMonday = (m, nth) => {
    const firstDow = new Date(year, m - 1, 1).getDay();
    const offset = (1 - firstDow + 7) % 7;
    return 1 + offset + (nth - 1) * 7;
  };
  // Fixed holidays
  add(1, 1, '元日');
  add(2, 11, '建国記念の日');
  if (year >= 2020) add(2, 23, '天皇誕生日');
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  if (year >= 2016) add(8, 11, '山の日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');
  // Happy Mondays
  add(1, nthMonday(1, 2), '成人の日');
  add(7, nthMonday(7, 3), '海の日');
  add(9, nthMonday(9, 3), '敬老の日');
  add(10, nthMonday(10, 2), 'スポーツの日');
  // Vernal & Autumnal Equinox (accurate for 2000-2099)
  const vernal = Math.floor(20.69115 + 0.242194 * (year - 2000) - Math.floor((year - 2000) / 4));
  const autumnal = Math.floor(23.09 + 0.242194 * (year - 2000) - Math.floor((year - 2000) / 4));
  add(3, vernal, '春分の日');
  add(9, autumnal, '秋分の日');
  // Substitute holidays (振替休日)
  const baseKeys = Array.from(map.keys()).sort();
  baseKeys.forEach(k => {
    const [y, m, d] = k.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() === 0) {
      let next = shiftDate(k, 1);
      while (map.has(next)) next = shiftDate(next, 1);
      if (next.startsWith(`${year}-`)) map.set(next, '振替休日');
    }
  });
  // Citizen's holiday (国民の休日: weekday sandwiched between two holidays)
  const sortedKeys = Array.from(map.keys()).sort();
  for (let i = 0; i < sortedKeys.length - 1; i++) {
    if (daysUntil(sortedKeys[i], sortedKeys[i + 1]) === 2) {
      const mid = shiftDate(sortedKeys[i], 1);
      const [y, m, d] = mid.split('-').map(Number);
      if (!map.has(mid) && new Date(y, m - 1, d).getDay() !== 0) {
        map.set(mid, '国民の休日');
      }
    }
  }
  _jpHolidayCache.set(year, map);
  return map;
}

function getJapaneseHolidayName(dateStr) {
  if (!dateStr || dateStr.length < 10) return '';
  const y = Number(dateStr.slice(0, 4));
  if (!y || y < 1980 || y > 2099) return '';
  return getJapaneseHolidaysForYear(y).get(dateStr) || '';
}

function getWeeklyReviewStats() {
  TODAY_STR = getTodayStr();
  const days = [];
  let totalEvents = 0;
  let notedDays = 0;
  let maxEvents = 1;
  for (let i = 6; i >= 0; i--) {
    const dStr = shiftDate(TODAY_STR, -i);
    const dayEvents = state.items.filter(it => it.date === dStr && !/睡眠/.test(it.title || '')).length;
    const hasNote = Boolean(state.notes && state.notes[dStr] && state.notes[dStr].trim().length > 0);
    totalEvents += dayEvents;
    if (hasNote) notedDays++;
    if (dayEvents > maxEvents) maxEvents = dayEvents;
    const dowLabel = getDayName(dStr).split('・')[1] || '';
    days.push({ dateStr: dStr, label: dowLabel, dayNum: Number(dStr.slice(8, 10)), count: dayEvents, hasNote, isToday: i === 0 });
  }
  const completedCount = (state.completedItemIds || []).length;
  let totalAtt = 0;
  let totalCls = 0;
  (state.courses || []).forEach(c => {
    totalAtt += (c.attended || 0);
    totalCls += (c.attended || 0) + (c.absent || 0) + (c.late || 0);
  });
  const attendanceRate = totalCls > 0 ? Math.round((totalAtt / totalCls) * 100) : null;
  return { days, totalEvents, notedDays, completedCount, attendanceRate, maxEvents };
}

window.setSearchCategoryFilter = (cat) => {
  state.searchCategoryFilter = cat || 'all';
  if (typeof updateSearchResultsDom === 'function') {
    updateSearchResultsDom();
  } else {
    render();
  }
  document.querySelectorAll('[data-search-cat]').forEach(btn => {
    const active = btn.getAttribute('data-search-cat') === state.searchCategoryFilter;
    btn.classList.toggle('pill-thumb', active);
    btn.classList.toggle('text-[#231F1C]', active);
    btn.classList.toggle('text-[#47413B]', !active);
  });
};

function buildMiniMonthHtml(year, month, delta) {
  const mIndex = ((month - 1) % 12 + 12) % 12;
  const actualYear = month < 1 ? year - 1 : month > 12 ? year + 1 : year;
  const actualMonth = mIndex + 1;
  const firstDay = new Date(actualYear, actualMonth - 1, 1);
  const daysInMonth = new Date(actualYear, actualMonth, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('');
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const dirLabel = delta < 0 ? '前の月へ' : '次の月へ';

  return `
    <div onclick="event.stopPropagation(); shiftMonth(${delta})" title="${dirLabel}（${actualYear}年${actualMonth}月）" class="flex flex-col justify-center min-h-0 text-[10px] leading-none select-none cursor-pointer rounded-xl px-1 py-0.5 hover:bg-[#EFEAE1]/55 transition">
      <div class="flex items-baseline gap-1 border-b border-[#D6D0C6] pb-0.5 mb-0.5 shrink-0">
        <span class="text-[11px] font-bold text-[#231F1C]">${actualMonth}</span>
        <span class="text-[10px] text-[#6E665E] truncate">${MONTH_NAMES_EN[mIndex]}</span>
      </div>
      <div class="grid grid-cols-7 gap-x-0.5 gap-y-[1px] text-center leading-[1.22]">
        ${['月', '火', '水', '木', '金', '土', '日'].map((w, i) => `
          <span class="text-[9px] text-[#8C847A] ${i === 5 ? 'text-[#2B5B84]' : i === 6 ? 'text-[#B83B2E]' : ''}">${w}</span>
        `).join('')}
        ${cells.map((d, idx) => {
          const col = idx % 7;
          const color = col === 5 ? 'text-[#2B5B84]' : col === 6 ? 'text-[#B83B2E]' : 'text-[#4A443E]';
          if (!d) return `<span class="${color}"></span>`;
          return `<button type="button" onclick="event.stopPropagation(); openCalendarDate(${actualYear}, ${actualMonth}, ${d})" title="${actualYear}/${actualMonth}/${d} を開く" class="${color} text-[10px] py-[0.5px] rounded hover:bg-[#231F1C] hover:text-white transition font-medium leading-[1.15]">${d}</button>`;
        }).join('')}
      </div>
    </div>
  `;
}

async function callGemini(prompt) {
  if (!state.geminiApiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.geminiApiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });
  if (!res.ok) throw new Error('Gemini API Error: ' + res.status);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

window.setYear = (delta) => {
  state.currentYear += delta;
  render();
  if (state.driveAccessToken) window.syncWithGoogleDrive(true);
};

window.selectMonth = (m) => {
  state.currentMonth = m;
  state.selectedDate = null;
  state.appMode = 'calendar';
  render();
  if (state.driveAccessToken) window.syncWithGoogleDrive(true);
};

window.shiftMonth = (delta) => {
  _pendingSheetAnim = delta > 0 ? 'anim-slide-right' : 'anim-slide-left';
  let nm = state.currentMonth + delta;
  let ny = state.currentYear;
  while (nm < 1) { nm += 12; ny--; }
  while (nm > 12) { nm -= 12; ny++; }
  state.currentYear = ny;
  window.selectMonth(nm);
};

window.openCalendarDate = (year, month, day) => {
  state.currentYear = year;
  state.currentMonth = month;
  state.appMode = 'calendar';
  const dateStr = formatDateKey(year, month, day);
  state.selectedMobileDay = dateStr;
  window.selectDate(dateStr);
  if (state.driveAccessToken) window.syncWithGoogleDrive(true);
};

window.handleMiniCalAreaClick = (e, el) => {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const isRight = (e.clientX - rect.left) >= rect.width / 2;
  window.shiftMonth(isRight ? 1 : -1);
};

window.toggleShowCompletedDeadlines = () => {
  state.showCompletedDeadlines = !state.showCompletedDeadlines;
  render();
};

function cleanCourseTitle(raw) {
  return (raw || '')
    .replace(/【[^】]*】/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim() || raw;
}

function extractInstructorFromMemo(memo) {
  if (!memo) return '未設定';
  const plain = String(memo)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();
  const labeled = plain.match(/(?:担当教員|担当者|担当教師|担当講師|担当|教員|教師|講師|先生)\s*[:：]\s*([^\n\r]+)/);
  if (labeled && labeled[1]) {
    const cleaned = labeled[1].split(/[\/｜|・\t]|(?:教室|場所|ルーム|持ち物|備考)[:：]/)[0].trim();
    if (cleaned) return cleaned;
  }
  const suffixMatch = plain.match(/([一-龥ぁ-んァ-ヶーA-Za-z]{1,10}\s*(?:先生|教授|講師))/);
  if (suffixMatch && suffixMatch[1]) return suffixMatch[1].trim();
  return '未設定';
}

function extractInstructorFromItems(items) {
  for (const it of (items || [])) {
    const found = extractInstructorFromMemo(it.memo);
    if (found && found !== '未設定') return found;
  }
  return '未設定';
}

function extractRoomOnlyFromItem(it) {
  if (!it) return '';
  if (it.location && it.location.trim()) return it.location.trim();
  if (it.memo && it.memo.trim()) {
    const plain = String(it.memo)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .trim();
    const m = plain.match(/(?:教室|場所|ルーム)\s*[:：]\s*([^\n\r]+)/);
    if (m && m[1]) {
      const cleaned = m[1].split(/[\/｜|・\t]|(?:担当|教員|教師|講師|先生|持ち物|備考)[:：]/)[0].trim();
      if (cleaned) return cleaned;
    }
  }
  return '';
}

function getCourseMetaText(it) {
  const parts = [];
  const room = extractRoomOnlyFromItem(it);
  const instructor = extractInstructorFromMemo(it && it.memo);
  if (room) parts.push(room);
  if (instructor && instructor !== '未設定') parts.push(instructor);
  return parts.join('・');
}

function extractRoomFromItems(items) {
  for (const it of items) {
    if (it.location && it.location.trim()) return it.location.trim();
    if (it.memo && it.memo.trim()) {
      const plain = it.memo
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .trim();
      const m = plain.match(/(?:教室|場所|ルーム)[:：]\s*([^\n\r]+)/);
      if (m && m[1].trim()) return m[1].trim();
      const firstLine = plain.split(/\r?\n/).map(s => s.trim()).find(Boolean);
      if (firstLine) return firstLine.slice(0, 32);
    }
  }
  return '詳細なし';
}

function analyzeTimetableFromRecentWeeks(showBanner = false) {
  TODAY_STR = getTodayStr();
  const dayLabels = ['月', '火', '水', '木', '金', '土'];
  const start21 = shiftDate(TODAY_STR, -21);
  const end21 = TODAY_STR;
  const next21 = shiftDate(TODAY_STR, 21);

  const collectInRange = (startStr, endStr) => state.items.filter(it => {
    if (!it.date || !it.startTime || it.category !== 'class') return false;
    if (it.date < startStr || it.date > endStr) return false;
    const [y, m, d] = it.date.split('-').map(Number);
    const dow = (new Date(y, m - 1, d).getDay() + 6) % 7;
    return dow >= 0 && dow <= 5;
  });

  let usedStart = start21;
  let usedEnd = end21;
  let allClassItems = collectInRange(start21, end21);
  if (allClassItems.length === 0) {
    usedStart = TODAY_STR;
    usedEnd = next21;
    allClassItems = collectInRange(TODAY_STR, next21);
  }

  const skipped = [];
  const targetItems = [];
  allClassItems.forEach(it => {
    const t = it.title || '';
    if (/登校|下校|移動/.test(t)) {
      skipped.push({ item: it, reason: '登下校等のため除外' });
      return;
    }
    if (/自習|宿題|行事|鑑賞/.test(t)) {
      skipped.push({ item: it, reason: '自習・行事等のため自動除外（手動追加可）' });
      return;
    }
    targetItems.push(it);
  });

  if (targetItems.length === 0) {
    state.timetableDebugInfo = { included: [], skipped, rangeStart: usedStart, rangeEnd: usedEnd };
    return 0;
  }

  const slotMap = new Map();
  targetItems.forEach(it => {
    const [y, m, d] = it.date.split('-').map(Number);
    const dow = (new Date(y, m - 1, d).getDay() + 6) % 7;
    const mins = timeToMinutes(it.startTime);
    const bucket = Math.round(mins / 15) * 15;
    const key = `${dow}-${bucket}`;
    if (!slotMap.has(key)) slotMap.set(key, { dow, bucket, items: [] });
    slotMap.get(key).items.push(it);
  });

  const entries = Array.from(slotMap.values());
  const distinctBuckets = Array.from(new Set(entries.map(e => e.bucket))).sort((a, b) => a - b);
  const clusters = [];
  distinctBuckets.forEach(b => {
    if (clusters.length === 0 || b - clusters[clusters.length - 1].center > 30) {
      clusters.push({ center: b, buckets: [b] });
    } else {
      clusters[clusters.length - 1].buckets.push(b);
    }
  });

  const bucketToPeriod = new Map();
  clusters.slice(0, UNIVERSITY_PERIODS.length).forEach((cl, idx) => {
    cl.buckets.forEach(b => bucketToPeriod.set(b, idx + 1));
  });

  const manualCourses = state.courses.filter(c => c.isManual);
  const occupied = new Set(manualCourses.map(c => `${c.dayOfWeek}-${c.period}`));
  const autoCourses = [];
  const included = [];

  entries.forEach(e => {
    const period = bucketToPeriod.get(e.bucket);
    if (!period) {
      skipped.push({ item: e.items[0], reason: `時限枠(${UNIVERSITY_PERIODS.length}限)超過のため未反映` });
      return;
    }
    const slotKey = `${e.dow}-${period}`;
    if (occupied.has(slotKey)) {
      skipped.push({ item: e.items[0], reason: `${dayLabels[e.dow]}${period}限が既存枠と重複` });
      return;
    }
    occupied.add(slotKey);

    const freq = new Map();
    e.items.forEach(it => {
      const name = cleanCourseTitle(it.title);
      if (!freq.has(name)) freq.set(name, { count: 0, sample: it });
      freq.get(name).count++;
    });

    const sortedNames = Array.from(freq.entries()).sort((a, b) => b[1].count - a[1].count);
    const best = sortedNames[0];
    if (!best) return;
    const [bestName, info] = best;

    const altCourses = sortedNames.slice(1).map(([altName, altInfo]) => {
      skipped.push({ item: altInfo.sample, reason: `${dayLabels[e.dow]}${period}限は「${bestName}」を優先` });
      return {
        name: altName,
        room: extractRoomFromItems([altInfo.sample]),
        instructor: extractInstructorFromMemo(altInfo.sample.memo),
        timeLabel: altInfo.sample.startTime || ''
      };
    });

    autoCourses.push({
      id: `auto-${e.dow}-${period}`,
      dayOfWeek: e.dow,
      period,
      timeLabel: info.sample.startTime || '',
      name: bestName,
      room: extractRoomFromItems(e.items),
      instructor: extractInstructorFromItems(e.items),
      credits: 2,
      evaluation: 'カレンダー直近3週間から自動反映',
      attended: e.items.length,
      absent: 0,
      late: 0,
      isAuto: true,
      altCourses
    });

    included.push({
      dayLabel: `${dayLabels[e.dow]}${period}限`,
      name: bestName,
      count: e.items.length,
      time: info.sample.startTime
    });
  });

  state.timetableDebugInfo = { included, skipped, rangeStart: usedStart, rangeEnd: usedEnd };
  if (autoCourses.length === 0) return 0;
  state.courses = [...manualCourses, ...autoCourses];
  if (showBanner) {
    state.aiBannerMessage = `直近3週間の予定（月〜土）を分析し、${autoCourses.length}コマの授業を時間割に反映しました。`;
  }
  return autoCourses.length;
}

window.reanalyzeTimetable = () => {
  analyzeTimetableFromRecentWeeks(true);
  render();
};

// Animation & transition tokens
let _pendingSheetAnim = '';
let _pendingDayPreviewAnim = '';
let _pendingUniDayAnim = '';
let _pendingExpandRect = null;
let _justJumpedToToday = false;
let _justCompletedTaskId = null;
let _justUpdatedStatKey = null;
let _justUpdatedStatDir = 'up';
let _justShookStatKey = null;
let _animateCardsNextRender = true;
let _flipCardsNextRender = false;
let _revealHiddenOnPullUp = false;
let _viewTransitioning = false;
let _shouldScrollAgendaToNow = true;
let _scrollAgendaSmooth = false;

function consumeSheetAnim() { const a = _pendingSheetAnim; _pendingSheetAnim = ''; return a; }
function consumeDayPreviewAnim() { const a = _pendingDayPreviewAnim; _pendingDayPreviewAnim = ''; return a; }
function consumeUniDayAnim() { const a = _pendingUniDayAnim; _pendingUniDayAnim = ''; return a; }
function consumeExpandRect() { const r = _pendingExpandRect; _pendingExpandRect = null; return r; }
function consumeTodayHighlight() { const v = _justJumpedToToday; _justJumpedToToday = false; return v; }
function consumeJustCompletedTask() { const id = _justCompletedTaskId; _justCompletedTaskId = null; return id; }
function consumeUpdatedStatKey() { const k = _justUpdatedStatKey; _justUpdatedStatKey = null; return k; }
function consumeUpdatedStatDir() { const d = _justUpdatedStatDir; _justUpdatedStatDir = 'up'; return d; }
function consumeShookStatKey() { const k = _justShookStatKey; _justShookStatKey = null; return k; }
function consumeAnimateCards() { const v = _animateCardsNextRender; _animateCardsNextRender = false; return v; }
function consumeFlipCards() { const v = _flipCardsNextRender; _flipCardsNextRender = false; return v; }
function consumeRevealHiddenOnPullUp() { const v = _revealHiddenOnPullUp; _revealHiddenOnPullUp = false; return v; }

window.dismissSplash = () => {
  const el = document.getElementById('vellora-splash');
  if (!el || el.classList.contains('splash-hidden')) return;
  el.classList.add('splash-hidden');
  setTimeout(() => { if (el && el.parentNode) el.style.display = 'none'; }, 520);
};

function sendOsNotification(title, body) {
  if (!state.notificationsEnabled) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body: body || '', icon: '/icon.svg', silent: false });
  } catch (e) {}
}

function compareVersions(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

window.dismissLatestRelease = () => {
  state.latestRelease = null;
  render();
};

window.checkGitHubReleaseUpdate = async (manual = false) => {
  if (!navigator.onLine) {
    if (manual) { state.aiBannerMessage = 'オフラインのため最新バージョンを確認できません。'; render(); }
    return;
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) {
      if (manual) { state.aiBannerMessage = `現在のバージョンは v${APP_VERSION} です。`; render(); }
      return;
    }
    const data = await res.json();
    const tag = String(data.tag_name || '').replace(/^v/i, '');
    if (tag && compareVersions(tag, APP_VERSION) > 0) {
      state.latestRelease = {
        version: tag,
        url: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
        name: data.name || `v${tag}`
      };
      if (manual) state.aiBannerMessage = `新しいバージョン v${tag} が公開されています。`;
      sendOsNotification('Vellora アップデート', `新しいバージョン v${tag} が利用可能です。`);
      render();
    } else if (manual) {
      state.latestRelease = null;
      state.aiBannerMessage = `Vellora v${APP_VERSION} は最新です。`;
      render();
    }
  } catch (e) {
    if (manual) { state.aiBannerMessage = 'アップデート確認中にエラーが発生しました。'; render(); }
  }
};

window.handleMobileDayTap = (dateStr, sourceEl) => {
  if (state.selectedMobileDay === dateStr) {
    _pendingSheetAnim = 'none';
    _animateCardsNextRender = false;
    window.selectDate(dateStr, sourceEl);
    return;
  }
  _pendingDayPreviewAnim = 'anim-day-fade';
  _animateCardsNextRender = true;
  state.selectedMobileDay = dateStr;
  render();
};

window.closeDailyToHome = () => {
  _pendingSheetAnim = 'anim-cal-reveal';
  _animateCardsNextRender = false;
  window.selectDate(null);
};

// Mobile Daily Sheet swipe down to dismiss
let _dailySwipeStartY = 0;
let _dailySwipeStartTime = 0;
let _dailySwipeCanDismiss = false;

window.onDailyTouchStart = (e) => {
  if (!e.touches || e.touches.length !== 1 || !isPortraitLayout() || !state.selectedDate) {
    _dailySwipeCanDismiss = false;
    return;
  }
  _dailySwipeStartY = e.touches[0].clientY;
  _dailySwipeStartTime = Date.now();
  const scroller = e.target && e.target.closest ? e.target.closest('[data-scroll-key], textarea') : null;
  _dailySwipeCanDismiss = !scroller || scroller.scrollTop <= 2;
};

window.onDailyTouchMove = (e) => {
  if (!_dailySwipeCanDismiss || !e.touches || e.touches.length !== 1) return;
  const dy = e.touches[0].clientY - _dailySwipeStartY;
  const el = document.getElementById('mobile-daily-sheet');
  if (!el) return;
  if (dy > 6) {
    if (e.cancelable) e.preventDefault();
    el.style.transition = 'none';
    el.style.willChange = 'transform, opacity';
    el.style.transform = `translateY(${Math.min(dy * 0.88, 280)}px) scale(${Math.max(0.94, 1 - dy * 0.00022)})`;
    el.style.opacity = String(Math.max(0.42, 1 - dy / 360));
  } else if (dy < -6) {
    // Rubber-band resistance when pulling past top
    const damped = -Math.min(26, Math.abs(dy) / (1 + Math.abs(dy) * 0.025));
    el.style.transition = 'none';
    el.style.transform = `translateY(${damped}px)`;
    el.style.opacity = '1';
  } else {
    el.style.transform = '';
    el.style.opacity = '';
  }
};

window.onDailyTouchEnd = (e) => {
  if (!_dailySwipeCanDismiss || !e.changedTouches || e.changedTouches.length !== 1) return;
  const dy = e.changedTouches[0].clientY - _dailySwipeStartY;
  const dt = Math.max(1, Date.now() - _dailySwipeStartTime);
  const velocity = dy / dt;
  const el = document.getElementById('mobile-daily-sheet');
  _dailySwipeCanDismiss = false;
  if ((dy > 64 || (dy > 28 && velocity > 0.45)) && el) {
    el.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
    el.style.transform = `translateY(${Math.min(window.innerHeight * 0.45, 320)}px) scale(0.95)`;
    el.style.opacity = '0';
    setTimeout(() => { window.closeDailyToHome(); }, 190);
  } else if (dy > 64) {
    window.closeDailyToHome();
  } else if (el) {
    el.style.transition = 'transform 0.28s cubic-bezier(0.34, 1.4, 0.64, 1), opacity 0.2s ease';
    el.style.transform = 'translateY(0) scale(1)';
    el.style.opacity = '1';
  }
};

function syncThemeMeta(theme) {
  if (typeof document === 'undefined') return;
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#0E0E10' : '#EBE7DF');
}

window.setTheme = (mode, evt) => {
  const nextTheme = mode === 'dark' ? 'dark' : 'light';
  const applyTheme = () => {
    state.theme = nextTheme;
    localStorage.setItem(THEME_STORAGE, state.theme);
    localStorage.setItem(LEGACY_THEME_STORAGE, state.theme);
    syncThemeMeta(state.theme);
    render();
  };
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced && typeof document !== 'undefined' && typeof document.startViewTransition === 'function' && state.theme !== nextTheme) {
    const x = evt && typeof evt.clientX === 'number' ? evt.clientX : window.innerWidth / 2;
    const y = evt && typeof evt.clientY === 'number' ? evt.clientY : window.innerHeight / 2;
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    try {
      const transition = document.startViewTransition(() => { applyTheme(); });
      transition.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`] },
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      return;
    } catch (e) {}
  }
  applyTheme();
};

// Mobile bottom sheet pull-up gesture (clean fade-out -> "YYYY/MM/DD ddd" date splash -> daily view)
let _boundaryStartY = 0;
let _boundaryStartTime = 0;
let _boundaryActive = false;
let _boundaryFaded = false;
let _boundaryLaunched = false;

function showDayTransitionOverlay(dateStr) {
  if (typeof document === 'undefined' || !document.body) return null;
  let el = document.getElementById('vellora-day-transition');
  if (!el) {
    el = document.createElement('div');
    el.id = 'vellora-day-transition';
    document.body.appendChild(el);
  }
  const label = formatTransitionDateLabel(dateStr);
  const holiday = typeof getJapaneseHolidayName === 'function' ? getJapaneseHolidayName(dateStr) : '';
  const parts = label.split(' ');
  const datePart = parts[0] || label;
  const dowPart = parts[1] || '';
  el.innerHTML = `
    <div class="vellora-date-transition-label text-center px-6 flex flex-col items-center">
      <div class="flex items-baseline justify-center gap-2.5">
        <span class="text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F]">${escapeHtml(datePart)}</span>
        ${dowPart ? `<span class="text-lg sm:text-xl font-semibold tracking-wider text-[#8A7C66]">${escapeHtml(dowPart)}</span>` : ''}
      </div>
      <div class="vellora-date-transition-line mt-2.5"></div>
      ${holiday ? `<div class="mt-2.5 inline-block px-3 py-0.5 rounded-full bg-[#F9E4E2] text-[#8C2D25] text-xs font-bold">${escapeHtml(holiday)}</div>` : ''}
    </div>
  `;
  requestAnimationFrame(() => { el.classList.add('is-active'); });
  return el;
}

function hideDayTransitionOverlay(immediate = false) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('vellora-day-transition');
  if (!el) return;
  if (immediate) { el.remove(); return; }
  el.classList.remove('is-active');
  setTimeout(() => { if (el && el.parentNode) el.remove(); }, 240);
}

function setHomePullFade(hidden) {
  const container = document.getElementById('mobile-home-container');
  if (!container) return;
  container.style.transition = 'opacity 0.16s ease';
  container.style.opacity = hidden ? '0' : '1';
}

function launchSheetToFull(activeDay) {
  if (_boundaryLaunched) return;
  _boundaryLaunched = true;
  _boundaryActive = false;
  _boundaryFaded = false;
  if (typeof triggerHaptic === 'function') triggerHaptic(10);
  setHomePullFade(true);
  showDayTransitionOverlay(activeDay);
  setTimeout(() => {
    _pendingSheetAnim = 'none';
    _animateCardsNextRender = false;
    _flipCardsNextRender = false;
    _revealHiddenOnPullUp = true;
    state.selectedDate = activeDay;
    if (window.history && window.history.pushState) {
      try { window.history.pushState({ velloraView: 'daily', dateStr: activeDay }, ''); } catch (e) {}
    }
    render();
    setTimeout(() => {
      hideDayTransitionOverlay(false);
      _boundaryLaunched = false;
    }, 260);
  }, 220);
}

window.onBoundaryTouchStart = (e) => {
  if (!e.touches || e.touches.length !== 1 || _boundaryLaunched) return;
  const scroller = e.target && e.target.closest ? e.target.closest('[data-scroll-key="mobile-day"]') : null;
  if (scroller && scroller.scrollTop > 2) {
    _boundaryActive = false;
    return;
  }
  _boundaryStartY = e.touches[0].clientY;
  _boundaryStartTime = Date.now();
  _boundaryActive = true;
  _boundaryFaded = false;
};

window.onBoundaryTouchMove = (e, activeDay) => {
  if (!_boundaryActive || _boundaryLaunched || !e.touches || e.touches.length !== 1) return;
  const dy = e.touches[0].clientY - _boundaryStartY;
  if (dy < -10) {
    if (e.cancelable) e.preventDefault();
    if (!_boundaryFaded) {
      _boundaryFaded = true;
      setHomePullFade(true);
      if (activeDay) showDayTransitionOverlay(activeDay);
    }
    if (dy <= -46 && activeDay) {
      launchSheetToFull(activeDay);
    }
  }
};

window.onBoundaryTouchEnd = (e, activeDay) => {
  if (!_boundaryActive || _boundaryLaunched || !e.changedTouches || e.changedTouches.length !== 1) return;
  _boundaryActive = false;
  const dy = e.changedTouches[0].clientY - _boundaryStartY;
  const dt = Math.max(1, Date.now() - _boundaryStartTime);
  const velocity = -dy / dt;
  if (dy < -28 || (dy < -14 && velocity > 0.3)) {
    launchSheetToFull(activeDay);
  } else if (_boundaryFaded) {
    _boundaryFaded = false;
    hideDayTransitionOverlay(false);
    setHomePullFade(false);
  }
};

window.setSelectedMobileDay = (dateStr) => { state.selectedMobileDay = dateStr; _pendingDayPreviewAnim = 'anim-day-fade'; _animateCardsNextRender = true; render(); };
window.setUniSelectedDay = (d) => {
  const prev = state.uniSelectedDay || 0;
  _pendingUniDayAnim = d > prev ? 'anim-tab-right' : (d < prev ? 'anim-tab-left' : '');
  state.uniSelectedDay = d;
  render();
};
window.toggleUniGridMobile = () => { state.uniGridMobile = !state.uniGridMobile; _pendingSheetAnim = 'anim-mode-pop'; render(); };
window.setCategoryFilter = (cat) => { state.categoryFilter = cat; _animateCardsNextRender = true; render(); };

// Partial DOM update for search (preserves IME composition and input focus)
window.setSearchQuery = (q) => {
  state.searchQuery = q;
  if (typeof updateSearchResultsDom === 'function') {
    updateSearchResultsDom();
  } else {
    render();
  }
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeGoogleClientId(raw) {
  const cleaned = String(raw || '').replace(/[\s\u200B-\u200D\uFEFF"'`<>]/g, '').trim();
  const m = cleaned.match(/[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com/);
  return m ? m[0] : cleaned;
}

function formatMemoText(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(?:p|div|li|tr|h[1-6])\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '・')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

window.openItemDetail = (id) => {
  state.detailItemId = id;
  state.modal = 'detail';
  render();
};

window.openSchoolDayModal = (dateStr) => {
  state.schoolDayModalDate = dateStr;
  state.modal = 'school_day';
  render();
};

window.toggleSchoolDayExpand = (dateStr) => {
  const current = (state.expandedSchoolDays && dateStr in state.expandedSchoolDays)
    ? Boolean(state.expandedSchoolDays[dateStr])
    : !isPortraitLayout();
  state.expandedSchoolDays[dateStr] = !current;
  render();
};

window.changeItemCategory = (id, newCat) => {
  const target = state.items.find(x => x.id === id);
  if (!target) return;
  target.category = newCat;
  if (target.title) {
    state.categoryOverrides[target.title] = newCat;
    state.items.forEach(it => {
      if (it.title === target.title) it.category = newCat;
    });
  }
  const st = CATEGORY_STYLES[newCat] || CATEGORY_STYLES.personal;
  state.aiBannerMessage = `「${target.title}」を「${st.label}」に変更しました（今後の同期でも記憶されます）。`;
  render();
};

window.setAppMode = (mode) => {
  state.appMode = mode;
  _pendingSheetAnim = 'anim-mode-pop';
  if (mode === 'university') analyzeTimetableFromRecentWeeks(true);
  render();
};

window.setMobileDailyTab = (t) => {
  if (state.mobileDailyTab === t) return;
  _pendingSheetAnim = t === 'note' ? 'anim-tab-right' : 'anim-tab-left';
  _animateCardsNextRender = false;
  state.mobileDailyTab = t;
  render();
};
window.toggleMobileHomeView = () => {
  state.mobileHomeView = state.mobileHomeView === 'calendar' ? 'agenda' : 'calendar';
  state.showPastAgenda = false;
  if (state.mobileHomeView === 'agenda') {
    state.agendaMonthsAhead = state.agendaDefaultMonths || 2;
    _shouldScrollAgendaToNow = true;
  }
  _pendingSheetAnim = 'anim-mode-pop';
  _animateCardsNextRender = true;
  render();
};
window.togglePastAgenda = () => { state.showPastAgenda = !state.showPastAgenda; render(); };
window.setMobileUniTab = (t) => {
  if (state.mobileUniTab === t) return;
  _pendingSheetAnim = t === 'deadlines' ? 'anim-tab-right' : 'anim-tab-left';
  state.mobileUniTab = t;
  render();
};

window.selectDate = (dateStr, sourceEl) => {
  const fromMonthToDay = Boolean(dateStr && !state.selectedDate && !_revealHiddenOnPullUp);
  if (fromMonthToDay) {
    if (_viewTransitioning) return;
    const commitSelect = () => {
      _viewTransitioning = false;
      _pendingExpandRect = null;
      _pendingSheetAnim = 'anim-fade-in';
      _animateCardsNextRender = false;
      _flipCardsNextRender = true;
      state.selectedDate = dateStr;
      if (window.history && window.history.pushState) {
        try { window.history.pushState({ velloraView: 'daily', dateStr }, ''); } catch (e) {}
      }
      render();
    };
    const mainEl = typeof document !== 'undefined' ? document.querySelector('main') : null;
    if (mainEl && !prefersReducedMotionNow()) {
      _viewTransitioning = true;
      mainEl.classList.add('anim-view-fade-out');
      setTimeout(commitSelect, 160);
      return;
    }
    commitSelect();
    return;
  }

  if (dateStr && sourceEl && sourceEl.getBoundingClientRect) {
    const rect = sourceEl.getBoundingClientRect();
    _pendingExpandRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    _pendingSheetAnim = 'none';
    _animateCardsNextRender = false;
  } else if (dateStr && !state.selectedDate && !_pendingSheetAnim) {
    if (isPortraitLayout()) {
      _pendingSheetAnim = 'anim-soft-bloom';
      _animateCardsNextRender = false;
    } else {
      _pendingSheetAnim = 'anim-sheet-up';
      _animateCardsNextRender = true;
    }
  }
  state.selectedDate = dateStr || null;
  if (dateStr && window.history && window.history.pushState) {
    try { window.history.pushState({ velloraView: 'daily', dateStr }, ''); } catch (e) {}
  }
  render();
};

window.addEventListener('popstate', () => {
  if (state.modal) { closeModal(); return; }
  if (state.selectedDate) { state.selectedDate = null; render(); return; }
  if (state.appMode === 'university') { state.appMode = 'calendar'; render(); return; }
  const defaultView = state.mobileDefaultView || 'agenda';
  if (state.mobileHomeView !== defaultView) { state.mobileHomeView = defaultView; render(); }
});

function isPortraitLayout() {
  return window.innerWidth < window.innerHeight || window.innerWidth < 768;
}

let _lastPortrait = isPortraitLayout();
window.addEventListener('resize', () => {
  const next = isPortraitLayout();
  if (next !== _lastPortrait) {
    _lastPortrait = next;
    render();
  }
});

window.moveDay = (delta) => {
  _pendingSheetAnim = delta > 0 ? 'anim-slide-right' : 'anim-slide-left';
  state.selectedDate = shiftDate(state.selectedDate, delta);
  const [y, m] = state.selectedDate.split('-').map(Number);
  state.currentYear = y;
  state.currentMonth = m;
  render();
};

window.togglePaperStyle = () => {
  state.paperStyle = state.paperStyle === 'ruled' ? 'dots' : 'ruled';
  render();
};

window.jumpToToday = () => {
  TODAY_STR = getTodayStr();
  const now = new Date();
  state.currentYear = now.getFullYear();
  state.currentMonth = now.getMonth() + 1;
  state.appMode = 'calendar';
  state.selectedMobileDay = TODAY_STR;
  _justJumpedToToday = true;
  if (isPortraitLayout() && !state.selectedDate && state.mobileHomeView === 'agenda') {
    _shouldScrollAgendaToNow = true;
    _scrollAgendaSmooth = true;
  }
  if (!isPortraitLayout() || state.selectedDate) state.selectedDate = TODAY_STR;
  render();
};

window.goHome = () => {
  TODAY_STR = getTodayStr();
  const now = new Date();
  if (typeof closeContextMenu === 'function') closeContextMenu();
  if (state.modal && typeof closeModal === 'function') closeModal(true);
  state.currentYear = now.getFullYear();
  state.currentMonth = now.getMonth() + 1;
  state.appMode = 'calendar';
  state.selectedDate = null;
  state.mobileHomeView = state.mobileDefaultView || 'agenda';
  state.agendaMonthsAhead = state.agendaDefaultMonths || 2;
  if (state.mobileHomeView === 'agenda') _shouldScrollAgendaToNow = true;
  state.selectedMobileDay = TODAY_STR;
  state.categoryFilter = 'all';
  _pendingSheetAnim = 'anim-cal-reveal';
  _animateCardsNextRender = false;
  _justJumpedToToday = true;
  render();
};

window.openModal = (m) => {
  if (m === 'add') {
    state.editingItemId = null;
    state.quickAddDate = null;
    state.newAllDay = false;
  }
  state.modal = m;
  render();
};

window.openQuickAddOnDate = (dateStr) => {
  state.editingItemId = null;
  state.quickAddDate = dateStr;
  state.newAllDay = false;
  state.modal = 'add';
  render();
};

window.toggleNewAllDay = (checked) => {
  state.newAllDay = Boolean(checked);
  const wrap = document.getElementById('new-time-fields');
  if (wrap) {
    wrap.classList.toggle('opacity-40', state.newAllDay);
    wrap.classList.toggle('pointer-events-none', state.newAllDay);
  }
};

let _modalClosing = false;
function finalizeCloseModal() {
  _modalClosing = false;
  state.modal = null;
  state.activeCourseSlot = null;
  state.editingCourseMode = false;
  state.editingItemId = null;
  state.quickAddDate = null;
  state.newAllDay = false;
  state.detailItemId = null;
  state.schoolDayModalDate = null;
  render();
}

window.closeModal = (immediate = false) => {
  if (!state.modal || _modalClosing) return;
  const backdrop = document.querySelector('.vellora-modal-backdrop');
  const card = document.querySelector('.vellora-modal-card');
  if (!immediate && backdrop && card) {
    _modalClosing = true;
    backdrop.classList.remove('anim-backdrop-in');
    backdrop.classList.add('anim-backdrop-out');
    card.classList.remove('anim-modal-pop');
    card.classList.add('anim-modal-out');
    setTimeout(finalizeCloseModal, 155);
    return;
  }
  finalizeCloseModal();
};

function dismissToastElement() {
  state.aiBannerMessage = null;
  state.undoTrashId = null;
  _lastToastMsg = null;
  clearTimeout(_toastTimer);
  const el = document.querySelector('.vellora-toast[data-toast-type="banner"]');
  if (el) {
    el.classList.remove('anim-toast-drop');
    el.classList.add('anim-toast-out');
    setTimeout(() => { if (el && el.parentNode) el.remove(); }, 200);
  }
}

let _toastTouchStartY = 0;
window.onToastTouchStart = (e) => {
  if (!e.touches || e.touches.length !== 1) return;
  _toastTouchStartY = e.touches[0].clientY;
};
window.onToastTouchMove = (e, el) => {
  if (!e.touches || e.touches.length !== 1 || !el) return;
  const dy = e.touches[0].clientY - _toastTouchStartY;
  if (dy < -4) {
    el.style.transition = 'none';
    el.style.transform = `translate(-50%, ${dy}px)`;
    el.style.opacity = String(Math.max(0.25, 1 + dy / 90));
  }
};
window.onToastTouchEnd = (e, el) => {
  if (!e.changedTouches || e.changedTouches.length !== 1 || !el) return;
  const dy = e.changedTouches[0].clientY - _toastTouchStartY;
  if (dy < -24) {
    dismissToastElement();
  } else {
    el.style.transition = 'transform 0.24s cubic-bezier(0.34, 1.4, 0.64, 1), opacity 0.2s ease';
    el.style.transform = 'translate(-50%, 0)';
    el.style.opacity = '1';
  }
};

window.closeBanner = () => { dismissToastElement(); };

let _toastTimer = null;
let _lastToastMsg = null;
function syncToastTimer() {
  if (state.aiBannerMessage && state.aiBannerMessage !== _lastToastMsg) {
    _lastToastMsg = state.aiBannerMessage;
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
      dismissToastElement();
    }, 3600);
  } else if (!state.aiBannerMessage) {
    _lastToastMsg = null;
    clearTimeout(_toastTimer);
  }
}

function getNextStatusSummary() {
  TODAY_STR = getTodayStr();
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const todayUpcoming = state.items
    .filter(it => it.date === TODAY_STR && it.startTime && !it.isTransit && timeToMinutes(it.startTime) >= nowMins)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const nextEvent = todayUpcoming[0] || null;
  let nextDiffText = '';
  if (nextEvent) {
    const diffMins = timeToMinutes(nextEvent.startTime) - nowMins;
    nextDiffText = diffMins === 0
      ? 'まもなく'
      : diffMins < 60
        ? `あと${diffMins}分`
        : `あと${Math.floor(diffMins / 60)}時間${diffMins % 60 > 0 ? (diffMins % 60) + '分' : ''}`;
  }
  const nextDeadline = state.items
    .filter(it => it.category === 'deadline' && !state.completedItemIds.includes(it.id) && it.date >= TODAY_STR)
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  let deadlineBadge = '';
  if (nextDeadline) {
    const d = daysUntil(TODAY_STR, nextDeadline.date);
    deadlineBadge = d === 0 ? '今日' : `あと${d}日`;
  }
  return { nextEvent, nextDiffText, nextDeadline, deadlineBadge };
}

function getPrepPickupItems() {
  TODAY_STR = getTodayStr();
  const limitStr = shiftDate(TODAY_STR, 7);
  const results = [];
  state.items
    .filter(it => it.date >= TODAY_STR && it.date <= limitStr)
    .sort((a, b) => a.date.localeCompare(b.date) || timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
    .forEach(it => {
      const plain = formatMemoText(it.memo);
      const text = `${it.title || ''}\n${plain}`;
      if (it.hasPrepAlert || /持ち物|持参|用意|小テスト|テスト|提出|締切|予習|復習|宿題|課題/.test(text)) {
        const lines = plain.split('\n').filter(l => /持ち物|持参|用意|小テスト|テスト|提出|締切|予習|復習|宿題|課題/.test(l));
        results.push({
          item: it,
          snippet: lines[0] || plain.split('\n')[0] || '詳細を確認'
        });
      }
    });
  return results.slice(0, 8);
}

window.addEventListener('online', () => {
  state.isOffline = false;
  render();
  if (state.driveAccessToken) syncWithGoogleDrive(true);
});

window.addEventListener('offline', () => {
  state.isOffline = true;
  render();
});

// Horizontal swipe for month / day navigation (with gentle finger-follow feedback)
let _touchStartX = 0;
let _touchStartY = 0;
let _touchIgnore = false;
let _touchHorizLock = false;
let _touchSwipeTarget = null;

function getHorizontalSwipeSurface() {
  if (state.appMode !== 'calendar') return null;
  if (state.selectedDate) return document.getElementById('mobile-daily-sheet') || document.querySelector('[data-daily-expand-root="1"]');
  return document.getElementById('mobile-home-cal');
}

window.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || state.modal) { _touchIgnore = true; return; }
  const el = e.target;
  if (el && el.closest && el.closest('input, textarea, select, button, a, .hide-scrollbar, .swipe-row')) {
    _touchIgnore = true;
    return;
  }
  _touchIgnore = false;
  _touchHorizLock = false;
  _touchStartX = e.touches[0].clientX;
  _touchStartY = e.touches[0].clientY;
  _touchSwipeTarget = getHorizontalSwipeSurface();
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (_touchIgnore || e.touches.length !== 1 || state.modal || !_touchSwipeTarget) return;
  const dx = e.touches[0].clientX - _touchStartX;
  const dy = e.touches[0].clientY - _touchStartY;
  if (!_touchHorizLock) {
    if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      _touchHorizLock = true;
    } else if (Math.abs(dy) > 14) {
      _touchIgnore = true;
      return;
    }
  }
  if (_touchHorizLock) {
    const sign = dx >= 0 ? 1 : -1;
    const damped = sign * Math.min(54, Math.abs(dx) / (1 + Math.abs(dx) * 0.015));
    _touchSwipeTarget.style.transition = 'none';
    _touchSwipeTarget.style.transform = `translateX(${damped}px)`;
    _touchSwipeTarget.style.opacity = String(Math.max(0.76, 1 - Math.abs(damped) / 220));
  }
}, { passive: true });

window.addEventListener('touchend', (e) => {
  const target = _touchSwipeTarget;
  const wasLocked = _touchHorizLock;
  _touchSwipeTarget = null;
  _touchHorizLock = false;
  if (_touchIgnore || e.changedTouches.length !== 1 || state.modal) {
    if (target && wasLocked) { target.style.transition = ''; target.style.transform = ''; target.style.opacity = ''; }
    return;
  }
  const dx = e.changedTouches[0].clientX - _touchStartX;
  const dy = e.changedTouches[0].clientY - _touchStartY;
  if (Math.abs(dx) >= 64 && Math.abs(dx) >= Math.abs(dy) * 1.6 && state.appMode === 'calendar') {
    if (target) { target.style.transition = ''; target.style.transform = ''; target.style.opacity = ''; }
    if (typeof triggerHaptic === 'function') triggerHaptic(8);
    if (state.selectedDate) {
      moveDay(dx < 0 ? 1 : -1);
    } else {
      shiftMonth(dx < 0 ? 1 : -1);
    }
  } else if (target && wasLocked) {
    target.style.transition = 'transform 0.24s cubic-bezier(0.34, 1.35, 0.64, 1), opacity 0.2s ease';
    target.style.transform = 'translateX(0px)';
    target.style.opacity = '1';
    setTimeout(() => {
      if (target) { target.style.transition = ''; target.style.transform = ''; target.style.opacity = ''; }
    }, 250);
  }
}, { passive: true });

// Keyboard shortcuts for desktop productivity
window.addEventListener('keydown', (e) => {
  if (state.isAppLocked) return;
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (state.modal === 'search') closeModal();
    else openModal('search');
    return;
  }

  if (e.key === 'Escape') {
    if (document.getElementById('vellora-context-menu')) { e.preventDefault(); closeContextMenu(); return; }
    if (state.modal) { e.preventDefault(); closeModal(); return; }
    if (state.selectedDate) { e.preventDefault(); closeDailyToHome(); return; }
    return;
  }

  if (isTyping || state.modal || e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'ArrowLeft' && state.appMode === 'calendar') {
    e.preventDefault();
    if (state.selectedDate) moveDay(-1);
    else shiftMonth(-1);
  } else if (e.key === 'ArrowRight' && state.appMode === 'calendar') {
    e.preventDefault();
    if (state.selectedDate) moveDay(1);
    else shiftMonth(1);
  } else if (e.key.toLowerCase() === 't') {
    e.preventDefault();
    jumpToToday();
  } else if (e.key.toLowerCase() === 'h') {
    e.preventDefault();
    goHome();
  } else if (e.key.toLowerCase() === 'n') {
    e.preventDefault();
    openModal('add');
  } else if (e.key.toLowerCase() === 'w') {
    e.preventDefault();
    openModal('weekly');
  }
});

window.addEventListener('focusin', (e) => {
  const el = e.target;
  if (el && el.matches && el.matches('input, textarea, select')) {
    setTimeout(() => {
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) {}
    }, 280);
  }
});

window.toggleNotifications = async () => {
  if (!('Notification' in window)) {
    state.aiBannerMessage = 'このブラウザ・端末では通知機能がサポートされていません。';
    render();
    return;
  }
  if (!state.notificationsEnabled) {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      state.aiBannerMessage = '通知の許可が得られませんでした。端末の設定をご確認ください。';
      render();
      return;
    }
    state.notificationsEnabled = true;
    localStorage.setItem('folio_notifications', '1');
    state.aiBannerMessage = '予定15分前の通知をONにしました。';
  } else {
    state.notificationsEnabled = false;
    localStorage.setItem('folio_notifications', '0');
    state.aiBannerMessage = '通知をOFFにしました。';
  }
  render();
};

const _notifiedIds = new Set();
setInterval(() => {
  TODAY_STR = getTodayStr();
  if (!state.notificationsEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const now = new Date();
  const todayKey = TODAY_STR;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  state.items.forEach(it => {
    if (it.date !== todayKey || !it.startTime || it.isTransit || _notifiedIds.has(it.id)) return;
    const diff = timeToMinutes(it.startTime) - nowMins;
    if (diff >= 1 && diff <= 15) {
      _notifiedIds.add(it.id);
      try {
        new Notification(`まもなく予定: ${it.title}`, {
          body: `${it.startTime}${it.endTime ? ' - ' + it.endTime : ''}${it.location ? ' @ ' + it.location : ''}`,
          icon: '/icon.svg'
        });
      } catch (e) {}
    }
  });
}, 60000);

window.applySwUpdate = () => {
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    navigator.serviceWorker.getRegistration().then(reg => {
      if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }).catch(() => window.location.reload());
  } else {
    window.location.reload();
  }
};

window.selectNewCategory = (cat) => {
  state.newCategory = cat;
  document.querySelectorAll('[data-cat-btn]').forEach(btn => {
    const isMatch = btn.getAttribute('data-cat-btn') === cat;
    btn.classList.toggle('ring-2', isMatch);
    btn.classList.toggle('ring-[#231F1C]', isMatch);
    btn.classList.toggle('scale-105', isMatch);
  });
};

// ==========================================================================
// Micro-Interactions: Ripple, Shake, Like Burst, Confetti, Swipe Actions,
// Long-Press Context Menu, Pull-to-Refresh & Collapsing Header
// ==========================================================================

function prefersReducedMotionNow() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

window.triggerHaptic = (pattern = 10) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (e) {}
};

window.triggerShakeElement = (el) => {
  if (!el || prefersReducedMotionNow()) return;
  el.classList.remove('anim-shake');
  void el.offsetWidth;
  el.classList.add('anim-shake');
};

// Delegated tactile ripple on pointerdown
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', (e) => {
    if (prefersReducedMotionNow() || e.button === 2) return;
    const target = e.target && e.target.closest ? e.target.closest('button, .day-tile, .pill-thumb') : null;
    if (!target || target.disabled || target.classList.contains('vellora-toggle')) return;
    const rect = target.getBoundingClientRect();
    if (!rect || rect.width < 12 || rect.height < 12) return;
    const size = Math.max(rect.width, rect.height) * 1.9;
    const span = document.createElement('span');
    span.className = 'vellora-ripple';
    span.style.width = `${size}px`;
    span.style.height = `${size}px`;
    span.style.left = `${e.clientX - rect.left - size / 2}px`;
    span.style.top = `${e.clientY - rect.top - size / 2}px`;
    const prevPos = target.style.position;
    if (typeof getComputedStyle === 'function' && getComputedStyle(target).position === 'static') {
      target.classList.add('vellora-ripple-host');
    } else {
      target.style.overflow = 'hidden';
    }
    target.appendChild(span);
    span.addEventListener('animationend', () => {
      if (span.parentNode) span.remove();
      if (!prevPos) target.style.overflow = '';
    }, { once: true });
    setTimeout(() => { if (span.parentNode) span.remove(); }, 600);
  }, { passive: true });
}

// Like-style particle burst on task check
window.triggerLikeBurst = (x, y) => {
  if (prefersReducedMotionNow() || typeof document === 'undefined' || !document.body) return;
  const colors = ['#D4A853', '#366B47', '#C94035', '#4A86C4', '#E6B85C'];
  for (let i = 0; i < 8; i++) {
    const p = document.createElement('span');
    p.className = 'vellora-particle';
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() * 0.35 - 0.17);
    const dist = 20 + Math.random() * 18;
    const size = 4 + Math.random() * 3;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 180)}deg`);
    p.style.setProperty('--dur', '0.52s');
    document.body.appendChild(p);
    setTimeout(() => { if (p.parentNode) p.remove(); }, 580);
  }
};

// Warm micro-confetti when all deadlines are completed
window.triggerConfettiBurst = () => {
  if (prefersReducedMotionNow() || typeof document === 'undefined' || !document.body) return;
  const colors = ['#D4A853', '#366B47', '#C94035', '#4A86C4', '#8A7C66', '#E8C476'];
  const cx = window.innerWidth / 2;
  const cy = Math.min(window.innerHeight * 0.32, 240);
  for (let i = 0; i < 24; i++) {
    const p = document.createElement('span');
    p.className = 'vellora-particle';
    const angle = -Math.PI + Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 130;
    const w = 5 + Math.random() * 5;
    const h = 4 + Math.random() * 4;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.width = `${w}px`;
    p.style.height = `${h}px`;
    p.style.borderRadius = i % 2 === 0 ? '2px' : '9999px';
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--ty', `${Math.sin(angle) * dist + 70}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 270)}deg`);
    p.style.setProperty('--dur', `${(0.75 + Math.random() * 0.45).toFixed(2)}s`);
    document.body.appendChild(p);
    setTimeout(() => { if (p.parentNode) p.remove(); }, 1250);
  }
};

// Swipe Actions & Long-Press Context Menu on Schedule Cards
let _swipeRowEl = null;
let _swipeStartX = 0;
let _swipeStartY = 0;
let _swipeLock = null; // 'h' | 'v' | null
let _swipeMoved = false;
let _longPressTimer = null;
let _suppressNextCardClick = false;

window.closeAllSwipeRows = (exceptEl = null) => {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('.swipe-row.swipe-revealed').forEach(row => {
    if (row === exceptEl) return;
    row.classList.remove('swipe-revealed');
    const content = row.querySelector('.swipe-row-content');
    if (content) content.style.transform = 'translateX(0px)';
  });
};

window.onCardTouchStart = (e, itemId) => {
  if (!e.touches || e.touches.length !== 1) return;
  const row = e.currentTarget;
  _swipeRowEl = row;
  _swipeStartX = e.touches[0].clientX;
  _swipeStartY = e.touches[0].clientY;
  _swipeLock = null;
  _swipeMoved = false;
  clearTimeout(_longPressTimer);
  const tx = _swipeStartX;
  const ty = _swipeStartY;
  _longPressTimer = setTimeout(() => {
    if (!_swipeMoved && !state.modal) {
      _suppressNextCardClick = true;
      window.triggerHaptic(16);
      window.openCardContextMenu(itemId, tx, ty);
      setTimeout(() => { _suppressNextCardClick = false; }, 350);
    }
  }, 460);
};

window.onCardTouchMove = (e) => {
  if (!_swipeRowEl || !e.touches || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - _swipeStartX;
  const dy = e.touches[0].clientY - _swipeStartY;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
    _swipeMoved = true;
    clearTimeout(_longPressTimer);
  }
  if (!_swipeLock) {
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      _swipeLock = 'h';
      window.closeAllSwipeRows(_swipeRowEl);
      _swipeRowEl.classList.add('swipe-dragging');
    } else if (Math.abs(dy) > 10) {
      _swipeLock = 'v';
    }
  }
  if (_swipeLock === 'h') {
    if (e.cancelable) e.preventDefault();
    const content = _swipeRowEl.querySelector('.swipe-row-content');
    if (!content) return;
    const isAlreadyOpen = _swipeRowEl.classList.contains('swipe-revealed');
    const base = isAlreadyOpen ? -104 : 0;
    let nextX = base + dx;
    if (nextX > 0) nextX = nextX * 0.22; // rubber band right
    if (nextX < -104) nextX = -104 + (nextX + 104) * 0.25; // rubber band left
    content.style.transform = `translateX(${nextX}px)`;
  }
};

window.onCardTouchEnd = (e) => {
  clearTimeout(_longPressTimer);
  if (!_swipeRowEl) return;
  const row = _swipeRowEl;
  _swipeRowEl = null;
  if (_swipeLock === 'h') {
    row.classList.remove('swipe-dragging');
    const dx = e.changedTouches && e.changedTouches[0] ? (e.changedTouches[0].clientX - _swipeStartX) : 0;
    const content = row.querySelector('.swipe-row-content');
    const isAlreadyOpen = row.classList.contains('swipe-revealed');
    const shouldOpen = isAlreadyOpen ? dx < 32 : dx < -42;
    if (shouldOpen && !isAlreadyOpen) window.triggerHaptic(10);
    row.classList.toggle('swipe-revealed', shouldOpen);
    if (content) content.style.transform = shouldOpen ? 'translateX(-104px)' : 'translateX(0px)';
    _suppressNextCardClick = true;
    setTimeout(() => { _suppressNextCardClick = false; }, 220);
  }
  _swipeLock = null;
};

window.handleScheduleCardClick = (itemId) => {
  if (_suppressNextCardClick) return;
  if (document.querySelector('.swipe-row.swipe-revealed')) {
    window.closeAllSwipeRows();
    return;
  }
  window.openItemDetail(itemId);
};

window.closeContextMenu = () => {
  const bg = document.getElementById('vellora-context-backdrop');
  if (bg) bg.remove();
};

window.openCardContextMenu = (itemId, clientX, clientY, evt) => {
  if (evt && evt.preventDefault) evt.preventDefault();
  window.closeContextMenu();
  const it = state.items.find(x => x.id === itemId);
  if (!it || typeof document === 'undefined' || !document.body) return;
  const backdrop = document.createElement('div');
  backdrop.id = 'vellora-context-backdrop';
  backdrop.className = 'fixed inset-0 z-[85]';
  backdrop.onclick = (e) => { if (e.target === backdrop) window.closeContextMenu(); };

  const menu = document.createElement('div');
  menu.id = 'vellora-context-menu';
  menu.className = 'vellora-context-menu';
  menu.setAttribute('role', 'menu');
  menu.style.visibility = 'hidden';

  const escId = escapeHtml(it.id);
  menu.innerHTML = `
    <div class="px-2.5 py-1.5 text-[11px] font-bold text-[#47413B] truncate border-b grid-hairline mb-1">${escapeHtml(it.title)}</div>
    <button type="button" role="menuitem" onclick="closeContextMenu(); openItemDetail('${escId}')" class="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#231F1C] hover:bg-black/5 flex items-center gap-2 transition">
      ${ICONS.event}<span>詳細を見る</span>
    </button>
    <button type="button" role="menuitem" onclick="closeContextMenu(); openEditItemModal('${escId}')" class="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#231F1C] hover:bg-black/5 flex items-center gap-2 transition">
      ${ICONS.edit}<span>予定を編集</span>
    </button>
    <button type="button" role="menuitem" onclick="closeContextMenu(); deleteItem('${escId}')" class="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#B83B2E] hover:bg-[#F9E4E2]/70 flex items-center gap-2 transition">
      ${ICONS.delete}<span>削除（ゴミ箱へ）</span>
    </button>
  `;
  backdrop.appendChild(menu);
  document.body.appendChild(backdrop);

  // Floating-UI-style viewport-aware clamping & auto-flip
  const menuW = menu.offsetWidth || 188;
  const menuH = menu.offsetHeight || 166;
  const margin = 12;
  const preferLeft = clientX - menuW / 2;
  const left = Math.max(margin, Math.min(window.innerWidth - menuW - margin, preferLeft));
  const fitsBelow = (clientY + 12 + menuH) <= (window.innerHeight - margin);
  const top = fitsBelow
    ? Math.max(margin, clientY + 12)
    : Math.max(margin, clientY - menuH - 12);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  menu.style.visibility = '';
};

// cmdk Command Palette keyboard navigation
let _cmdkActiveIdx = 0;
window.resetCmdkIndex = () => { _cmdkActiveIdx = 0; };
window.handleCmdkKeydown = (e) => {
  const container = document.getElementById('search-results-container');
  if (!container) return;
  const items = Array.from(container.querySelectorAll('[data-cmdk-item="1"]'));
  if (items.length === 0) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    _cmdkActiveIdx = (_cmdkActiveIdx + 1) % items.length;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    _cmdkActiveIdx = (_cmdkActiveIdx - 1 + items.length) % items.length;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const target = items[_cmdkActiveIdx] || items[0];
    if (target) target.click();
    return;
  } else {
    return;
  }
  items.forEach((el, i) => el.classList.toggle('cmdk-item-active', i === _cmdkActiveIdx));
  if (items[_cmdkActiveIdx] && typeof items[_cmdkActiveIdx].scrollIntoView === 'function') {
    items[_cmdkActiveIdx].scrollIntoView({ block: 'nearest' });
  }
};

// Pull-to-Refresh on Mobile Calendar / Agenda
let _ptrStartY = 0;
let _ptrActive = false;
let _ptrPullDist = 0;

window.onPtrTouchStart = (e) => {
  if (!e.touches || e.touches.length !== 1 || state.modal || state.selectedDate) { _ptrActive = false; return; }
  const scroller = e.currentTarget && e.currentTarget.querySelector ? e.currentTarget.querySelector('[data-scroll-key="agenda"]') : null;
  if (scroller && scroller.scrollTop > 2) { _ptrActive = false; return; }
  _ptrStartY = e.touches[0].clientY;
  _ptrActive = true;
  _ptrPullDist = 0;
};

window.onPtrTouchMove = (e) => {
  if (!_ptrActive || !e.touches || e.touches.length !== 1) return;
  const dy = e.touches[0].clientY - _ptrStartY;
  if (dy > 12) {
    const ind = document.getElementById('vellora-ptr-indicator');
    _ptrPullDist = Math.min(72, (dy - 12) / (1 + (dy - 12) * 0.014));
    if (ind) {
      ind.classList.add('ptr-active');
      const progress = Math.min(1, _ptrPullDist / 52);
      ind.style.opacity = String(progress);
      ind.style.transform = `translate(-50%, ${-34 + _ptrPullDist}px) scale(${0.75 + progress * 0.25}) rotate(${Math.round(progress * 220)}deg)`;
    }
  } else {
    _ptrPullDist = 0;
  }
};

window.onPtrTouchEnd = () => {
  if (!_ptrActive) return;
  _ptrActive = false;
  const ind = document.getElementById('vellora-ptr-indicator');
  const triggered = _ptrPullDist >= 50;
  _ptrPullDist = 0;
  if (ind) {
    ind.classList.remove('ptr-active');
    if (triggered) {
      window.triggerHaptic(14);
      ind.style.opacity = '1';
      ind.style.transform = 'translate(-50%, 10px) scale(1)';
      ind.innerHTML = '<span class="vellora-spinner text-[#231F1C]"></span>';
      if (state.driveAccessToken && typeof window.handleSyncClick === 'function') {
        window.handleSyncClick();
      } else {
        TODAY_STR = getTodayStr();
        state.aiBannerMessage = '最新の状態に更新しました。';
        render();
      }
      setTimeout(() => {
        const cur = document.getElementById('vellora-ptr-indicator');
        if (cur) {
          cur.style.opacity = '0';
          cur.style.transform = 'translate(-50%, -44px) scale(0.8)';
        }
      }, 650);
    } else {
      ind.style.opacity = '0';
      ind.style.transform = 'translate(-50%, -44px) scale(0.8)';
    }
  }
};

// Collapsing Sub-Header & Scroll Progress Bar binder (called after render)
function bindScrollProgressBars() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-scroll-key]').forEach(scroller => {
    const key = scroller.getAttribute('data-scroll-key');
    if (!key) return;
    let track = document.querySelector(`[data-progress-for="${key}"]`);
    if (!track && scroller.parentNode) {
      track = document.createElement('div');
      track.className = 'vellora-scroll-progress mb-1.5';
      track.setAttribute('data-progress-for', key);
      track.innerHTML = '<div class="vellora-scroll-progress-bar"></div>';
      scroller.parentNode.insertBefore(track, scroller);
    }
    if (!track) return;
    const bar = track.querySelector('.vellora-scroll-progress-bar');
    if (!bar) return;
    const update = () => {
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      if (maxScroll <= 8) {
        track.classList.remove('is-visible');
        bar.style.transform = 'scaleX(0)';
        return;
      }
      track.classList.add('is-visible');
      const ratio = Math.max(0.04, Math.min(1, scroller.scrollTop / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
  });
}

function bindCollapsibleHeaders() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-scroll-key="daily-schedule"], [data-scroll-key="agenda"]').forEach(scroller => {
    const header = scroller.previousElementSibling;
    const targetHeader = (header && header.classList.contains('vellora-scroll-progress'))
      ? header.previousElementSibling
      : header;
    if (!targetHeader || !targetHeader.classList.contains('vellora-collapsible-header')) return;
    const sync = () => targetHeader.classList.toggle('is-collapsed', scroller.scrollTop > 18);
    sync();
    scroller.addEventListener('scroll', sync, { passive: true });
  });
  bindScrollProgressBars();
  if (_shouldScrollAgendaToNow) {
    const agendaScroller = document.querySelector('[data-scroll-key="agenda"]');
    if (agendaScroller) {
      const useSmooth = _scrollAgendaSmooth;
      _shouldScrollAgendaToNow = false;
      _scrollAgendaSmooth = false;
      const doScroll = () => {
        const anchor = agendaScroller.querySelector('[data-agenda-now-anchor="1"]');
        if (!anchor) return;
        const sRect = agendaScroller.getBoundingClientRect();
        const aRect = anchor.getBoundingClientRect();
        const targetTop = Math.max(0, agendaScroller.scrollTop + (aRect.top - sRect.top) - 4);
        if (useSmooth && typeof agendaScroller.scrollTo === 'function' && !prefersReducedMotionNow()) {
          agendaScroller.scrollTo({ top: targetTop, behavior: 'smooth' });
        } else {
          agendaScroller.scrollTop = targetTop;
        }
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(doScroll);
      } else {
        doScroll();
      }
    }
  }
}