/**
 * s3.js — Item/Course CRUD, Daily Note & Gemini AI Extraction, University AI Plan, Settings
 */

window.deleteItem = async (id) => {
  const target = state.items.find(x => x.id === id);
  if (target) {
    state.trashItems = [{ ...target, deletedAt: new Date().toISOString() }, ...(state.trashItems || [])].slice(0, 20);
  }
  state.items = state.items.filter(x => x.id !== id);
  state.completedItemIds = state.completedItemIds.filter(cid => cid !== id);
  state.undoTrashId = target ? target.id : null;
  state.aiBannerMessage = target ? `「${target.title}」を削除しました` : null;
  render();
  if (target && target.gcalEventId && state.driveAccessToken) {
    try {
      await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(target.gcalEventId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${state.driveAccessToken}` }
      });
    } catch (err) {}
  }
};

window.restoreTrashedItem = (id) => {
  const idx = (state.trashItems || []).findIndex(x => x.id === id);
  if (idx < 0) return;
  const restored = { ...state.trashItems[idx] };
  delete restored.deletedAt;
  delete restored.gcalEventId;
  state.trashItems.splice(idx, 1);
  state.items.push(restored);
  state.undoTrashId = null;
  state.aiBannerMessage = `「${restored.title}」を復元しました。`;
  render();
};

window.switchCourseCandidate = (courseId, altIdx) => {
  const c = state.courses.find(x => x.id === courseId);
  if (!c || !Array.isArray(c.altCourses) || !c.altCourses[altIdx]) return;
  const picked = c.altCourses[altIdx];
  const prev = { name: c.name, room: c.room, instructor: c.instructor, timeLabel: c.timeLabel };
  c.altCourses[altIdx] = prev;
  c.name = picked.name;
  c.room = picked.room || '詳細なし';
  c.instructor = picked.instructor || '未設定';
  c.timeLabel = picked.timeLabel || c.timeLabel;
  state.aiBannerMessage = `授業を「${c.name}」に切り替えました。`;
  render();
};

window.toggleDeadlineDone = (id, evt) => {
  if (state.completedItemIds.includes(id)) {
    state.completedItemIds = state.completedItemIds.filter(cid => cid !== id);
    if (typeof triggerHaptic === 'function') triggerHaptic(8);
  } else {
    state.completedItemIds.push(id);
    _justCompletedTaskId = id;
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    if (evt && typeof triggerLikeBurst === 'function') {
      const rect = evt.currentTarget && evt.currentTarget.getBoundingClientRect ? evt.currentTarget.getBoundingClientRect() : null;
      const x = rect ? rect.left + rect.width / 2 : evt.clientX;
      const y = rect ? rect.top + rect.height / 2 : evt.clientY;
      if (typeof x === 'number' && typeof y === 'number') triggerLikeBurst(x, y);
    }
    const allDeadlines = state.items.filter(it => it.category === 'deadline');
    const remaining = allDeadlines.filter(it => !state.completedItemIds.includes(it.id));
    if (allDeadlines.length > 0 && remaining.length === 0 && typeof triggerConfettiBurst === 'function') {
      if (typeof triggerHaptic === 'function') triggerHaptic([14, 40, 22]);
      triggerConfettiBurst();
      state.aiBannerMessage = 'すべての課題・締切を完了しました！お疲れさまです！';
    }
  }
  render();
};

function parseLocalNoteLine(line, fallbackIndex) {
  const cleaned = line.replace(/^[・\-*•□☐\[\]\s]+/, '').trim();
  if (cleaned.length <= 1) return null;

  // Detect time patterns such as "14:00 ゼミ" or "10:30-12:00 バイト"
  const timeMatch = cleaned.match(/^(\d{1,2}:\d{2})(?:\s*[-〜~]\s*(\d{1,2}:\d{2}))?\s+(.+)$/);
  let startTime = '';
  let endTime = '';
  let title = cleaned;

  if (timeMatch) {
    const [sh, sm] = timeMatch[1].split(':').map(Number);
    startTime = `${String(Math.min(23, sh)).padStart(2, '0')}:${String(Math.min(59, sm)).padStart(2, '0')}`;
    if (timeMatch[2]) {
      const [eh, em] = timeMatch[2].split(':').map(Number);
      endTime = `${String(Math.min(23, eh)).padStart(2, '0')}:${String(Math.min(59, em)).padStart(2, '0')}`;
    } else {
      endTime = `${String(Math.min(23, sh + 1)).padStart(2, '0')}:${String(Math.min(59, sm)).padStart(2, '0')}`;
    }
    title = timeMatch[3].trim();
  } else {
    const sh = 13 + (fallbackIndex % 6);
    startTime = `${String(sh).padStart(2, '0')}:00`;
    endTime = `${String(sh + 1).padStart(2, '0')}:00`;
  }

  let category = 'personal';
  if (/レポート|課題|締切|テスト|試験|提出|出願/.test(title)) category = 'deadline';
  else if (/授業|講義|ゼミ|補講|実習/.test(title)) category = 'class';
  else if (/バイト|シフト|食事|ランチ|ディナー|遊び|映画|買い物/.test(title)) category = 'parttime';

  return { title, startTime, endTime, category };
}

window.aiExtractFromNote = async () => {
  const target = state.selectedDate || getTodayStr();
  const noteEl = document.getElementById('daily-note-input');
  if (noteEl) state.notes[target] = noteEl.value;
  const raw = (state.notes[target] || '').trim();
  if (!raw) {
    if (noteEl && typeof triggerShakeElement === 'function') triggerShakeElement(noteEl);
    state.aiBannerMessage = 'ノートにメモが入力されていません。';
    render();
    return;
  }
  const existing = new Set(state.items.filter(i => i.date === target).map(i => i.title));

  if (navigator.onLine) {
    state.aiLoading = true;
    render();
    try {
      const prompt = `以下のメモから予定・タスクを抽出し、JSON配列のみで返してください（マークダウンや説明文は一切不要）。各要素は {"title": string, "startTime": "HH:mm" または "", "endTime": "HH:mm" または "", "category": "class"|"deadline"|"parttime"|"personal", "location": string, "memo": string}。\nメモ:\n${raw}`;
      const text = await callGemini(prompt);
      const cleaned = text.replace(/```json|```/g, '').trim();
      const arrMatch = cleaned.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(arrMatch ? arrMatch[0] : cleaned);
      let added = 0;
      if (Array.isArray(parsed)) {
        parsed.forEach((p, idx) => {
          const t = String(p.title || '').trim();
          if (t && !existing.has(t)) {
            existing.add(t);
            state.items.push({
              id: 'gem-' + Date.now() + '-' + idx,
              date: target,
              title: t,
              startTime: p.startTime || '',
              endTime: p.endTime || '',
              location: p.location ? String(p.location).trim() : undefined,
              category: ['class', 'deadline', 'parttime', 'personal'].includes(p.category) ? p.category : 'personal',
              memo: p.memo || 'Geminiにより抽出'
            });
            added++;
          }
        });
      }
      state.aiBannerMessage = added > 0
        ? `Geminiがノートから ${added} 件の予定を抽出し、スケジュールへ追加しました。`
        : 'ノート内の項目はすでにスケジュールへ反映されています。';
    } catch (err) {
      state.aiBannerMessage = 'Gemini APIでの抽出に失敗しました。通信状況をご確認ください。';
    } finally {
      state.aiLoading = false;
      render();
    }
    return;
  }

  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  let added = 0;
  lines.forEach((line, idx) => {
    const parsed = parseLocalNoteLine(line, idx);
    if (parsed && parsed.title.length > 1 && !existing.has(parsed.title)) {
      existing.add(parsed.title);
      state.items.push({
        id: 'ext-' + Date.now() + '-' + idx,
        date: target,
        title: parsed.title,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        category: parsed.category,
        memo: 'Daily Noteから抽出'
      });
      added++;
    }
  });
  state.aiBannerMessage = added > 0
    ? `ノートから ${added} 件の予定を抽出しました（オンライン時はAI高精度抽出が使えます）。`
    : 'ノート内の項目はすでにスケジュールへ反映されています。';
  render();
};

function parseNoteChecklists(text) {
  if (!text) return [];
  const items = [];
  String(text).split('\n').forEach((line, idx) => {
    const m = line.match(/^\s*(?:[-*・]\s*)?\[([ xX])\]\s+(.+)$/);
    if (m) {
      items.push({ lineIdx: idx, checked: m[1].toLowerCase() === 'x', label: m[2].trim() });
    }
  });
  return items;
}

function renderNoteChecklistInnerHtml(text) {
  const items = parseNoteChecklists(text);
  if (items.length === 0) return '';
  const doneCount = items.filter(i => i.checked).length;
  return `
    <div class="mb-2.5 p-2.5 rounded-2xl bg-[#F4EFE7]/90 border border-[#E5DFD5] space-y-1.5">
      <div class="flex items-center justify-between px-1">
        <span class="text-[10px] font-bold text-[#47413B]">ノート内チェックリスト</span>
        <span class="text-[10px] font-bold ${doneCount === items.length ? 'text-[#244E32]' : 'text-[#6E665E]'}">${doneCount}/${items.length} 完了</span>
      </div>
      <div class="space-y-1 max-h-28 overflow-y-auto pr-0.5">
        ${items.map(item => `
          <button type="button" onclick="toggleNoteCheckbox(${item.lineIdx}, event)"
            class="w-full text-left px-2 py-1 rounded-xl hover:bg-black/5 flex items-center gap-2 transition text-xs">
            <span class="w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
              item.checked ? 'bg-[#366B47] border-[#366B47] text-white' : 'border-[#8A7C66]/60 bg-white/70'
            }">${item.checked ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' : ''}</span>
            <span class="truncate ${item.checked ? 'line-through opacity-55' : 'font-medium text-[#231F1C]'}">${escapeHtml(item.label)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

window.toggleNoteCheckbox = (lineIdx, evt) => {
  if (!state.selectedDate) return;
  const lines = String(state.notes[state.selectedDate] || '').split('\n');
  if (lineIdx < 0 || lineIdx >= lines.length) return;
  const line = lines[lineIdx];
  const isCurrentlyChecked = /^\s*(?:[-*・]\s*)?\[[xX]\]/.test(line);
  lines[lineIdx] = isCurrentlyChecked
    ? line.replace(/\[[xX]\]/, '[ ]')
    : line.replace(/\[\s\]/, '[x]');
  const nextText = lines.join('\n');
  state.notes[state.selectedDate] = nextText;
  saveState();
  if (typeof triggerHaptic === 'function') triggerHaptic(10);
  if (!isCurrentlyChecked && evt && typeof triggerLikeBurst === 'function') {
    const rect = evt.currentTarget && evt.currentTarget.getBoundingClientRect ? evt.currentTarget.getBoundingClientRect() : null;
    if (rect) triggerLikeBurst(rect.left + 14, rect.top + rect.height / 2);
  }
  const textarea = document.getElementById('daily-note-input');
  if (textarea) textarea.value = nextText;
  const clEl = document.getElementById('daily-note-checklist');
  if (clEl) clEl.innerHTML = renderNoteChecklistInnerHtml(nextText);
};

window.updateNote = (val) => {
  if (!state.selectedDate) return;
  state.notes[state.selectedDate] = val;
  saveState();
  const countEl = document.getElementById('daily-note-count');
  if (countEl) {
    const len = val.trim().length;
    countEl.textContent = len > 0 ? `${len}文字 ・ 保存済` : '自動保存';
  }
  const clEl = document.getElementById('daily-note-checklist');
  if (clEl) clEl.innerHTML = renderNoteChecklistInnerHtml(val);
};

window.insertNoteTemplate = (type) => {
  const el = document.getElementById('daily-note-input');
  if (!el || !state.selectedDate) return;
  const tpl = type === 'lecture'
    ? '【講義メモ】\n・要点: \n・課題/締切: \n・次回の持ち物: '
    : type === 'todo'
      ? '- [ ] '
      : '・13:00 ';
  const sep = el.value && !el.value.endsWith('\n') ? '\n' : '';
  el.value = el.value + sep + tpl;
  window.updateNote(el.value);
  el.focus();
  el.selectionStart = el.selectionEnd = el.value.length;
};

window.openCourseModal = (dayIdx, period) => {
  state.activeCourseSlot = { dayOfWeek: dayIdx, period };
  const existing = state.courses.find(c => c.dayOfWeek === dayIdx && c.period === period);
  state.editingCourseMode = !existing;
  state.modal = 'course';
  render();
};

window.toggleCourseEdit = () => {
  state.editingCourseMode = !state.editingCourseMode;
  render();
};

window.saveCourseSlot = (e) => {
  e.preventDefault();
  if (!state.activeCourseSlot) return;
  const { dayOfWeek, period } = state.activeCourseSlot;
  const name = document.getElementById('course-name').value.trim();
  if (!name) return;
  const room = document.getElementById('course-room').value.trim() || '未定';
  const instructor = document.getElementById('course-instructor').value.trim() || '未設定';
  const credits = Number(document.getElementById('course-credits').value) || 2;
  const evaluation = document.getElementById('course-eval').value.trim() || '未設定';

  const idx = state.courses.findIndex(c => c.dayOfWeek === dayOfWeek && c.period === period);
  if (idx >= 0) {
    state.courses[idx] = { ...state.courses[idx], name, room, instructor, credits, evaluation, isManual: true, isAuto: false };
  } else {
    state.courses.push({
      id: 'c-' + Date.now(),
      dayOfWeek,
      period,
      name,
      room,
      instructor,
      credits,
      evaluation,
      attended: 0,
      absent: 0,
      late: 0,
      isManual: true
    });
  }
  state.editingCourseMode = false;
  render();
};

window.deleteCourseSlot = (courseId) => {
  state.courses = state.courses.filter(c => c.id !== courseId);
  state.modal = null;
  state.activeCourseSlot = null;
  render();
};

window.updateCourseStat = (courseId, field, delta) => {
  const c = state.courses.find(x => x.id === courseId);
  if (c) {
    const cur = c[field] || 0;
    const next = Math.max(0, cur + delta);
    if (next === cur && delta < 0) {
      _justShookStatKey = `${courseId}:${field}`;
    } else {
      c[field] = next;
      _justUpdatedStatKey = `${courseId}:${field}`;
      _justUpdatedStatDir = delta >= 0 ? 'up' : 'down';
    }
  }
  render();
};

window.generateUniAiPlan = async () => {
  const pendingDeadlines = state.items
    .filter(it => it.category === 'deadline' && !state.completedItemIds.includes(it.id))
    .sort((a, b) => a.date.localeCompare(b.date));

  const freeSlots = [];
  const dayLabels = ['月', '火', '水', '木', '金'];
  for (let d = 0; d < 5; d++) {
    for (const p of UNIVERSITY_PERIODS.slice(0, 5)) {
      if (!state.courses.find(c => c.dayOfWeek === d && c.period === p.period)) {
        freeSlots.push(`${dayLabels[d]}曜${p.period}限(${p.start}-${p.end})`);
      }
    }
  }

  if (pendingDeadlines.length === 0) {
    state.uniAiAdvice = '未完了の課題・締切はありません。空きコマは予習や復習に活用できます。';
    render();
    return;
  }

  if (navigator.onLine) {
    state.aiLoading = true;
    render();
    try {
      const prompt = `大学生のスケジュールアドバイザーとして、以下の空きコマと未完了課題をもとに、2〜3文の簡潔で具体的な学習計画を日本語で提案してください。\n空きコマ: ${freeSlots.slice(0, 8).join(', ')}\n課題: ${pendingDeadlines.map(d => `${d.title}(${d.date})`).join(', ')}`;
      const advice = await callGemini(prompt);
      state.uniAiAdvice = advice.trim();
    } catch (err) {
      state.uniAiAdvice = 'Gemini APIでのプラン生成に失敗しました。通信状況をご確認ください。';
    } finally {
      state.aiLoading = false;
      render();
    }
    return;
  }

  const urgent = pendingDeadlines[0];
  const slotSuggestion = freeSlots.slice(0, 2).join(' と ');
  state.uniAiAdvice = `直近の締切「${urgent.title}（${urgent.date}）」があります。空きコマ（${slotSuggestion || '放課後'}）の90分を使って進めるのがおすすめです。`;
  render();
};

window.openEditItemModal = (id) => {
  const it = state.items.find(x => x.id === id);
  if (!it) return;
  state.editingItemId = id;
  state.newCategory = it.category || 'personal';
  state.newAllDay = !it.startTime;
  state.modal = 'add';
  render();
};

window.addSkippedToTimetable = (itemId) => {
  const it = state.items.find(x => x.id === itemId);
  if (!it || !it.date) return;
  const [y, m, d] = it.date.split('-').map(Number);
  const dow = Math.min(5, (new Date(y, m - 1, d).getDay() + 6) % 7);
  let targetPeriod = 1;
  for (let p = 1; p <= UNIVERSITY_PERIODS.length; p++) {
    if (!state.courses.find(c => c.dayOfWeek === dow && c.period === p)) {
      targetPeriod = p;
      break;
    }
  }
  state.activeCourseSlot = { dayOfWeek: dow, period: targetPeriod };
  state.courses.push({
    id: 'c-' + Date.now(),
    dayOfWeek: dow,
    period: targetPeriod,
    timeLabel: it.startTime || '',
    name: cleanCourseTitle(it.title),
    room: extractRoomFromItems([it]),
    instructor: extractInstructorFromMemo(it.memo),
    credits: 2,
    evaluation: '未反映予定から手動追加',
    attended: 1,
    absent: 0,
    late: 0,
    isManual: true
  });
  state.aiBannerMessage = `「${cleanCourseTitle(it.title)}」を時間割に追加しました。`;
  analyzeTimetableFromRecentWeeks(false);
  render();
};

function buildGcalEventBody(title, memo, location, date, start, end, isAllDay) {
  const body = { summary: title, description: memo || '' };
  if (location) body.location = location;
  if (isAllDay || !start) {
    body.start = { date };
    body.end = { date: shiftDate(date, 1) };
  } else {
    const tz = getLocalTimezoneOffset();
    body.start = { dateTime: `${date}T${start}:00${tz}` };
    body.end = { dateTime: `${date}T${end || start}:00${tz}` };
  }
  return body;
}

window.submitNewItem = async (e) => {
  e.preventDefault();
  const title = document.getElementById('new-title').value.trim();
  const date = document.getElementById('new-date').value || getTodayStr();
  const isAllDay = Boolean(document.getElementById('new-allday')?.checked || state.newAllDay);
  const start = isAllDay ? '' : (document.getElementById('new-start').value || '10:00');
  const end = isAllDay ? '' : (document.getElementById('new-end').value || '11:30');
  const location = (document.getElementById('new-location')?.value || '').trim();
  const memo = document.getElementById('new-memo').value.trim();
  if (!title) return;

  if (state.editingItemId) {
    const idx = state.items.findIndex(x => x.id === state.editingItemId);
    if (idx >= 0) {
      const prev = state.items[idx];
      state.items[idx] = {
        ...prev,
        date,
        title,
        startTime: start,
        endTime: end,
        location: location || undefined,
        category: state.newCategory || 'personal',
        memo: memo || undefined
      };
      const updated = state.items[idx];
      state.editingItemId = null;
      state.quickAddDate = null;
      state.newAllDay = false;
      state.modal = null;
      render();
      if (state.driveAccessToken && updated.gcalEventId) {
        try {
          await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(updated.gcalEventId)}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${state.driveAccessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(buildGcalEventBody(title, memo, location, date, start, end, isAllDay))
          });
        } catch (err) {}
      }
      return;
    }
  }

  const newItem = {
    id: 'new-' + Date.now(),
    date,
    title,
    startTime: start,
    endTime: end,
    location: location || undefined,
    category: state.newCategory || 'personal',
    memo: memo || undefined
  };
  state.items.push(newItem);
  state.quickAddDate = null;
  state.newAllDay = false;
  state.modal = null;
  render();

  if (state.driveAccessToken) {
    try {
      const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${state.driveAccessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(buildGcalEventBody(title, memo, location, date, start, end, isAllDay))
      });
      if (res.ok) {
        const ev = await res.json();
        newItem.gcalEventId = ev.id;
        saveState();
        state.aiBannerMessage = '予定をGoogleカレンダーにも登録しました。';
        render();
      }
    } catch (err) {}
  }
};

window.saveSettings = (e) => {
  e.preventDefault();
  const cidInput = sanitizeGoogleClientId(document.getElementById('settings-google-cid').value);
  state.googleClientId = cidInput;
  if (cidInput) localStorage.setItem(CLIENT_ID_STORAGE, cidInput);
  else localStorage.removeItem(CLIENT_ID_STORAGE);
  state.aiBannerMessage = 'Google連携設定を保存しました。';
  state.modal = null;
  render();
  if (state.driveAccessToken) {
    clearTimeout(driveSyncTimer);
    lastScheduledPayload = buildSyncPayloadString();
    uploadToGoogleDrive(true);
  }
};

let driveSyncTimer = null;
let lastScheduledPayload = null;
let lastAutoSyncAt = 0;

function buildSyncPayloadString() {
  return JSON.stringify({
    items: state.items,
    notes: state.notes,
    courses: state.courses,
    completedItemIds: state.completedItemIds,
    customCategoryRules: state.customCategoryRules,
    categoryOverrides: state.categoryOverrides,
    paperStyle: state.paperStyle,
    mobileDefaultView: state.mobileDefaultView,
    agendaDefaultMonths: state.agendaDefaultMonths,
    showSleepOnHome: state.showSleepOnHome,
    theme: state.theme
  });
}

window.addCustomCategoryRule = () => {
  const kwEl = document.getElementById('rule-keyword-input');
  const catEl = document.getElementById('rule-category-select');
  const kw = kwEl ? kwEl.value.trim() : '';
  const cat = catEl ? catEl.value : 'personal';
  if (!kw) return;
  state.customCategoryRules = state.customCategoryRules.filter(r => r.keyword !== kw);
  state.customCategoryRules.unshift({ keyword: kw, category: cat });
  state.items.forEach(it => {
    if ((it.title || '').includes(kw) && !(state.categoryOverrides && state.categoryOverrides[it.title])) {
      it.category = cat;
    }
  });
  if (kwEl) kwEl.value = '';
  state.aiBannerMessage = `「${kw}」の自動分類ルールを追加しました。`;
  render();
};

window.removeCustomCategoryRule = (idx) => {
  state.customCategoryRules.splice(idx, 1);
  render();
};

window.selectLinkedAccount = (email) => {
  const link = state.accountLinks && state.accountLinks[email];
  if (!link || !link.clientId) return;
  state.googleClientId = link.clientId;
  state.googleAccountEmail = email;
  localStorage.setItem(CLIENT_ID_STORAGE, link.clientId);
  localStorage.setItem(EMAIL_STORAGE, email);
  window.connectGoogleDrive(false, '');
};

window.removeLinkedAccount = (email) => {
  if (!state.accountLinks) return;
  delete state.accountLinks[email];
  localStorage.setItem(ACCOUNT_LINKS_STORAGE, JSON.stringify(state.accountLinks));
  render();
};

function scheduleDriveSync() {
  if (!state.driveAccessToken || state.driveSyncStatus === 'syncing') return;
  const currentPayload = buildSyncPayloadString();
  if (currentPayload === lastScheduledPayload) return;
  lastScheduledPayload = currentPayload;
  clearTimeout(driveSyncTimer);
  driveSyncTimer = setTimeout(() => {
    uploadToGoogleDrive(true);
  }, 1200);
}

function clearStoredGoogleToken(fullSignOut = false) {
  state.driveAccessToken = null;
  localStorage.removeItem(TOKEN_STORAGE);
  localStorage.removeItem(TOKEN_EXP_STORAGE);
  if (fullSignOut) {
    localStorage.removeItem(LOGGED_IN_STORAGE);
    state.driveSyncStatus = 'disconnected';
    state.driveLastSynced = null;
  }
}

window.disconnectGoogleDrive = () => {
  clearStoredGoogleToken(true);
  state.needsRelogin = false;
  state.aiBannerMessage = 'Googleアカウントからログアウトしました。';
  render();
};

window.wipeLocalDeviceData = () => {
  if (!confirm('この端末内の予定キャッシュ・クライアントID・パスキー設定・ログイン情報をすべて消去しますか？（Googleドライブ上のデータは消えません）')) return;
  clearStoredGoogleToken(true);
  [
    STORAGE_KEY,
    'folio_gemini_api_key',
    'folio_gemini_api_key_updated_at',
    CLIENT_ID_STORAGE,
    EMAIL_STORAGE,
    ACCOUNT_LINKS_STORAGE,
    'folio_notifications',
    PASSKEY_ENABLED_STORAGE,
    PASSKEY_CRED_ID_STORAGE,
    PASSKEY_RELOCK_STORAGE,
    MOBILE_DEFAULT_VIEW_STORAGE,
    AGENDA_DEFAULT_MONTHS_STORAGE,
    SHOW_SLEEP_ON_HOME_STORAGE
  ].forEach(k => localStorage.removeItem(k));
  state.googleClientId = '';
  state.googleAccountEmail = '';
  state.accountLinks = {};
  state.passkeyLockEnabled = false;
  state.passkeyCredId = '';
  state.isAppLocked = false;
  state.items = [];
  state.notes = {};
  state.courses = [];
  state.completedItemIds = [];
  state.trashItems = [];
  state.needsRelogin = false;
  state.modal = null;
  state.aiBannerMessage = '端末内のデータをすべて消去してログアウトしました。';
  render();
};

window.handleGoogleLoginClick = () => {
  const cidEl = document.getElementById('settings-google-cid');
  const cid = cidEl ? cidEl.value.trim() : state.googleClientId;
  if (!cid) {
    state.aiBannerMessage = 'Googleログインを使うには、先にGoogle OAuthクライアントIDを設定してください。';
    state.modal = 'sync';
    render();
    return;
  }
  window.connectGoogleDrive(false, state.driveAccessToken ? 'select_account' : 'consent');
};