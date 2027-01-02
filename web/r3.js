/**
 * r3.js — Modals (Add/Edit, Course, Sync, Settings, IME-Safe Search, Audit, Detail, School Day)
 */

function highlightSearchMatch(text, query) {
  const safe = escapeHtml(text || '');
  const q = (query || '').trim();
  if (!q) return safe;
  const escapedQ = escapeHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${escapedQ})`, 'gi'), '<mark class="vellora-mark">$1</mark>');
}

function renderSearchResultsHtml() {
  const q = (state.searchQuery || '').trim().toLowerCase();
  const catFilter = state.searchCategoryFilter || 'all';

  const quickCommands = [
    { label: '新規スケジュール追加', hint: 'N', icon: ICONS.add_sm, action: "closeModal(true); openModal('add');" },
    { label: '今週の振り返りを見る', hint: 'W', icon: ICONS.list_alt, action: "closeModal(true); openModal('weekly');" },
    { label: 'ホームに戻る', hint: 'H', icon: ICONS.home, action: "goHome();" },
    { label: '今日へ移動', hint: 'T', icon: ICONS.today, action: "closeModal(true); jumpToToday();" },
    { label: state.appMode === 'calendar' ? '大学モードへ切替' : 'カレンダーモードへ切替', hint: 'Mode', icon: state.appMode === 'calendar' ? ICONS.school : ICONS.calendar_month, action: `closeModal(true); setAppMode('${state.appMode === 'calendar' ? 'university' : 'calendar'}');` },
    { label: state.theme === 'dark' ? 'ライトテーマに切替' : 'ダークテーマに切替', hint: 'Theme', icon: ICONS.auto_awesome, action: `closeModal(true); setTheme('${state.theme === 'dark' ? 'light' : 'dark'}', event);` },
    { label: 'Googleドライブと同期', hint: 'Sync', icon: ICONS.sync, action: "closeModal(true); handleSyncClick();" },
    { label: 'Googleカレンダーを開く', hint: 'Cal', icon: ICONS.open_in_new, action: "closeModal(true); openExternalApp('gcal');" },
    { label: 'Google ToDoを開く', hint: 'ToDo', icon: ICONS.check, action: "closeModal(true); openExternalApp('gtasks');" },
    ...(state.passkeyLockEnabled ? [{ label: '今すぐ画面をロック', hint: 'Lock', icon: ICONS.tune, action: "closeModal(true); lockAppNow();" }] : []),
    { label: '設定を開く', hint: 'Settings', icon: ICONS.tune, action: "closeModal(true); openModal('settings');" }
  ];

  const showCommands = catFilter === 'all';
  const matchedCmds = showCommands
    ? (q ? quickCommands.filter(c => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)) : quickCommands)
    : [];

  let itemIdx = 0;
  const cmdHtml = matchedCmds.length > 0 ? `
    <div class="space-y-1">
      <div class="text-[11px] font-bold text-[#47413B] px-1">クイックコマンド</div>
      ${matchedCmds.map(c => {
        const activeCls = itemIdx === 0 ? 'cmdk-item-active' : '';
        itemIdx++;
        return `
          <button type="button" data-cmdk-item="1" onclick="${c.action}" class="w-full text-left px-3 py-2 rounded-2xl bg-[#F4EFE7] hover:bg-[#ECE5DA] border border-[#E5DFD5] transition flex items-center justify-between gap-2 ${activeCls}">
            <span class="flex items-center gap-2 text-xs font-semibold text-[#231F1C] truncate">
              <span class="text-[#47413B] shrink-0">${c.icon}</span>
              <span class="truncate">${highlightSearchMatch(c.label, state.searchQuery)}</span>
            </span>
            <span class="kbd-hint shrink-0">${escapeHtml(c.hint)}</span>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  if (!q && catFilter === 'all') {
    return cmdHtml + '<div class="text-[11px] text-[#59524A] pt-3 text-center">キーワードを入力すると予定・Daily Note からも横断検索できます</div>';
  }

  const matchedItems = catFilter === 'note' ? [] : state.items.filter(it => {
    if (catFilter !== 'all' && it.category !== catFilter) return false;
    if (!q) return true;
    return (it.title || '').toLowerCase().includes(q) ||
      (it.memo || '').toLowerCase().includes(q) ||
      (it.location || '').toLowerCase().includes(q);
  }).slice(0, 24);

  const matchedNotes = (catFilter === 'all' || catFilter === 'note') ? Object.entries(state.notes || {})
    .filter(([, text]) => typeof text === 'string' && text.trim() && (!q || text.toLowerCase().includes(q)))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12) : [];

  if (matchedCmds.length === 0 && matchedItems.length === 0 && matchedNotes.length === 0) {
    return '<div class="text-xs text-[#59524A] py-8 text-center">一致するコマンド・予定・ノートが見つかりませんでした</div>';
  }

  const itemsHtml = matchedItems.length > 0 ? `
    <div class="space-y-1.5 ${matchedCmds.length > 0 ? 'pt-2.5 border-t grid-hairline' : ''}">
      <div class="text-[11px] font-bold text-[#47413B] px-1">予定（${matchedItems.length}件）</div>
      ${matchedItems.map(it => {
        const st = CATEGORY_STYLES[it.category] || CATEGORY_STYLES.personal;
        const activeCls = itemIdx === 0 ? 'cmdk-item-active' : '';
        itemIdx++;
        return `
          <button type="button" data-cmdk-item="1" onclick="selectDate('${escapeHtml(it.date)}'); openItemDetail('${escapeHtml(it.id)}');" class="w-full text-left p-3 rounded-2xl bg-[#F4EFE7] hover:bg-[#ECE5DA] border border-[#E5DFD5] transition flex items-center justify-between gap-2 ${activeCls}">
            <div class="min-w-0">
              <div class="text-xs font-bold text-[#231F1C] truncate">${highlightSearchMatch(it.title, state.searchQuery)}</div>
              <div class="text-[11px] text-[#47413B] mt-0.5">${escapeHtml(it.date)} ${escapeHtml(it.startTime) || '終日'}${it.location ? ` ・ ${highlightSearchMatch(it.location, state.searchQuery)}` : ''}</div>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${st.bg} ${st.text}">${st.label}</span>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  const notesHtml = matchedNotes.length > 0 ? `
    <div class="space-y-1.5 ${(matchedCmds.length > 0 || matchedItems.length > 0) ? 'pt-2.5 border-t grid-hairline' : ''}">
      <div class="text-[11px] font-bold text-[#47413B] px-1">Daily Note（${matchedNotes.length}件）</div>
      ${matchedNotes.map(([dStr, text]) => {
        const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 70);
        const activeCls = itemIdx === 0 ? 'cmdk-item-active' : '';
        itemIdx++;
        return `
          <button type="button" data-cmdk-item="1" onclick="closeModal(true); state.mobileDailyTab='note'; selectDate('${escapeHtml(dStr)}');" class="w-full text-left p-3 rounded-2xl bg-[#F4EFE7] hover:bg-[#ECE5DA] border border-[#E5DFD5] transition ${activeCls}">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-[#231F1C]">${escapeHtml(dStr.replace(/-/g, '.'))}</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#47413B]">ノート</span>
            </div>
            <div class="text-[11px] text-[#38322D] mt-1 line-clamp-2 break-words">${highlightSearchMatch(snippet, state.searchQuery)}</div>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  return cmdHtml + itemsHtml + notesHtml;
}

window.updateSearchResultsDom = () => {
  if (typeof resetCmdkIndex === 'function') resetCmdkIndex();
  const container = document.getElementById('search-results-container');
  if (container) {
    container.innerHTML = renderSearchResultsHtml();
  }
};

function renderModalHtml() {
  let modalHtml = '';

  if (state.modal === 'add') {
    const editingItem = state.editingItemId ? state.items.find(x => x.id === state.editingItemId) : null;
    const defaultDate = editingItem ? editingItem.date : (state.quickAddDate || state.selectedDate || state.selectedMobileDay || getTodayStr());
    const isAllDay = editingItem ? !editingItem.startTime : state.newAllDay;

    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[88vh]">
          <div class="flex items-center justify-between pb-4 border-b grid-hairline shrink-0">
            <h3 class="text-base font-bold text-[#231F1C]">${editingItem ? 'スケジュール編集' : '新規スケジュール追加'}</h3>
            <button type="button" onclick="closeModal()" title="閉じる"
              class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">
              ${ICONS.close}
            </button>
          </div>
          <form onsubmit="submitNewItem(event)" class="mt-4 space-y-3.5 text-xs overflow-y-auto pr-0.5">
            <div>
              <label class="block font-semibold text-[#38322D] mb-1.5">タイトル</label>
              <input id="new-title" type="text" required value="${editingItem ? escapeHtml(editingItem.title) : ''}" placeholder="予定のタイトルを入力"
                class="w-full px-4 py-3 rounded-2xl bg-[#EFECE6] shadow-inner text-sm text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
            </div>

            <div class="flex items-center justify-between gap-2">
              <div class="flex-1">
                <label class="block font-semibold text-[#38322D] mb-1">日付</label>
                <input id="new-date" type="date" value="${escapeHtml(defaultDate)}"
                  class="w-full px-3 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
              </div>
              <label class="flex items-center gap-2 pt-5 px-2 cursor-pointer select-none shrink-0">
                <input id="new-allday" type="checkbox" ${isAllDay ? 'checked' : ''} onchange="toggleNewAllDay(this.checked)" class="w-4 h-4 accent-[#231F1C] rounded" />
                <span class="font-semibold text-[#38322D]">終日</span>
              </label>
            </div>

            <div id="new-time-fields" class="grid grid-cols-2 gap-2.5 transition-opacity ${isAllDay ? 'opacity-40 pointer-events-none' : ''}">
              <div>
                <label class="block font-semibold text-[#38322D] mb-1">開始時間</label>
                <input id="new-start" type="time" value="${editingItem && editingItem.startTime ? escapeHtml(editingItem.startTime) : '10:00'}"
                  class="w-full px-3 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
              </div>
              <div>
                <label class="block font-semibold text-[#38322D] mb-1">終了時間</label>
                <input id="new-end" type="time" value="${editingItem && editingItem.endTime ? escapeHtml(editingItem.endTime) : '11:30'}"
                  class="w-full px-3 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
              </div>
            </div>

            <div>
              <label class="block font-semibold text-[#38322D] mb-1">場所（任意）</label>
              <input id="new-location" type="text" value="${editingItem && editingItem.location ? escapeHtml(editingItem.location) : ''}" placeholder="例：1号館 201教室 / オンライン"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
            </div>

            <div>
              <label class="block font-semibold text-[#38322D] mb-1.5">種類（カテゴリー）</label>
              <div class="grid grid-cols-4 gap-2">
                ${['class', 'deadline', 'parttime', 'personal'].map(cat => {
                  const st = CATEGORY_STYLES[cat];
                  const active = state.newCategory === cat;
                  return `
                    <button type="button" data-cat-btn="${cat}" onclick="selectNewCategory('${cat}')" title="${st.label}"
                      class="py-2 px-1 rounded-2xl shadow-sm border border-white/70 flex flex-col items-center justify-center gap-0.5 transition-all ${st.bg} ${st.text} ${
                        active ? 'ring-2 ring-[#231F1C] scale-105 shadow-md' : 'hover:-translate-y-0.5'
                      }">
                      ${ICONS[st.icon]}
                      <span class="text-[10px] font-bold">${st.short}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <label class="block font-semibold text-[#38322D] mb-1">メモ</label>
              <textarea id="new-memo" rows="3" placeholder="持ち物や詳細メモを入力"
                class="w-full p-3.5 rounded-2xl bg-[#EFECE6] shadow-inner text-xs text-[#231F1C] resize-none focus:outline-none focus:ring-2 focus:ring-[#38322D]">${editingItem && editingItem.memo ? escapeHtml(editingItem.memo) : ''}</textarea>
            </div>

            <div class="pt-1 flex justify-end">
              <button type="submit" title="保存"
                class="px-5 h-11 rounded-full m3-fab-dark hover:scale-105 text-white font-semibold flex items-center gap-1.5 transition">
                ${ICONS.check}
                <span>保存</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (state.modal === 'course' && state.activeCourseSlot) {
    const course = state.courses.find(c => c.dayOfWeek === state.activeCourseSlot.dayOfWeek && c.period === state.activeCourseSlot.period);
    const dayLabel = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][state.activeCourseSlot.dayOfWeek] || 'Day';
    const rate = course ? calcAttendanceRate(course) : null;

    const updatedStatKey = consumeUpdatedStatKey();
    const updatedStatDir = consumeUpdatedStatDir();
    const shookStatKey = consumeShookStatKey();
    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop">
          <div class="flex items-center justify-between pb-4 border-b grid-hairline">
            <h3 class="text-base font-bold text-[#231F1C]">${dayLabel} ${state.activeCourseSlot.period}限</h3>
            <div class="flex items-center gap-2">
              ${course ? `
                <button type="button" onclick="toggleCourseEdit()" title="授業情報を編集" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.edit}</button>
                <button type="button" onclick="deleteCourseSlot('${escapeHtml(course.id)}')" title="このコマを削除" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 text-[#B83B2E] flex items-center justify-center transition">${ICONS.delete}</button>
              ` : ''}
              <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
            </div>
          </div>

          ${state.editingCourseMode || !course ? `
            <form onsubmit="saveCourseSlot(event)" class="mt-4 space-y-3 text-xs">
              <div>
                <label class="block font-semibold text-[#38322D] mb-1">授業名</label>
                <input id="course-name" type="text" required value="${course ? escapeHtml(course.name) : ''}" placeholder="例：経済学入門"
                  class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-sm text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-semibold text-[#38322D] mb-1">教室</label>
                  <input id="course-room" type="text" value="${course ? escapeHtml(course.room) : ''}" placeholder="例：1号館 201"
                    class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none" />
                </div>
                <div>
                  <label class="block font-semibold text-[#38322D] mb-1">単位数</label>
                  <input id="course-credits" type="number" min="1" max="8" value="${course ? course.credits : 2}"
                    class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none" />
                </div>
              </div>
              <div>
                <label class="block font-semibold text-[#38322D] mb-1">担当教員</label>
                <input id="course-instructor" type="text" value="${course ? escapeHtml(course.instructor) : ''}" placeholder="例：山田 教授"
                  class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none" />
              </div>
              <div>
                <label class="block font-semibold text-[#38322D] mb-1">評価基準メモ</label>
                <input id="course-eval" type="text" value="${course ? escapeHtml(course.evaluation) : ''}" placeholder="例：期末試験60% / レポート40%"
                  class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none" />
              </div>
              <div class="pt-1 flex justify-end">
                <button type="submit" title="保存" class="px-5 h-11 rounded-full m3-fab-dark text-white font-semibold flex items-center gap-1.5 transition">
                  ${ICONS.check}
                  <span>保存</span>
                </button>
              </div>
            </form>
          ` : `
            <div class="mt-4 space-y-4">
              <div>
                <div class="flex items-center justify-between gap-2">
                  <div class="text-lg font-bold text-[#231F1C]">${escapeHtml(course.name)}</div>
                  ${rate !== null ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${rate < 75 ? 'bg-[#F9E4E2] text-[#8C2D25]' : 'bg-[#E5EFE8] text-[#244E32]'}">出席率 ${rate}%</span>` : ''}
                </div>
                <div class="text-xs text-[#38322D] mt-1">${escapeHtml(course.instructor)} ・ ${escapeHtml(course.room)} ・ ${course.credits}単位</div>
                <div class="mt-2 text-xs bg-[#EFECE6] px-3.5 py-2.5 rounded-2xl text-[#231F1C] shadow-inner">評価基準: ${escapeHtml(course.evaluation)}</div>
                ${Array.isArray(course.altCourses) && course.altCourses.length > 0 ? `
                  <div class="mt-2 space-y-1">
                    <div class="text-[11px] font-semibold text-[#38322D]">同時間帯の別候補（隔週・複数授業切替）</div>
                    <div class="flex flex-wrap gap-1.5">
                      ${course.altCourses.map((alt, aIdx) => `
                        <button type="button" onclick="switchCourseCandidate('${escapeHtml(course.id)}', ${aIdx})"
                          class="px-2.5 py-1 rounded-full bg-[#EFECE6] hover:bg-[#E5DFD5] text-[11px] font-medium text-[#231F1C] transition">
                          ${escapeHtml(alt.name)} に切替
                        </button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
              <div class="grid grid-cols-3 gap-3">
                ${[
                  { key: 'attended', label: '出席', color: 'text-[#244E32]' },
                  { key: 'absent', label: '欠席', color: 'text-[#B83B2E]' },
                  { key: 'late', label: '遅刻', color: 'text-[#876529]' }
                ].map(cnt => `
                  <div class="p-3.5 rounded-2xl bg-[#EFECE6] shadow-inner flex flex-col items-center">
                    <span class="text-xs font-semibold text-[#38322D]">${cnt.label}</span>
                    <span class="text-xl font-bold my-1 ${cnt.color} ${
                      updatedStatKey === `${course.id}:${cnt.key}`
                        ? (updatedStatDir === 'down' ? 'anim-tick-down' : 'anim-tick-up')
                        : (shookStatKey === `${course.id}:${cnt.key}` ? 'anim-shake' : '')
                    }">${course[cnt.key]}</span>
                    <div class="flex items-center gap-2">
                      <button type="button" onclick="updateCourseStat('${escapeHtml(course.id)}', '${cnt.key}', -1)" title="減らす" class="w-7 h-7 rounded-full pill-thumb flex items-center justify-center">${ICONS.remove}</button>
                      <button type="button" onclick="updateCourseStat('${escapeHtml(course.id)}', '${cnt.key}', 1)" title="増やす" class="w-7 h-7 rounded-full bg-gradient-to-b from-[#F2E6CE] to-[#E2D3B5] shadow-sm flex items-center justify-center">${ICONS.add_sm}</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  } else if (state.modal === 'sync') {
    const linkedAccounts = Object.values(state.accountLinks || {});
    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[86vh]">
          <div class="flex items-center justify-between pb-4 border-b grid-hairline shrink-0">
            <h3 class="text-base font-bold text-[#231F1C]">Googleログイン・APIキー同期</h3>
            <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
          </div>
          <form onsubmit="saveSettings(event)" class="mt-4 space-y-4 text-xs flex-1 overflow-y-auto pr-1">
            <div>
              <label class="block font-semibold text-[#38322D] mb-1.5">Gemini API キー（任意・未入力時は共通キーを自動使用）</label>
              <input id="settings-gemini-key" type="password" value="${escapeHtml(state.geminiApiKey)}" placeholder="共通キー適用中（個別キーで上書きする場合のみ入力）"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
            </div>
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="font-semibold text-[#38322D]">Google OAuth クライアントID</label>
                <span class="text-[11px] font-semibold ${state.driveSyncStatus === 'synced' ? 'text-[#244E32]' : 'text-[#47413B]'}">
                  ${state.driveSyncStatus === 'synced' ? `${state.googleAccountEmail ? escapeHtml(state.googleAccountEmail) + ' ・ ' : ''}同期済 ${escapeHtml(state.driveLastSynced || '')}` : '未接続'}
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <input id="settings-google-cid" type="text" value="${escapeHtml(state.googleClientId)}" oninput="this.value=sanitizeGoogleClientId(this.value)" placeholder="1234567890-xxx.apps.googleusercontent.com"
                  class="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
                <button type="button" onclick="copyClientIdOnly()" title="クライアントIDだけをコピー"
                  class="w-9 h-9 shrink-0 rounded-full pill-thumb text-[#231F1C] hover:scale-105 flex items-center justify-center transition">
                  ${ICONS.content_copy}
                </button>
                <button type="button" onclick="copySetupLink()" title="スマホ等にクライアントIDを引き継ぐURLをコピー"
                  class="w-9 h-9 shrink-0 rounded-full pill-thumb text-[#231F1C] hover:scale-105 flex items-center justify-center transition">
                  ${ICONS.link}
                </button>
                <button type="button" onclick="handleGoogleLoginClick()" title="${state.driveAccessToken ? 'Googleアカウントを切り替え' : 'Googleでログインして自動同期を開始'}"
                  class="w-9 h-9 shrink-0 rounded-full ${state.driveAccessToken ? 'bg-gradient-to-b from-[#E5EFE8] to-[#D1E4D7] text-[#244E32]' : 'bg-gradient-to-b from-[#E5EDF5] to-[#D2E2F2] text-[#224363]'} shadow-sm hover:scale-105 flex items-center justify-center transition">
                  ${state.driveAccessToken ? ICONS.account_circle : ICONS.login}
                </button>
                ${state.driveAccessToken ? `
                  <button type="button" onclick="disconnectGoogleDrive()" title="Googleからログアウト"
                    class="w-9 h-9 shrink-0 rounded-full pill-thumb text-[#8C2D25] hover:scale-105 flex items-center justify-center transition">
                    ${ICONS.logout}
                  </button>
                ` : ''}
              </div>
              <p class="text-[11px] text-[#47413B] mt-1">ログインするとGoogleドライブ経由でGemini APIキー・クライアントIDが同期されます。</p>
            </div>
            ${linkedAccounts.length > 0 ? `
              <div class="pt-2 border-t grid-hairline">
                <div class="font-semibold text-[#38322D] mb-1.5">連結済みGoogleアカウント（ワンタップ同期）</div>
                <div class="space-y-1.5">
                  ${linkedAccounts.map(acc => `
                    <div class="p-2.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] flex items-center justify-between gap-2">
                      <button type="button" onclick="selectLinkedAccount('${escapeHtml(acc.email)}')" class="text-left min-w-0 flex-1">
                        <div class="font-bold text-[#231F1C] truncate">${escapeHtml(acc.email)}</div>
                        <div class="text-[10px] text-[#47413B] truncate">ID: ${escapeHtml(acc.clientId)}</div>
                      </button>
                      <button type="button" onclick="removeLinkedAccount('${escapeHtml(acc.email)}')" title="連結を解除" class="w-7 h-7 rounded-full hover:bg-black/5 flex items-center justify-center text-[#8C2D25] shrink-0">${ICONS.close}</button>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
            <div class="pt-2 flex items-center justify-end gap-2">
              ${state.driveAccessToken ? `
                <button type="button" onclick="syncWithGoogleDrive(false)"
                  class="px-4 h-10 rounded-full pill-thumb text-[#231F1C] font-semibold flex items-center gap-1.5 hover:scale-105 transition">
                  ${ICONS.sync}
                  <span>今すぐ同期</span>
                </button>
              ` : ''}
              <button type="submit" title="保存して同期"
                class="px-4 h-10 rounded-full m3-fab-dark hover:scale-105 text-white font-semibold flex items-center gap-1.5 transition">
                ${ICONS.check}
                <span>保存</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (state.modal === 'settings') {
    const activeTab = state.settingsTab || 'display';
    const passkeySupported = typeof isPasskeySupported === 'function' ? isPasskeySupported() : false;
    const passkeyBadge = state.passkeyLockEnabled
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E5EFE8] text-[#244E32]">有効</span>'
      : state.passkeyCredId
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFECE6] text-[#47413B]">登録済・OFF</span>'
        : passkeySupported
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFECE6] text-[#47413B]">未登録</span>'
          : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F9E4E2] text-[#8C2D25]">非対応環境</span>';

    const settingsTabBodyHtml = activeTab === 'display' ? `
      <div class="space-y-3.5 anim-fade-in">
        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">外観テーマ</div>
          <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
            <button type="button" onclick="setTheme('light', event)"
              class="px-4 h-8 rounded-full text-xs font-semibold transition-all ${state.theme !== 'dark' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              ライト
            </button>
            <button type="button" onclick="setTheme('dark', event)"
              class="px-4 h-8 rounded-full text-xs font-semibold transition-all ${state.theme === 'dark' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              ダーク
            </button>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">Daily Note 用紙スタイル</div>
          <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
            <button type="button" onclick="if(state.paperStyle!=='ruled') togglePaperStyle()"
              class="px-4 h-8 rounded-full text-xs font-semibold transition-all ${state.paperStyle === 'ruled' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              罫線
            </button>
            <button type="button" onclick="if(state.paperStyle!=='dots') togglePaperStyle()"
              class="px-4 h-8 rounded-full text-xs font-semibold transition-all ${state.paperStyle === 'dots' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              ドット方眼
            </button>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">スマホ縦型の初期表示</div>
          <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
            <button type="button" onclick="setMobileDefaultView('agenda')"
              class="px-3.5 h-8 rounded-full text-xs font-semibold transition-all ${(state.mobileDefaultView || 'agenda') === 'agenda' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              スケジュール順
            </button>
            <button type="button" onclick="setMobileDefaultView('calendar')"
              class="px-3.5 h-8 rounded-full text-xs font-semibold transition-all ${state.mobileDefaultView === 'calendar' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
              月間カレンダー
            </button>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">スケジュール順の初期表示期間</div>
          <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
            ${[1, 2, 3].map(m => `
              <button type="button" onclick="setAgendaDefaultMonths(${m})"
                class="px-3.5 h-8 rounded-full text-xs font-semibold transition-all ${(state.agendaDefaultMonths || 2) === m ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
                以降${m}ヶ月
              </button>
            `).join('')}
          </div>
        </div>

        <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
          <div>
            <div class="font-semibold text-[#231F1C]">睡眠予定をホームに表示</div>
            <div class="text-[10px] text-[#47413B]">OFF時は月間・スケジュール順から睡眠を非表示</div>
          </div>
          <button type="button" role="switch" aria-checked="${state.showSleepOnHome ? 'true' : 'false'}" data-checked="${state.showSleepOnHome ? 'true' : 'false'}" onclick="toggleShowSleepOnHome()" class="vellora-toggle" title="睡眠表示ON/OFF">
            <span class="vellora-toggle-thumb"></span>
          </button>
        </div>
      </div>
    ` : activeTab === 'security' ? `
      <div class="space-y-3.5 anim-fade-in">
        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-semibold text-[#231F1C]">パスキーで起動後に本人確認</span>
                ${passkeyBadge}
              </div>
              <div class="text-[10px] text-[#47413B] mt-0.5">指紋・顔認証・端末PINで起動時にロック解除します</div>
            </div>
            <button type="button" role="switch" aria-checked="${state.passkeyLockEnabled ? 'true' : 'false'}" data-checked="${state.passkeyLockEnabled ? 'true' : 'false'}" onclick="togglePasskeyLock()" ${state.passkeyBusy ? 'disabled' : ''} class="vellora-toggle" title="パスキーロックON/OFF">
              <span class="vellora-toggle-thumb"></span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-1 border-t grid-hairline">
            <button type="button" onclick="registerPasskeyLock()" ${state.passkeyBusy ? 'disabled' : ''}
              class="px-3.5 h-8 rounded-full pill-thumb text-[#231F1C] text-[11px] font-semibold hover:scale-105 transition flex items-center gap-1.5">
              ${state.passkeyBusy ? '<span class="vellora-spinner"></span>' : ''}
              <span>${state.passkeyCredId ? 'パスキーを再登録' : 'パスキーを登録'}</span>
            </button>
            ${state.passkeyLockEnabled ? `
              <button type="button" onclick="lockAppNow()"
                class="px-3.5 h-8 rounded-full bg-[#231F1C] text-white text-[11px] font-semibold hover:opacity-90 transition">
                今すぐロック
              </button>
            ` : ''}
            ${state.passkeyCredId ? `
              <button type="button" onclick="removePasskeyLock()"
                class="px-3 h-8 rounded-full bg-[#F9E4E2] text-[#8C2D25] text-[11px] font-semibold hover:opacity-90 transition">
                削除
              </button>
            ` : ''}
          </div>

          ${state.passkeyCredId ? `
            <div class="pt-2 border-t grid-hairline space-y-1.5">
              <div class="text-[11px] font-semibold text-[#38322D]">自動再ロックのタイミング</div>
              <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
                ${[
                  { id: 'startup', label: '起動時のみ' },
                  { id: '1min', label: '1分離脱' },
                  { id: '5min', label: '5分離脱' }
                ].map(opt => `
                  <button type="button" onclick="setPasskeyRelockMode('${opt.id}')"
                    class="px-3 h-7 rounded-full text-[11px] font-semibold transition-all ${(state.passkeyRelockMode || 'startup') === opt.id ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
                    ${opt.label}
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
          <div>
            <div class="font-semibold text-[#231F1C]">予定15分前リマインダー通知</div>
            <div class="text-[10px] text-[#47413B]">開始15分前にOS通知でお知らせ</div>
          </div>
          <button type="button" role="switch" aria-checked="${state.notificationsEnabled ? 'true' : 'false'}" data-checked="${state.notificationsEnabled ? 'true' : 'false'}" onclick="toggleNotifications()" class="vellora-toggle" title="通知ON/OFF切替">
            <span class="vellora-toggle-thumb"></span>
          </button>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F9E4E2]/45 border border-[#E5DFD5] flex items-center justify-between gap-3">
          <div>
            <div class="font-semibold text-[#8C2D25]">共有端末のデータ保護</div>
            <div class="text-[10px] text-[#47413B]">この端末のローカルデータをすべて消去します</div>
          </div>
          <button type="button" onclick="wipeLocalDeviceData()"
            class="px-3 py-2 rounded-2xl bg-[#F9E4E2] hover:bg-[#F3D5D2] text-[#8C2D25] text-[11px] font-semibold shrink-0 transition">
            消去・ログアウト
          </button>
        </div>
      </div>
    ` : activeTab === 'integrations' ? `
      <div class="space-y-3.5 anim-fade-in">
        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2.5">
          <div class="font-semibold text-[#231F1C]">元のカレンダー・ToDo を開く</div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="openExternalApp('gcal', event)"
              class="px-3.5 h-9 rounded-full pill-thumb text-[#2B5B84] text-xs font-semibold flex items-center gap-1.5 hover:scale-105 transition">
              ${ICONS.calendar_month}
              <span>Googleカレンダー</span>
            </button>
            <button type="button" onclick="openExternalApp('gtasks', event)"
              class="px-3.5 h-9 rounded-full pill-thumb text-[#244E32] text-xs font-semibold flex items-center gap-1.5 hover:scale-105 transition">
              ${ICONS.check}
              <span>Google ToDo</span>
            </button>
            <button type="button" onclick="openModal('sync')"
              class="px-3.5 h-9 rounded-full pill-thumb text-[#231F1C] text-xs font-semibold flex items-center gap-1.5 hover:scale-105 transition">
              ${ICONS.sync}
              <span>Google同期設定</span>
            </button>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">自動カテゴリー分類ルール（キーワード指定）</div>
          <div class="flex items-center gap-1.5">
            <input id="rule-keyword-input" type="text" placeholder="例: 睡眠, 塾, 部活"
              class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none" />
            <select id="rule-category-select" class="px-2.5 py-2 rounded-xl bg-[#EFECE6] shadow-inner text-[#231F1C] focus:outline-none">
              <option value="personal">行事・その他</option>
              <option value="class">学校・授業</option>
              <option value="deadline">塾・重要手続</option>
              <option value="parttime">プライベート</option>
            </select>
            <button type="button" onclick="addCustomCategoryRule()" class="px-3 py-2 rounded-xl bg-[#231F1C] text-white font-semibold shrink-0">追加</button>
          </div>
          ${state.customCategoryRules && state.customCategoryRules.length > 0 ? `
            <div class="flex flex-wrap gap-1.5 pt-1">
              ${state.customCategoryRules.map((r, idx) => {
                const rSt = CATEGORY_STYLES[r.category] || CATEGORY_STYLES.personal;
                return `
                  <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${rSt.bg} ${rSt.text}">
                    <span>${escapeHtml(r.keyword)} → ${rSt.label}</span>
                    <button type="button" onclick="removeCustomCategoryRule(${idx})" class="hover:opacity-70 ml-0.5">×</button>
                  </span>
                `;
              }).join('')}
            </div>
          ` : '<div class="text-[11px] text-[#59524A]">カスタムルールは未登録です</div>'}
        </div>
      </div>
    ` : `
      <div class="space-y-3.5 anim-fade-in">
        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">データバックアップ（JSON）</div>
          <div class="flex items-center gap-3">
            <button type="button" onclick="exportBackupJson()" title="バックアップを書き出す"
              class="px-3.5 h-9 rounded-full pill-thumb hover:scale-105 flex items-center gap-1.5 text-[#231F1C] font-semibold transition">
              ${ICONS.download}<span>書き出し</span>
            </button>
            <label title="バックアップを読み込む"
              class="px-3.5 h-9 rounded-full pill-thumb hover:scale-105 flex items-center gap-1.5 text-[#231F1C] font-semibold cursor-pointer transition">
              ${ICONS.upload}<span>読み込み</span>
              <input type="file" accept=".json" onchange="importBackupJson(event)" class="hidden" />
            </label>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="font-semibold text-[#231F1C]">ゴミ箱（直近の削除から復元）</div>
          ${state.trashItems && state.trashItems.length > 0 ? `
            <div class="space-y-1.5 max-h-32 overflow-y-auto pr-0.5">
              ${state.trashItems.slice(0, 8).map(tr => `
                <div class="p-2 rounded-xl bg-white/80 border border-[#E5DFD5] flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-semibold text-[#231F1C] truncate">${escapeHtml(tr.title)}</div>
                    <div class="text-[10px] text-[#47413B]">${escapeHtml(tr.date || '')} ${escapeHtml(tr.startTime || '')}</div>
                  </div>
                  <button type="button" onclick="restoreTrashedItem('${escapeHtml(tr.id)}')" class="px-2.5 py-1 rounded-full bg-[#231F1C] text-white text-[10px] font-semibold shrink-0">復元</button>
                </div>
              `).join('')}
            </div>
          ` : '<div class="text-[11px] text-[#59524A]">ゴミ箱は空です</div>'}
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-1.5 hidden sm:block">
          <div class="font-semibold text-[#231F1C]">キーボードショートカット</div>
          <div class="flex flex-wrap gap-2 text-[11px] text-[#47413B]">
            <span><span class="kbd-hint">Ctrl+K</span> 検索</span>
            <span><span class="kbd-hint">N</span> 新規予定</span>
            <span><span class="kbd-hint">H</span> ホーム</span>
            <span><span class="kbd-hint">W</span> 週間振り返り</span>
            <span><span class="kbd-hint">T</span> 今日へ</span>
            <span><span class="kbd-hint">← / →</span> 月・日移動</span>
            <span><span class="kbd-hint">Esc</span> 閉じる</span>
          </div>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-semibold text-[#231F1C]">バージョン・アップデート</span>
            <span class="text-[11px] font-semibold text-[#47413B]">Vellora v${APP_VERSION}</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="checkGitHubReleaseUpdate(true)"
              class="px-3 py-2 rounded-2xl pill-thumb text-[#231F1C] text-[11px] font-semibold hover:scale-105 transition">
              最新バージョンを確認
            </button>
            ${state.latestRelease ? `
              <a href="${escapeHtml(state.latestRelease.url)}" target="_blank" rel="noopener noreferrer"
                class="px-3 py-2 rounded-2xl bg-[#E5EFE8] text-[#244E32] text-[11px] font-semibold hover:opacity-90 transition">
                v${escapeHtml(state.latestRelease.version)} をGitHubで開く
              </a>
            ` : `
              <a href="https://github.com/${GITHUB_REPO}/releases" target="_blank" rel="noopener noreferrer"
                class="px-3 py-2 rounded-2xl bg-white/80 text-[#38322D] text-[11px] font-semibold hover:opacity-90 transition">
                GitHubリリース一覧
              </a>
            `}
          </div>
        </div>
      </div>
    `;

    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div role="dialog" aria-modal="true" aria-label="設定" class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-5 sm:p-6 m3-fab anim-modal-pop flex flex-col max-h-[88vh]">
          <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0">
            <h3 class="text-base font-bold text-[#231F1C]">設定</h3>
            <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
          </div>
          <div class="mt-3 shrink-0">
            <div class="grid grid-cols-4 gap-1 p-1 rounded-full pill-track" role="tablist" aria-label="設定カテゴリー">
              ${[
                { id: 'display', label: '表示' },
                { id: 'security', label: 'セキュリティ' },
                { id: 'integrations', label: '連携' },
                { id: 'data', label: 'データ' }
              ].map(t => `
                <button type="button" role="tab" aria-selected="${activeTab === t.id}" onclick="setSettingsTab('${t.id}')"
                  class="h-8 rounded-full text-[11px] font-semibold transition-all truncate px-1 ${activeTab === t.id ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'}">
                  ${t.label}
                </button>
              `).join('')}
            </div>
          </div>
          <div class="mt-3.5 text-xs flex-1 overflow-y-auto pr-0.5">
            ${settingsTabBodyHtml}
          </div>
        </div>
      </div>
    `;
  } else if (state.modal === 'search') {
    if (typeof resetCmdkIndex === 'function') resetCmdkIndex();
    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div role="dialog" aria-modal="true" aria-label="コマンド・検索パレット" class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[82vh]">
          <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0">
            <div class="flex items-center gap-2">
              <h3 class="text-base font-bold text-[#231F1C]">コマンド・検索</h3>
              <span class="kbd-hint hidden sm:inline-flex">↑↓ 選択 ・ Enter 実行</span>
            </div>
            <button type="button" onclick="closeModal()" title="閉じる" aria-label="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
          </div>
          <div class="mt-3 shrink-0 space-y-2">
            <input id="vellora-search-input" type="text" value="${escapeHtml(state.searchQuery || '')}" oninput="setSearchQuery(this.value)" onkeydown="handleCmdkKeydown(event)" placeholder="コマンド・予定・ノートを検索..." aria-label="コマンド・予定・ノートを検索"
              class="w-full px-4 py-2.5 rounded-2xl bg-[#EFECE6] shadow-inner text-sm text-[#231F1C] focus:outline-none focus:ring-2 focus:ring-[#38322D]" />
            <div class="flex items-center gap-1 overflow-x-auto hide-scrollbar pill-track p-0.5 rounded-full">
              ${[
                { id: 'all', label: 'すべて' },
                { id: 'class', label: '学校' },
                { id: 'deadline', label: '重要' },
                { id: 'parttime', label: '私用' },
                { id: 'personal', label: 'その他' },
                { id: 'note', label: 'ノート' }
              ].map(c => `
                <button type="button" data-search-cat="${c.id}" onclick="setSearchCategoryFilter('${c.id}')"
                  class="px-2.5 h-6 rounded-full text-[10px] font-semibold shrink-0 transition-all ${
                    (state.searchCategoryFilter || 'all') === c.id ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
                  }">${c.label}</button>
              `).join('')}
            </div>
          </div>
          <div id="search-results-container" class="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
            ${renderSearchResultsHtml()}
          </div>
        </div>
      </div>
    `;
  } else if (state.modal === 'weekly') {
    const wk = typeof getWeeklyReviewStats === 'function' ? getWeeklyReviewStats() : { days: [], totalEvents: 0, notedDays: 0, completedCount: 0, attendanceRate: null, maxEvents: 1 };
    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div role="dialog" aria-modal="true" aria-label="今週の振り返り" class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[84vh]">
          <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0">
            <div>
              <h3 class="text-base font-bold text-[#231F1C]">今週の振り返り</h3>
              <div class="text-[11px] text-[#47413B]">直近7日間のアクティビティサマリー</div>
            </div>
            <button type="button" onclick="closeModal()" title="閉じる" aria-label="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
          </div>
          <div class="mt-4 space-y-4 overflow-y-auto pr-0.5">
            <div class="grid grid-cols-2 gap-2.5">
              <div class="p-3 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
                <div class="text-[10px] font-semibold text-[#59524A]">7日間の予定</div>
                <div class="text-xl font-bold text-[#231F1C] mt-0.5">${wk.totalEvents}<span class="text-xs font-medium ml-0.5">件</span></div>
              </div>
              <div class="p-3 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
                <div class="text-[10px] font-semibold text-[#59524A]">ノート記録日数</div>
                <div class="text-xl font-bold text-[#244E32] mt-0.5">${wk.notedDays}<span class="text-xs font-medium ml-0.5">/ 7日</span></div>
              </div>
              <div class="p-3 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
                <div class="text-[10px] font-semibold text-[#59524A]">完了した重要タスク</div>
                <div class="text-xl font-bold text-[#224363] mt-0.5">${wk.completedCount}<span class="text-xs font-medium ml-0.5">件</span></div>
              </div>
              <div class="p-3 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
                <div class="text-[10px] font-semibold text-[#59524A]">大学 総合出席率</div>
                <div class="text-xl font-bold ${wk.attendanceRate !== null && wk.attendanceRate < 75 ? 'text-[#B83B2E]' : 'text-[#244E32]'} mt-0.5">${wk.attendanceRate !== null ? wk.attendanceRate + '%' : '-'}</div>
              </div>
            </div>
            <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5]">
              <div class="flex items-center justify-between mb-2.5">
                <span class="text-[11px] font-bold text-[#38322D]">日別の予定数 &amp; ノート</span>
                <span class="text-[10px] text-[#59524A] flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-[#366B47] inline-block"></span>ノート記入あり</span>
              </div>
              <div class="grid grid-cols-7 gap-1.5 items-end h-24 pt-2">
                ${wk.days.map(d => {
                  const pct = Math.max(10, Math.round((d.count / wk.maxEvents) * 100));
                  return `
                    <button type="button" onclick="closeModal(true); selectDate('${escapeHtml(d.dateStr)}');" title="${escapeHtml(d.dateStr)}: ${d.count}件"
                      class="flex flex-col items-center justify-end h-full gap-1 group">
                      <span class="text-[9px] font-semibold text-[#59524A]">${d.count > 0 ? d.count : ''}</span>
                      <div class="w-full max-w-[22px] rounded-t-lg transition-all ${d.isToday ? 'bg-[#366B47]' : 'bg-[#8A7C66]/55 group-hover:bg-[#8A7C66]'}" style="height:${d.count > 0 ? pct : 6}%"></div>
                      <span class="text-[10px] font-bold ${d.isToday ? 'text-[#231F1C]' : 'text-[#59524A]'}">${escapeHtml(d.label)}</span>
                      <span class="w-1.5 h-1.5 rounded-full ${d.hasNote ? 'bg-[#366B47]' : 'bg-transparent'}"></span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
            <div class="flex justify-end">
              <button type="button" onclick="closeModal(true); state.mobileDailyTab='note'; selectDate(getTodayStr());"
                class="px-4 h-9 rounded-full m3-fab-dark text-white text-xs font-semibold flex items-center gap-1.5 hover:scale-105 transition">
                ${ICONS.subject}
                <span>今日のDaily Noteを書く</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (state.modal === 'timetable_audit') {
    const info = state.timetableDebugInfo || { included: [], skipped: [], rangeStart: '', rangeEnd: '' };
    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div class="vellora-modal-card w-full max-w-lg soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[82vh]">
          <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0">
            <div>
              <h3 class="text-base font-bold text-[#231F1C]">授業の自動反映・未反映確認</h3>
              <div class="text-[11px] text-[#47413B]">対象期間: ${escapeHtml(info.rangeStart || '-')} 〜 ${escapeHtml(info.rangeEnd || '-')}（月〜土）</div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" onclick="reanalyzeTimetable()" title="直近3週間を再分析" class="px-3 h-8 rounded-full pill-thumb text-xs font-semibold text-[#231F1C] flex items-center gap-1">${ICONS.sync}<span>再分析</span></button>
              <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb flex items-center justify-center">${ICONS.close}</button>
            </div>
          </div>
          <div class="mt-3 flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
            <div>
              <div class="font-bold text-[#244E32] mb-1.5">時間割に反映済み（${info.included.length}件）</div>
              <div class="space-y-1.5">
                ${info.included.length > 0 ? info.included.map(inc => `
                  <div class="p-2.5 rounded-2xl bg-[#E5EFE8]/70 border border-[#C6DFCD] flex items-center justify-between gap-2">
                    <div>
                      <span class="font-bold text-[#244E32]">${escapeHtml(inc.dayLabel)}</span>
                      <span class="ml-1.5 font-semibold text-[#231F1C]">${escapeHtml(inc.name)}</span>
                    </div>
                    <span class="text-[11px] text-[#244E32] shrink-0">${escapeHtml(inc.time || '')}（${inc.count}回）</span>
                  </div>
                `).join('') : '<div class="text-[#59524A] py-2">自動反映された授業はありません</div>'}
              </div>
            </div>
            <div>
              <div class="font-bold text-[#8C2D25] mb-1.5">未反映・除外された予定（${info.skipped.length}件）</div>
              <div class="space-y-1.5">
                ${info.skipped.length > 0 ? info.skipped.map(sk => `
                  <div class="p-2.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-bold text-[#231F1C] truncate">${escapeHtml(sk.item.title)}</div>
                      <div class="text-[11px] text-[#47413B]">${escapeHtml(sk.item.date)} ${escapeHtml(sk.item.startTime || '')} ・ ${escapeHtml(sk.reason)}</div>
                    </div>
                    <button type="button" onclick="addSkippedToTimetable('${escapeHtml(sk.item.id)}')" class="px-2.5 py-1 rounded-full bg-[#231F1C] text-white text-[11px] font-semibold shrink-0 hover:opacity-90">追加</button>
                  </div>
                `).join('') : '<div class="text-[#59524A] py-2">未反映の授業予定はありません</div>'}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (state.modal === 'detail' && state.detailItemId) {
    const it = state.items.find(x => x.id === state.detailItemId);
    if (it) {
      const st = CATEGORY_STYLES[it.category] || CATEGORY_STYLES.personal;
      const formattedMemo = formatMemoText(it.memo);
      const isBday = typeof isBirthdayItem === 'function' && isBirthdayItem(it);
      modalHtml = `
        <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
          <div class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[84vh] ${isBday ? 'birthday-card' : ''}">
            <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0 gap-2">
              ${isBday ? `
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold birthday-badge">
                  <span>🎂</span><span>Special Day ・ 誕生日</span>
                </span>
              ` : `
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${st.bg} ${st.text}">
                  ${st.label}
                </span>
              `}
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="openEditItemModal('${escapeHtml(it.id)}')" title="編集" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center text-[#231F1C] transition">${ICONS.edit}</button>
                <button type="button" onclick="deleteItem('${escapeHtml(it.id)}'); closeModal(true);" title="削除" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center text-[#B83B2E] transition">${ICONS.delete}</button>
                <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
              </div>
            </div>
            <div class="mt-4 flex-1 overflow-y-auto space-y-4 pr-1">
              ${isBday ? `
                <div class="p-3 rounded-2xl birthday-chip flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="text-lg leading-none birthday-cake-icon">🎂</span>
                    <div>
                      <div class="text-xs font-bold">お誕生日おめでとうございます！</div>
                      <div class="text-[10px] opacity-80">特別な1日の予定</div>
                    </div>
                  </div>
                  <button type="button" onclick="triggerConfettiBurst()" class="px-2.5 py-1 rounded-full bg-white/80 text-[#8E2543] text-[10px] font-bold shadow-xs hover:scale-105 transition">🎉 お祝い</button>
                </div>
              ` : ''}
              <div>
                <h3 class="text-lg font-bold text-[#231F1C] leading-snug">${escapeHtml(it.title)}</h3>
                <div class="text-xs font-medium text-[#38322D] mt-1.5">
                  ${escapeHtml(it.date.replace(/-/g, '.'))}（${getDayName(it.date).split('・')[1] || ''}） ${it.startTime ? `${escapeHtml(it.startTime)}${it.endTime ? ' - ' + escapeHtml(it.endTime) : ''}` : '終日'}
                </div>
                ${it.location ? `
                  <button type="button" onclick="openLocationInMaps('${escapeHtml(it.location).replace(/'/g, '&#39;')}', event)" title="Googleマップで開く"
                    class="text-xs text-[#2B5B84] hover:underline mt-1.5 flex items-center gap-1 text-left font-medium">
                    ${ICONS.place}<span>${escapeHtml(it.location)}</span>
                    <span class="text-[10px] opacity-75 ml-0.5">（マップ）</span>
                  </button>
                ` : ''}
                <div class="mt-2 flex flex-wrap items-center gap-1.5">
                  <button type="button" onclick="openExternalApp('gcal', event)" class="px-2.5 py-1 rounded-full bg-[#EFECE6] hover:bg-[#E5DFD5] text-[10px] font-semibold text-[#2B5B84] inline-flex items-center gap-1 transition">
                    ${ICONS.open_in_new}<span>Googleカレンダー</span>
                  </button>
                  <button type="button" onclick="openExternalApp('gtasks', event)" class="px-2.5 py-1 rounded-full bg-[#EFECE6] hover:bg-[#E5DFD5] text-[10px] font-semibold text-[#244E32] inline-flex items-center gap-1 transition">
                    ${ICONS.open_in_new}<span>Google ToDo</span>
                  </button>
                </div>
              </div>
              <div>
                <div class="text-[11px] font-semibold text-[#38322D] mb-1.5">カテゴリーを変更（同じ予定名にも自動適用）</div>
                <div class="grid grid-cols-2 gap-1.5">
                  ${['class', 'deadline', 'parttime', 'personal'].map(cat => {
                    const cSt = CATEGORY_STYLES[cat];
                    const active = it.category === cat;
                    return `
                      <button type="button" onclick="changeItemCategory('${escapeHtml(it.id)}', '${cat}')"
                        class="px-3 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5 transition border ${
                          active ? `${cSt.bg} ${cSt.text} border-[#231F1C] shadow-sm` : 'bg-[#F4EFE7] text-[#38322D] border-[#E5DFD5] hover:bg-[#EAE3D8]'
                        }">
                        <span class="w-2 h-2 rounded-full shrink-0 ${cSt.dot}"></span>
                        <span class="truncate">${cSt.label}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
              <div>
                <div class="text-[11px] font-semibold text-[#38322D] mb-1.5">詳細・メモ</div>
                <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] text-xs text-[#231F1C] leading-relaxed whitespace-pre-wrap break-words">
                  ${formattedMemo ? escapeHtml(formattedMemo) : '<span class="text-[#59524A]">詳細はありません</span>'}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }
  } else if (state.modal === 'school_day' && state.schoolDayModalDate) {
    const dDate = state.schoolDayModalDate;
    const schoolItems = state.items
      .filter(it => it.date === dDate && it.category === 'class')
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

    modalHtml = `
      <div onclick="if(event.target===this) closeModal()" class="vellora-modal-backdrop fixed inset-0 z-50 bg-[#231F1C]/35 backdrop-blur-xs flex items-center justify-center p-4 anim-backdrop-in">
        <div class="vellora-modal-card w-full max-w-md soft-card-3d rounded-[32px] p-6 m3-fab anim-modal-pop flex flex-col max-h-[82vh]">
          <div class="flex items-center justify-between pb-3 border-b grid-hairline shrink-0">
            <div>
              <h3 class="text-base font-bold text-[#231F1C]">学校の予定（${schoolItems.length}件）</h3>
              <div class="text-xs text-[#47413B]">${escapeHtml(dDate.replace(/-/g, '.'))}（${getDayName(dDate).split('・')[1] || ''}）</div>
            </div>
            <button type="button" onclick="closeModal()" title="閉じる" class="w-9 h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition">${ICONS.close}</button>
          </div>
          <div class="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
            ${schoolItems.length > 0 ? schoolItems.map(it => {
              const formattedMemo = formatMemoText(it.memo);
              const transitCls = (it.isTransit || /登校|下校|移動/.test(it.title)) ? 'opacity-65' : '';
              return `
                <div onclick="openItemDetail('${escapeHtml(it.id)}')" class="p-3 rounded-2xl bg-[#F4EFE7] hover:bg-[#ECE5DA] border border-[#E5DFD5] transition cursor-pointer flex items-start gap-3 ${transitCls}">
                  <div class="w-12 shrink-0 text-right">
                    <div class="text-xs font-bold text-[#231F1C]">${escapeHtml(it.startTime) || '終日'}</div>
                    ${it.endTime ? `<div class="text-[11px] text-[#47413B]">${escapeHtml(it.endTime)}</div>` : ''}
                  </div>
                  <div class="w-1 self-stretch rounded-full bg-[#C94035]"></div>
                  <div class="flex-1 min-w-0">
                    <div class="text-xs font-bold text-[#231F1C] leading-snug">${escapeHtml(it.title)}</div>
                    ${formattedMemo ? `<div class="text-[11px] text-[#38322D] mt-1 whitespace-pre-wrap line-clamp-2 break-words">${escapeHtml(formattedMemo)}</div>` : ''}
                  </div>
                </div>
              `;
            }).join('') : '<div class="text-xs text-[#59524A] py-8 text-center">この日の学校の予定はありません</div>'}
          </div>
        </div>
      </div>
    `;
  }

  return modalHtml;
}