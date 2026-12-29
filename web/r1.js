/**
 * r1.js — Calendar Views (Monthly PC/Mobile, Agenda, Daily Schedule & Daily Note)
 */

function renderScheduleCardHtml(it) {
  const st = CATEGORY_STYLES[it.category] || CATEGORY_STYLES.personal;
  const formattedMemo = formatMemoText(it.memo);
  const isBday = typeof isBirthdayItem === 'function' && isBirthdayItem(it);
  let liveBadge = '';
  let liveRing = '';
  let pastCls = '';

  if (it.date === getTodayStr() && it.startTime && !it.isTransit) {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const sMins = timeToMinutes(it.startTime);
    const eMins = it.endTime ? timeToMinutes(it.endTime) : sMins + 60;
    if (nowMins >= sMins && nowMins < eMins) {
      liveBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#366B47] text-white"><span class="w-1.5 h-1.5 rounded-full bg-white anim-pulse-dot"></span>進行中</span>`;
      liveRing = 'magic-border-beam anim-live-glow';
    } else if (sMins > nowMins && sMins - nowMins <= 60) {
      liveBadge = `<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F2E6CE] text-[#231F1C]">まもなく</span>`;
    } else if (nowMins >= eMins) {
      pastCls = 'is-past-event';
    }
  }

  const escId = escapeHtml(it.id);
  const allDayCls = !it.startTime ? 'allday-event-card' : '';
  return `
    <div class="swipe-row" ontouchstart="onCardTouchStart(event, '${escId}')" ontouchmove="onCardTouchMove(event)" ontouchend="onCardTouchEnd(event)" oncontextmenu="openCardContextMenu('${escId}', event.clientX, event.clientY, event)">
      <div class="swipe-row-actions">
        <button type="button" onclick="event.stopPropagation(); closeAllSwipeRows(); openEditItemModal('${escId}')" title="編集"
          class="w-10 h-10 rounded-full pill-thumb text-[#231F1C] flex items-center justify-center shadow-sm">
          ${ICONS.edit}
        </button>
        <button type="button" onclick="event.stopPropagation(); closeAllSwipeRows(); deleteItem('${escId}')" title="削除"
          class="w-10 h-10 rounded-full bg-[#C94035] text-white flex items-center justify-center shadow-sm">
          ${ICONS.delete}
        </button>
      </div>
      <div onclick="handleScheduleCardClick('${escId}')" class="swipe-row-content group relative rounded-[20px] p-3 sm:p-4 transition-all soft-card-3d hover:-translate-y-0.5 flex items-start gap-3 sm:gap-4 cursor-pointer ${liveRing} ${pastCls} ${allDayCls} ${isBday ? 'birthday-card' : ''}">
        <div class="w-12 sm:w-16 shrink-0 pt-0.5 text-right">
          ${isBday && !it.startTime
            ? `<div class="text-base leading-none birthday-cake-icon">🎂</div><div class="text-[10px] font-bold text-[#9E2A4B] mt-0.5">終日</div>`
            : `<div class="text-xs sm:text-sm font-bold text-[#231F1C]">${escapeHtml(it.startTime) || '終日'}</div>${it.endTime ? `<div class="text-[11px] sm:text-xs text-[#47413B] mt-0.5">${escapeHtml(it.endTime)}</div>` : ''}`
          }
        </div>
        <div class="w-1.5 self-stretch rounded-full ${isBday ? 'bg-gradient-to-b from-[#E85D75] via-[#EFA055] to-[#D4A853]' : st.dot}"></div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${isBday ? `
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold birthday-badge">
                  <span>🎂</span><span>誕生日</span>
                </span>
              ` : `
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-sm ${st.bg} ${st.text}">
                  ${st.label}
                </span>
              `}
              ${liveBadge}
              ${(it.hasPrepAlert || (it.memo && /小テスト|提出|締切|※要予習/.test(it.memo))) ? `
                <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F9E4E2] text-[#8C2D25]">要予習・提出</span>
              ` : ''}
            </div>
            <div class="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0">
              <button type="button" onclick="event.stopPropagation(); openEditItemModal('${escId}')" title="編集"
                class="w-7 h-7 rounded-full hover:bg-black/5 flex items-center justify-center text-[#38322D] transition">
                ${ICONS.edit}
              </button>
              <button type="button" onclick="event.stopPropagation(); deleteItem('${escId}')" title="削除"
                class="w-7 h-7 rounded-full hover:bg-black/5 flex items-center justify-center text-[#8C2D25] transition">
                ${ICONS.delete}
              </button>
            </div>
          </div>
          <div class="text-sm sm:text-base font-bold text-[#231F1C] mt-1 leading-snug">${escapeHtml(it.title)}</div>
          ${it.location ? `
            <button type="button" onclick="openLocationInMaps('${escapeHtml(it.location).replace(/'/g, '&#39;')}', event)" title="Googleマップで開く"
              class="mt-1 text-xs text-[#2B5B84] hover:underline flex items-center gap-1 break-words text-left">
              <span class="shrink-0 opacity-85">${ICONS.place}</span>
              <span>${escapeHtml(it.location)}</span>
            </button>
          ` : ''}
          ${formattedMemo && formattedMemo !== (it.location || '').trim() ? `
            <p class="mt-1.5 text-xs text-[#2B2622] leading-relaxed bg-[#F4EFE7] px-3 py-2 rounded-2xl border border-[#E5DFD5] whitespace-pre-wrap break-words">${escapeHtml(formattedMemo)}</p>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderSchoolGroupCardHtml(classItems, targetDate) {
  const st = CATEGORY_STYLES.class;
  const sorted = [...classItems].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const firstStart = sorted.find(it => it.startTime)?.startTime || '';
  const lastEnd = [...sorted].reverse().find(it => it.endTime || it.startTime);
  const endStr = lastEnd ? (lastEnd.endTime || lastEnd.startTime || '') : '';
  const hasAlert = sorted.some(it => it.hasPrepAlert || (it.memo && /小テスト|提出|締切|※要予習/.test(it.memo)));
  const isExpanded = (state.expandedSchoolDays && targetDate in state.expandedSchoolDays)
    ? Boolean(state.expandedSchoolDays[targetDate])
    : !isPortraitLayout();
  const nonTransit = sorted.filter(it => !it.isTransit && !/登校|下校|移動/.test(it.title || ''));
  const displayCourses = nonTransit.length > 0 ? nonTransit : sorted;

  return `
    <div class="space-y-1.5">
      <div onclick="toggleSchoolDayExpand('${escapeHtml(targetDate)}')" class="group relative rounded-[20px] p-3 sm:p-4 transition-all soft-card-3d hover:-translate-y-0.5 flex items-start gap-3 sm:gap-4 cursor-pointer">
        <div class="w-12 sm:w-16 shrink-0 pt-0.5 text-right">
          <div class="text-xs sm:text-sm font-bold text-[#231F1C]">${escapeHtml(firstStart) || '学校'}</div>
          ${endStr ? `<div class="text-[11px] sm:text-xs text-[#47413B] mt-0.5">${escapeHtml(endStr)}</div>` : ''}
        </div>
        <div class="w-1.5 self-stretch rounded-full ${st.dot}"></div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-sm ${st.bg} ${st.text}">
                ${st.label}
              </span>
              ${hasAlert ? `<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F9E4E2] text-[#8C2D25]">要予習・提出</span>` : ''}
            </div>
            <span class="text-[11px] font-semibold text-[#8C2D25] shrink-0">${isExpanded ? '折りたたむ' : '広げて詳細を見る'}</span>
          </div>
          <div class="text-sm sm:text-base font-bold text-[#231F1C] mt-1 leading-snug">学校（${sorted.length}件）</div>
          <div class="mt-1.5 flex flex-wrap gap-1">
            ${displayCourses.map(it => {
              const meta = getCourseMetaText(it);
              return `
                <span class="inline-flex flex-wrap items-center gap-x-1 px-2 py-0.5 rounded-lg bg-[#F9E4E2]/70 text-[#8C2D25] text-[11px] font-medium leading-snug break-words">
                  ${it.startTime ? `<span class="font-bold opacity-80">${escapeHtml(it.startTime)}</span>` : ''}
                  <span class="font-semibold">${escapeHtml(cleanCourseTitle(it.title))}</span>
                  ${meta ? `<span class="text-[10px] opacity-80">(${escapeHtml(meta)})</span>` : ''}
                </span>
              `;
            }).join('')}
          </div>
        </div>
      </div>
      ${isExpanded ? `
        <div class="pl-3 sm:pl-5 space-y-1.5 border-l-2 border-[#C94035]/35 ml-2 anim-expand-in">
          ${sorted.map(it => renderScheduleCardHtml(it)).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function getSchoolTimeBounds(classItems) {
  const sorted = [...classItems].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const nonTransit = sorted.filter(it => !it.isTransit && !/登校|下校|移動/.test(it.title || ''));
  const basis = nonTransit.length > 0 ? nonTransit : sorted;
  const starts = basis.map(it => timeToMinutes(it.startTime)).filter(m => m < 9999);
  const ends = basis.map(it => timeToMinutes(it.endTime || it.startTime)).filter(m => m < 9999);
  if (starts.length === 0) {
    const fbStarts = sorted.map(it => timeToMinutes(it.startTime)).filter(m => m < 9999);
    const fbEnds = sorted.map(it => timeToMinutes(it.endTime || it.startTime)).filter(m => m < 9999);
    return {
      startMins: fbStarts.length > 0 ? Math.min(...fbStarts) : 9999,
      endMins: fbEnds.length > 0 ? Math.max(...fbEnds) : 9999
    };
  }
  return {
    startMins: Math.min(...starts),
    endMins: ends.length > 0 ? Math.max(...ends) : Math.min(...starts)
  };
}

function buildOrderedDayDisplayItems(dayItems, dateStr, isMobileCell = false) {
  const classItems = dayItems.filter(it => it.category === 'class');
  const otherItems = dayItems.filter(it => it.category !== 'class');
  const allDayOthers = otherItems.filter(it => !it.startTime);
  const timedOthers = otherItems
    .filter(it => Boolean(it.startTime))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  if (classItems.length === 0) {
    return [...allDayOthers, ...timedOthers];
  }

  const sortedClasses = [...classItems].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const actualClasses = sortedClasses.filter(it => !it.isTransit && !/登校|下校|移動/.test(it.title || ''));
  const subItemsForCell = actualClasses.length > 0 ? actualClasses : sortedClasses;
  const bounds = getSchoolTimeBounds(sortedClasses);
  const firstStart = sortedClasses.find(it => it.startTime)?.startTime || '';
  const lastEndObj = [...sortedClasses].reverse().find(it => it.endTime || it.startTime);
  const lastEnd = lastEndObj ? (lastEndObj.endTime || lastEndObj.startTime || '') : '';
  const beforeSchool = timedOthers.filter(it => timeToMinutes(it.startTime) < bounds.startMins);
  const afterSchool = timedOthers.filter(it => timeToMinutes(it.startTime) >= bounds.startMins);

  const schoolChip = {
    id: 'school-group-' + dateStr,
    title: isMobileCell
      ? (subItemsForCell.length === 1 ? cleanCourseTitle(subItemsForCell[0].title) : `学校(${subItemsForCell.length})`)
      : (actualClasses.length > 0
        ? (actualClasses.length === 1 ? cleanCourseTitle(actualClasses[0].title) : `授業（${actualClasses.length}件）`)
        : (sortedClasses.length === 1 ? sortedClasses[0].title : `学校（${sortedClasses.length}件）`)),
    startTime: isMobileCell ? '' : firstStart,
    endTime: isMobileCell ? '' : lastEnd,
    category: 'class',
    isSchoolGroup: true,
    schoolSubItems: isMobileCell ? sortedClasses : subItemsForCell,
    hasPrepAlert: sortedClasses.some(it => it.hasPrepAlert || (it.memo && /小テスト|提出|締切|※要予習/.test(it.memo)))
  };

  return [...allDayOthers, ...beforeSchool, schoolChip, ...afterSchool];
}

function formatGapDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}時間${m}分`;
  if (h > 0) return `${h}時間`;
  return `${m}分`;
}

function renderGroupedScheduleListHtml(dayItems, targetDate, animateCards = false, revealHiddenOnly = false, showTimeline = false, flipCards = false, markNowAnchor = false) {
  const isHiddenOnHome = (it) => /睡眠/.test(it.title || '') || (state.categoryFilter !== 'all' && it.category !== state.categoryFilter);
  const classItems = dayItems.filter(it => it.category === 'class');
  const otherItems = dayItems.filter(it => it.category !== 'class');
  const bounds = classItems.length > 0 ? getSchoolTimeBounds(classItems) : { startMins: 9999, endMins: 9999 };

  const entries = otherItems.map(it => {
    const m = timeToMinutes(it.startTime);
    const eM = it.endTime ? timeToMinutes(it.endTime) : (it.startTime ? m + 60 : -1);
    return {
      sortMins: !it.startTime ? -1 : (m < bounds.startMins ? m : Math.max(bounds.startMins + 0.5, m)),
      startMins: it.startTime ? m : -1,
      endMins: it.startTime ? eM : -1,
      isSleep: /睡眠/.test(it.title || ''),
      html: renderScheduleCardHtml(it),
      wasHidden: isHiddenOnHome(it)
    };
  });

  if (classItems.length > 0) {
    entries.push({
      sortMins: bounds.startMins,
      startMins: bounds.startMins < 9999 ? bounds.startMins : -1,
      endMins: bounds.endMins < 9999 ? bounds.endMins : -1,
      isSleep: false,
      html: renderSchoolGroupCardHtml(classItems, targetDate),
      wasHidden: state.categoryFilter !== 'all' && state.categoryFilter !== 'class'
    });
  }

  entries.sort((a, b) => a.sortMins - b.sortMins);
  const isTodayTimeline = showTimeline && targetDate === getTodayStr();
  const now = isTodayTimeline ? new Date() : null;
  const nowMins = now ? (now.getHours() * 60 + now.getMinutes()) : -1;
  const nowLabel = now ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : '';
  let anchorPlaced = false;
  const hasLiveEntry = markNowAnchor && isTodayTimeline && entries.some(e => e.startMins >= 0 && nowMins >= e.startMins && nowMins < e.endMins);
  const makeNowLineHtml = () => {
    const anchorAttr = (markNowAnchor && !hasLiveEntry && !anchorPlaced) ? ' data-agenda-now-anchor="1"' : '';
    if (anchorAttr) anchorPlaced = true;
    return `<div class="vellora-now-line"${anchorAttr} aria-label="現在時刻 ${nowLabel}"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#366B47] text-white text-[10px] font-bold shrink-0"><span class="w-1.5 h-1.5 rounded-full bg-white anim-pulse-dot"></span>Now ${nowLabel}</span><span class="vellora-now-line-bar"></span></div>`;
  };
  let nowInserted = false;
  let prevTimedEnd = -1;
  const out = [];

  entries.forEach((e, idx) => {
    if (showTimeline && !e.isSleep && e.startMins >= 0 && prevTimedEnd >= 0) {
      const gap = e.startMins - prevTimedEnd;
      if (gap >= 60) {
        if (isTodayTimeline && !nowInserted && nowMins >= prevTimedEnd && nowMins < e.startMins) {
          out.push(makeNowLineHtml());
          nowInserted = true;
        }
        out.push(`<div class="vellora-free-gap"><span class="vellora-free-gap-line"></span><span class="text-[10px] font-semibold text-[#6E665E] shrink-0">空き時間 ${formatGapDuration(gap)}</span><span class="vellora-free-gap-line"></span></div>`);
      }
    }
    if (isTodayTimeline && !nowInserted && e.startMins >= 0 && nowMins < e.startMins) {
      out.push(makeNowLineHtml());
      nowInserted = true;
    }
    const isLiveNow = markNowAnchor && isTodayTimeline && !anchorPlaced && e.startMins >= 0 && nowMins >= e.startMins && nowMins < e.endMins;
    const anchorAttr = isLiveNow ? ' data-agenda-now-anchor="1"' : '';
    if (isLiveNow) anchorPlaced = true;

    if (flipCards) {
      const delay = Math.min(idx * 55, 385);
      out.push(`<div class="anim-card-flip-in" style="animation-delay:${delay}ms"${anchorAttr}>${e.html}</div>`);
    } else if (animateCards) {
      const delay = Math.min(idx * 34, 204);
      out.push(`<div class="anim-card-in" style="animation-delay:${delay}ms"${anchorAttr}>${e.html}</div>`);
    } else {
      out.push(`<div${anchorAttr}>${e.html}</div>`);
    }
    if (!e.isSleep && e.endMins >= 0) {
      prevTimedEnd = Math.max(prevTimedEnd, e.endMins);
    }
  });

  if (isTodayTimeline && !nowInserted && entries.some(e => e.startMins >= 0)) {
    out.push(makeNowLineHtml());
  }
  return out.join('');
}

function renderSmartStatusStripHtml() {
  const { nextEvent, nextDiffText, nextDeadline, deadlineBadge } = getNextStatusSummary();
  if (!nextEvent && !nextDeadline) return '';

  return `
    <div class="flex items-center gap-2 min-w-0 overflow-x-auto hide-scrollbar">
      ${nextEvent ? `
        <button type="button" onclick="openItemDetail('${escapeHtml(nextEvent.id)}')" title="今日の次の予定"
          class="status-pill px-3 h-7 rounded-full flex items-center gap-1.5 text-[11px] font-medium text-[#231F1C] shrink-0 transition">
          <span class="w-1.5 h-1.5 rounded-full bg-[#366B47] shrink-0"></span>
          <span class="font-bold text-[#244E32] shrink-0">${escapeHtml(nextDiffText)}</span>
          <span class="truncate max-w-[160px]">${escapeHtml(nextEvent.title)}</span>
          <span class="text-[#59524A] shrink-0">${escapeHtml(nextEvent.startTime)}</span>
        </button>
      ` : ''}
      ${nextDeadline ? `
        <button type="button" onclick="openItemDetail('${escapeHtml(nextDeadline.id)}')" title="直近の締切・重要予定"
          class="status-pill px-3 h-7 rounded-full flex items-center gap-1.5 text-[11px] font-medium text-[#231F1C] shrink-0 transition">
          <span class="w-1.5 h-1.5 rounded-full bg-[#2B5B84] shrink-0"></span>
          <span class="font-bold text-[#224363] shrink-0">${escapeHtml(deadlineBadge)}</span>
          <span class="truncate max-w-[160px]">${escapeHtml(nextDeadline.title)}</span>
        </button>
      ` : ''}
    </div>
  `;
}

function renderCalendarBody(isPortrait) {
  TODAY_STR = getTodayStr();
  let sheetBodyHtml = '';
  const rawSheetAnim = consumeSheetAnim();
  const sheetAnimClass = rawSheetAnim === 'none' ? '' : rawSheetAnim;
  const shouldAnimateCards = consumeAnimateCards();
  const shouldFlipCards = typeof consumeFlipCards === 'function' ? consumeFlipCards() : false;
  const revealHiddenOnPullUp = consumeRevealHiddenOnPullUp();
  const todayPulse = consumeTodayHighlight();
  const filterFn = (it) => (state.categoryFilter === 'all' || it.category === state.categoryFilter) && (state.showSleepOnHome || !/睡眠/.test(it.title || ''));
  const filteredByDate = new Map();

  state.items.forEach(it => {
    if (!it.date || !filterFn(it)) return;
    if (!filteredByDate.has(it.date)) filteredByDate.set(it.date, []);
    filteredByDate.get(it.date).push(it);
  });
  filteredByDate.forEach(list => list.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)));

  if (!state.selectedDate) {
    const weeks = getCalendarWeeks(state.currentYear, state.currentMonth);

    if (isPortrait) {
      if (state.mobileHomeView === 'agenda') {
        const monthsAhead = state.agendaMonthsAhead || state.agendaDefaultMonths || 2;
        const anchorDay = TODAY_STR;
        const rangeEnd = shiftDate(anchorDay, monthsAhead * 31);
        const pastStart = shiftDate(anchorDay, -31);
        const allFiltered = state.items
          .filter(it => it.date && filterFn(it))
          .sort((a, b) => a.date.localeCompare(b.date) || timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
        const upcomingItems = allFiltered.filter(it => it.date >= anchorDay && it.date <= rangeEnd);
        const futureMoreCount = allFiltered.filter(it => it.date > rangeEnd).length;
        const pastItems = allFiltered.filter(it => it.date >= pastStart && it.date < anchorDay);

        let fallbackAnchorUsed = false;
        const hasTodayTimed = upcomingItems.some(it => it.date === TODAY_STR && it.startTime);
        const buildAgendaGroupsHtml = (itemsList, isUpcomingSection = false) => {
          const byDate = new Map();
          itemsList.forEach(it => {
            if (!byDate.has(it.date)) byDate.set(it.date, []);
            byDate.get(it.date).push(it);
          });
          return Array.from(byDate.entries()).map(([dStr, list]) => {
            const isToday = dStr === TODAY_STR;
            const holidayName = typeof getJapaneseHolidayName === 'function' ? getJapaneseHolidayName(dStr) : '';
            const needsGroupAnchor = isUpcomingSection && !hasTodayTimed && !fallbackAnchorUsed && dStr >= TODAY_STR;
            if (needsGroupAnchor) fallbackAnchorUsed = true;
            return `
              <div class="space-y-1.5"${needsGroupAnchor ? ' data-agenda-now-anchor="1"' : ''}>
                <div class="flex items-center justify-between px-1 pt-1">
                  <button type="button" onclick="selectDate('${dStr}')" class="flex items-center gap-1.5 text-left">
                    <span class="text-xs font-bold ${isToday ? 'px-2 py-0.5 rounded-full bg-[#231F1C] text-white' : (holidayName ? 'text-[#B83B2E]' : 'text-[#231F1C]')}">${dStr.slice(5).replace('-', '/')}</span>
                    <span class="text-[11px] font-medium text-[#47413B]">${getDayName(dStr).split('・')[1] || ''}</span>
                    ${holidayName ? `<span class="text-[10px] holiday-label">${escapeHtml(holidayName)}</span>` : ''}
                  </button>
                  <button type="button" onclick="selectDate('${dStr}')" class="text-[11px] font-semibold text-[#38322D] hover:underline">ノート</button>
                </div>
                <div class="space-y-1.5">${renderGroupedScheduleListHtml(list, dStr, shouldAnimateCards, false, isToday, false, isToday && isUpcomingSection)}</div>
              </div>
            `;
          }).join('');
        };

        const upcomingHtml = upcomingItems.length > 0
          ? buildAgendaGroupsHtml(upcomingItems, true)
          : `<div data-agenda-now-anchor="1" class="py-8 text-center text-xs text-[#59524A]">今日から${monthsAhead}ヶ月以内の予定はありません</div>`;
        const loadMoreBtnHtml = `
          <div class="pt-2">
            <button type="button" onclick="loadMoreAgenda()"
              class="w-full py-2.5 px-4 rounded-2xl pill-thumb hover:scale-[1.01] text-xs font-bold text-[#231F1C] flex items-center justify-center gap-1.5 shadow-sm transition">
              <span>以降のスケジュールを表示する。</span>
              ${futureMoreCount > 0 ? `<span class="text-[10px] font-semibold text-[#6E665E]">（さらに${futureMoreCount}件）</span>` : ''}
            </button>
          </div>
        `;
        const pastSectionHtml = pastItems.length > 0 ? `
          <div class="pb-1 border-b grid-hairline space-y-2">
            <button type="button" onclick="togglePastAgenda()"
              class="w-full py-2 px-3 rounded-2xl bg-[#EFEAE1]/80 hover:bg-[#E7E0D4] text-[11px] font-semibold text-[#38322D] flex items-center justify-between transition">
              <span>直近の過去の予定（${pastItems.length}件）</span>
              <span>${state.showPastAgenda ? '閉じる' : '表示する'}</span>
            </button>
            ${state.showPastAgenda ? `<div class="space-y-3 opacity-85">${buildAgendaGroupsHtml(pastItems, false)}</div>` : ''}
          </div>
        ` : '';
        const agendaHtml = `${pastSectionHtml}${upcomingHtml}${loadMoreBtnHtml}`;

        sheetBodyHtml = `
          <div ontouchstart="onPtrTouchStart(event)" ontouchmove="onPtrTouchMove(event)" ontouchend="onPtrTouchEnd()" class="relative flex-1 flex flex-col overflow-hidden px-3 pb-2 pt-0.5 gap-2 ${sheetAnimClass}">
            <div id="vellora-ptr-indicator" class="ptr-indicator pill-thumb text-[#231F1C]">${ICONS.sync}</div>
            <div class="vellora-collapsible-header flex items-center justify-between gap-2 shrink-0 py-0.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-xs font-bold text-[#38322D] truncate">以降${monthsAhead}ヶ月</span>
                <button type="button" onclick="openExternalApp('gcal', event)" title="Googleカレンダーを開く" class="px-2 h-6 rounded-full pill-thumb text-[10px] font-semibold text-[#2B5B84] shrink-0">Cal</button>
                <button type="button" onclick="openExternalApp('gtasks', event)" title="Google ToDoを開く" class="px-2 h-6 rounded-full pill-thumb text-[10px] font-semibold text-[#244E32] shrink-0">ToDo</button>
              </div>
              <div class="inline-flex items-center pill-track p-0.5 rounded-full gap-0.5 shrink-0">
                ${[
                  { id: 'all', label: '全' },
                  { id: 'class', label: '学' },
                  { id: 'deadline', label: '塾' },
                  { id: 'parttime', label: '私' }
                ].map(f => `
                  <button type="button" onclick="setCategoryFilter('${f.id}')"
                    class="px-2 h-6 rounded-full text-[10px] font-semibold transition-all ${
                      state.categoryFilter === f.id ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
                    }">${f.label}</button>
                `).join('')}
              </div>
            </div>
            <div class="vellora-scroll-progress" data-progress-for="agenda"><div class="vellora-scroll-progress-bar"></div></div>
            <div data-scroll-key="agenda" class="flex-1 min-h-0 overflow-y-auto space-y-3 pb-20 pr-0.5">${agendaHtml}</div>
          </div>
        `;
      } else {
        const activeDay = state.selectedMobileDay || TODAY_STR;
        const mobileRowsHtml = weeks.map(w => {
          const cellsHtml = w.days.map((cell, cIdx) => {
            if (!cell.dateStr) {
              return `<div class="rounded-xl day-tile-slot"></div>`;
            }
            const dayItems = filteredByDate.get(cell.dateStr) || [];
            const cellChips = buildOrderedDayDisplayItems(dayItems, cell.dateStr, true);
            const hasBirthday = dayItems.some(it => typeof isBirthdayItem === 'function' && isBirthdayItem(it));
            const holidayName = typeof getJapaneseHolidayName === 'function' ? getJapaneseHolidayName(cell.dateStr) : '';
            const isToday = cell.dateStr === TODAY_STR;
            const isSelected = cell.dateStr === activeDay;
            const hasNote = Boolean(state.notes[cell.dateStr] && state.notes[cell.dateStr].trim());
            const numColor = (cIdx === 6 || holidayName) ? 'text-[#B83B2E]' : cIdx === 5 ? 'text-[#2B5B84]' : 'text-[#231F1C]';

            return `
              <div onclick="handleMobileDayTap('${cell.dateStr}', this)"
                class="rounded-xl p-1 flex flex-col overflow-hidden min-h-0 cursor-pointer transition-all relative ${
                  isToday ? (todayPulse ? 'today-cell-frame anim-today-pulse' : 'today-cell-frame') : (hasBirthday ? 'day-tile birthday-day-tile' : 'day-tile')
                } ${isSelected ? 'ring-2 ring-[#231F1C] selected-day-ring z-10' : ''}">
                <div class="flex items-center justify-between shrink-0 mb-0.5 gap-0.5">
                  <span class="text-[11px] leading-none ${numColor} ${isToday || isSelected ? 'font-bold' : 'font-semibold'} shrink-0">
                    ${cell.dayNumber}
                  </span>
                  <div class="flex items-center gap-0.5 min-w-0">
                    ${holidayName ? `<span class="text-[7px] leading-none holiday-label truncate" title="${escapeHtml(holidayName)}">${escapeHtml(holidayName)}</span>` : ''}
                    ${hasBirthday ? `<span class="text-[9px] leading-none birthday-cake-icon shrink-0" title="誕生日">🎂</span>` : ''}
                    ${hasNote ? `<span class="text-[8px] font-bold text-[#6D5E4C] shrink-0">記</span>` : ''}
                  </div>
                </div>
                <div class="flex-1 min-h-0 overflow-hidden space-y-0.5">
                  ${cellChips.slice(0, 2).map(ch => {
                    const isBdayChip = typeof isBirthdayItem === 'function' && isBirthdayItem(ch);
                    if (isBdayChip) {
                      return `<div class="px-1 py-[1px] rounded text-[9px] leading-[1.15] font-bold birthday-chip line-clamp-2 break-all">🎂${escapeHtml(ch.title)}</div>`;
                    }
                    const st = CATEGORY_STYLES[ch.category] || CATEGORY_STYLES.personal;
                    const allDayChipCls = (!ch.startTime && !ch.isSchoolGroup) ? 'allday-event-chip' : '';
                    return `<div class="px-1 py-[1px] rounded text-[9px] leading-[1.15] font-medium ${st.bg} ${st.text} ${allDayChipCls} line-clamp-2 break-all">${escapeHtml(ch.title)}</div>`;
                  }).join('')}
                  ${cellChips.length > 2 ? `<div class="text-[8px] text-[#47413B] text-right leading-none">+${cellChips.length - 2}</div>` : ''}
                </div>
              </div>
            `;
          }).join('');
          return `<div class="grid grid-cols-7 gap-1 flex-1 min-h-0">${cellsHtml}</div>`;
        }).join('');

        const activeItems = filteredByDate.get(activeDay) || [];
        const dayPreviewAnim = consumeDayPreviewAnim();

        sheetBodyHtml = `
          <div id="mobile-home-container" class="relative flex-1 min-h-0 flex flex-col overflow-hidden px-3 pb-2 pt-0.5 gap-1.5">
            <div id="vellora-ptr-indicator" class="ptr-indicator pill-thumb text-[#231F1C]">${ICONS.sync}</div>
            <div id="mobile-home-cal" ontouchstart="onPtrTouchStart(event)" ontouchmove="onPtrTouchMove(event)" ontouchend="onPtrTouchEnd()" class="flex-[2.25] min-h-0 flex flex-col gap-1 ${sheetAnimClass}">
              <div class="grid grid-cols-7 gap-1 py-1 rounded-xl bg-[#EFEAE1]/70 border border-white/60 shadow-inner shrink-0">
                ${WEEKDAY_HEADERS.map(h => `<div class="text-center text-[11px] font-semibold ${h.color}">${h.ja}</div>`).join('')}
              </div>
              <div class="flex-1 min-h-0 flex flex-col gap-1">${mobileRowsHtml}</div>
            </div>
            <div id="mobile-home-sheet" ontouchstart="onBoundaryTouchStart(event)" ontouchmove="onBoundaryTouchMove(event, '${activeDay}')" ontouchend="onBoundaryTouchEnd(event, '${activeDay}')" class="mobile-sheet-surface flex-1 min-h-0 flex flex-col pt-1 border-t grid-hairline overflow-hidden rounded-t-[24px]">
              <div class="mobile-sheet-handle shrink-0 select-none pb-1">
                <div onclick="selectDate('${activeDay}')" title="上にスワイプまたはタップして全体表示" class="flex justify-center pb-1 cursor-pointer">
                  <span class="w-10 h-1 rounded-full bg-[#B4ACA0]"></span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <button type="button" onclick="selectDate('${activeDay}')" class="flex items-center gap-1.5 min-w-0 text-left">
                    <span class="text-sm font-bold text-[#181512] truncate">${activeDay.replace(/-/g, '.')}</span>
                    <span class="text-[11px] font-medium text-[#47413B] shrink-0">${getDayName(activeDay).split('・')[1] || ''}</span>
                  </button>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <div class="inline-flex items-center pill-track p-0.5 rounded-full gap-0.5">
                      ${[
                        { id: 'all', label: '全' },
                        { id: 'class', label: '学' },
                        { id: 'deadline', label: '塾' },
                        { id: 'parttime', label: '私' }
                      ].map(f => `
                        <button type="button" onclick="setCategoryFilter('${f.id}')"
                          class="px-2 h-6 rounded-full text-[10px] font-semibold transition-all ${
                            state.categoryFilter === f.id ? 'pill-thumb text-[#181512]' : 'text-[#47413B]'
                          }">${f.label}</button>
                      `).join('')}
                    </div>
                    <button type="button" onclick="selectDate('${activeDay}')" title="日別・Daily Noteを開く"
                      class="px-2.5 h-7 rounded-full pill-thumb text-[11px] font-semibold text-[#181512] flex items-center gap-1 shadow-sm">
                      ${ICONS.subject}
                      <span>ノート</span>
                    </button>
                  </div>
                </div>
              </div>
              <div class="vellora-scroll-progress mb-1" data-progress-for="mobile-day"><div class="vellora-scroll-progress-bar"></div></div>
              <div data-scroll-key="mobile-day" class="flex-1 min-h-0 overflow-y-auto space-y-2 pb-20 pr-0.5 ${dayPreviewAnim}">
                ${activeItems.length > 0
                  ? renderGroupedScheduleListHtml(activeItems, activeDay, shouldAnimateCards)
                  : `<div class="py-4 text-center space-y-2">
                       <div class="text-xs text-[#59524A]">この日の予定はありません</div>
                       <button type="button" onclick="openQuickAddOnDate('${activeDay}')" class="px-3 py-1 rounded-full pill-thumb text-[11px] font-semibold text-[#231F1C]">＋ 予定を追加</button>
                     </div>`
                }
              </div>
            </div>
          </div>
        `;
      }
    } else {
      // Desktop / Landscape Monthly Grid
      const rowsHtml = weeks.map((w, rIdx) => {
        const isLastRow = rIdx === weeks.length - 1;
        const canShowMiniCals = isLastRow && !w.days[5].dateStr && !w.days[6].dateStr;
        const dayCellsHtml = w.days.map((cell, cIdx) => {
          if (canShowMiniCals && cIdx === 5) {
            return `
              <div onclick="handleMiniCalAreaClick(event, this)" class="col-span-2 px-2 py-1 rounded-2xl soft-card-3d grid grid-cols-2 gap-2 items-stretch min-h-0 overflow-hidden cursor-pointer">
                ${buildMiniMonthHtml(state.currentYear, state.currentMonth - 1, -1)}
                ${buildMiniMonthHtml(state.currentYear, state.currentMonth + 1, 1)}
              </div>
            `;
          }
          if (canShowMiniCals && cIdx === 6) return '';
          if (!cell.dateStr) return `<div class="rounded-2xl day-tile-slot"></div>`;

          const dayItems = filteredByDate.get(cell.dateStr) || [];
          const monthDisplayItems = buildOrderedDayDisplayItems(dayItems, cell.dateStr, false);
          const hasBirthday = dayItems.some(it => typeof isBirthdayItem === 'function' && isBirthdayItem(it));
          const holidayName = typeof getJapaneseHolidayName === 'function' ? getJapaneseHolidayName(cell.dateStr) : '';
          const hasNote = Boolean(state.notes[cell.dateStr] && state.notes[cell.dateStr].trim());
          const isToday = cell.dateStr === TODAY_STR;
          const numColor = (cIdx === 6 || holidayName) ? 'text-[#B83B2E]' : cIdx === 5 ? 'text-[#2B5B84]' : 'text-[#231F1C]';
          const formatChipTimeRange = (item) => item.startTime ? (item.endTime ? `${item.startTime}-${item.endTime}` : item.startTime) : '';

          const renderEventChip = (it) => {
            const st = CATEGORY_STYLES[it.category] || CATEGORY_STYLES.personal;
            const transitCls = (it.isTransit || /登校|下校|移動/.test(it.title)) ? 'opacity-55' : '';
            const timeRangeStr = formatChipTimeRange(it);
            const isBdayChip = !it.isSchoolGroup && typeof isBirthdayItem === 'function' && isBirthdayItem(it);

            if (it.isSchoolGroup) {
              const isExpanded = (state.expandedSchoolDays && cell.dateStr in state.expandedSchoolDays)
                ? Boolean(state.expandedSchoolDays[cell.dateStr])
                : !isPortrait;
              return `
                <div onclick="event.stopPropagation(); toggleSchoolDayExpand('${cell.dateStr}')" class="px-1.5 py-[1px] rounded-full text-[11px] leading-tight truncate flex items-center justify-between gap-1 shrink-0 shadow-xs border border-white/60 ${st.bg} ${st.text} cursor-pointer">
                  <div class="flex items-center gap-1 min-w-0">
                    <span class="w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}"></span>
                    ${timeRangeStr ? `<span class="font-semibold opacity-80 shrink-0">${escapeHtml(timeRangeStr)}</span>` : ''}
                    <span class="truncate font-semibold">${escapeHtml(it.title)}</span>
                  </div>
                  <span class="text-[9px] font-bold shrink-0">${isExpanded ? '▲' : '▼'}</span>
                </div>
                ${isExpanded && Array.isArray(it.schoolSubItems) ? `
                  <div class="pl-2 space-y-0.5 border-l-2 border-[#C94035]/40 ml-1.5 my-0.5 anim-expand-in">
                    ${it.schoolSubItems.map(sub => {
                      const subTransit = (sub.isTransit || /登校|下校|移動/.test(sub.title)) ? 'opacity-55' : '';
                      const subTimeRange = formatChipTimeRange(sub);
                      const subMeta = getCourseMetaText(sub);
                      return `
                        <div onclick="event.stopPropagation(); openItemDetail('${escapeHtml(sub.id)}')" class="px-1.5 py-[2px] rounded text-[10px] leading-tight flex flex-wrap items-baseline gap-x-1 bg-[#F9E4E2]/70 text-[#8C2D25] ${subTransit}">
                          ${subTimeRange ? `<span class="font-semibold opacity-80 shrink-0">${escapeHtml(subTimeRange)}</span>` : ''}
                          <span class="font-semibold">${escapeHtml(cleanCourseTitle(sub.title))}</span>
                          ${subMeta ? `<span class="text-[9px] opacity-80">${escapeHtml(subMeta)}</span>` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              `;
            }

            if (isBdayChip) {
              return `
                <div onclick="event.stopPropagation(); openItemDetail('${escapeHtml(it.id)}')" class="px-1.5 py-[1.5px] rounded-full text-[11px] leading-tight truncate flex items-center gap-1 shrink-0 font-bold birthday-chip hover:opacity-95">
                  <span class="text-[10px] leading-none shrink-0">🎂</span>
                  <span class="truncate">${escapeHtml(it.title)}</span>
                </div>
              `;
            }

            const allDayChipCls = !it.startTime ? 'allday-event-chip' : '';
            return `
              <div onclick="event.stopPropagation(); openItemDetail('${escapeHtml(it.id)}')" class="px-1.5 py-[1px] rounded-full text-[11px] leading-tight truncate flex items-center gap-1 shrink-0 shadow-xs border border-white/60 ${st.bg} ${st.text} ${allDayChipCls} ${transitCls} hover:opacity-90">
                <span class="w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}"></span>
                ${timeRangeStr ? `<span class="font-semibold opacity-80 shrink-0">${escapeHtml(timeRangeStr)}</span>` : ''}
                <span class="truncate">${escapeHtml(it.title)}</span>
              </div>
            `;
          };

          return `
            <div onclick="selectDate('${cell.dateStr}', this)"
              class="relative flex flex-col p-1.5 rounded-2xl day-tile cursor-pointer overflow-hidden min-h-0 group ${isToday ? (todayPulse ? 'today-cell-frame anim-today-pulse' : 'today-cell-frame') : (hasBirthday ? 'birthday-day-tile' : '')}">
              <div class="flex items-center justify-between shrink-0">
                <div class="flex items-center gap-1 min-w-0">
                  <span class="text-sm md:text-base leading-none tracking-tight ${numColor} ${isToday ? 'font-bold' : 'font-semibold'} shrink-0">
                    ${cell.dayNumber}
                  </span>
                  ${holidayName ? `<span class="text-[9px] leading-none holiday-label truncate" title="${escapeHtml(holidayName)}">${escapeHtml(holidayName)}</span>` : ''}
                  ${hasBirthday ? `<span class="text-xs leading-none birthday-cake-icon shrink-0" title="誕生日があります">🎂</span>` : ''}
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" onclick="event.stopPropagation(); openQuickAddOnDate('${cell.dateStr}')" title="${cell.dateStr} に予定を追加"
                    class="w-5 h-5 rounded-full bg-black/5 hover:bg-black/15 text-[#231F1C] flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    ${ICONS.add_sm}
                  </button>
                  ${dayItems.length > 0 ? `<span class="text-[9px] font-medium text-[#59524A]">${dayItems.length}</span>` : ''}
                  ${hasNote ? `<span class="w-2 h-2 rounded-full bg-[#6D5E4C] shadow-sm" title="ノート記入あり"></span>` : ''}
                </div>
              </div>
              <div class="mt-1 space-y-0.5 flex-1 min-h-0 overflow-y-auto hide-scrollbar flex flex-col">
                ${monthDisplayItems.map(renderEventChip).join('')}
              </div>
            </div>
          `;
        }).join('');
        return `<div class="grid grid-cols-7 gap-1.5 flex-1 min-h-0">${dayCellsHtml}</div>`;
      }).join('');

      sheetBodyHtml = `
        <div class="flex-1 flex flex-col overflow-hidden px-4 pb-3 pt-0.5 gap-1.5">
          <div class="grid grid-cols-7 gap-1.5 px-0.5 py-1 rounded-xl bg-[#EFEAE1]/70 border border-white/60 shadow-inner shrink-0">
            ${WEEKDAY_HEADERS.map(h => `
              <div class="text-center text-xs font-semibold tracking-wide ${h.color}">
                <span>${h.en}</span><span class="mx-0.5 opacity-60">・</span><span>${h.ja}</span>
              </div>
            `).join('')}
          </div>
          <div class="flex-1 flex flex-col gap-1.5 overflow-hidden ${sheetAnimClass}">
            ${rowsHtml}
          </div>
        </div>
      `;
    }
  } else {
    // Daily Detail + Daily Note View
    const target = state.selectedDate;
    const targetHoliday = typeof getJapaneseHolidayName === 'function' ? getJapaneseHolidayName(target) : '';
    const dayItems = state.items
      .filter(it => it.date === target)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    const scheduleCardsHtml = dayItems.length > 0
      ? renderGroupedScheduleListHtml(dayItems, target, shouldAnimateCards, revealHiddenOnPullUp, true, shouldFlipCards)
      : `
        <div class="h-full flex flex-col items-center justify-center text-center py-14 text-[#59524A] gap-3">
          <p class="text-sm font-medium">この日の予定はまだ登録されていません</p>
          <button type="button" onclick="openQuickAddOnDate('${target}')"
            class="px-4 py-2 rounded-full pill-thumb text-xs font-semibold text-[#231F1C] hover:scale-105 transition">
            ＋ この日に予定を追加
          </button>
        </div>
      `;

    const mobileDailySwitchHtml = isPortrait ? `
      <div class="inline-flex items-center pill-track p-0.5 rounded-full gap-0.5 shrink-0">
        <button type="button" onclick="setMobileDailyTab('schedule')" title="予定一覧"
          class="px-2.5 h-7 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all ${
            state.mobileDailyTab === 'schedule' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
          }">
          ${ICONS.event}
          <span>予定</span>
        </button>
        <button type="button" onclick="setMobileDailyTab('note')" title="Daily Note"
          class="px-2.5 h-7 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all ${
            state.mobileDailyTab === 'note' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
          }">
          ${ICONS.subject}
          <span>ノート</span>
        </button>
      </div>
    ` : '';

    const schedulePaneHtml = `
      <section class="${isPortrait ? 'p-3.5 rounded-[24px] flex-1' : 'p-5 rounded-[28px]'} flex flex-col overflow-hidden soft-card-3d">
        <div class="vellora-collapsible-header flex items-center justify-between pb-2.5 mb-2.5 border-b grid-hairline gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <button type="button" onclick="moveDay(-1)" title="前日 (←)"
              class="w-8 h-8 sm:w-9 sm:h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition shrink-0">
              ${ICONS.chevron_left}
            </button>
            <div class="px-1 min-w-0">
              <div class="${isPortrait ? 'text-base' : 'text-xl'} font-bold tracking-tight text-[#231F1C] truncate">${target.replace(/-/g, '.')}</div>
              <div class="text-[11px] sm:text-xs font-medium text-[#47413B] truncate flex items-center gap-1.5">
                <span>${getDayName(target)}</span>
                ${targetHoliday ? `<span class="px-1.5 py-0.5 rounded-full bg-[#F9E4E2] text-[#8C2D25] text-[10px] font-bold shrink-0">${escapeHtml(targetHoliday)}</span>` : ''}
              </div>
            </div>
            <button type="button" onclick="moveDay(1)" title="翌日 (→)"
              class="w-8 h-8 sm:w-9 sm:h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition shrink-0">
              ${ICONS.chevron_right}
            </button>
          </div>
          ${mobileDailySwitchHtml}
        </div>
        <div class="vellora-scroll-progress mb-2" data-progress-for="daily-schedule"><div class="vellora-scroll-progress-bar"></div></div>
        <div data-scroll-key="daily-schedule" class="flex-1 overflow-y-auto space-y-2.5 pr-1 pb-20 vellora-flip-stage">
          ${scheduleCardsHtml}
        </div>
      </section>
    `;

    const noteContent = state.notes[target] || '';
    const noteLen = noteContent.trim().length;

    const notePaneHtml = `
      <section class="${isPortrait ? 'p-3.5 rounded-[24px] flex-1' : 'p-5 rounded-[28px]'} flex flex-col overflow-hidden soft-card-3d">
        <div class="flex items-center justify-between pb-2.5 mb-2.5 border-b grid-hairline gap-2">
          <div class="min-w-0">
            <div class="text-sm sm:text-base font-bold text-[#231F1C] truncate">${isPortrait ? target.replace(/-/g, '.') + ' ノート' : 'Daily Note'}</div>
            <div id="daily-note-count" class="text-[11px] sm:text-xs text-[#47413B] truncate">${
              state.aiLoading
                ? `<span class="inline-flex items-center gap-1.5 text-[#876529] font-semibold">AI抽出中 <span class="typing-dots"><span></span><span></span><span></span></span></span>`
                : (noteLen > 0 ? `${noteLen}文字 ・ 保存済` : '自由記述メモ・講義ノート')
            }</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${mobileDailySwitchHtml}
            <button type="button" onclick="openModal('weekly')" title="今週の振り返り (W)"
              class="px-2.5 h-8 rounded-full pill-thumb hover:scale-105 text-[11px] font-semibold text-[#2B2622] transition hidden sm:inline-flex items-center">
              週間
            </button>
            <button type="button" onclick="insertNoteTemplate('todo')" title="チェックリスト項目を追加"
              class="px-2.5 h-8 rounded-full pill-thumb hover:scale-105 text-[11px] font-semibold text-[#2B2622] transition inline-flex items-center">
              ☑ToDo
            </button>
            <button type="button" onclick="insertNoteTemplate('bullet')" title="時刻メモ行を追加"
              class="px-2.5 h-8 rounded-full pill-thumb hover:scale-105 text-[11px] font-semibold text-[#2B2622] transition hidden sm:inline-flex items-center">
              ＋行
            </button>
            <button type="button" onclick="insertNoteTemplate('lecture')" title="講義メモテンプレートを挿入"
              class="px-2.5 h-8 rounded-full pill-thumb hover:scale-105 text-[11px] font-semibold text-[#2B2622] transition hidden sm:inline-flex items-center">
              講義
            </button>
            <button type="button" onclick="togglePaperStyle()" title="罫線 / ドット方眼 切替"
              class="w-8 h-8 sm:w-9 sm:h-9 rounded-full pill-thumb hover:scale-105 flex items-center justify-center text-[#2B2622] transition">
              ${state.paperStyle === 'ruled' ? ICONS.grid_4x4 : ICONS.subject}
            </button>
            <button type="button" onclick="aiExtractFromNote()" ${state.aiLoading ? 'disabled' : ''} title="メモから予定を抽出"
              class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-b from-[#F2E6CE] to-[#E2D3B5] shadow-md hover:scale-105 text-[#231F1C] flex items-center justify-center transition ${state.aiLoading ? 'opacity-80 cursor-wait' : ''}">
              ${state.aiLoading ? '<span class="vellora-spinner"></span>' : ICONS.auto_awesome}
            </button>
          </div>
        </div>
        <div class="flex-1 flex flex-col min-h-0">
          <div id="daily-note-checklist">${typeof renderNoteChecklistInnerHtml === 'function' ? renderNoteChecklistInnerHtml(noteContent) : ''}</div>
          <textarea id="daily-note-input" oninput="updateNote(this.value)"
            placeholder="その日のメモやアイデア、講義の記録を自由に書き留めてください（- [ ] と書くとチェックリストになります）"
            class="w-full flex-1 resize-none bg-transparent focus:outline-none text-sm text-[#231F1C] placeholder-[#665E55] ${
              state.paperStyle === 'ruled' ? 'paper-ruled' : 'paper-dots'
            }">${escapeHtml(noteContent)}</textarea>
        </div>
      </section>
    `;

    if (isPortrait) {
      const dailyAnim = rawSheetAnim === 'none' ? '' : (sheetAnimClass || 'anim-fade-in');
      sheetBodyHtml = `
        <div id="mobile-daily-sheet" data-daily-expand-root="1" ontouchstart="onDailyTouchStart(event)" ontouchmove="onDailyTouchMove(event)" ontouchend="onDailyTouchEnd(event)" class="flex-1 flex flex-col px-3 pb-3 pt-1 overflow-hidden ${dailyAnim}">
          ${state.mobileDailyTab === 'schedule' ? schedulePaneHtml : notePaneHtml}
        </div>
      `;
    } else {
      const desktopDailyAnim = rawSheetAnim === 'none' ? '' : (sheetAnimClass || 'anim-fade-in');
      sheetBodyHtml = `
        <div data-daily-expand-root="1" class="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-5 pt-2 overflow-hidden ${desktopDailyAnim}">
          ${schedulePaneHtml}
          ${notePaneHtml}
        </div>
      `;
    }
  }

  return sheetBodyHtml;
}