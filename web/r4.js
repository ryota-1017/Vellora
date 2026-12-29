/**
 * r4.js — Root Renderer (Header, Month Index, Floating Toasts, FABs & FLIP/Hero Animations)
 */

function render() {
  syncThemeMeta(state.theme);
  saveState();
  syncToastTimer();

  const scrollMap = {};
  document.querySelectorAll('[data-scroll-key]').forEach(el => {
    scrollMap[el.getAttribute('data-scroll-key')] = el.scrollTop;
  });

  const prevPills = Array.from(document.querySelectorAll('.pill-track')).map(track => {
    const thumb = track.querySelector('.pill-thumb');
    if (!thumb) return null;
    const r = thumb.getBoundingClientRect();
    const tr = track.getBoundingClientRect();
    return { left: r.left - tr.left, width: r.width, trackWidth: tr.width };
  });

  const prevHeaderMonthEl = document.getElementById('header-month-group');
  const prevHeaderMonthLeft = prevHeaderMonthEl ? prevHeaderMonthEl.getBoundingClientRect().left : null;
  const hadHeaderBackBtn = Boolean(document.getElementById('header-back-btn'));

  const root = document.getElementById('app');
  const isPortrait = isPortraitLayout();

  const steppedTabsHtml = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const active = m === state.currentMonth;
    return `
      <button type="button" onclick="selectMonth(${m})" title="${m}月 (${MONTH_NAMES_EN[idx]})"
        class="w-11 md:w-12 flex-1 rounded-l-2xl text-xs md:text-sm flex items-center justify-center ${
          active ? 'index-tab-active' : 'index-tab'
        }">
        ${m}
      </button>
    `;
  }).join('');

  const mobileMonthStripHtml = isPortrait ? `
    <div class="px-3 pb-1.5 shrink-0">
      <div class="grid grid-cols-12 gap-0.5 p-0.5 rounded-xl pill-track">
        ${Array.from({ length: 12 }, (_, idx) => {
          const m = idx + 1;
          const active = m === state.currentMonth;
          return `
            <button type="button" onclick="selectMonth(${m})" title="${m}月"
              class="h-7 rounded-lg text-[11px] font-semibold flex items-center justify-center transition-all ${
                active ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B]'
              }">
              ${m}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  const sheetBodyHtml = state.isAppLocked
    ? '<div class="flex-1"></div>'
    : (state.appMode === 'calendar' ? renderCalendarBody(isPortrait) : renderUniversityBody(isPortrait));
  const modalHtml = state.isAppLocked ? '' : renderModalHtml();
  const lockOverlayHtml = state.isAppLocked ? `
    <div id="vellora-lock-screen" role="dialog" aria-modal="true" aria-label="パスキー本人確認" class="vellora-lock-screen fixed inset-0 z-[100] flex flex-col items-center justify-center p-6">
      <div class="w-full max-w-sm soft-card-3d rounded-[32px] p-7 text-center space-y-5 anim-modal-pop">
        <div class="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-b from-[#F2E6CE] to-[#E2D3B5] shadow-md flex items-center justify-center text-[#231F1C]">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="3"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
        </div>
        <div class="space-y-1">
          <div class="font-brand text-2xl font-semibold tracking-[0.12em] text-[#231F1C]">Vellora</div>
          <h2 class="text-base font-bold text-[#231F1C]">本人確認が必要です</h2>
          <p class="text-xs text-[#47413B]">パスキー（指紋・顔認証・端末PIN）でロックを解除してください</p>
        </div>
        ${state.passkeyError ? `
          <div class="px-3.5 py-2 rounded-2xl bg-[#F9E4E2] text-[#8C2D25] text-xs font-semibold">${escapeHtml(state.passkeyError)}</div>
        ` : ''}
        <button type="button" onclick="unlockWithPasskey()" ${state.passkeyBusy ? 'disabled' : ''}
          class="w-full h-12 rounded-full m3-fab-dark text-white text-sm font-bold flex items-center justify-center gap-2 hover:scale-[1.02] transition ${state.passkeyBusy ? 'opacity-80 cursor-wait' : ''}">
          ${state.passkeyBusy ? '<span class="vellora-spinner"></span><span>確認中...</span>' : '<span>パスキーでロック解除</span>'}
        </button>
        <button type="button" onclick="resetPasskeyAndWipeData()" class="text-[11px] text-[#6E665E] hover:underline pt-1">
          解除できない場合（端末データを初期化）
        </button>
      </div>
    </div>
  ` : '';

  root.innerHTML = `
    ${!isPortrait ? `
      <nav aria-label="月インデックス" class="flex flex-col justify-between pt-10 pb-3 pl-1 z-10 shrink-0 gap-1">
        <button type="button" onclick="setYear(-1)" title="1年前 (${state.currentYear - 1})"
          class="w-11 md:w-12 h-8 shrink-0 rounded-l-2xl index-tab flex items-center justify-center">
          ${ICONS.keyboard_arrow_up}
        </button>
        ${steppedTabsHtml}
        <button type="button" onclick="setYear(1)" title="来年 (${state.currentYear + 1})"
          class="w-11 md:w-12 h-8 shrink-0 rounded-l-2xl index-tab flex items-center justify-center">
          ${ICONS.keyboard_arrow_down}
        </button>
      </nav>
    ` : ''}

    <div class="flex-1 planner-sheet ${isPortrait ? 'rounded-[24px]' : 'rounded-[32px]'} flex flex-col h-full overflow-hidden relative z-20 border border-white/70">
      <header class="${isPortrait ? 'px-3 pt-2.5 pb-1.5' : 'px-5 pt-2.5 pb-1.5'} flex items-center justify-between shrink-0 gap-2">
        <div class="flex items-center ${isPortrait ? 'gap-2' : 'gap-2.5'} shrink-0">
          ${state.appMode === 'calendar' && state.selectedDate ? `
            <button id="header-back-btn" type="button" onclick="closeDailyToHome()" title="月間カレンダーに戻る (Esc)" aria-label="月間カレンダーに戻る"
              class="${isPortrait ? 'w-8 h-8' : 'mr-0.5 w-9 h-9'} rounded-full pill-thumb hover:scale-105 flex items-center justify-center text-[#231F1C] transition shrink-0">
              ${ICONS.arrow_back}
            </button>
          ` : ''}
          <div id="header-month-group" class="flex items-center ${isPortrait ? 'gap-2' : 'gap-2.5'} min-w-0">
            <span class="${isPortrait ? 'text-3xl' : 'text-3xl md:text-4xl'} font-bold tracking-tighter leading-none text-[#231F1C]">
              ${state.currentMonth}
            </span>
            <div class="flex flex-col justify-center min-w-0">
              <span class="${isPortrait ? 'text-xs' : 'text-xs md:text-sm'} font-semibold leading-tight text-[#231F1C] truncate">
                ${MONTH_NAMES_EN[state.currentMonth - 1]}
              </span>
              <div class="flex items-center gap-0.5 text-[11px] text-[#38322D]">
                <button type="button" onclick="setYear(-1)" title="前の年" aria-label="前の年へ"
                  class="w-4 h-4 rounded-full hover:bg-[#EAE5DC] flex items-center justify-center transition">
                  ${ICONS.chevron_left}
                </button>
                <span class="font-semibold tracking-wider text-[#231F1C]">${state.currentYear}</span>
                <button type="button" onclick="setYear(1)" title="次の年" aria-label="次の年へ"
                  class="w-4 h-4 rounded-full hover:bg-[#EAE5DC] flex items-center justify-center transition">
                  ${ICONS.chevron_right}
                </button>
              </div>
            </div>
          </div>
        </div>

        ${!isPortrait && state.appMode === 'calendar' && !state.selectedDate ? `
          <div class="flex items-center justify-end gap-2 min-w-0 flex-1 px-2">
            <div class="min-w-0 flex-1 flex justify-center">${renderSmartStatusStripHtml()}</div>
            <div class="inline-flex items-center pill-track p-0.5 rounded-full gap-0.5 shrink-0">
              ${[
                { id: 'all', label: 'すべて' },
                { id: 'class', label: '学校' },
                { id: 'deadline', label: '重要' },
                { id: 'parttime', label: '私用' },
                { id: 'personal', label: 'その他' }
              ].map(f => `
                <button type="button" onclick="setCategoryFilter('${f.id}')"
                  class="px-2.5 h-6 rounded-full text-[11px] font-semibold transition-all ${
                    state.categoryFilter === f.id ? 'pill-thumb text-[#231F1C]' : 'text-[#47413B] hover:text-[#231F1C]'
                  }">${f.label}</button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="flex items-center ${isPortrait ? 'gap-1.5' : 'gap-2'} shrink-0">
          ${(() => {
            const nowDt = new Date();
            const isAtHome = state.appMode === 'calendar' && !state.selectedDate && state.mobileHomeView === (state.mobileDefaultView || 'agenda') && state.currentYear === nowDt.getFullYear() && state.currentMonth === (nowDt.getMonth() + 1) && state.categoryFilter === 'all';
            return `
              <button id="header-home-btn" type="button" onclick="goHome()" title="ホームに戻る (H)" aria-label="ホームに戻る" ${isAtHome ? 'aria-current="page"' : ''}
                class="${isPortrait ? 'w-8 h-8' : 'w-10 h-10'} rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition ${
                  isAtHome ? 'text-[#59524A] opacity-85' : 'text-[#231F1C] ring-1 ring-[#8A7C66]/45'
                }">
                ${ICONS.home}
              </button>
            `;
          })()}

          <div class="inline-flex items-center pill-track p-1 rounded-full gap-0.5" role="tablist" aria-label="表示モード切替">
            <button type="button" role="tab" aria-selected="${state.appMode === 'calendar'}" onclick="setAppMode('calendar')" title="カレンダーモード" aria-label="カレンダーモード"
              class="${isPortrait ? 'w-8 h-7' : 'w-10 h-8'} rounded-full flex items-center justify-center transition-all ${
                state.appMode === 'calendar'
                  ? 'pill-thumb text-[#231F1C]'
                  : 'text-[#47413B] hover:text-[#231F1C]'
              }">
              ${ICONS.calendar_month}
            </button>
            <button type="button" role="tab" aria-selected="${state.appMode === 'university'}" onclick="setAppMode('university')" title="大学モード" aria-label="大学モード"
              class="${isPortrait ? 'w-8 h-7' : 'w-10 h-8'} rounded-full flex items-center justify-center transition-all ${
                state.appMode === 'university'
                  ? 'pill-thumb text-[#231F1C]'
                  : 'text-[#47413B] hover:text-[#231F1C]'
              }">
              ${ICONS.school}
            </button>
          </div>

          <button type="button" onclick="openModal('sync')" title="${state.driveAccessToken ? 'Googleアカウント・ログイン管理' : 'Googleでログイン'}" aria-label="${state.driveAccessToken ? 'Googleアカウント管理' : 'Googleでログイン'}"
            class="relative ${isPortrait ? 'w-8 h-8' : 'w-10 h-10'} rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition ${
              state.driveAccessToken ? 'text-[#244E32]' : 'text-[#224363]'
            }">
            ${state.driveAccessToken ? ICONS.account_circle : ICONS.login}
            ${state.driveAccessToken ? `<span class="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#366B47] ring-2 ring-white"></span>` : ''}
          </button>

          <button type="button" onclick="handleSyncClick()" title="${state.driveAccessToken ? (state.driveSyncStatus === 'synced' ? '同期済（タップで今すぐ再同期）' : '今すぐ同期') : '同期（要ログイン）'}" aria-label="Googleドライブと同期"
            class="${isPortrait ? 'w-8 h-8' : 'w-10 h-10'} rounded-full pill-thumb hover:scale-105 flex items-center justify-center transition ${
              state.driveSyncStatus === 'synced' && state.driveAccessToken
                ? 'text-[#244E32]'
                : state.driveSyncStatus === 'error'
                  ? 'text-[#B83B2E]'
                  : 'text-[#38322D]'
            } ${state.driveSyncStatus === 'syncing' ? 'animate-spin' : ''}">
            ${state.driveSyncStatus === 'synced' && state.driveAccessToken ? ICONS.cloud_done : ICONS.sync}
          </button>

          <button type="button" onclick="openModal('settings')" title="設定" aria-label="設定を開く"
            class="${isPortrait ? 'w-8 h-8' : 'w-10 h-10'} rounded-full pill-thumb hover:scale-105 flex items-center justify-center text-[#231F1C] transition">
            ${ICONS.tune}
          </button>
        </div>
      </header>

      ${mobileMonthStripHtml}
      <main class="flex-1 min-h-0 flex flex-col overflow-hidden">${sheetBodyHtml}</main>

      ${(() => {
        if (state.aiBannerMessage) {
          return `
            <div role="status" aria-live="polite" data-toast-type="banner" ontouchstart="onToastTouchStart(event)" ontouchmove="onToastTouchMove(event, this)" ontouchend="onToastTouchEnd(event, this)" class="vellora-toast fixed top-3 left-1/2 z-[60] max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-full flex items-center gap-2.5 text-xs font-semibold pointer-events-auto anim-toast-drop overflow-hidden">
              <span class="text-[#D4A853] shrink-0">${ICONS.auto_awesome}</span>
              <span class="truncate">${escapeHtml(state.aiBannerMessage)}</span>
              ${state.undoTrashId ? `<button type="button" onclick="restoreTrashedItem('${escapeHtml(state.undoTrashId)}')" class="vellora-toast-btn px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition">元に戻す</button>` : ''}
              <button type="button" onclick="closeBanner()" title="閉じる" class="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center shrink-0">${ICONS.close}</button>
              <span class="vellora-toast-progress"></span>
            </div>`;
        }
        if (state.swUpdateReady) {
          return `
            <div class="vellora-toast fixed top-3 left-1/2 z-[60] max-w-[92vw] sm:max-w-md px-4 py-2 rounded-full flex items-center gap-2.5 text-xs font-semibold pointer-events-auto anim-toast-drop">
              <span class="truncate">新しい更新が準備できています</span>
              <button type="button" onclick="applySwUpdate()" class="vellora-toast-btn px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition">更新</button>
            </div>`;
        }
        if (state.latestRelease) {
          return `
            <div class="vellora-toast fixed top-3 left-1/2 z-[60] max-w-[92vw] sm:max-w-md px-4 py-2 rounded-full flex items-center gap-2.5 text-xs font-semibold pointer-events-auto anim-toast-drop">
              <span class="truncate">新バージョン v${escapeHtml(state.latestRelease.version)} が公開されています</span>
              <a href="${escapeHtml(state.latestRelease.url)}" target="_blank" rel="noopener noreferrer" class="vellora-toast-btn px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition">GitHub</a>
              <button type="button" onclick="dismissLatestRelease()" title="閉じる" class="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center shrink-0">${ICONS.close}</button>
            </div>`;
        }
        if (state.needsRelogin) {
          return `
            <div class="vellora-toast fixed top-3 left-1/2 z-[60] max-w-[92vw] sm:max-w-md px-4 py-2 rounded-full flex items-center gap-2.5 text-xs font-semibold pointer-events-auto anim-toast-drop">
              <span class="truncate">Googleのセッション期限が切れました</span>
              <button type="button" onclick="handleGoogleLoginClick()" class="vellora-toast-btn px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition">再ログイン</button>
            </div>`;
        }
        if (state.isOffline) {
          return `
            <div class="vellora-toast fixed top-3 left-1/2 z-[60] max-w-[92vw] sm:max-w-md px-4 py-2 rounded-full flex items-center gap-2 text-xs font-semibold pointer-events-auto anim-toast-drop">
              <span class="w-2 h-2 rounded-full bg-[#E66A5F] shrink-0"></span>
              <span class="truncate">オフラインで表示中</span>
            </div>`;
        }
        return '';
      })()}

      <div class="fixed ${isPortrait ? 'bottom-3.5 right-3.5 gap-2' : 'bottom-7 right-7 gap-3'} z-30 flex items-center">
        <button type="button" onclick="openModal('search')" title="予定・ノートを検索 (Ctrl+K)" aria-label="予定とノートを検索"
          class="${isPortrait ? 'p-3' : 'p-3.5'} rounded-full m3-fab-light text-[#231F1C] border border-white/90 flex items-center justify-center transition-transform hover:-translate-y-0.5 active:scale-95">
          ${ICONS.search}
        </button>
        ${isPortrait && state.appMode === 'calendar' && !state.selectedDate ? `
          <button type="button" onclick="toggleMobileHomeView()" title="${state.mobileHomeView === 'calendar' ? 'スケジュール順表示に切替' : 'カレンダー表示に切替'}" aria-label="${state.mobileHomeView === 'calendar' ? 'スケジュール順表示に切替' : 'カレンダー表示に切替'}"
            class="p-3 rounded-full m3-fab-light text-[#231F1C] border border-white/90 flex items-center justify-center transition-transform hover:-translate-y-0.5 active:scale-95">
            ${state.mobileHomeView === 'calendar' ? ICONS.list_alt : ICONS.calendar_month}
          </button>
        ` : ''}
        <button type="button" onclick="jumpToToday()" title="今日へ移動 (T)" aria-label="今日へ移動"
          class="${isPortrait ? 'p-3' : 'p-3.5'} rounded-full m3-fab-light text-[#231F1C] border border-white/90 flex items-center justify-center transition-transform hover:-translate-y-0.5 active:scale-95">
          ${ICONS.today}
        </button>
        <button type="button" onclick="openModal('add')" title="新規スケジュール追加 (N)" aria-label="新規スケジュールを追加"
          class="${isPortrait ? 'p-3' : 'p-3.5'} rounded-full m3-fab-dark text-white flex items-center justify-center transition-transform hover:-translate-y-0.5 active:scale-95">
          ${ICONS.add}
        </button>
      </div>
    </div>
    ${modalHtml}
    ${lockOverlayHtml}
  `;

  Object.keys(scrollMap).forEach(k => {
    const el = document.querySelector(`[data-scroll-key="${k}"]`);
    if (el) el.scrollTop = scrollMap[k];
  });

  if (state.modal === 'search') {
    const searchEl = document.getElementById('vellora-search-input');
    if (searchEl) {
      searchEl.focus();
      searchEl.selectionStart = searchEl.selectionEnd = searchEl.value.length;
    }
  }

  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nextHeaderMonthEl = document.getElementById('header-month-group');
  const nextHeaderBackBtn = document.getElementById('header-back-btn');
  const hasHeaderBackBtn = Boolean(nextHeaderBackBtn);

  if (!prefersReducedMotion && prevHeaderMonthLeft !== null && nextHeaderMonthEl && hadHeaderBackBtn !== hasHeaderBackBtn) {
    const nextLeft = nextHeaderMonthEl.getBoundingClientRect().left;
    const dx = prevHeaderMonthLeft - nextLeft;
    if (Math.abs(dx) > 2 && typeof nextHeaderMonthEl.animate === 'function') {
      nextHeaderMonthEl.animate([
        { transform: `translateX(${dx}px)` },
        { transform: 'translateX(0px)' }
      ], {
        duration: 300,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      });
    }
    if (!hadHeaderBackBtn && hasHeaderBackBtn && nextHeaderBackBtn && typeof nextHeaderBackBtn.animate === 'function') {
      nextHeaderBackBtn.animate([
        { opacity: 0, transform: 'scale(0.66) translateX(-8px)' },
        { opacity: 1, transform: 'scale(1) translateX(0px)' }
      ], {
        duration: 240,
        delay: 45,
        easing: 'cubic-bezier(0.34, 1.35, 0.64, 1)',
        fill: 'backwards'
      });
    }
  }

  const expandRect = typeof consumeExpandRect === 'function' ? consumeExpandRect() : null;
  if (expandRect && state.selectedDate) {
    const target = document.querySelector('[data-daily-expand-root="1"]');
    if (target && typeof target.animate === 'function') {
      const tr = target.getBoundingClientRect();
      if (tr.width > 0 && tr.height > 0) {
        const dx = (expandRect.left + expandRect.width / 2) - (tr.left + tr.width / 2);
        const dy = (expandRect.top + expandRect.height / 2) - (tr.top + tr.height / 2);
        const sx = Math.max(0.12, Math.min(0.95, expandRect.width / tr.width));
        const sy = Math.max(0.12, Math.min(0.95, expandRect.height / tr.height));
        target.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.35, borderRadius: '20px' },
          { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1, borderRadius: '28px' }
        ], {
          duration: 340,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        });
      }
    }
  }

  const nextTracks = document.querySelectorAll('.pill-track');
  if (prevPills.length > 0 && prevPills.length === nextTracks.length && typeof requestAnimationFrame === 'function') {
    nextTracks.forEach((track, idx) => {
      const prev = prevPills[idx];
      const thumb = track.querySelector('.pill-thumb');
      if (!prev || !thumb) return;
      const r = thumb.getBoundingClientRect();
      const tr = track.getBoundingClientRect();
      const dx = prev.left - (r.left - tr.left);
      if (Math.abs(dx) > 2 && Math.abs(prev.trackWidth - tr.width) < 12 && r.width > 0) {
        thumb.style.transition = 'none';
        thumb.style.transformOrigin = 'left center';
        thumb.style.transform = `translateX(${dx}px) scaleX(${prev.width / r.width})`;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            thumb.style.transition = 'transform 0.28s cubic-bezier(0.34, 1.2, 0.64, 1)';
            thumb.style.transform = 'translateX(0) scaleX(1)';
          });
        });
      }
    });
  }

  if (typeof bindCollapsibleHeaders === 'function') {
    bindCollapsibleHeaders();
  }
}

render();