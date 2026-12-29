/**
 * r2.js — University Mode (Timetable, Attendance Progress, Deadlines, Free-Slot AI & Prep Pickup)
 */

function calcAttendanceRate(course) {
  const att = Number(course.attended) || 0;
  const abs = Number(course.absent) || 0;
  const late = Number(course.late) || 0;
  const total = att + abs + late;
  if (total === 0) return null;
  return Math.round(((att + late * 0.5) / total) * 100);
}

function renderUniversityBody(isPortrait) {
  TODAY_STR = getTodayStr();
  let sheetBodyHtml = '';
  const rawUniAnim = consumeSheetAnim();
  const uniAnimClass = rawUniAnim === 'none' ? '' : rawUniAnim;
  const uniDayAnim = consumeUniDayAnim();
  const deadlineItems = state.items
    .filter(it => it.category === 'deadline' && (state.showCompletedDeadlines || !state.completedItemIds.includes(it.id)))
    .sort((a, b) => a.date.localeCompare(b.date));

  const maxPeriod = Math.max(5, ...state.courses.map(c => c.period || 1));
  const visiblePeriods = UNIVERSITY_PERIODS.slice(0, maxPeriod);
  const dayHeaders6 = WEEKDAY_HEADERS.slice(0, 6);
  const skippedCount = (state.timetableDebugInfo && state.timetableDebugInfo.skipped) ? state.timetableDebugInfo.skipped.length : 0;

  const totalCredits = state.courses.reduce((a, c) => a + (Number(c.credits) || 0), 0);
  const totalAtt = state.courses.reduce((a, c) => a + (Number(c.attended) || 0), 0);
  const totalSessions = state.courses.reduce((a, c) => a + (Number(c.attended) || 0) + (Number(c.absent) || 0) + (Number(c.late) || 0), 0);
  const overallRate = totalSessions > 0 ? Math.round((totalAtt / totalSessions) * 100) : null;

  const periodsGridHtml = visiblePeriods.map(pObj => {
    const slotsHtml = [0, 1, 2, 3, 4, 5].map(dayIdx => {
      const course = state.courses.find(c => c.dayOfWeek === dayIdx && c.period === pObj.period);
      const rate = course ? calcAttendanceRate(course) : null;
      const warnAbsent = course && (course.absent || 0) >= 3;

      return `
        <div onclick="openCourseModal(${dayIdx}, ${pObj.period})"
          class="${isPortrait ? 'p-1 rounded-xl' : 'p-2 rounded-2xl'} flex flex-col justify-between transition-all cursor-pointer ${
            course
              ? 'bg-gradient-to-b from-[#EFF5FB] to-[#DFECFA] border border-[#C6DAEE] shadow-sm hover:-translate-y-0.5 hover:shadow-md'
              : 'day-tile-slot hover:bg-[#EFEAE1]/70 border border-transparent hover:border-[#D6D0C6]'
          }">
          ${course ? `
            <div>
              <div class="flex items-start justify-between gap-1">
                <div class="${isPortrait ? 'text-[10px]' : 'text-xs'} font-bold text-[#224363] leading-tight line-clamp-2">${escapeHtml(course.name)}</div>
                ${warnAbsent ? `<span class="w-2 h-2 rounded-full bg-[#C94035] shrink-0 mt-0.5" title="欠席${course.absent}回（注意）"></span>` : ''}
              </div>
              ${!isPortrait && course.instructor && course.instructor !== '未設定' ? `<div class="text-[10px] text-[#3B5B7A] mt-0.5 truncate font-medium" title="担当: ${escapeHtml(course.instructor)}">担当: ${escapeHtml(course.instructor)}</div>` : ''}
              ${!isPortrait ? `<div class="text-[11px] text-[#4A6A8A] mt-0.5 truncate" title="${escapeHtml(course.room || '')}">${escapeHtml(course.room || '')}</div>` : ''}
            </div>
            <div class="mt-1 space-y-1">
              ${!isPortrait && rate !== null ? `
                <div class="w-full h-1 rounded-full bg-black/10 overflow-hidden" title="出席率 ${rate}%">
                  <div class="h-full rounded-full vellora-progress-bar ${rate < 75 ? 'bg-[#C94035]' : 'bg-[#366B47]'}" style="width:${rate}%"></div>
                </div>
              ` : ''}
              <div class="flex items-center gap-0.5 ${isPortrait ? 'text-[9px]' : 'text-[11px]'} font-semibold">
                <span class="${isPortrait ? 'px-1' : 'px-1.5'} py-0.5 rounded-full bg-white/90 text-[#244E32] shadow-sm">${isPortrait ? course.attended : '出' + course.attended}</span>
                <span class="${isPortrait ? 'px-1' : 'px-1.5'} py-0.5 rounded-full bg-white/90 shadow-sm ${course.absent > 0 ? 'text-[#B83B2E] font-bold' : 'text-[#47413B]'}">${isPortrait ? course.absent : '欠' + course.absent}</span>
              </div>
            </div>
          ` : '<div class="h-full flex items-center justify-center text-xs text-[#6E665E]">+</div>'}
        </div>
      `;
    }).join('');

    return `
      <div class="grid ${isPortrait ? 'grid-cols-[34px_repeat(6,minmax(0,1fr))] gap-1 min-h-[58px]' : 'grid-cols-[64px_repeat(6,minmax(0,1fr))] gap-1.5 min-h-[72px]'} flex-1">
        <div class="${isPortrait ? 'p-0.5 rounded-xl' : 'p-1.5 rounded-2xl'} bg-[#EFEAE1]/80 border border-white/60 shadow-inner flex flex-col items-center justify-center text-center">
          <span class="${isPortrait ? 'text-[11px]' : 'text-sm'} font-bold text-[#231F1C]">${pObj.period}${isPortrait ? '' : '限'}</span>
          <span class="${isPortrait ? 'text-[8px]' : 'text-[11px]'} text-[#47413B]">${pObj.start}</span>
        </div>
        ${slotsHtml}
      </div>
    `;
  }).join('');

  const mobileDayIdx = Math.min(5, Math.max(0, state.uniSelectedDay || 0));
  const mobileDayListHtml = `
    <div class="grid grid-cols-6 gap-1 p-1 rounded-2xl pill-track mb-2 shrink-0">
      ${dayHeaders6.map((h, dIdx) => `
        <button type="button" onclick="setUniSelectedDay(${dIdx})"
          class="h-8 rounded-xl text-xs font-semibold flex items-center justify-center transition-all ${
            mobileDayIdx === dIdx ? 'pill-thumb text-[#231F1C]' : `${dIdx === 5 ? 'text-[#2B5B84]' : 'text-[#47413B]'}`
          }">
          ${h.ja}
        </button>
      `).join('')}
    </div>
    <div class="flex-1 overflow-y-auto space-y-2 pr-0.5 pb-20 ${uniDayAnim}">
      ${visiblePeriods.map((pObj, pIdx) => {
        const course = state.courses.find(c => c.dayOfWeek === mobileDayIdx && c.period === pObj.period);
        const rate = course ? calcAttendanceRate(course) : null;
        return `
          <div onclick="openCourseModal(${mobileDayIdx}, ${pObj.period})"
            style="animation-delay:${Math.min(pIdx * 36, 216)}ms"
            class="anim-card-in p-3.5 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
              course
                ? 'bg-gradient-to-b from-[#EFF5FB] to-[#DFECFA] border border-[#C6DAEE] shadow-sm'
                : 'day-tile-slot border border-dashed border-[#D6D0C6]'
            }">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 shrink-0 text-center py-1 rounded-xl bg-white/80 shadow-inner">
                <div class="text-xs font-bold text-[#231F1C]">${pObj.period}限</div>
                <div class="text-[10px] text-[#47413B]">${escapeHtml((course && course.timeLabel) || pObj.start)}</div>
              </div>
              ${course ? `
                <div class="min-w-0 flex-1">
                  <div class="text-sm font-bold text-[#224363] truncate">${escapeHtml(course.name)}</div>
                  <div class="text-xs text-[#4A6A8A] truncate mt-0.5">${course.instructor && course.instructor !== '未設定' ? `担当: ${escapeHtml(course.instructor)} ・ ` : ''}${escapeHtml(course.room || '詳細なし')} ・ ${course.credits}単位${rate !== null ? ` ・ 出席${rate}%` : ''}</div>
                  ${rate !== null ? `
                    <div class="w-full max-w-[140px] h-1 rounded-full bg-black/10 overflow-hidden mt-1.5">
                      <div class="h-full rounded-full vellora-progress-bar ${rate < 75 ? 'bg-[#C94035]' : 'bg-[#366B47]'}" style="width:${rate}%"></div>
                    </div>
                  ` : ''}
                </div>
              ` : `<div class="text-xs text-[#59524A]">空きコマ（90分・タップして登録）</div>`}
            </div>
            ${course ? `
              <div class="flex items-center gap-1 text-xs font-semibold shrink-0">
                <span class="px-2 py-0.5 rounded-full bg-white/90 text-[#244E32] shadow-sm">出${course.attended}</span>
                <span class="px-2 py-0.5 rounded-full bg-white/90 shadow-sm ${course.absent > 0 ? 'text-[#B83B2E] font-bold' : 'text-[#47413B]'}">欠${course.absent}</span>
              </div>
            ` : `<span class="text-sm text-[#6E665E] font-bold px-2">+</span>`}
          </div>
        `;
      }).join('')}
    </div>
  `;

  const timetablePaneHtml = `
    <section class="${isPortrait ? 'p-3.5 rounded-[24px] flex-1' : 'lg:col-span-2 p-5 rounded-[28px]'} flex flex-col overflow-hidden soft-card-3d">
      <div class="flex items-center justify-between pb-2.5 mb-2.5 border-b grid-hairline gap-2">
        <div class="min-w-0">
          <h2 class="${isPortrait ? 'text-sm' : 'text-base'} font-bold text-[#231F1C] truncate">履修時間割・出欠管理</h2>
          ${!isPortrait && state.courses.length > 0 ? `
            <div class="text-[11px] text-[#47413B] mt-0.5">
              履修 ${state.courses.length}コマ${overallRate !== null ? ` ・ 総合出席率 ${overallRate}%` : ''}
            </div>
          ` : ''}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="openModal('timetable_audit')" title="反映された授業・未反映の予定を確認・再分析"
            class="px-2.5 h-7 rounded-full pill-thumb hover:scale-105 text-[11px] font-semibold text-[#231F1C] flex items-center gap-1 transition">
            ${ICONS.list_alt}
            <span>確認${skippedCount > 0 ? `(${skippedCount})` : ''}</span>
          </button>
          ${isPortrait ? `
            <button type="button" onclick="toggleUniGridMobile()" title="${state.uniGridMobile ? '曜日別表示に切替' : '全体表に切替'}"
              class="w-7 h-7 rounded-full pill-thumb flex items-center justify-center text-[#231F1C]">
              ${ICONS.grid_4x4}
            </button>
          ` : ''}
          <span class="text-xs font-semibold text-[#38322D] bg-[#EFECE6] px-2.5 py-1 rounded-full shadow-inner">
            ${totalCredits} 単位
          </span>
        </div>
      </div>
      ${isPortrait && !state.uniGridMobile ? mobileDayListHtml : `
        <div class="grid ${isPortrait ? 'grid-cols-[34px_repeat(6,minmax(0,1fr))] gap-1' : 'grid-cols-[64px_repeat(6,minmax(0,1fr))] gap-1.5'} mb-2 py-1.5 rounded-2xl bg-[#EFEAE1]/70 text-xs font-semibold text-[#3D3833] text-center shadow-inner">
          <div>${isPortrait ? '' : 'Period'}</div>
          ${dayHeaders6.map((h, i) => `<div class="${i === 5 ? 'text-[#2B5B84]' : ''}">${isPortrait ? h.ja : `${h.en.slice(0, 3)}・${h.ja}`}</div>`).join('')}
        </div>
        <div class="flex-1 flex flex-col ${isPortrait ? 'gap-1 overflow-y-auto pb-20' : 'gap-1.5 overflow-y-auto'}">${periodsGridHtml}</div>
      `}
    </section>
  `;

  const deadlinesPaneHtml = `
    <section class="${isPortrait ? 'p-3.5 rounded-[24px] flex-1' : 'p-5 rounded-[28px]'} flex flex-col gap-4 overflow-y-auto soft-card-3d pb-20">
      ${state.courses.length > 0 ? (() => {
        const ringRate = overallRate !== null ? overallRate : 100;
        const r = 20;
        const circ = +(2 * Math.PI * r).toFixed(1);
        const offset = +(circ * (1 - ringRate / 100)).toFixed(1);
        const strokeColor = ringRate < 75 ? '#C94035' : ringRate < 85 ? '#D4A853' : '#366B47';
        const totalAbs = state.courses.reduce((a, c) => a + (Number(c.absent) || 0), 0);
        return `
          <div class="p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] shadow-sm flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <svg viewBox="0 0 48 48" width="48" height="48" class="shrink-0 -rotate-90" role="img" aria-label="総合出席率 ${overallRate !== null ? overallRate + '%' : '未記録'}">
                <circle cx="24" cy="24" r="${r}" fill="none" stroke="rgba(29,29,31,0.1)" stroke-width="5" />
                <circle cx="24" cy="24" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round"
                  class="vellora-ring-progress" style="--ring-circ:${circ};--ring-offset:${offset};" />
              </svg>
              <div class="min-w-0">
                <div class="text-[11px] font-semibold text-[#47413B]">総合出席率</div>
                <div class="text-lg font-bold leading-tight text-[#231F1C]">${overallRate !== null ? `${overallRate}%` : '—'}</div>
                <div class="text-[10px] text-[#59524A]">出席 ${totalAtt}回 ・ 欠席 ${totalAbs}回</div>
              </div>
            </div>
            <div class="text-right shrink-0">
              <div class="text-xs font-bold text-[#231F1C]">${state.courses.length} コマ</div>
              <div class="text-[11px] font-semibold text-[#47413B]">計 ${totalCredits} 単位</div>
            </div>
          </div>
        `;
      })() : ''}
      <div class="flex-1 flex flex-col">
        <div class="flex items-center justify-between pb-3 mb-2 border-b grid-hairline">
          <h3 class="text-base font-bold text-[#231F1C]">課題・レポート締切</h3>
          <button type="button" onclick="toggleShowCompletedDeadlines()"
            title="${state.showCompletedDeadlines ? '完了したタスクを非表示にする' : '完了したタスクを表示する'}"
            class="w-8 h-8 rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition ${state.showCompletedDeadlines ? 'text-[#231F1C]' : 'text-[#59524A]'}">
            ${state.showCompletedDeadlines ? ICONS.visibility : ICONS.visibility_off}
          </button>
        </div>
        ${(() => {
          const allDl = state.items.filter(it => it.category === 'deadline');
          if (allDl.length === 0) return '';
          const doneCnt = allDl.filter(it => state.completedItemIds.includes(it.id)).length;
          const pct = Math.round((doneCnt / allDl.length) * 100);
          return `
            <div class="mb-3 space-y-1">
              <div class="flex items-center justify-between text-[11px] font-semibold text-[#47413B]">
                <span>達成度 ${doneCnt} / ${allDl.length}</span>
                <span class="${pct === 100 ? 'text-[#244E32] font-bold' : ''}">${pct}%</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-[#E5DFD5] overflow-hidden">
                <div class="h-full rounded-full vellora-progress-bar ${pct === 100 ? 'bg-[#366B47]' : 'bg-[#2B5B84]'}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })()}
        <div class="space-y-2.5 flex-1 overflow-y-auto pr-1">
          ${(() => {
            const justDoneId = consumeJustCompletedTask();
            return deadlineItems.length > 0 ? deadlineItems.map((dl, dlIdx) => {
              const isDone = state.completedItemIds.includes(dl.id);
              const isJustDone = dl.id === justDoneId;
              const diff = daysUntil(TODAY_STR, dl.date);
              const badge = diff < 0 ? '期限超過' : diff === 0 ? '今日' : `あと${diff}日`;
              const badgeCls = isDone
                ? 'bg-[#F0EDE8] text-[#59524A]'
                : diff <= 0
                  ? 'bg-[#C94035] text-white'
                  : diff <= 3
                    ? 'bg-[#F9E7E5] text-[#7A271F]'
                    : 'bg-[#E5EDF5] text-[#224363]';

              return `
                <div style="animation-delay:${Math.min(dlIdx * 32, 192)}ms" class="anim-card-in p-3.5 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] shadow-sm flex items-start justify-between gap-2.5 transition-opacity duration-300 ${isDone ? 'opacity-50' : ''}">
                  <div class="flex items-start gap-3 min-w-0">
                    <button type="button" onclick="toggleDeadlineDone('${escapeHtml(dl.id)}', event)" title="完了切替"
                      class="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isDone ? 'bg-[#38322D] border-[#38322D] text-white' : 'border-[#38322D] bg-white'
                      } ${isJustDone ? 'anim-check-pop' : ''}">
                      ${isDone ? ICONS.check : ''}
                    </button>
                    <button type="button" onclick="openItemDetail('${escapeHtml(dl.id)}')" class="text-left min-w-0">
                      <div class="text-xs font-bold text-[#231F1C] truncate ${isJustDone ? 'anim-strike-draw' : (isDone ? 'line-through' : '')}">${escapeHtml(dl.title)}</div>
                      <div class="text-xs text-[#47413B] mt-0.5">${escapeHtml(dl.date)} ${escapeHtml(dl.endTime || dl.startTime || '')}</div>
                    </button>
                  </div>
                  <span class="px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm shrink-0 ${badgeCls}">${badge}</span>
                </div>
              `;
            }).join('') : '<div class="text-xs text-[#59524A] py-6 text-center">課題・締切は登録されていません（右下の＋ボタンから追加できます）</div>';
          })()}
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] shadow-sm">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-[#231F1C]">空きコマ学習プラン提案</h3>
          <button type="button" onclick="generateUniAiPlan()" ${state.aiLoading ? 'disabled' : ''} title="空きコマ活用プランを生成"
            class="w-9 h-9 rounded-full bg-gradient-to-b from-[#F2E6CE] to-[#E2D3B5] shadow-md hover:scale-105 text-[#231F1C] flex items-center justify-center transition ${state.aiLoading ? 'opacity-80 cursor-wait' : ''}">
            ${state.aiLoading ? '<span class="vellora-spinner"></span>' : ICONS.auto_awesome}
          </button>
        </div>
        ${state.aiLoading ? `
          <div class="mt-2.5 bg-white/90 p-3.5 rounded-2xl border border-[#E5DFD5] space-y-2.5">
            <div class="flex items-center gap-2 text-[11px] font-semibold text-[#876529]">
              <span>AIが学習プランを作成中</span>
              <span class="typing-dots"><span></span><span></span><span></span></span>
            </div>
            <div class="h-3 w-11/12 vellora-skeleton"></div>
            <div class="h-3 w-4/5 vellora-skeleton"></div>
            <div class="h-3 w-3/5 vellora-skeleton"></div>
          </div>
        ` : `
          <p class="mt-2.5 text-xs leading-relaxed text-[#2B2622] bg-white/90 p-3.5 rounded-2xl border border-[#E5DFD5] whitespace-pre-wrap">
            ${escapeHtml(state.uniAiAdvice || '右上のボタンを押すと、時間割の空きコマと課題リストを照合して学習計画を提案します。')}
          </p>
        `}
      </div>

      ${(() => {
        const pickups = getPrepPickupItems();
        return `
          <div class="p-4 rounded-2xl bg-[#F4EFE7] border border-[#E5DFD5] shadow-sm">
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-sm font-bold text-[#231F1C]">要予習・持ち物ピックアップ</h3>
              <span class="text-[11px] font-semibold text-[#47413B]">直近7日間</span>
            </div>
            ${pickups.length > 0 ? `<div class="space-y-1.5">
              ${pickups.map(p => `
                <button type="button" onclick="openItemDetail('${escapeHtml(p.item.id)}')" class="w-full text-left p-2.5 rounded-xl bg-white/90 hover:bg-white border border-[#E5DFD5] transition flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-[#231F1C] truncate">${escapeHtml(p.item.title)}</div>
                    <div class="text-[11px] text-[#38322D] truncate mt-0.5">${escapeHtml(p.snippet)}</div>
                  </div>
                  <span class="text-[10px] font-semibold text-[#8C2D25] shrink-0">${p.item.date.slice(5).replace('-', '/')}</span>
                </button>
              `).join('')}
            </div>` : '<div class="text-xs text-[#59524A] py-2">直近7日間の持ち物・小テスト等のメモはありません</div>'}
          </div>
        `;
      })()}
    </section>
  `;

  if (isPortrait) {
    sheetBodyHtml = `
      <div class="flex-1 flex flex-col gap-2.5 px-3 pb-3 pt-1 overflow-hidden ${uniAnimClass}">
        <div class="flex justify-center shrink-0">
          <div class="inline-flex items-center pill-track p-1 rounded-full gap-1">
            <button type="button" onclick="setMobileUniTab('timetable')" title="時間割"
              class="px-4 h-8 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                state.mobileUniTab === 'timetable' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
              }">
              ${ICONS.grid_4x4}
              <span>時間割</span>
            </button>
            <button type="button" onclick="setMobileUniTab('deadlines')" title="課題・AI"
              class="px-4 h-8 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                state.mobileUniTab === 'deadlines' ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
              }">
              ${ICONS.assignment_late}
              <span>課題・AI</span>
            </button>
          </div>
        </div>
        ${state.mobileUniTab === 'timetable' ? timetablePaneHtml : deadlinesPaneHtml}
      </div>
    `;
  } else {
    sheetBodyHtml = `
      <div class="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 p-5 pt-2 overflow-y-auto lg:overflow-hidden ${uniAnimClass}">
        ${timetablePaneHtml}
        ${deadlinesPaneHtml}
      </div>
    `;
  }

  return sheetBodyHtml;
}