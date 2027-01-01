// Apple HIG Custom Pop-Up Picker & Interactive Month Calendar Date Picker
// Positioned on document.body so popovers are never clipped by modal overflow.

let activePopover = null;

function ensureGlobalListeners() {
  if (ensureGlobalListeners._done) return;
  ensureGlobalListeners._done = true;

  document.addEventListener('click', e => {
    if (!activePopover) return;
    if (activePopover.el.contains(e.target) || activePopover.trigger.contains(e.target)) return;
    closeActivePopover();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && activePopover) {
      e.stopPropagation();
      closeActivePopover();
    }
  }, true);

  window.addEventListener('resize', () => closeActivePopover());
  window.addEventListener('scroll', e => {
    if (!activePopover) return;
    if (activePopover.el === e.target || activePopover.el.contains(e.target)) return;
    // Keep popover open when scrolling inside an open modal sheet (reposition instead of closing)
    if (activePopover.trigger.closest('.modal-backdrop.open')) {
      positionPopover(activePopover.el, activePopover.trigger);
      return;
    }
    closeActivePopover();
  }, true);
}

export function closeActivePopover() {
  if (!activePopover) return;
  activePopover.el.classList.remove('open');
  activePopover.el.remove();
  activePopover.trigger.setAttribute('aria-expanded', 'false');
  activePopover = null;
}

function positionPopover(popEl, triggerEl) {
  const rect = triggerEl.getBoundingClientRect();
  popEl.style.minWidth = `${Math.max(240, rect.width)}px`;
  popEl.classList.add('open');

  const popRect = popEl.getBoundingClientRect();
  const margin = 8;

  let left = rect.left;
  if (left + popRect.width > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - popRect.width - margin);
  }

  let top = rect.bottom + 6;
  if (top + popRect.height > window.innerHeight - margin) {
    const above = rect.top - popRect.height - 6;
    top = above >= margin ? above : Math.max(margin, window.innerHeight - popRect.height - margin);
  }

  popEl.style.left = `${Math.round(left)}px`;
  popEl.style.top = `${Math.round(top)}px`;
}

/**
 * Open an Apple-style Pop-Up Menu anchored to triggerEl.
 * groups: [{ label?: string, items: [{ value, label, sub?, iconHtml? }] }]
 */
export function openOptionPicker({ triggerEl, groups, selectedValue, onSelect }) {
  ensureGlobalListeners();
  if (activePopover && activePopover.trigger === triggerEl) {
    closeActivePopover();
    return;
  }
  closeActivePopover();

  const pop = document.createElement('div');
  pop.className = 'picker-popover';
  pop.setAttribute('role', 'listbox');

  const checkSvg = `<svg class="picker-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

  pop.innerHTML = groups.map(g => {
    const header = g.label ? `<div class="picker-group-label">${g.label}</div>` : '';
    const opts = g.items.map(item => {
      const selected = String(item.value) === String(selectedValue);
      return `
        <button type="button" class="picker-option" role="option"
                data-val="${String(item.value)}" aria-selected="${selected}">
          <span class="picker-option-left">
            ${item.iconHtml || ''}
            <span style="min-width:0; display:flex; flex-direction:column;">
              <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.label}</span>
              ${item.sub ? `<span class="picker-option-sub tabular-nums">${item.sub}</span>` : ''}
            </span>
          </span>
          ${selected ? checkSvg : '<span style="width:16px; flex-shrink:0;"></span>'}
        </button>
      `;
    }).join('');
    return header + opts;
  }).join('');

  pop.querySelectorAll('.picker-option').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.val;
      closeActivePopover();
      onSelect(val);
    });
  });

  document.body.appendChild(pop);
  triggerEl.setAttribute('aria-expanded', 'true');
  positionPopover(pop, triggerEl);
  activePopover = { el: pop, trigger: triggerEl };
}

/**
 * Format YYYY-MM-DD as "2027/01/02 周六"
 */
export function formatDateDisplay(iso) {
  if (!iso) return '选择日期';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return iso;
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day} ${days[d.getDay()]}`;
}

function toISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Open an Apple Calendar-style Month Picker anchored to triggerEl.
 */
export function openCalendarPicker({ triggerEl, value, onSelect }) {
  ensureGlobalListeners();
  if (activePopover && activePopover.trigger === triggerEl) {
    closeActivePopover();
    return;
  }
  closeActivePopover();

  const todayISO = toISO(new Date());
  const selectedISO = value || todayISO;
  const baseDate = new Date(selectedISO + 'T00:00:00');
  let viewYear = isNaN(baseDate.getTime()) ? new Date().getFullYear() : baseDate.getFullYear();
  let viewMonth = isNaN(baseDate.getTime()) ? new Date().getMonth() : baseDate.getMonth();

  const pop = document.createElement('div');
  pop.className = 'picker-popover cal-popover';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', '选择日期');

  function renderMonth() {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];
    // Leading days from previous month
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ iso: toISO(d), num: prevMonthDays - i, other: true });
    }
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ iso: toISO(d), num: day, other: false });
    }
    // Trailing days to complete 6 rows or 5 rows cleanly
    while (cells.length % 7 !== 0) {
      const nextNum = cells.length - (startWeekday + daysInMonth) + 1;
      const d = new Date(viewYear, viewMonth + 1, nextNum);
      cells.push({ iso: toISO(d), num: nextNum, other: true });
    }

    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const dayBefore = new Date(); dayBefore.setDate(dayBefore.getDate() - 2);

    pop.innerHTML = `
      <div class="cal-head">
        <button type="button" class="cal-nav-btn" data-cal-nav="-1" aria-label="上个月">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <span class="t-subhead tabular-nums" style="font-weight:700;">${viewYear} 年 ${viewMonth + 1} 月</span>
        <button type="button" class="cal-nav-btn" data-cal-nav="1" aria-label="下个月">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>

      <div class="cal-quick-row">
        <button type="button" class="cal-quick-btn" data-quick-iso="${todayISO}">今天</button>
        <button type="button" class="cal-quick-btn" data-quick-iso="${toISO(yesterday)}">昨天</button>
        <button type="button" class="cal-quick-btn" data-quick-iso="${toISO(dayBefore)}">前天</button>
      </div>

      <div class="cal-weekdays">
        <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
      </div>

      <div class="cal-days">
        ${cells.map(c => {
          const classes = ['cal-day', 'tabular-nums'];
          if (c.other) classes.push('other-month');
          if (c.iso === todayISO) classes.push('is-today');
          if (c.iso === selectedISO) classes.push('is-selected');
          return `<button type="button" class="${classes.join(' ')}" data-day-iso="${c.iso}">${c.num}</button>`;
        }).join('')}
      </div>
    `;

    pop.querySelectorAll('[data-cal-nav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const delta = Number(btn.dataset.calNav);
        viewMonth += delta;
        if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
        if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
        renderMonth();
        positionPopover(pop, triggerEl);
      });
    });

    pop.querySelectorAll('[data-quick-iso], [data-day-iso]').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.quickIso || btn.dataset.dayIso;
        closeActivePopover();
        onSelect(picked);
      });
    });
  }

  renderMonth();
  document.body.appendChild(pop);
  triggerEl.setAttribute('aria-expanded', 'true');
  positionPopover(pop, triggerEl);
  activePopover = { el: pop, trigger: triggerEl };
}
