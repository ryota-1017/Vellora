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
const DRIVE_FILE_NAME = 'folio-planner-data.json';

const APP_VERSION = '1.2.0';
const GITHUB_REPO = 'ryota-1017/Vellora';

const state = {
  currentYear: _now.getFullYear(),
  currentMonth: _now.getMonth() + 1,
  appMode: 'calendar',
  selectedDate: null,
  selectedMobileDay: TODAY_STR,
  mobileHomeView: 'calendar',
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
  aiBannerMessage: null,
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
    <div onclick="event.stopPropagation(); shiftMonth(${delta})" title="${dirLabel}（${actualYear}年${actualMonth}月）" class="text-xs select-none cursor-pointer rounded-xl p-1 -m-1 hover:bg-[#EFEAE1]/55 transition">
      <div class="flex items-baseline gap-1 border-b border-[#D6D0C6] pb-0.5 mb-1">
        <span class="font-bold text-[#231F1C]">${actualMonth}</span>
        <span class="text-[#6E665E]">${MONTH_NAMES_EN[mIndex]}</span>
      </div>
      <div class="grid grid-cols-7 gap-x-1 gap-y-0.5 text-center leading-tight">
        ${['月', '火', '水', '木', '金', '土', '日'].map((w, i) => `
          <span class="text-[#8C847A] ${i === 5 ? 'text-[#2B5B84]' : i === 6 ? 'text-[#B83B2E]' : ''}">${w}</span>
        `).join('')}
        ${cells.map((d, idx) => {
          const col = idx % 7;
          const color = col === 5 ? 'text-[#2B5B84]' : col === 6 ? 'text-[#B83B2E]' : 'text-[#4A443E]';
          if (!d) return `<span class="${color}"></span>`;
          return `<button type="button" onclick="event.stopPropagation(); openCalendarDate(${actualYear}, ${actualMonth}, ${d})" title="${actualYear}/${actualMonth}/${d} を開く" class="${color} rounded hover:bg-[#231F1C] hover:text-white transition font-medium leading-tight">${d}</button>`;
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
let _animateCardsNextRender = true;
let _revealHiddenOnPullUp = false;

function consumeSheetAnim() { const a = _pendingSheetAnim; _pendingSheetAnim = ''; return a; }
function consumeDayPreviewAnim() { const a = _pendingDayPreviewAnim; _pendingDayPreviewAnim = ''; return a; }
function consumeUniDayAnim() { const a = _pendingUniDayAnim; _pendingUniDayAnim = ''; return a; }
function consumeExpandRect() { const r = _pendingExpandRect; _pendingExpandRect = null; return r; }
function consumeTodayHighlight() { const v = _justJumpedToToday; _justJumpedToToday = false; return v; }
function consumeJustCompletedTask() { const id = _justCompletedTaskId; _justCompletedTaskId = null; return id; }
function consumeUpdatedStatKey() { const k = _justUpdatedStatKey; _justUpdatedStatKey = null; return k; }
function consumeAnimateCards() { const v = _animateCardsNextRender; _animateCardsNextRender = false; return v; }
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

window.setTheme = (mode) => {
  state.theme = mode === 'dark' ? 'dark' : 'light';
  localStorage.setItem(THEME_STORAGE, state.theme);
  localStorage.setItem(LEGACY_THEME_STORAGE, state.theme);
  syncThemeMeta(state.theme);
  render();
};

// Mobile bottom sheet pull-up gesture
let _boundaryStartY = 0;
let _boundaryStartTime = 0;
let _boundaryActive = false;
let _boundaryDragging = false;
let _boundaryLaunched = false;
let _boundaryStartTop = 0;

function resetBoundarySheetStyle(sheet, cal) {
  if (sheet) {
    sheet.classList.remove('mobile-sheet-dragging');
    sheet.style.position = '';
    sheet.style.top = '';
    sheet.style.left = '';
    sheet.style.right = '';
    sheet.style.bottom = '';
    sheet.style.zIndex = '';
    sheet.style.paddingLeft = '';
    sheet.style.paddingRight = '';
    sheet.style.willChange = '';
    sheet.style.transition = '';
    sheet.style.transform = '';
  }
  if (cal) {
    cal.style.flex = '';
    cal.style.height = '';
    cal.style.willChange = '';
    cal.style.transition = '';
    cal.style.transform = '';
    cal.style.opacity = '';
  }
}

function enterBoundaryDragMode(sheet) {
  const container = document.getElementById('mobile-home-container');
  const cal = document.getElementById('mobile-home-cal');
  if (!sheet || !container) return false;
  const cRect = container.getBoundingClientRect();
  const sRect = sheet.getBoundingClientRect();
  _boundaryStartTop = Math.max(40, sRect.top - cRect.top);

  // Lock calendar height before lifting sheet out of flex flow so it never stretches
  if (cal) {
    const calRect = cal.getBoundingClientRect();
    cal.style.flex = 'none';
    cal.style.height = `${calRect.height}px`;
    cal.style.transformOrigin = 'center top';
    cal.style.willChange = 'transform, opacity';
  }

  sheet.classList.add('mobile-sheet-dragging');
  sheet.style.position = 'absolute';
  sheet.style.top = '0px';
  sheet.style.left = '0px';
  sheet.style.right = '0px';
  sheet.style.bottom = '0px';
  sheet.style.zIndex = '35';
  sheet.style.paddingLeft = '12px';
  sheet.style.paddingRight = '12px';
  sheet.style.willChange = 'transform';
  sheet.style.transition = 'none';
  sheet.style.transform = `translateY(${_boundaryStartTop}px)`;
  return true;
}

function launchSheetToFull(activeDay) {
  if (_boundaryLaunched) return;
  _boundaryLaunched = true;
  _boundaryActive = false;
  const sheet = document.getElementById('mobile-home-sheet');
  const cal = document.getElementById('mobile-home-cal');
  if (sheet && !_boundaryDragging) {
    enterBoundaryDragMode(sheet);
    sheet.getBoundingClientRect();
  }
  _boundaryDragging = false;
  if (sheet) {
    sheet.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
    sheet.style.transform = 'translateY(0px)';
  }
  if (cal) {
    cal.style.willChange = 'transform, opacity';
    cal.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.20s ease';
    cal.style.transform = 'scale(0.94)';
    cal.style.opacity = '0';
  }
  setTimeout(() => {
    _pendingSheetAnim = 'none';
    _animateCardsNextRender = false;
    _revealHiddenOnPullUp = true;
    _boundaryLaunched = false;
    window.selectDate(activeDay);
  }, 255);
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
  _boundaryDragging = false;
};

window.onBoundaryTouchMove = (e, activeDay) => {
  if (!_boundaryActive || _boundaryLaunched || !e.touches || e.touches.length !== 1) return;
  const dy = e.touches[0].clientY - _boundaryStartY;
  const sheet = document.getElementById('mobile-home-sheet');
  const cal = document.getElementById('mobile-home-cal');
  if (dy < -8 && sheet) {
    if (e.cancelable) e.preventDefault();
    if (!_boundaryDragging) {
      _boundaryDragging = enterBoundaryDragMode(sheet);
    }
    const currentY = Math.max(0, _boundaryStartTop + dy);
    const progress = Math.min(1, Math.abs(dy) / Math.max(1, _boundaryStartTop));
    const autoThreshold = Math.min(140, Math.max(84, Math.round(_boundaryStartTop * 0.30)));
    sheet.style.transition = 'none';
    sheet.style.transform = `translateY(${currentY}px)`;
    if (cal) {
      cal.style.transition = 'none';
      cal.style.transform = `scale(${1 - progress * 0.06})`;
      cal.style.opacity = String(Math.max(0.25, 1 - progress * 0.75));
    }
    if (dy <= -autoThreshold && activeDay) {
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
  const sheet = document.getElementById('mobile-home-sheet');
  const cal = document.getElementById('mobile-home-cal');
  if (dy < -38 || (dy < -18 && velocity > 0.35)) {
    launchSheetToFull(activeDay);
  } else if (_boundaryDragging) {
    _boundaryDragging = false;
    if (sheet) {
      sheet.style.transition = 'transform 0.28s cubic-bezier(0.34, 1.32, 0.64, 1)';
      sheet.style.transform = `translateY(${_boundaryStartTop}px)`;
    }
    if (cal) {
      cal.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease';
      cal.style.transform = 'scale(1)';
      cal.style.opacity = '1';
    }
    setTimeout(() => {
      if (!_boundaryActive && !_boundaryLaunched) resetBoundarySheetStyle(sheet, cal);
    }, 290);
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
  if (dateStr && sourceEl && sourceEl.getBoundingClientRect) {
    const rect = sourceEl.getBoundingClientRect();
    _pendingExpandRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    _pendingSheetAnim = 'none';
    _animateCardsNextRender = false;
  } else if (dateStr && !state.selectedDate && !_pendingSheetAnim) {
    _pendingSheetAnim = 'anim-sheet-up';
    _animateCardsNextRender = true;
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
  if (state.mobileHomeView === 'agenda') { state.mobileHomeView = 'calendar'; render(); }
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
  if (!isPortraitLayout() || state.selectedDate) state.selectedDate = TODAY_STR;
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
  _lastToastMsg = null;
  clearTimeout(_toastTimer);
  const el = document.querySelector('.vellora-toast[data-toast-type="banner"]');
  if (el) {
    el.classList.remove('anim-toast-drop');
    el.classList.add('anim-toast-out');
    setTimeout(() => { if (el && el.parentNode) el.remove(); }, 200);
  }
}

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

// Horizontal swipe for month / day navigation
let _touchStartX = 0;
let _touchStartY = 0;
let _touchIgnore = false;

window.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || state.modal) { _touchIgnore = true; return; }
  const el = e.target;
  if (el && el.closest && el.closest('input, textarea, select, button, a, .hide-scrollbar')) {
    _touchIgnore = true;
    return;
  }
  _touchIgnore = false;
  _touchStartX = e.touches[0].clientX;
  _touchStartY = e.touches[0].clientY;
}, { passive: true });

window.addEventListener('touchend', (e) => {
  if (_touchIgnore || e.changedTouches.length !== 1 || state.modal) return;
  const dx = e.changedTouches[0].clientX - _touchStartX;
  const dy = e.changedTouches[0].clientY - _touchStartY;
  if (Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
  if (state.appMode === 'calendar') {
    if (state.selectedDate) {
      moveDay(dx < 0 ? 1 : -1);
    } else {
      shiftMonth(dx < 0 ? 1 : -1);
    }
  }
}, { passive: true });

// Keyboard shortcuts for desktop productivity
window.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (state.modal === 'search') closeModal();
    else openModal('search');
    return;
  }

  if (e.key === 'Escape') {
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
  } else if (e.key.toLowerCase() === 'n') {
    e.preventDefault();
    openModal('add');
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