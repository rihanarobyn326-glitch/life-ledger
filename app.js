import {
  loadStore,
  saveStore,
  clearStore,
  resetStore,
  getTodayISO,
  calcWorkoutVolume,
  daysUntilDayOfMonth,
  aggregateByPeriod
} from './data.js';
import {
  fmtMoney,
  renderFinanceTrendChart,
  renderSpendingBreakdown,
  renderFitnessTrendChart,
  renderNutritionPanel,
  renderIncomeMonthlyChart
} from './charts.js';
import {
  loadSupabaseConfig,
  signInOrSignUp,
  signOutSupabase,
  isCloudConnected,
  handleAuthRedirectHash,
  pushAllToSupabase,
  pullAllFromSupabase,
  deleteCloudRow
} from './supabase-sync.js';
import { renderInstitutionLogo } from './logos.js';
import {
  openOptionPicker,
  openCalendarPicker,
  closeActivePopover,
  formatDateDisplay
} from './pickers.js';

let state = loadStore();

const ui = {
  nav: 'overview',          // overview | assets | income | accounts | transactions | fitness
  txView: 'all',            // all | fitness
  fitTab: 'workouts',       // workouts | metrics
  incomeTab: 'monthly',     // monthly | yearly | records
  incomeSource: 'all',      // all | work | side
  incomeYear: String(new Date().getFullYear()),
  selectedAccountId: 'ALL',
  txTypeFilter: 'ALL',
  txSearch: '',
  fitSearch: '',
  txSortKey: 'date',        // date | amount
  txSortDir: 'desc',        // asc | desc
  entryMode: 'finance'      // finance | fitness | nutrition
};

function persistAndAutoSync(deleted = null) {
  saveStore(state);
  if (!isCloudConnected()) return;
  (async () => {
    if (deleted) {
      await deleteCloudRow(deleted.table, deleted.col, deleted.val);
    }
    await pushAllToSupabase(state);
  })();
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function shortInstitutionMark(acc) {
  if (acc.institution.includes('招商')) return '招';
  if (acc.institution.includes('民生')) return '民';
  if (acc.institution.includes('广发')) return '广';
  if (acc.institution.includes('微信')) return '微';
  if (acc.institution.includes('支付宝')) return '支';
  if (acc.institution.includes('建设')) return '建';
  if (acc.institution.includes('中国')) return '中';
  return acc.institution.slice(0, 1);
}

function calcAssetSummary() {
  const debitAccs = state.accounts.filter(a => a.group === 'debit');
  const walletAccs = state.accounts.filter(a => a.group === 'wallet');
  const creditAccs = state.accounts.filter(a => a.group === 'credit');

  const debitTotal = debitAccs.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const walletTotal = walletAccs.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const totalAssets = debitTotal + walletTotal;

  const currentCreditDebt = creditAccs.reduce((s, a) => s + Math.abs(Math.min(0, Number(a.balance) || 0)), 0);
  const installmentRemainingTotal = creditAccs.reduce((s, a) => s + Math.max(0, Number(a.installmentRemaining) || 0), 0);
  const installmentCountTotal = creditAccs.reduce((s, a) => s + Math.max(0, Number(a.installmentCount) || 0), 0);
  const installmentMonthlyTotal = creditAccs.reduce((s, a) => s + Math.max(0, Number(a.installmentMonthly) || 0), 0);

  const totalLiabilities = currentCreditDebt + installmentRemainingTotal;
  const netWorth = totalAssets - totalLiabilities;
  const creditLimitTotal = creditAccs.reduce((s, a) => s + (Number(a.creditLimit) || 0), 0);
  const creditAvailableTotal = Math.max(0, creditLimitTotal - totalLiabilities);
  const debtRatio = totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 100) : (totalLiabilities > 0 ? 100 : 0);

  return {
    debitTotal,
    walletTotal,
    totalAssets,
    currentCreditDebt,
    installmentRemainingTotal,
    installmentCountTotal,
    installmentMonthlyTotal,
    totalLiabilities,
    netWorth,
    creditLimitTotal,
    creditAvailableTotal,
    debtRatio
  };
}

function renderKPIs(agg) {
  const periodLabels = { week: '近 7 天', month: '近 4 周', quarter: '近 3 个月', year: '本年度' };
  const pLabel = periodLabels[state.period];
  const net = agg.totalIncome - agg.totalExpense;
  const saveRate = agg.totalIncome > 0 ? Math.round((net / agg.totalIncome) * 100) : 0;

  const as = calcAssetSummary();
  const fitExpense = agg.periodTxs.filter(t => t.type === 'expense' && t.fitnessLinked).reduce((s, t) => s + t.amount, 0);

  const sortedMetrics = [...state.dailyMetrics].sort((a, b) => b.date.localeCompare(a.date));
  const latest = sortedMetrics[0];

  document.getElementById('kpiStrip').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">净资产总额</span>
        <span class="kpi-icon-badge" style="background:var(--green-tint); color:var(--green-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:${as.netWorth >= 0 ? 'var(--green-text)' : 'var(--red-text)'};">${fmtMoney(as.netWorth)}</div>
      <div class="t-footnote t-secondary">总资产 ${fmtMoney(as.totalAssets)} · ${pLabel}净结余 ${fmtMoney(net, true)}（储蓄率 ${saveRate}%）</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">信用卡总负债（含分期）</span>
        <span class="kpi-icon-badge" style="background:var(--orange-tint); color:var(--orange-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--orange-text);">${fmtMoney(as.totalLiabilities)}</div>
      <div class="t-footnote t-secondary">当期待还 ${fmtMoney(as.currentCreditDebt)} · 分期剩余 ${fmtMoney(as.installmentRemainingTotal)}</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">${pLabel}训练量</span>
        <span class="kpi-icon-badge" style="background:var(--teal-tint); color:var(--teal-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--teal-text);">${agg.totalDuration} 分钟</div>
      <div class="t-footnote t-secondary">共 ${agg.workoutCount} 次训练 · 总容量 ${agg.totalVolume.toLocaleString()} kg</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">体征与健康投入</span>
        <span class="kpi-icon-badge" style="background:var(--indigo-tint); color:var(--indigo-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v4l2.5 2.5"></path></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--indigo-text);">${latest ? latest.weight + ' kg' : '--'}</div>
      <div class="t-footnote t-secondary">体脂 ${latest && latest.bodyFat ? latest.bodyFat + '%' : '--'} · 周期健身消费 ${fmtMoney(fitExpense)}</div>
    </div>
  `;
}

function renderAssetsView() {
  const as = calcAssetSummary();

  document.getElementById('assetsKpiStrip').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">净资产总额</span>
        <span class="kpi-icon-badge" style="background:var(--green-tint); color:var(--green-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:${as.netWorth >= 0 ? 'var(--green-text)' : 'var(--red-text)'};">${fmtMoney(as.netWorth)}</div>
      <div class="t-footnote t-secondary">总资产减去当期待还与分期剩余</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">正向总资产（5 账户）</span>
        <span class="kpi-icon-badge" style="background:var(--fill-2); color:var(--accent-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--accent-text);">${fmtMoney(as.totalAssets)}</div>
      <div class="t-footnote t-secondary">储蓄卡 ${fmtMoney(as.debitTotal)} · 支付 ${fmtMoney(as.walletTotal)}</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">信用卡总负债（3 张）</span>
        <span class="kpi-icon-badge" style="background:var(--orange-tint); color:var(--orange-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--orange-text);">${fmtMoney(as.totalLiabilities)}</div>
      <div class="t-footnote t-secondary">当期 ${fmtMoney(as.currentCreditDebt)} + 分期剩余 ${fmtMoney(as.installmentRemainingTotal)}</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">分期账单汇总</span>
        <span class="kpi-icon-badge" style="background:var(--indigo-tint); color:var(--indigo-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--indigo-text);">${fmtMoney(as.installmentRemainingTotal)}</div>
      <div class="t-footnote t-secondary">共 ${as.installmentCountTotal} 笔分期 · 每期应还 ${fmtMoney(as.installmentMonthlyTotal)} · 负债率 ${as.debtRatio}%</div>
    </div>
  `;

  // 1. Positive Assets Allocation Donut + Bars
  const allocBox = document.getElementById('assetsAllocationBox');
  const assetAccs = state.accounts
    .filter(a => a.group !== 'credit' && (Number(a.balance) || 0) > 0)
    .sort((a, b) => b.balance - a.balance);

  if (!assetAccs.length) {
    allocBox.innerHTML = `
      <div style="padding:36px 12px; text-align:center; display:flex; flex-direction:column; gap:6px;">
        <div class="t-headline">尚未录入账户资产</div>
        <div class="t-footnote t-secondary">在下方「全账户资产负债表」中点击对应账户的「编辑」，填入当前余额即可生成资产占比图。</div>
      </div>
    `;
  } else {
    const palette = ['var(--accent)', 'var(--green)', 'var(--teal)', 'var(--indigo)', 'var(--orange)'];
    const total = assetAccs.reduce((s, a) => s + a.balance, 0) || 1;
    const r = 42, c = 2 * Math.PI * r;
    let offsetRatio = 0;
    const slices = assetAccs.map((a, i) => {
      const ratio = a.balance / total;
      const dash = ratio * c;
      const offset = -offsetRatio * c;
      offsetRatio += ratio;
      return `<circle cx="54" cy="54" r="${r}" fill="none" stroke="${palette[i % palette.length]}" stroke-width="14" stroke-dasharray="${dash.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" style="transform:rotate(-90deg); transform-origin:54px 54px;"><title>${a.name}：${fmtMoney(a.balance)} (${Math.round(ratio * 100)}%)</title></circle>`;
    }).join('');

    allocBox.innerHTML = `
      <div class="breakdown-wrap">
        <svg role="img" aria-label="正向资产占比图" width="108" height="108" viewBox="0 0 108 108" style="flex-shrink:0;">
          <circle cx="54" cy="54" r="${r}" fill="none" stroke="var(--fill-2)" stroke-width="14"></circle>
          ${slices}
          <text x="54" y="51" text-anchor="middle" fill="var(--label-2)" font-size="12">总资产</text>
          <text x="54" y="67" text-anchor="middle" fill="var(--label)" font-size="12" font-weight="700" class="tabular-nums">${total >= 10000 ? (total / 10000).toFixed(1) + 'w' : Math.round(total).toLocaleString()}</text>
        </svg>
        <div class="breakdown-bars">
          ${assetAccs.map((a, i) => {
            const pct = Math.round((a.balance / total) * 100);
            const col = palette[i % palette.length];
            return `
              <div style="display:flex; flex-direction:column; gap:5px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.8125rem;">
                  <span style="display:flex; align-items:center; gap:7px; min-width:0;">
                    ${renderInstitutionLogo(a.institution, 20)}
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${a.name}</span>
                  </span>
                  <span class="tabular-nums t-secondary" style="flex-shrink:0;">${fmtMoney(a.balance)} (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%; background:${col};"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // 2. Credit Card Liabilities & Installments Breakdown
  const liabBox = document.getElementById('liabilitiesBreakdownBox');
  const creditAccs = state.accounts.filter(a => a.group === 'credit');
  liabBox.innerHTML = `
    <div class="form-stack" style="gap: 14px;">
      ${creditAccs.map(acc => {
        const curDebt = Math.abs(Math.min(0, Number(acc.balance) || 0));
        const instRem = Math.max(0, Number(acc.installmentRemaining) || 0);
        const totalCardDebt = curDebt + instRem;
        const limit = Number(acc.creditLimit) || 0;
        const curPct = limit > 0 ? Math.min(100, (curDebt / limit) * 100) : (totalCardDebt > 0 ? (curDebt / totalCardDebt) * 100 : 0);
        const instPct = limit > 0 ? Math.min(100 - curPct, (instRem / limit) * 100) : (totalCardDebt > 0 ? (instRem / totalCardDebt) * 100 : 0);
        const instMeta = instRem > 0
          ? `分期剩余 ${fmtMoney(instRem)}${acc.installmentCount ? `（${acc.installmentCount} 笔` : '（'}${acc.installmentPeriodsLeft ? ` · 剩 ${acc.installmentPeriodsLeft} 期` : ''}${acc.installmentMonthly ? ` · 每期 ${fmtMoney(acc.installmentMonthly)}` : ''}）`
          : '暂无分期账单';
        return `
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span style="display:flex; align-items:center; gap:8px;">
                ${renderInstitutionLogo(acc.institution, 24)}
                <span style="font-weight:600; font-size:0.875rem;">${acc.name}</span>
              </span>
              <span class="tabular-nums" style="font-weight:700; font-size:0.875rem; color:${totalCardDebt > 0 ? 'var(--orange-text)' : 'var(--label-2)'};">
                总欠款 ${fmtMoney(totalCardDebt)}
              </span>
            </div>
            <div class="progress-track" style="display:flex; height:8px;">
              <div style="width:${curPct.toFixed(1)}%; background:var(--orange); height:100%;"></div>
              <div style="width:${instPct.toFixed(1)}%; background:var(--indigo); height:100%;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;" class="t-caption-1 t-secondary tabular-nums">
              <span>当期待还 ${fmtMoney(curDebt)}</span>
              <span>${instMeta}</span>
            </div>
          </div>
        `;
      }).join('')}
      <div class="legend-row" style="padding-top:4px; border-top:0.5px solid var(--separator);">
        <span class="legend-item"><span class="legend-dot" style="background:var(--orange);"></span>当期账单待还</span>
        <span class="legend-item"><span class="legend-dot" style="background:var(--indigo);"></span>已分期剩余金额</span>
      </div>
    </div>
  `;

  // 3. Full 8-Account Assets & Liabilities Summary Table
  const groupOrder = { debit: 1, wallet: 2, credit: 3 };
  const groupNames = { debit: '储蓄卡', wallet: '第三方支付', credit: '信用卡' };
  const sortedAccounts = [...state.accounts].sort((a, b) => groupOrder[a.group] - groupOrder[b.group]);

  const tbody = document.getElementById('assetsTableBody');
  tbody.innerHTML = sortedAccounts.map(acc => {
    const isCredit = acc.group === 'credit';
    const curDebt = isCredit ? Math.abs(Math.min(0, Number(acc.balance) || 0)) : 0;
    const instRem = isCredit ? Math.max(0, Number(acc.installmentRemaining) || 0) : 0;
    const posAsset = isCredit ? 0 : (Number(acc.balance) || 0);
    const netAcc = isCredit ? -(curDebt + instRem) : posAsset;

    let instDisplay = '<span class="t-secondary">--</span>';
    if (isCredit) {
      if (instRem > 0 || (acc.installmentCount || 0) > 0) {
        const subParts = [];
        if (acc.installmentCount) subParts.push(`${acc.installmentCount} 笔`);
        if (acc.installmentPeriodsLeft) subParts.push(`剩 ${acc.installmentPeriodsLeft} 期`);
        if (acc.installmentMonthly) subParts.push(`每期 ${fmtMoney(acc.installmentMonthly)}`);
        instDisplay = `
          <div class="tabular-nums" style="font-weight:600; color:var(--indigo-text);">${fmtMoney(instRem)}</div>
          ${subParts.length ? `<div class="t-caption-1 t-secondary tabular-nums">${subParts.join(' · ')}</div>` : ''}
        `;
      } else {
        instDisplay = '<span class="t-secondary tabular-nums">¥0.00</span>';
      }
    }

    return `
      <tr>
        <td>
          <div style="display:flex; align-items:center; gap:9px;">
            ${renderInstitutionLogo(acc.institution, 28)}
            <div>
              <div style="font-weight:600;">${acc.name}</div>
              ${acc.note ? `<div class="t-caption-1 t-secondary">${acc.note}</div>` : ''}
            </div>
          </div>
        </td>
        <td><span class="pill-tag">${groupNames[acc.group]}</span></td>
        <td class="num-col tabular-nums" style="font-weight:600; color:${posAsset > 0 ? 'var(--label)' : 'var(--label-2)'};">
          ${isCredit ? '--' : fmtMoney(posAsset)}
        </td>
        <td class="num-col tabular-nums" style="color:${curDebt > 0 ? 'var(--orange-text)' : 'var(--label-2)'};">
          ${isCredit ? fmtMoney(curDebt) : '--'}
        </td>
        <td class="num-col">${instDisplay}</td>
        <td class="num-col tabular-nums" style="font-weight:700; color:${netAcc > 0 ? 'var(--green-text)' : (netAcc < 0 ? 'var(--red-text)' : 'var(--label-2)')};">
          ${fmtMoney(netAcc, true)}
        </td>
        <td class="num-col">
          <button type="button" class="btn btn--plain" style="min-height:32px;" data-asset-edit="${acc.id}">编辑</button>
        </td>
      </tr>
    `;
  }).join('') + `
    <tr style="background:var(--fill-3); font-weight:700;">
      <td colspan="2">合计汇总（8 个账户）</td>
      <td class="num-col tabular-nums" style="color:var(--accent-text);">${fmtMoney(as.totalAssets)}</td>
      <td class="num-col tabular-nums" style="color:var(--orange-text);">${fmtMoney(as.currentCreditDebt)}</td>
      <td class="num-col tabular-nums" style="color:var(--indigo-text);">${fmtMoney(as.installmentRemainingTotal)}</td>
      <td class="num-col tabular-nums" style="color:${as.netWorth >= 0 ? 'var(--green-text)' : 'var(--red-text)'};">${fmtMoney(as.netWorth, true)}</td>
      <td class="num-col"></td>
    </tr>
  `;

  tbody.querySelectorAll('[data-asset-edit]').forEach(btn => {
    btn.addEventListener('click', () => openAccountEditModal(btn.dataset.assetEdit));
  });
}

function renderOverviewLists() {
  const creditListEl = document.getElementById('overviewCreditList');
  const credits = state.accounts.filter(a => a.group === 'credit');
  creditListEl.innerHTML = credits.map(acc => {
    const debt = Math.abs(Math.min(0, acc.balance));
    const instRem = Math.max(0, Number(acc.installmentRemaining) || 0);
    const totalUsed = debt + instRem;
    const usedPct = acc.creditLimit ? Math.min(100, Math.round((totalUsed / acc.creditLimit) * 100)) : 0;
    const dueDays = daysUntilDayOfMonth(acc.dueDay);
    return `
      <button type="button" class="list-row list-row--interactive" data-jump-account="${acc.id}">
        ${renderInstitutionLogo(acc.institution, 36)}
        <span class="row-main">
          <span style="font-weight:600;">${acc.name}</span>
          <span class="t-caption-1 t-secondary">账单 ${acc.statementDay || '-'}日 · 还款 ${acc.dueDay || '-'}日${dueDays !== null ? `（剩 ${dueDays} 天）` : ''}${instRem > 0 ? ` · 分期剩 ${fmtMoney(instRem)}` : ''}</span>
        </span>
        <span class="row-trailing">
          <span style="text-align:right;">
            <div class="tabular-nums" style="font-weight:600; color:var(--orange-text);">${fmtMoney(totalUsed)}</div>
            <div class="t-caption-1 t-secondary tabular-nums">已用 ${usedPct}%</div>
          </span>
          <span class="chevron" aria-hidden="true">›</span>
        </span>
      </button>
    `;
  }).join('');

  creditListEl.querySelectorAll('[data-jump-account]').forEach(btn => {
    btn.addEventListener('click', () => {
      ui.selectedAccountId = btn.dataset.jumpAccount;
      ui.nav = 'transactions';
      renderAll();
    });
  });

  const accMap = new Map(state.accounts.map(a => [a.id, a]));
  const recentTxs = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const txListEl = document.getElementById('overviewRecentTxList');
  txListEl.innerHTML = recentTxs.length ? recentTxs.map(tx => {
    const acc = accMap.get(tx.accountId);
    const target = accMap.get(tx.targetAccountId);
    const subtitle = tx.type === 'repayment' && target ? `${acc?.name || ''} → ${target.name}` : `${acc?.name || ''} · ${tx.date}`;
    const amtColor = tx.type === 'income' ? 'var(--green-text)' : (tx.type === 'repayment' ? 'var(--accent-text)' : 'var(--label)');
    const prefix = tx.type === 'income' ? '+' : (tx.type === 'repayment' ? '还款 ' : '-');
    return `
      <button type="button" class="list-row list-row--interactive" data-edit-recent-tx="${tx.id}" title="点击编辑该笔流水">
        ${acc ? renderInstitutionLogo(acc.institution, 34) : renderInstitutionLogo('账', 34)}
        <span class="row-main">
          <span style="font-weight:600;">${tx.category}${tx.note ? ' · ' + tx.note : ''}</span>
          <span class="t-caption-1 t-secondary">${subtitle}</span>
        </span>
        <span class="row-trailing">
          <span class="tabular-nums" style="font-weight:600; color:${amtColor}; flex-shrink:0;">${prefix}${fmtMoney(tx.amount)}</span>
          <span class="chevron" aria-hidden="true">›</span>
        </span>
      </button>
    `;
  }).join('') : `<div class="list-row"><span class="t-footnote t-secondary">暂无流水，点击右上角「记一笔」开始记录今天的第一笔账单。</span></div>`;

  txListEl.querySelectorAll('[data-edit-recent-tx]').forEach(btn => {
    btn.addEventListener('click', () => openEditTransaction(btn.dataset.editRecentTx));
  });
}

function renderAccountsView() {
  const groups = [
    { key: 'credit', title: '信用卡（3 张）' },
    { key: 'wallet', title: '第三方支付（2 个）' },
    { key: 'debit',  title: '储蓄卡（3 张）' }
  ];

  const container = document.getElementById('accountsContainer');
  container.innerHTML = groups.map(g => {
    const list = state.accounts.filter(a => a.group === g.key);
    const subtotal = g.key === 'credit'
      ? list.reduce((s, a) => s + Math.abs(Math.min(0, a.balance)) + Math.max(0, Number(a.installmentRemaining) || 0), 0)
      : list.reduce((s, a) => s + a.balance, 0);
    return `
      <section>
        <div class="list-section-header">
          <span>${g.title}</span>
          <span class="tabular-nums">${g.key === 'credit' ? '总负债合计（含分期） ' + fmtMoney(subtotal) : '余额合计 ' + fmtMoney(subtotal)}</span>
        </div>
        <div class="list">
          ${list.map(acc => {
            const isCredit = acc.group === 'credit';
            const debt = Math.abs(Math.min(0, acc.balance));
            const instRem = isCredit ? Math.max(0, Number(acc.installmentRemaining) || 0) : 0;
            const totalUsed = debt + instRem;
            const usedPct = isCredit && acc.creditLimit ? Math.min(100, Math.round((totalUsed / acc.creditLimit) * 100)) : 0;
            const dueDays = isCredit ? daysUntilDayOfMonth(acc.dueDay) : null;
            const instBadge = isCredit && (instRem > 0 || (acc.installmentCount || 0) > 0)
              ? `<div class="t-caption-1 tabular-nums" style="color:var(--indigo-text); margin-top:3px; font-weight:500;">分期剩余 ${fmtMoney(instRem)}${acc.installmentCount ? ` · ${acc.installmentCount} 笔` : ''}${acc.installmentPeriodsLeft ? ` · 剩 ${acc.installmentPeriodsLeft} 期` : ''}${acc.installmentMonthly ? ` · 每期 ${fmtMoney(acc.installmentMonthly)}` : ''}</div>`
              : '';
            return `
              <div class="list-row" style="flex-wrap:wrap;">
                ${renderInstitutionLogo(acc.institution, 38)}
                <div class="row-main">
                  <div style="font-weight:600;">${acc.name}</div>
                  <div class="t-footnote t-secondary">
                    ${isCredit
                      ? `账单日 每月 ${acc.statementDay || '-'} 日 · 还款日 每月 ${acc.dueDay || '-'} 日${dueDays !== null ? `（距还款 ${dueDays} 天）` : ''}`
                      : (acc.note || acc.institution)}
                  </div>
                  ${instBadge}
                  ${isCredit && acc.creditLimit ? `
                    <div style="display:flex; align-items:center; gap:10px; margin-top:6px; max-width:360px;">
                      <div class="progress-track" style="flex:1;">
                        <div class="progress-fill" style="width:${usedPct}%; background:${usedPct > 75 ? 'var(--red)' : 'var(--orange)'};"></div>
                      </div>
                      <span class="t-caption-1 t-secondary tabular-nums">可用 ${fmtMoney(Math.max(0, acc.creditLimit - totalUsed))} / ${fmtMoney(acc.creditLimit)}</span>
                    </div>
                  ` : ''}
                </div>
                <div class="row-trailing">
                  <div style="text-align:right;">
                    <div class="tabular-nums" style="font-size:1.0625rem; font-weight:700; color:${isCredit ? 'var(--orange-text)' : 'var(--label)'};">
                      ${isCredit ? '总待还 ' + fmtMoney(totalUsed) : fmtMoney(acc.balance)}
                    </div>
                    ${isCredit && instRem > 0 ? `<div class="t-caption-1 t-secondary tabular-nums">当期 ${fmtMoney(debt)}</div>` : ''}
                  </div>
                  <button type="button" class="btn btn--tinted" data-filter-acc="${acc.id}" style="min-height:36px;">查流水</button>
                  <button type="button" class="btn btn--plain" data-edit-acc="${acc.id}" style="min-height:36px;">设置</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }).join('');

  container.querySelectorAll('[data-filter-acc]').forEach(btn => {
    btn.addEventListener('click', () => {
      ui.selectedAccountId = btn.dataset.filterAcc;
      ui.nav = 'transactions';
      renderAll();
    });
  });

  container.querySelectorAll('[data-edit-acc]').forEach(btn => {
    btn.addEventListener('click', () => openAccountEditModal(btn.dataset.editAcc));
  });
}

function renderTransactionsView() {
  const accMap = new Map(state.accounts.map(a => [a.id, a]));
  const q = ui.txSearch.trim().toLowerCase();

  let rows = state.transactions.filter(tx => {
    if (ui.txView === 'fitness' && !tx.fitnessLinked) return false;
    if (ui.selectedAccountId !== 'ALL' && tx.accountId !== ui.selectedAccountId && tx.targetAccountId !== ui.selectedAccountId) return false;
    if (ui.txTypeFilter !== 'ALL' && tx.type !== ui.txTypeFilter) return false;
    if (!q) return true;
    const acc = accMap.get(tx.accountId);
    const target = accMap.get(tx.targetAccountId);
    return `${tx.date} ${tx.category} ${tx.note} ${acc?.name || ''} ${target?.name || ''}`.toLowerCase().includes(q);
  });

  rows.sort((a, b) => {
    const dir = ui.txSortDir === 'asc' ? 1 : -1;
    if (ui.txSortKey === 'amount') return (a.amount - b.amount) * dir;
    return a.date.localeCompare(b.date) * dir;
  });

  // Update sort indicators on headers
  document.querySelectorAll('th.sortable').forEach(th => {
    const base = th.dataset.sort === 'date' ? '日期' : '金额';
    th.textContent = th.dataset.sort === ui.txSortKey ? `${base} ${ui.txSortDir === 'desc' ? '↓' : '↑'}` : base;
  });

  const tbody = document.getElementById('txTableBody');
  tbody.innerHTML = rows.length ? rows.map(tx => {
    const acc = accMap.get(tx.accountId);
    const target = accMap.get(tx.targetAccountId);
    const accLabel = tx.type === 'repayment' && target ? `${acc?.name || ''} → ${target.name}` : (acc?.name || '未知账户');

    let amtColor = 'var(--label)';
    let prefix = '-';
    if (tx.type === 'income') { amtColor = 'var(--green-text)'; prefix = '+'; }
    else if (tx.type === 'repayment') { amtColor = 'var(--accent-text)'; prefix = '还款 '; }

    return `
      <tr>
        <td class="tabular-nums t-secondary">${tx.date}</td>
        <td>
          <span class="pill-tag" style="padding:3px 10px 3px 4px;">
            ${acc ? renderInstitutionLogo(acc.institution, 20) : ''}
            <span>${accLabel}</span>
          </span>
        </td>
        <td>
          <span style="font-weight:500;">${tx.category}</span>
          ${tx.fitnessLinked ? `<span class="pill-tag pill-tag--teal" style="margin-left:6px;">健身</span>` : ''}
          ${tx.type === 'repayment' ? `<span class="pill-tag pill-tag--accent" style="margin-left:6px;">还款</span>` : ''}
        </td>
        <td class="t-secondary">${tx.note || '--'}</td>
        <td class="num-col tabular-nums" style="font-weight:600; color:${amtColor};">${prefix}${fmtMoney(tx.amount)}</td>
        <td class="num-col" style="white-space:nowrap;">
          <button type="button" class="btn btn--plain" style="min-height:32px;" data-edit-tx="${tx.id}">编辑</button>
          <button type="button" class="btn btn--plain" style="color:var(--red-text); min-height:32px;" data-del-tx="${tx.id}">删除</button>
        </td>
      </tr>
    `;
  }).join('') : `<tr><td colspan="6" class="t-secondary" style="text-align:center; padding:32px;">当前筛选下暂无财务流水</td></tr>`;

  tbody.querySelectorAll('[data-edit-tx]').forEach(btn => {
    btn.addEventListener('click', () => openEditTransaction(btn.dataset.editTx));
  });
  tbody.querySelectorAll('[data-del-tx]').forEach(btn => {
    btn.addEventListener('click', () => deleteTransaction(btn.dataset.delTx));
  });
}

function renderFitnessView() {
  const thead = document.getElementById('fitTableHead');
  const tbody = document.getElementById('fitTableBody');
  const q = ui.fitSearch.trim().toLowerCase();

  if (ui.fitTab === 'workouts') {
    const rows = [...state.workouts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter(w => {
        if (!q) return true;
        const setsTxt = (w.sets || []).map(s => s.exercise).join(' ');
        return `${w.date} ${w.type} ${w.title} ${w.note} ${setsTxt}`.toLowerCase().includes(q);
      });

    thead.innerHTML = `
      <tr>
        <th>日期</th>
        <th>类型</th>
        <th>训练主题与动作明细</th>
        <th class="num-col">时长</th>
        <th class="num-col">总容量</th>
        <th class="num-col">消耗</th>
        <th class="num-col">操作</th>
      </tr>
    `;

    tbody.innerHTML = rows.length ? rows.map(w => {
      const vol = calcWorkoutVolume(w);
      const chips = (w.sets || []).map(s =>
        `<span class="set-chip tabular-nums">${s.exercise} ${s.sets}×${s.reps}×${s.weight}kg</span>`
      ).join('');
      return `
        <tr>
          <td class="tabular-nums t-secondary">${w.date}</td>
          <td><span class="pill-tag pill-tag--teal">${w.type}</span></td>
          <td>
            <div style="font-weight:600;">${w.title}</div>
            ${chips ? `<div class="set-chips">${chips}</div>` : ''}
            ${w.note ? `<div class="t-caption-1 t-secondary" style="margin-top:4px;">${w.note}</div>` : ''}
          </td>
          <td class="num-col tabular-nums">${w.duration} 分</td>
          <td class="num-col tabular-nums" style="font-weight:600; color:var(--teal-text);">${vol > 0 ? vol.toLocaleString() + ' kg' : '--'}</td>
          <td class="num-col tabular-nums">${w.calories} kcal</td>
          <td class="num-col" style="white-space:nowrap;">
            <button type="button" class="btn btn--plain" style="min-height:32px;" data-edit-wk="${w.id}">编辑</button>
            <button type="button" class="btn btn--plain" style="color:var(--red-text); min-height:32px;" data-del-wk="${w.id}">删除</button>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="7" class="t-secondary" style="text-align:center; padding:32px;">暂无匹配的健身记录</td></tr>`;

    tbody.querySelectorAll('[data-edit-wk]').forEach(btn => {
      btn.addEventListener('click', () => openEditWorkout(btn.dataset.editWk));
    });
    tbody.querySelectorAll('[data-del-wk]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delWk;
        state.workouts = state.workouts.filter(w => w.id !== id);
        persistAndAutoSync({ table: 'workouts', col: 'client_id', val: id });
        showToast('已删除训练记录');
        renderAll();
      });
    });
  } else {
    const rows = [...state.dailyMetrics]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter(m => !q || `${m.date} ${m.note}`.toLowerCase().includes(q));

    thead.innerHTML = `
      <tr>
        <th>日期</th>
        <th class="num-col">体重</th>
        <th class="num-col">体脂率</th>
        <th class="num-col">摄入热量</th>
        <th class="num-col">蛋白质 / 碳水 / 脂肪</th>
        <th>备注</th>
        <th class="num-col">操作</th>
      </tr>
    `;

    tbody.innerHTML = rows.length ? rows.map(m => `
      <tr>
        <td class="tabular-nums t-secondary">${m.date}</td>
        <td class="num-col tabular-nums" style="font-weight:700; color:var(--indigo-text);">${m.weight} kg</td>
        <td class="num-col tabular-nums">${m.bodyFat ? m.bodyFat + '%' : '--'}</td>
        <td class="num-col tabular-nums" style="font-weight:600;">${m.calories} kcal</td>
        <td class="num-col tabular-nums t-footnote">
          <span style="color:var(--teal-text);">蛋 ${m.protein}g</span> ·
          <span style="color:var(--orange-text);">碳 ${m.carbs}g</span> ·
          <span style="color:var(--indigo-text);">脂 ${m.fat}g</span>
        </td>
        <td class="t-secondary">${m.note || '--'}</td>
        <td class="num-col" style="white-space:nowrap;">
          <button type="button" class="btn btn--plain" style="min-height:32px;" data-edit-dm="${m.date}">编辑</button>
          <button type="button" class="btn btn--plain" style="color:var(--red-text); min-height:32px;" data-del-dm="${m.id}">删除</button>
        </td>
      </tr>
    `).join('') : `<tr><td colspan="7" class="t-secondary" style="text-align:center; padding:32px;">暂无体征与饮食记录</td></tr>`;

    tbody.querySelectorAll('[data-edit-dm]').forEach(btn => {
      btn.addEventListener('click', () => openEditMetric(btn.dataset.editDm));
    });
    tbody.querySelectorAll('[data-del-dm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = state.dailyMetrics.find(m => m.id === btn.dataset.delDm);
        state.dailyMetrics = state.dailyMetrics.filter(m => m.id !== btn.dataset.delDm);
        persistAndAutoSync(target ? { table: 'daily_metrics', col: 'metric_date', val: target.date } : null);
        showToast('已删除体征记录');
        renderAll();
      });
    });
  }
}

const TX_FILTER_TYPE_OPTIONS = [
  { value: 'ALL', label: '全部类型' },
  { value: 'expense', label: '仅支出' },
  { value: 'income', label: '仅收入' },
  { value: 'repayment', label: '信用卡还款' }
];

function populateAccountSelects() {
  syncFilterPickerDisplays();
  syncFormPickerDisplays();
}

function syncFilterPickerDisplays() {
  const accDisp = document.getElementById('accountFilterDisplay');
  if (accDisp) {
    if (ui.selectedAccountId === 'ALL') {
      accDisp.innerHTML = `<span class="picker-trigger-text">全部账户 (${state.accounts.length})</span>`;
    } else {
      const acc = state.accounts.find(a => a.id === ui.selectedAccountId);
      accDisp.innerHTML = acc
        ? `${renderInstitutionLogo(acc.institution, 20)}<span class="picker-trigger-text">${acc.name}</span>`
        : `<span class="picker-trigger-text">全部账户 (${state.accounts.length})</span>`;
    }
  }

  const typeDisp = document.getElementById('txTypeFilterDisplay');
  if (typeDisp) {
    const found = TX_FILTER_TYPE_OPTIONS.find(o => o.value === ui.txTypeFilter) || TX_FILTER_TYPE_OPTIONS[0];
    typeDisp.innerHTML = `<span class="picker-trigger-text">${found.label}</span>`;
  }
}

const TX_TYPE_OPTIONS = [
  { value: 'expense', label: '日常支出', sub: '消费、餐饮、健身与日常开支' },
  { value: 'income', label: '收入入账', sub: '工资、奖金、副业与理财收益' },
  { value: 'repayment', label: '信用卡还款转账', sub: '从储蓄卡/支付划转至信用卡' }
];

const CATEGORY_OPTIONS = [
  { value: '餐饮轻食', label: '餐饮轻食' },
  { value: '健身补剂/装备', label: '健身补剂/装备' },
  { value: '交通出行', label: '交通出行' },
  { value: '居家日用', label: '居家日用' },
  { value: '数码娱乐', label: '数码娱乐' },
  { value: '医疗健康', label: '医疗健康' }
];

const INCOME_CATEGORY_GROUPS = [
  {
    label: '工作收入',
    items: [
      { value: '工作收入 · 工资薪金', label: '工作收入 · 工资薪金', sub: '月薪 / 基本工资' },
      { value: '工作收入 · 绩效/年终奖', label: '工作收入 · 绩效/年终奖', sub: '季度奖 / 年终奖 / 提成' },
      { value: '工作收入 · 津贴/报销', label: '工作收入 · 津贴/报销', sub: '补贴 / 差旅餐补' }
    ]
  },
  {
    label: '副业收入',
    items: [
      { value: '副业收入 · 项目/外包', label: '副业收入 · 项目/外包', sub: '接单 / 技术或设计服务' },
      { value: '副业收入 · 自媒体/内容', label: '副业收入 · 自媒体/内容', sub: '广告 / 流量分成 / 专栏' },
      { value: '副业收入 · 咨询/兼职', label: '副业收入 · 咨询/兼职', sub: '顾问 / 授课 / 兼职劳务' },
      { value: '副业收入 · 投资理财', label: '副业收入 · 投资理财', sub: '股息 / 基金收益 / 利息' },
      { value: '副业收入 · 其他副业', label: '副业收入 · 其他副业', sub: '闲置变现 / 其他额外收入' }
    ]
  }
];

function classifyIncomeBucket(category = '') {
  const c = String(category);
  if (c.includes('副业') || c.includes('理财') || c.includes('外包') || c.includes('自媒体') || c.includes('兼职') || c.includes('投资')) {
    return 'side';
  }
  return 'work';
}

function getIncomeYears() {
  const curY = new Date().getFullYear();
  const startY = Math.min(2026, curY);
  const set = new Set();
  for (let y = startY; y <= curY; y++) set.add(String(y));
  state.transactions.filter(t => t.type === 'income' && t.date).forEach(t => set.add(t.date.slice(0, 4)));
  return [...set].sort((a, b) => b.localeCompare(a));
}

function renderIncomeView() {
  const allIncome = state.transactions.filter(t => t.type === 'income');
  const years = getIncomeYears();
  if (!years.includes(ui.incomeYear)) ui.incomeYear = years[0];
  const selYear = ui.incomeYear;

  const yearDisp = document.getElementById('incomeYearDisplay');
  if (yearDisp) yearDisp.innerHTML = `<span class="picker-trigger-text tabular-nums">${selYear} 年</span>`;

  // Monthly 1..12 aggregation for selected year
  const monthlyRows = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const prefix = `${selYear}-${String(m).padStart(2, '0')}`;
    const txs = allIncome.filter(t => t.date && t.date.startsWith(prefix));
    const workTxs = txs.filter(t => classifyIncomeBucket(t.category) === 'work');
    const sideTxs = txs.filter(t => classifyIncomeBucket(t.category) === 'side');
    const work = workTxs.reduce((s, t) => s + t.amount, 0);
    const side = sideTxs.reduce((s, t) => s + t.amount, 0);
    return {
      month: m,
      label: `${selYear} 年 ${m} 月`,
      work,
      side,
      total: work + side,
      workCount: workTxs.length,
      sideCount: sideTxs.length
    };
  });

  const yearWork = monthlyRows.reduce((s, r) => s + r.work, 0);
  const yearSide = monthlyRows.reduce((s, r) => s + r.side, 0);
  const yearTotal = yearWork + yearSide;
  const sideRatio = yearTotal > 0 ? Math.round((yearSide / yearTotal) * 100) : 0;
  const activeSideMonths = monthlyRows.filter(r => r.side > 0).length;
  const nowMonth = new Date().getMonth() + 1;
  const curMonthRow = monthlyRows[nowMonth - 1];
  const hasCurMonthSide = curMonthRow && curMonthRow.side > 0;

  // 4 KPI Cards
  document.getElementById('incomeKpiStrip').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">${selYear} 年总收入</span>
        <span class="kpi-icon-badge" style="background:var(--green-tint); color:var(--green-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--green-text);">${fmtMoney(yearTotal)}</div>
      <div class="t-footnote t-secondary">共 ${allIncome.filter(t => t.date?.startsWith(selYear)).length} 笔入账 · 月均 ${fmtMoney(yearTotal / 12)}</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">${selYear} 年工作收入</span>
        <span class="kpi-icon-badge" style="background:var(--fill-2); color:var(--accent-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"></rect><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"></path></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums">${fmtMoney(yearWork)}</div>
      <div class="t-footnote t-secondary">占年度总收入 ${yearTotal > 0 ? 100 - sideRatio : 0}%</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">${selYear} 年副业收入</span>
        <span class="kpi-icon-badge" style="background:var(--indigo-tint); color:var(--indigo-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--indigo-text);">${fmtMoney(yearSide)}</div>
      <div class="t-footnote t-secondary">占年度总收入 ${sideRatio}% · ${selYear === String(new Date().getFullYear()) ? (hasCurMonthSide ? `${nowMonth} 月已有新副业进账` : `${nowMonth} 月暂无副业`) : `共 ${monthlyRows.reduce((s, r) => s + r.sideCount, 0)} 笔`}</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-head">
        <span class="t-footnote t-secondary">副业覆盖月份</span>
        <span class="kpi-icon-badge" style="background:var(--teal-tint); color:var(--teal-text);" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        </span>
      </div>
      <div class="kpi-val tabular-nums" style="color:var(--teal-text);">${activeSideMonths} / 12 个月</div>
      <div class="t-footnote t-secondary">单月最高副业 ${fmtMoney(Math.max(0, ...monthlyRows.map(r => r.side)))}</div>
    </div>
  `;

  // Chart
  document.getElementById('incomeChartTitle').textContent = `${selYear} 年月度工作收入与副业收入趋势`;
  document.getElementById('incomeChartCaption').textContent = `工作收入 ${fmtMoney(yearWork)}，副业收入 ${fmtMoney(yearSide)}（${activeSideMonths} 个月有副业进账）`;
  renderIncomeMonthlyChart(document.getElementById('incomeChartBox'), selYear, monthlyRows);

  // Table
  const thead = document.getElementById('incomeTableHead');
  const tbody = document.getElementById('incomeTableBody');
  const filterWrap = document.getElementById('incomeFilterWrap');
  filterWrap.style.display = ui.incomeTab === 'records' ? 'flex' : 'none';

  if (ui.incomeTab === 'monthly') {
    thead.innerHTML = `
      <tr>
        <th>月份</th>
        <th class="num-col">工作收入</th>
        <th class="num-col">副业收入</th>
        <th class="num-col">当月总收入</th>
        <th class="num-col">副业占比</th>
        <th>当月副业状态</th>
      </tr>
    `;
    tbody.innerHTML = monthlyRows.map(r => {
      const pct = r.total > 0 ? Math.round((r.side / r.total) * 100) : 0;
      const statusHtml = r.side > 0
        ? `<span class="pill-tag" style="background:var(--indigo-tint); color:var(--indigo-text);">有新副业 · ${r.sideCount} 笔</span>`
        : `<span class="t-caption-1 t-secondary">暂无副业</span>`;
      const isCur = selYear === String(new Date().getFullYear()) && r.month === nowMonth;
      return `
        <tr>
          <td class="tabular-nums" style="font-weight:${isCur ? '700' : '500'};">${r.label}${isCur ? ' <span class="pill-tag pill-tag--accent" style="margin-left:4px;">本月</span>' : ''}</td>
          <td class="num-col tabular-nums" style="color:${r.work > 0 ? 'var(--green-text)' : 'var(--label-2)'}; font-weight:${r.work > 0 ? '600' : '400'};">${fmtMoney(r.work)}</td>
          <td class="num-col tabular-nums" style="color:${r.side > 0 ? 'var(--indigo-text)' : 'var(--label-2)'}; font-weight:${r.side > 0 ? '600' : '400'};">${fmtMoney(r.side)}</td>
          <td class="num-col tabular-nums" style="font-weight:600;">${fmtMoney(r.total)}</td>
          <td class="num-col tabular-nums t-secondary">${pct}%</td>
          <td>${statusHtml}</td>
        </tr>
      `;
    }).join('') + `
      <tr style="background:var(--fill-3); font-weight:700;">
        <td>${selYear} 年合计</td>
        <td class="num-col tabular-nums" style="color:var(--green-text);">${fmtMoney(yearWork)}</td>
        <td class="num-col tabular-nums" style="color:var(--indigo-text);">${fmtMoney(yearSide)}</td>
        <td class="num-col tabular-nums">${fmtMoney(yearTotal)}</td>
        <td class="num-col tabular-nums">${sideRatio}%</td>
        <td class="tabular-nums" style="color:var(--teal-text);">${activeSideMonths} 个月有副业</td>
      </tr>
    `;
  } else if (ui.incomeTab === 'yearly') {
    const yearlyRows = years.map(y => {
      const yTxs = allIncome.filter(t => t.date && t.date.startsWith(y));
      const wTxs = yTxs.filter(t => classifyIncomeBucket(t.category) === 'work');
      const sTxs = yTxs.filter(t => classifyIncomeBucket(t.category) === 'side');
      const work = wTxs.reduce((s, t) => s + t.amount, 0);
      const side = sTxs.reduce((s, t) => s + t.amount, 0);
      const sideMonths = new Set(sTxs.map(t => t.date.slice(0, 7))).size;
      return { year: y, work, side, total: work + side, sideCount: sTxs.length, sideMonths };
    });

    thead.innerHTML = `
      <tr>
        <th>年份</th>
        <th class="num-col">年度工作收入</th>
        <th class="num-col">年度副业收入</th>
        <th class="num-col">年度总收入</th>
        <th class="num-col">副业占比</th>
        <th>年度副业情况</th>
      </tr>
    `;
    tbody.innerHTML = yearlyRows.map(r => {
      const pct = r.total > 0 ? Math.round((r.side / r.total) * 100) : 0;
      const badge = r.side > 0
        ? `<span class="pill-tag" style="background:var(--indigo-tint); color:var(--indigo-text);">共 ${r.sideCount} 笔 · 覆盖 ${r.sideMonths} 个月</span>`
        : `<span class="t-caption-1 t-secondary">当年无副业收入</span>`;
      return `
        <tr>
          <td class="tabular-nums" style="font-weight:700;">${r.year} 年</td>
          <td class="num-col tabular-nums" style="color:var(--green-text); font-weight:600;">${fmtMoney(r.work)}</td>
          <td class="num-col tabular-nums" style="color:var(--indigo-text); font-weight:600;">${fmtMoney(r.side)}</td>
          <td class="num-col tabular-nums" style="font-weight:700;">${fmtMoney(r.total)}</td>
          <td class="num-col tabular-nums t-secondary">${pct}%</td>
          <td>${badge}</td>
        </tr>
      `;
    }).join('');
  } else {
    const accMap = new Map(state.accounts.map(a => [a.id, a]));
    const rows = [...allIncome]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter(tx => ui.incomeSource === 'all' || classifyIncomeBucket(tx.category) === ui.incomeSource);

    thead.innerHTML = `
      <tr>
        <th>日期</th>
        <th>来源类型</th>
        <th>入账账户</th>
        <th>分类与备注</th>
        <th class="num-col">金额</th>
        <th class="num-col">操作</th>
      </tr>
    `;
    tbody.innerHTML = rows.length ? rows.map(tx => {
      const acc = accMap.get(tx.accountId);
      const isSide = classifyIncomeBucket(tx.category) === 'side';
      return `
        <tr>
          <td class="tabular-nums t-secondary">${tx.date}</td>
          <td>
            <span class="pill-tag" style="${isSide ? 'background:var(--indigo-tint); color:var(--indigo-text);' : 'background:var(--green-tint); color:var(--green-text);'}">
              ${isSide ? '副业收入' : '工作收入'}
            </span>
          </td>
          <td>
            <span class="pill-tag" style="padding:3px 10px 3px 4px;">
              ${acc ? renderInstitutionLogo(acc.institution, 20) : ''}
              <span>${acc?.name || '未知账户'}</span>
            </span>
          </td>
          <td>
            <div style="font-weight:500;">${tx.category}</div>
            ${tx.note ? `<div class="t-caption-1 t-secondary">${tx.note}</div>` : ''}
          </td>
          <td class="num-col tabular-nums" style="font-weight:700; color:${isSide ? 'var(--indigo-text)' : 'var(--green-text)'};">+${fmtMoney(tx.amount)}</td>
          <td class="num-col" style="white-space:nowrap;">
            <button type="button" class="btn btn--plain" style="min-height:32px;" data-edit-inc="${tx.id}">编辑</button>
            <button type="button" class="btn btn--plain" style="color:var(--red-text); min-height:32px;" data-del-inc="${tx.id}">删除</button>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="6" class="t-secondary" style="text-align:center; padding:32px;">暂无收入记录，点击右上角「记录工作收入」或「记录副业收入」开始添加。</td></tr>`;

    tbody.querySelectorAll('[data-edit-inc]').forEach(btn => {
      btn.addEventListener('click', () => openEditTransaction(btn.dataset.editInc));
    });
    tbody.querySelectorAll('[data-del-inc]').forEach(btn => {
      btn.addEventListener('click', () => deleteTransaction(btn.dataset.delInc));
    });
  }
}

const WORKOUT_TYPE_OPTIONS = [
  { value: '力量训练', label: '力量训练', sub: '器械 / 自由重量（支持记组数容量）' },
  { value: '有氧耐力', label: '有氧耐力', sub: '跑步 / 骑行 / 游泳 / 爬坡' },
  { value: '核心拉伸', label: '核心拉伸', sub: '腹肌核心 / 泡沫轴放松' },
  { value: '综合体能', label: '综合体能', sub: 'HIIT / CrossFit / 搏击操' }
];

function buildAccountPickerGroups(onlyCredit = false) {
  const defs = onlyCredit
    ? [{ key: 'credit', label: '选择还入的信用卡（3 张）' }]
    : [
        { key: 'credit', label: '信用卡（3 张）' },
        { key: 'wallet', label: '第三方支付（2 个）' },
        { key: 'debit',  label: '储蓄卡（3 张）' }
      ];
  return defs.map(g => ({
    label: g.label,
    items: state.accounts.filter(a => a.group === g.key).map(acc => {
      const isCredit = acc.group === 'credit';
      const debt = Math.abs(Math.min(0, acc.balance));
      const instRem = isCredit ? Math.max(0, Number(acc.installmentRemaining) || 0) : 0;
      return {
        value: acc.id,
        label: acc.name,
        sub: isCredit
          ? `当期待还 ${fmtMoney(debt)}${instRem > 0 ? ` · 分期剩 ${fmtMoney(instRem)}` : ''}${acc.creditLimit ? ` · 额度 ${fmtMoney(acc.creditLimit)}` : ''}`
          : `余额 ${fmtMoney(acc.balance)}`,
        iconHtml: renderInstitutionLogo(acc.institution, 28)
      };
    })
  }));
}

function syncFormPickerDisplays() {
  // Dates
  ['fDate', 'wDate', 'nDate'].forEach(id => {
    const inp = document.getElementById(id);
    const disp = document.getElementById(id + 'Display');
    if (inp && disp) disp.textContent = formatDateDisplay(inp.value);
  });

  // Transaction Type
  const fTypeVal = document.getElementById('fType')?.value || 'expense';
  const foundType = TX_TYPE_OPTIONS.find(o => o.value === fTypeVal) || TX_TYPE_OPTIONS[0];
  const fTypeDisp = document.getElementById('fTypeDisplay');
  if (fTypeDisp) fTypeDisp.innerHTML = `<span class="picker-trigger-text">${foundType.label}</span>`;

  // Primary Account
  const fAccVal = document.getElementById('fAccount')?.value || state.accounts[0]?.id;
  const fAcc = state.accounts.find(a => a.id === fAccVal) || state.accounts[0];
  const fAccDisp = document.getElementById('fAccountDisplay');
  if (fAcc && fAccDisp) {
    fAccDisp.innerHTML = `${renderInstitutionLogo(fAcc.institution, 22)}<span class="picker-trigger-text">${fAcc.name}</span>`;
  }

  // Target Credit Card
  const credits = state.accounts.filter(a => a.group === 'credit');
  const fTgtVal = document.getElementById('fTargetAccount')?.value || credits[0]?.id;
  const fTgt = credits.find(a => a.id === fTgtVal) || credits[0];
  const fTgtDisp = document.getElementById('fTargetDisplay');
  if (fTgt && fTgtDisp) {
    fTgtDisp.innerHTML = `${renderInstitutionLogo(fTgt.institution, 22)}<span class="picker-trigger-text">${fTgt.name}</span>`;
  }

  // Category
  const fCatVal = document.getElementById('fCategory')?.value || '餐饮轻食';
  const fCatDisp = document.getElementById('fCategoryDisplay');
  if (fCatDisp) fCatDisp.innerHTML = `<span class="picker-trigger-text">${fCatVal}</span>`;

  // Workout Type
  const wTypeVal = document.getElementById('wType')?.value || '力量训练';
  const wTypeDisp = document.getElementById('wTypeDisplay');
  if (wTypeDisp) wTypeDisp.innerHTML = `<span class="picker-trigger-text">${wTypeVal}</span>`;
}

function deleteTransaction(txId) {
  const tx = state.transactions.find(t => t.id === txId);
  if (!tx) return;
  applyTxBalanceDelta(tx, -1);
  state.transactions = state.transactions.filter(t => t.id !== txId);
  persistAndAutoSync({ table: 'transactions', col: 'client_id', val: txId });
  showToast('已删除流水并还原账户余额');
  renderAll();
}

function updateHeaderAndVisibility(agg) {
  const as = calcAssetSummary();
  const meta = {
    overview: {
      title: '总览',
      summary: `${agg.title}：净结余 ${fmtMoney(agg.totalIncome - agg.totalExpense, true)}，当前净资产 ${fmtMoney(as.netWorth)}，累计训练 ${agg.totalDuration} 分钟。`,
      actions: ''
    },
    assets: {
      title: '资产负债',
      summary: `当前净资产 ${fmtMoney(as.netWorth)}（总资产 ${fmtMoney(as.totalAssets)} − 信用卡总负债 ${fmtMoney(as.totalLiabilities)}）。`,
      actions: `<button id="viewGoAccFromAssetsBtn" type="button" class="btn btn--plain">账户与账单</button>
                <button id="viewExportAssetsBtn" type="button" class="btn btn--tinted">导出资产负债表 CSV</button>`
    },
    income: {
      title: '收益结构',
      summary: '从 2026 年起按月/按年追踪工作收入与副业收入结构，直观洞察每月副业增长。',
      actions: `<button id="viewAddWorkIncBtn" type="button" class="btn btn--tinted">+ 记录工作收入</button>
                <button id="viewAddSideIncBtn" type="button" class="btn btn--tinted" style="color:var(--indigo-text);">+ 记录副业收入</button>
                <button id="viewExportIncBtn" type="button" class="btn btn--plain">导出 CSV</button>`
    },
    accounts: {
      title: '账户与账单',
      summary: '招行 / 民生 / 广发信用卡额度、账单日、还款日与分期管理，以及微信、支付宝和 3 张储蓄卡余额。',
      actions: `<button id="viewRepayBtn" type="button" class="btn btn--tinted">信用卡还款转账</button>`
    },
    transactions: {
      title: '财务流水',
      summary: '点击「日期」或「金额」列头可正序/倒序排列，支持按账户、类型与关键词实时筛选。',
      actions: `<button id="viewExportTxBtn" type="button" class="btn btn--tinted">导出账单 CSV</button>`
    },
    fitness: {
      title: '健身与饮食',
      summary: '力量训练动作组数与容量记录，联动体重、体脂率及每日三大宏量营养摄入。',
      actions: `<button id="viewAddWkBtn" type="button" class="btn btn--tinted">记录训练</button>
                <button id="viewAddNutBtn" type="button" class="btn btn--plain">记录体脂饮食</button>`
    }
  };

  const cur = meta[ui.nav];
  document.getElementById('toolbarTitle').textContent = cur.title;
  document.getElementById('pageHeading').textContent = cur.title;
  document.getElementById('pageSummary').textContent = cur.summary;
  document.getElementById('viewActions').innerHTML = cur.actions;

  document.getElementById('viewOverview').style.display = ui.nav === 'overview' ? 'flex' : 'none';
  document.getElementById('viewAssets').style.display = ui.nav === 'assets' ? 'flex' : 'none';
  document.getElementById('viewIncome').style.display = ui.nav === 'income' ? 'flex' : 'none';
  document.getElementById('viewAccounts').style.display = ui.nav === 'accounts' ? 'flex' : 'none';
  document.getElementById('viewTransactions').style.display = ui.nav === 'transactions' ? 'flex' : 'none';
  document.getElementById('viewFitness').style.display = ui.nav === 'fitness' ? 'flex' : 'none';

  document.getElementById('viewGoAccFromAssetsBtn')?.addEventListener('click', () => { ui.nav = 'accounts'; renderAll(); });
  document.getElementById('viewExportAssetsBtn')?.addEventListener('click', exportCurrentCsv);
  document.getElementById('viewAddWorkIncBtn')?.addEventListener('click', () => openEntryModal('finance', 'income', '工作收入 · 工资薪金'));
  document.getElementById('viewAddSideIncBtn')?.addEventListener('click', () => openEntryModal('finance', 'income', '副业收入 · 项目/外包'));
  document.getElementById('viewExportIncBtn')?.addEventListener('click', exportCurrentCsv);
  document.getElementById('viewRepayBtn')?.addEventListener('click', () => openEntryModal('finance', 'repayment'));
  document.getElementById('viewExportTxBtn')?.addEventListener('click', exportCurrentCsv);
  document.getElementById('viewAddWkBtn')?.addEventListener('click', () => openEntryModal('fitness'));
  document.getElementById('viewAddNutBtn')?.addEventListener('click', () => openEntryModal('nutrition'));

  const nwBadge = document.getElementById('navNetWorthBadge');
  if (nwBadge) nwBadge.textContent = Math.abs(as.netWorth) >= 10000 ? `${(as.netWorth / 10000).toFixed(1)}w` : `¥${Math.round(as.netWorth)}`;
  const incCountEl = document.getElementById('navIncomeCount');
  if (incCountEl) incCountEl.textContent = state.transactions.filter(t => t.type === 'income').length;
  document.getElementById('navTxCount').textContent = state.transactions.length;
  document.getElementById('navWkCount').textContent = state.workouts.length;
}

function applyAppearance(mode) {
  state.appearance = mode || 'light';
  document.documentElement.setAttribute('data-appearance', state.appearance);
  const labels = { light: '浅色', dark: '深色', system: '自动' };
  const mobTxt = document.getElementById('mobileAppearanceText');
  if (mobTxt) mobTxt.textContent = labels[state.appearance] || '浅色';
}

function syncPressedStates() {
  applyAppearance(state.appearance);
  document.querySelectorAll('.appearance-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.appearancePick === state.appearance)));
  document.querySelectorAll('.nav-item').forEach(el => {
    if (el.dataset.nav === ui.nav) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  document.querySelectorAll('.period-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.period === state.period)));
  document.querySelectorAll('.bmode-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.bmode === state.breakdownMode)));
  document.querySelectorAll('.fitmetric-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fitmetric === state.fitnessMetric)));
  document.querySelectorAll('.txview-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.txview === ui.txView)));
  document.querySelectorAll('.fittab-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fittab === ui.fitTab)));
  document.querySelectorAll('.inctab-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.inctab === ui.incomeTab)));
  document.querySelectorAll('.incsrc-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.incsrc === ui.incomeSource)));
  document.querySelectorAll('.emode-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.emode === ui.entryMode)));

  document.getElementById('financeForm').style.display = ui.entryMode === 'finance' ? 'flex' : 'none';
  document.getElementById('fitnessForm').style.display = ui.entryMode === 'fitness' ? 'flex' : 'none';
  document.getElementById('nutritionForm').style.display = ui.entryMode === 'nutrition' ? 'flex' : 'none';

  const cfg = loadSupabaseConfig();
  const connected = isCloudConnected();
  document.getElementById('syncDot').classList.toggle('connected', connected);
  document.getElementById('mobileSyncDot')?.classList.toggle('connected', connected);
  document.getElementById('syncLabel').textContent = connected ? `云同步已连接` : '云同步（未登录）';
  const signOutBtn = document.getElementById('sbSignOutBtn');
  if (signOutBtn) signOutBtn.style.display = connected ? 'inline-flex' : 'none';
}

function renderAll() {
  const agg = aggregateByPeriod(state, state.period);
  syncPressedStates();
  populateAccountSelects();
  updateHeaderAndVisibility(agg);

  // Overview charts & summaries
  document.getElementById('finChartTitle').textContent = `财务收支趋势 · ${agg.title}`;
  document.getElementById('finChartCaption').textContent = `收入 ${fmtMoney(agg.totalIncome)}，支出 ${fmtMoney(agg.totalExpense)}，净结余 ${fmtMoney(agg.totalIncome - agg.totalExpense, true)}`;
  document.getElementById('fitChartTitle').textContent = `健身训练与体重趋势 · ${agg.title}`;
  document.getElementById('fitChartCaption').textContent = state.fitnessMetric === 'volume'
    ? `累计力量容量 ${agg.totalVolume.toLocaleString()} kg，叠加体重曲线`
    : `累计训练时长 ${agg.totalDuration} 分钟（${agg.workoutCount} 次），叠加体重曲线`;

  renderKPIs(agg);
  renderFinanceTrendChart(document.getElementById('finChartBox'), agg);
  renderSpendingBreakdown(document.getElementById('breakdownBox'), state, agg);
  renderFitnessTrendChart(document.getElementById('fitChartBox'), state, agg);
  renderNutritionPanel(document.getElementById('nutritionBox'), document.getElementById('nutritionDateSub'), state);
  renderOverviewLists();
  renderAssetsView();
  renderIncomeView();
  renderAccountsView();
  renderTransactionsView();
  renderFitnessView();
}

// ============================================================================
// Dynamic Exercise Sets Builder
// ============================================================================
function addSetRow(defaults = { exercise: '', sets: 4, reps: 10, weight: 40 }) {
  const wrap = document.getElementById('setsBuilder');
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `
    <input type="text" class="field set-ex" placeholder="动作名（如卧推）" value="${defaults.exercise}" aria-label="动作名称" />
    <input type="number" class="field set-s" min="1" placeholder="组" value="${defaults.sets}" aria-label="组数" />
    <input type="number" class="field set-r" min="1" placeholder="次" value="${defaults.reps}" aria-label="次数" />
    <input type="number" class="field set-w" min="0" step="0.5" placeholder="kg" value="${defaults.weight}" aria-label="重量公斤" />
    <button type="button" class="btn btn--plain" style="color:var(--red-text); min-width:36px; padding:0;" aria-label="移除该动作">移除</button>
  `;
  row.querySelector('button').addEventListener('click', () => { row.remove(); updateComputedVolume(); });
  row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', updateComputedVolume));
  wrap.appendChild(row);
  updateComputedVolume();
}

function readSetRows() {
  const rows = [];
  document.querySelectorAll('#setsBuilder .set-row').forEach(r => {
    const exercise = r.querySelector('.set-ex').value.trim();
    const sets = Number(r.querySelector('.set-s').value) || 0;
    const reps = Number(r.querySelector('.set-r').value) || 0;
    const weight = Number(r.querySelector('.set-w').value) || 0;
    if (exercise && sets > 0 && reps > 0) rows.push({ exercise, sets, reps, weight });
  });
  return rows;
}

function updateComputedVolume() {
  const sets = readSetRows();
  const vol = sets.reduce((s, x) => s + x.sets * x.reps * x.weight, 0);
  document.getElementById('computedVolumeText').textContent = `预计本次总容量：${vol.toLocaleString()} kg（${sets.length} 个有效动作）`;
}

// ============================================================================
// Sheets / Modals
// ============================================================================
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { closeActivePopover(); document.getElementById(id).classList.remove('open'); }

function toggleFinanceRepaymentFields(presetCategory = null) {
  const fType = document.getElementById('fType').value;
  const isRepay = fType === 'repayment';
  const isIncome = fType === 'income';
  document.getElementById('fTargetWrap').style.display = isRepay ? 'flex' : 'none';
  document.getElementById('fCategoryWrap').style.display = isRepay ? 'none' : 'flex';
  document.getElementById('fAccountLabel').textContent = isRepay ? '付款账户（储蓄卡 / 支付）' : (isIncome ? '入账账户（储蓄卡 / 支付）' : '支付账户');

  if (isRepay || isIncome) {
    const curAcc = state.accounts.find(a => a.id === document.getElementById('fAccount').value);
    if (!curAcc || curAcc.group === 'credit') {
      const debitAcc = state.accounts.find(a => a.id === 'acc_cmb_dc') || state.accounts.find(a => a.group === 'debit');
      if (debitAcc) document.getElementById('fAccount').value = debitAcc.id;
    }
  }

  const catInput = document.getElementById('fCategory');
  if (presetCategory) {
    catInput.value = presetCategory;
  } else if (isIncome) {
    const allIncVals = INCOME_CATEGORY_GROUPS.flatMap(g => g.items.map(i => i.value));
    if (!allIncVals.includes(catInput.value)) catInput.value = '工作收入 · 工资薪金';
  } else if (!isRepay) {
    const expVals = CATEGORY_OPTIONS.map(o => o.value);
    if (!expVals.includes(catInput.value)) catInput.value = '餐饮轻食';
  }

  syncFormPickerDisplays();
}

function configureEntryModalButtons(isEditing) {
  document.getElementById('entryModalTitle').textContent = isEditing ? '编辑记录' : '新建记录';
  document.getElementById('entryModeTabs').style.display = isEditing ? 'none' : 'grid';

  [
    { cont: 'fSaveContinueBtn', save: 'fSaveBtn', row: 'fActionRow' },
    { cont: 'wSaveContinueBtn', save: 'wSaveBtn', row: 'wActionRow' },
    { cont: 'nSaveContinueBtn', save: 'nSaveBtn', row: 'nActionRow' }
  ].forEach(cfg => {
    const contBtn = document.getElementById(cfg.cont);
    const saveBtn = document.getElementById(cfg.save);
    const rowEl = document.getElementById(cfg.row);
    if (contBtn) contBtn.style.display = isEditing ? 'none' : 'inline-flex';
    if (saveBtn) saveBtn.textContent = isEditing ? '保存修改' : '保存';
    if (rowEl) rowEl.style.gridTemplateColumns = isEditing ? '1fr' : 'repeat(2, minmax(0, 1fr))';
  });
}

function openEntryModal(mode = 'finance', presetType = 'expense', presetCategory = null) {
  ui.entryMode = mode;
  document.getElementById('fEditId').value = '';
  document.getElementById('wEditId').value = '';
  document.getElementById('nEditDate').value = '';
  configureEntryModalButtons(false);

  const today = getTodayISO();
  document.getElementById('fDate').value = today;
  document.getElementById('wDate').value = today;
  document.getElementById('nDate').value = today;
  document.getElementById('fAmount').value = '';
  document.getElementById('fNote').value = '';
  setFitnessSwitch(false);

  if (mode === 'finance') {
    document.getElementById('fType').value = presetType;
    toggleFinanceRepaymentFields(presetCategory);
  }
  if (mode === 'fitness') {
    document.getElementById('wTitle').value = '';
    document.getElementById('wDuration').value = '50';
    document.getElementById('wCalories').value = '380';
    document.getElementById('wNote').value = '';
    document.getElementById('setsBuilder').innerHTML = '';
    addSetRow({ exercise: '杠铃卧推', sets: 4, reps: 8, weight: 70 });
  }
  syncFormPickerDisplays();
  syncPressedStates();
  openModal('entryModal');
}

function openEditTransaction(txId) {
  const tx = state.transactions.find(t => t.id === txId);
  if (!tx) return;
  ui.entryMode = 'finance';
  document.getElementById('fEditId').value = tx.id;
  document.getElementById('wEditId').value = '';
  document.getElementById('nEditDate').value = '';
  configureEntryModalButtons(true);

  document.getElementById('fDate').value = tx.date;
  document.getElementById('fType').value = tx.type;
  document.getElementById('fAccount').value = tx.accountId;
  if (tx.targetAccountId) document.getElementById('fTargetAccount').value = tx.targetAccountId;
  document.getElementById('fCategory').value = tx.category;
  document.getElementById('fAmount').value = tx.amount;
  document.getElementById('fNote').value = tx.note || '';
  setFitnessSwitch(Boolean(tx.fitnessLinked));

  toggleFinanceRepaymentFields(tx.category);
  // Restore exact accountId in case toggleFinanceRepaymentFields nudged it
  document.getElementById('fAccount').value = tx.accountId;
  syncFormPickerDisplays();
  syncPressedStates();
  openModal('entryModal');
}

function openEditWorkout(wkId) {
  const wk = state.workouts.find(w => w.id === wkId);
  if (!wk) return;
  ui.entryMode = 'fitness';
  document.getElementById('fEditId').value = '';
  document.getElementById('wEditId').value = wk.id;
  document.getElementById('nEditDate').value = '';
  configureEntryModalButtons(true);

  document.getElementById('wDate').value = wk.date;
  document.getElementById('wType').value = wk.type;
  document.getElementById('wTitle').value = wk.title;
  document.getElementById('wDuration').value = wk.duration;
  document.getElementById('wCalories').value = wk.calories;
  document.getElementById('wNote').value = wk.note || '';

  const builder = document.getElementById('setsBuilder');
  builder.innerHTML = '';
  if (wk.sets && wk.sets.length) {
    wk.sets.forEach(s => addSetRow(s));
  } else {
    updateComputedVolume();
  }

  syncFormPickerDisplays();
  syncPressedStates();
  openModal('entryModal');
}

function openEditMetric(metricDate) {
  const m = state.dailyMetrics.find(x => x.date === metricDate);
  if (!m) return;
  ui.entryMode = 'nutrition';
  document.getElementById('fEditId').value = '';
  document.getElementById('wEditId').value = '';
  document.getElementById('nEditDate').value = m.date;
  configureEntryModalButtons(true);

  document.getElementById('nDate').value = m.date;
  document.getElementById('nWeight').value = m.weight ?? '';
  document.getElementById('nBodyFat').value = m.bodyFat ?? '';
  document.getElementById('nCalories').value = m.calories ?? 0;
  document.getElementById('nProtein').value = m.protein ?? 0;
  document.getElementById('nCarbs').value = m.carbs ?? 0;
  document.getElementById('nFat').value = m.fat ?? 0;
  document.getElementById('nNote').value = m.note || '';

  syncFormPickerDisplays();
  syncPressedStates();
  openModal('entryModal');
}

function openAccountEditModal(accId) {
  const acc = state.accounts.find(a => a.id === accId);
  if (!acc) return;
  const isCredit = acc.group === 'credit';
  document.getElementById('accModalTitle').textContent = `${acc.name} · 设置`;
  document.getElementById('editAccId').value = acc.id;
  document.getElementById('editAccBalance').value = acc.balance;
  document.getElementById('editLimitWrap').style.display = isCredit ? 'flex' : 'none';
  document.getElementById('editBillWrap').style.display = isCredit ? 'grid' : 'none';
  document.getElementById('editInstallmentSection').style.display = isCredit ? 'flex' : 'none';
  document.getElementById('editAccLimit').value = acc.creditLimit ?? '';
  document.getElementById('editStatementDay').value = acc.statementDay ?? '';
  document.getElementById('editDueDay').value = acc.dueDay ?? '';
  document.getElementById('editInstRemaining').value = acc.installmentRemaining || '';
  document.getElementById('editInstCount').value = acc.installmentCount || '';
  document.getElementById('editInstPeriods').value = acc.installmentPeriodsLeft ?? '';
  document.getElementById('editInstMonthly').value = acc.installmentMonthly || '';
  document.getElementById('editAccNote').value = acc.note || '';
  openModal('accountModal');
}

function exportCurrentCsv() {
  const accMap = new Map(state.accounts.map(a => [a.id, a.name]));
  let headers = [];
  let rows = [];
  let filename = 'lifeledger_finance.csv';

  if (ui.nav === 'assets' || ui.nav === 'accounts') {
    const groupNames = { debit: '储蓄卡', wallet: '第三方支付', credit: '信用卡' };
    headers = ['账户名称', '类型', '当前余额(正向)', '当期待还', '分期剩余总金额', '已分期笔数', '剩余期数', '每期应还', '固定额度', '账户净值', '备注'];
    rows = state.accounts.map(a => {
      const isCredit = a.group === 'credit';
      const curDebt = isCredit ? Math.abs(Math.min(0, Number(a.balance) || 0)) : 0;
      const instRem = isCredit ? Math.max(0, Number(a.installmentRemaining) || 0) : 0;
      const pos = isCredit ? 0 : (Number(a.balance) || 0);
      const net = isCredit ? -(curDebt + instRem) : pos;
      return [a.name, groupNames[a.group], pos, curDebt, instRem, a.installmentCount || 0, a.installmentPeriodsLeft ?? '', a.installmentMonthly || 0, a.creditLimit ?? '', net, a.note || ''];
    });
    filename = 'lifeledger_assets_summary.csv';
  } else if (ui.nav === 'income') {
    const selYear = ui.incomeYear;
    const allIncome = state.transactions.filter(t => t.type === 'income');
    headers = ['年份', '月份', '工作收入(¥)', '副业收入(¥)', '当月总收入(¥)', '副业笔数', '是否有新副业'];
    rows = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const prefix = `${selYear}-${String(m).padStart(2, '0')}`;
      const txs = allIncome.filter(t => t.date && t.date.startsWith(prefix));
      const work = txs.filter(t => classifyIncomeBucket(t.category) === 'work').reduce((s, t) => s + t.amount, 0);
      const sideTxs = txs.filter(t => classifyIncomeBucket(t.category) === 'side');
      const side = sideTxs.reduce((s, t) => s + t.amount, 0);
      return [selYear, `${m}月`, work, side, work + side, sideTxs.length, side > 0 ? '是' : '否'];
    });
    filename = `lifeledger_income_${selYear}.csv`;
  } else if (ui.nav === 'fitness' && ui.fitTab === 'workouts') {
    headers = ['日期', '类型', '训练主题', '时长(分)', '总容量(kg)', '消耗(kcal)', '动作明细', '备注'];
    rows = state.workouts.map(w => [
      w.date, w.type, w.title, w.duration, calcWorkoutVolume(w), w.calories,
      (w.sets || []).map(s => `${s.exercise} ${s.sets}x${s.reps}x${s.weight}kg`).join('; '),
      w.note
    ]);
    filename = 'lifeledger_workouts.csv';
  } else if (ui.nav === 'fitness' && ui.fitTab === 'metrics') {
    headers = ['日期', '体重(kg)', '体脂率(%)', '摄入热量(kcal)', '蛋白质(g)', '碳水(g)', '脂肪(g)', '备注'];
    rows = state.dailyMetrics.map(m => [m.date, m.weight, m.bodyFat || '', m.calories, m.protein, m.carbs, m.fat, m.note]);
    filename = 'lifeledger_nutrition.csv';
  } else {
    headers = ['日期', '类型', '账户', '目标信用卡', '分类', '金额', '健身联动', '备注'];
    rows = state.transactions.map(t => [t.date, t.type, accMap.get(t.accountId) || '', accMap.get(t.targetAccountId) || '', t.category, t.amount, t.fitnessLinked ? '是' : '否', t.note]);
    filename = 'lifeledger_finance.csv';
  }

  const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`已导出 ${filename}`);
}

// ============================================================================
// Event Bindings
// ============================================================================
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    ui.nav = btn.dataset.nav;
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

document.getElementById('goAccountsBtn').addEventListener('click', () => { ui.nav = 'accounts'; renderAll(); });
document.getElementById('goTransactionsBtn').addEventListener('click', () => { ui.nav = 'transactions'; renderAll(); });

document.querySelectorAll('.period-btn').forEach(btn => {
  btn.addEventListener('click', () => { state.period = btn.dataset.period; saveStore(state); renderAll(); });
});

document.querySelectorAll('.bmode-btn').forEach(btn => {
  btn.addEventListener('click', () => { state.breakdownMode = btn.dataset.bmode; saveStore(state); renderAll(); });
});

document.querySelectorAll('.fitmetric-btn').forEach(btn => {
  btn.addEventListener('click', () => { state.fitnessMetric = btn.dataset.fitmetric; saveStore(state); renderAll(); });
});

document.querySelectorAll('.txview-btn').forEach(btn => {
  btn.addEventListener('click', () => { ui.txView = btn.dataset.txview; renderAll(); });
});

document.querySelectorAll('.fittab-btn').forEach(btn => {
  btn.addEventListener('click', () => { ui.fitTab = btn.dataset.fittab; renderAll(); });
});

document.querySelectorAll('.inctab-btn').forEach(btn => {
  btn.addEventListener('click', () => { ui.incomeTab = btn.dataset.inctab; renderAll(); });
});

document.querySelectorAll('.incsrc-btn').forEach(btn => {
  btn.addEventListener('click', () => { ui.incomeSource = btn.dataset.incsrc; renderAll(); });
});

document.getElementById('incomeYearBtn').addEventListener('click', e => {
  const years = getIncomeYears();
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: [{ label: '选择统计年份', items: years.map(y => ({ value: y, label: `${y} 年` })) }],
    selectedValue: ui.incomeYear,
    onSelect: val => {
      ui.incomeYear = val;
      renderIncomeView();
    }
  });
});

document.querySelectorAll('th.sortable').forEach(th => {
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    if (ui.txSortKey === key) ui.txSortDir = ui.txSortDir === 'desc' ? 'asc' : 'desc';
    else { ui.txSortKey = key; ui.txSortDir = 'desc'; }
    renderTransactionsView();
  });
});

document.querySelectorAll('.emode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    ui.entryMode = btn.dataset.emode;
    if (ui.entryMode === 'fitness' && !document.querySelectorAll('#setsBuilder .set-row').length) {
      addSetRow({ exercise: '杠铃卧推', sets: 4, reps: 8, weight: 70 });
    }
    syncPressedStates();
  });
});

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});

// Close modal on Escape key (desktop keyboard convention)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    ['entryModal', 'accountModal', 'syncModal'].forEach(closeModal);
  }
});

document.getElementById('openEntryBtn').addEventListener('click', () => {
  if (ui.nav === 'fitness') openEntryModal('fitness');
  else if (ui.nav === 'income') openEntryModal('finance', 'income', '工作收入 · 工资薪金');
  else openEntryModal('finance', 'expense');
});
document.getElementById('quickNutritionBtn').addEventListener('click', () => openEntryModal('nutrition'));
document.getElementById('sidebarExportBtn').addEventListener('click', exportCurrentCsv);
document.getElementById('addSetRowBtn').addEventListener('click', () => addSetRow({ exercise: '', sets: 3, reps: 12, weight: 20 }));

// Custom Apple Calendar Date Pickers (Finance / Fitness / Nutrition)
['fDate', 'wDate', 'nDate'].forEach(id => {
  const btn = document.getElementById(id + 'Btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const inp = document.getElementById(id);
    openCalendarPicker({
      triggerEl: btn,
      value: inp.value || getTodayISO(),
      onSelect: iso => {
        inp.value = iso;
        syncFormPickerDisplays();
      }
    });
  });
});

// Custom Apple Pop-Up Pickers (Type / Account / Target Card / Category / Workout Type)
document.getElementById('fTypeBtn').addEventListener('click', e => {
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: [{ label: '选择交易类型', items: TX_TYPE_OPTIONS }],
    selectedValue: document.getElementById('fType').value,
    onSelect: val => {
      document.getElementById('fType').value = val;
      toggleFinanceRepaymentFields();
    }
  });
});

document.getElementById('fAccountBtn').addEventListener('click', e => {
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: buildAccountPickerGroups(false),
    selectedValue: document.getElementById('fAccount').value,
    onSelect: val => {
      document.getElementById('fAccount').value = val;
      syncFormPickerDisplays();
    }
  });
});

document.getElementById('fTargetBtn').addEventListener('click', e => {
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: buildAccountPickerGroups(true),
    selectedValue: document.getElementById('fTargetAccount').value,
    onSelect: val => {
      document.getElementById('fTargetAccount').value = val;
      syncFormPickerDisplays();
    }
  });
});

document.getElementById('fCategoryBtn').addEventListener('click', e => {
  const isIncome = document.getElementById('fType').value === 'income';
  const groups = isIncome
    ? INCOME_CATEGORY_GROUPS
    : [{ label: '选择支出分类', items: CATEGORY_OPTIONS }];
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups,
    selectedValue: document.getElementById('fCategory').value,
    onSelect: val => {
      document.getElementById('fCategory').value = val;
      setFitnessSwitch(!isIncome && (val.includes('健身') || val.includes('轻食')));
      syncFormPickerDisplays();
    }
  });
});

function setFitnessSwitch(checked) {
  document.getElementById('fFitnessLinked').value = checked ? 'true' : 'false';
  document.getElementById('fFitnessSwitch').setAttribute('aria-checked', checked ? 'true' : 'false');
}

document.getElementById('fFitnessSwitch').addEventListener('click', () => {
  const cur = document.getElementById('fFitnessLinked').value === 'true';
  setFitnessSwitch(!cur);
});

document.getElementById('accountFilterBtn').addEventListener('click', e => {
  const allGroup = {
    items: [{ value: 'ALL', label: `全部账户 (${state.accounts.length})`, sub: '显示全部 8 个账户流水' }]
  };
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: [allGroup, ...buildAccountPickerGroups(false)],
    selectedValue: ui.selectedAccountId,
    onSelect: val => {
      ui.selectedAccountId = val;
      syncFilterPickerDisplays();
      renderTransactionsView();
    }
  });
});

document.getElementById('txTypeFilterBtn').addEventListener('click', e => {
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: [{ label: '按交易类型筛选', items: TX_FILTER_TYPE_OPTIONS }],
    selectedValue: ui.txTypeFilter,
    onSelect: val => {
      ui.txTypeFilter = val;
      syncFilterPickerDisplays();
      renderTransactionsView();
    }
  });
});

document.getElementById('wTypeBtn').addEventListener('click', e => {
  openOptionPicker({
    triggerEl: e.currentTarget,
    groups: [{ label: '选择训练类型', items: WORKOUT_TYPE_OPTIONS }],
    selectedValue: document.getElementById('wType').value,
    onSelect: val => {
      document.getElementById('wType').value = val;
      syncFormPickerDisplays();
    }
  });
});

document.getElementById('txSearchInput').addEventListener('input', e => { ui.txSearch = e.target.value; renderTransactionsView(); });
document.getElementById('fitSearchInput').addEventListener('input', e => { ui.fitSearch = e.target.value; renderFitnessView(); });

function applyTxBalanceDelta(tx, sign) {
  // sign = +1 applies transaction; sign = -1 reverses transaction
  const acc = state.accounts.find(a => a.id === tx.accountId);
  const target = tx.targetAccountId ? state.accounts.find(a => a.id === tx.targetAccountId) : null;
  if (tx.type === 'expense' && acc) acc.balance = Number((acc.balance - sign * tx.amount).toFixed(2));
  else if (tx.type === 'income' && acc) acc.balance = Number((acc.balance + sign * tx.amount).toFixed(2));
  else if (tx.type === 'repayment') {
    if (acc) acc.balance = Number((acc.balance - sign * tx.amount).toFixed(2));
    if (target) target.balance = Number((target.balance + sign * tx.amount).toFixed(2));
  }
}

function saveFinanceEntry(keepOpen = false) {
  const editId = document.getElementById('fEditId').value;
  const type = document.getElementById('fType').value;
  const date = document.getElementById('fDate').value || getTodayISO();
  const accountId = document.getElementById('fAccount').value;
  const targetAccountId = type === 'repayment' ? document.getElementById('fTargetAccount').value : null;
  const category = type === 'repayment' ? '信用卡还款' : document.getElementById('fCategory').value;
  const amount = Number(document.getElementById('fAmount').value);
  const fitnessLinked = type !== 'repayment' && document.getElementById('fFitnessLinked').value === 'true';
  const note = document.getElementById('fNote').value.trim();

  if (!amount || amount <= 0) {
    showToast('请输入大于 0 的金额');
    document.getElementById('fAmount').focus();
    return;
  }

  if (editId) {
    const idx = state.transactions.findIndex(t => t.id === editId);
    if (idx !== -1) {
      applyTxBalanceDelta(state.transactions[idx], -1);
      const updated = { id: editId, date, type, accountId, targetAccountId, category, amount, fitnessLinked, note };
      applyTxBalanceDelta(updated, +1);
      state.transactions[idx] = updated;
    }
    persistAndAutoSync();
    document.getElementById('fEditId').value = '';
    closeModal('entryModal');
    showToast('已保存财务修改并更新账户余额');
    renderAll();
    return;
  }

  const created = { id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date, type, accountId, targetAccountId, category, amount, fitnessLinked, note };
  applyTxBalanceDelta(created, +1);
  state.transactions.unshift(created);
  persistAndAutoSync();
  renderAll();

  if (keepOpen) {
    document.getElementById('fAmount').value = '';
    document.getElementById('fNote').value = '';
    showToast('已保存，可继续录入下一笔');
    document.getElementById('fAmount').focus();
  } else {
    document.getElementById('fAmount').value = '';
    document.getElementById('fNote').value = '';
    setFitnessSwitch(false);
    closeModal('entryModal');
    showToast(type === 'repayment' ? '已完成信用卡双边还款' : '已保存财务记录');
  }
}

function saveFitnessEntry(keepOpen = false) {
  const editId = document.getElementById('wEditId').value;
  const title = document.getElementById('wTitle').value.trim();
  if (!title) {
    showToast('请填写训练主题');
    document.getElementById('wTitle').focus();
    return;
  }
  const sets = readSetRows();
  const payload = {
    id: editId || `wk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: document.getElementById('wDate').value || getTodayISO(),
    type: document.getElementById('wType').value,
    title,
    duration: Number(document.getElementById('wDuration').value) || 40,
    calories: Number(document.getElementById('wCalories').value) || 0,
    note: document.getElementById('wNote').value.trim(),
    sets
  };

  if (editId) {
    const idx = state.workouts.findIndex(w => w.id === editId);
    if (idx !== -1) state.workouts[idx] = payload;
    persistAndAutoSync();
    document.getElementById('wEditId').value = '';
    closeModal('entryModal');
    showToast('已保存训练修改');
    renderAll();
    return;
  }

  state.workouts.unshift(payload);
  persistAndAutoSync();
  renderAll();

  if (keepOpen) {
    document.getElementById('wTitle').value = '';
    document.getElementById('wNote').value = '';
    document.getElementById('setsBuilder').innerHTML = '';
    addSetRow({ exercise: '', sets: 4, reps: 10, weight: 40 });
    showToast('已保存训练，可继续录入下一条');
    document.getElementById('wTitle').focus();
  } else {
    document.getElementById('wTitle').value = '';
    document.getElementById('wNote').value = '';
    document.getElementById('setsBuilder').innerHTML = '';
    closeModal('entryModal');
    showToast('已保存训练与动作明细');
  }
}

function saveNutritionEntry(keepOpen = false) {
  const oldDate = document.getElementById('nEditDate').value;
  const date = document.getElementById('nDate').value || getTodayISO();
  const weightVal = Number(document.getElementById('nWeight').value);
  if (!weightVal || weightVal <= 0) {
    showToast('请输入有效的体重数值');
    document.getElementById('nWeight').focus();
    return;
  }
  const entry = {
    id: 'dm_' + date,
    date,
    weight: weightVal,
    bodyFat: document.getElementById('nBodyFat').value ? Number(document.getElementById('nBodyFat').value) : null,
    calories: Number(document.getElementById('nCalories').value) || 0,
    protein: Number(document.getElementById('nProtein').value) || 0,
    carbs: Number(document.getElementById('nCarbs').value) || 0,
    fat: Number(document.getElementById('nFat').value) || 0,
    note: document.getElementById('nNote').value.trim()
  };

  let deletedInfo = null;
  if (oldDate && oldDate !== date) {
    state.dailyMetrics = state.dailyMetrics.filter(m => m.date !== oldDate);
    deletedInfo = { table: 'daily_metrics', col: 'metric_date', val: oldDate };
  }
  state.dailyMetrics = state.dailyMetrics.filter(m => m.date !== date);
  state.dailyMetrics.unshift(entry);
  persistAndAutoSync(deletedInfo);
  renderAll();

  if (oldDate) {
    document.getElementById('nEditDate').value = '';
    closeModal('entryModal');
    showToast('已保存体征与饮食修改');
    return;
  }

  if (keepOpen) {
    document.getElementById('nNote').value = '';
    showToast('已保存，可切换日期继续录入');
    document.getElementById('nWeight').focus();
  } else {
    document.getElementById('nNote').value = '';
    closeModal('entryModal');
    showToast('已保存体征与饮食记录');
  }
}

// Form Submits & Save-and-Continue Buttons
document.getElementById('financeForm').addEventListener('submit', e => { e.preventDefault(); saveFinanceEntry(false); });
document.getElementById('fSaveContinueBtn').addEventListener('click', () => saveFinanceEntry(true));

document.getElementById('fitnessForm').addEventListener('submit', e => { e.preventDefault(); saveFitnessEntry(false); });
document.getElementById('wSaveContinueBtn').addEventListener('click', () => saveFitnessEntry(true));

document.getElementById('nutritionForm').addEventListener('submit', e => { e.preventDefault(); saveNutritionEntry(false); });
document.getElementById('nSaveContinueBtn').addEventListener('click', () => saveNutritionEntry(true));

document.getElementById('accountEditForm').addEventListener('submit', e => {
  e.preventDefault();
  const acc = state.accounts.find(a => a.id === document.getElementById('editAccId').value);
  if (!acc) return;
  acc.balance = Number(document.getElementById('editAccBalance').value) || 0;
  acc.note = document.getElementById('editAccNote').value.trim();
  if (acc.group === 'credit') {
    acc.creditLimit = document.getElementById('editAccLimit').value ? Number(document.getElementById('editAccLimit').value) : null;
    acc.statementDay = document.getElementById('editStatementDay').value ? Number(document.getElementById('editStatementDay').value) : null;
    acc.dueDay = document.getElementById('editDueDay').value ? Number(document.getElementById('editDueDay').value) : null;
    acc.installmentRemaining = Math.max(0, Number(document.getElementById('editInstRemaining').value) || 0);
    acc.installmentCount = Math.max(0, parseInt(document.getElementById('editInstCount').value, 10) || 0);
    acc.installmentPeriodsLeft = document.getElementById('editInstPeriods').value !== '' ? Math.max(0, parseInt(document.getElementById('editInstPeriods').value, 10) || 0) : null;
    acc.installmentMonthly = Math.max(0, Number(document.getElementById('editInstMonthly').value) || 0);
  }
  persistAndAutoSync();
  closeModal('accountModal');
  showToast(`已保存 ${acc.name} 设置`);
  renderAll();
});

// Sync Modal
function openSyncModal() {
  const cfg = loadSupabaseConfig();
  document.getElementById('sbUrl').value = cfg.url || '';
  document.getElementById('sbKey').value = cfg.anonKey || '';
  document.getElementById('sbEmail').value = cfg.email || '';
  document.getElementById('sbStatusText').textContent = isCloudConnected()
    ? `已登录：${cfg.email}（自动同步已开启）`
    : '输入邮箱与密码即可注册/登录，免费开启多端云同步。';
  syncPressedStates();
  openModal('syncModal');
}

document.getElementById('sidebarSyncBtn').addEventListener('click', openSyncModal);
document.getElementById('mobileSyncBtn').addEventListener('click', openSyncModal);

async function runBidirectionalSync(statusEl = null) {
  if (statusEl) statusEl.textContent = '正在同步云端数据...';
  const pullRes = await pullAllFromSupabase();
  if (!pullRes.ok) {
    if (statusEl) statusEl.textContent = pullRes.message;
    return pullRes;
  }

  const localHasRecords = state.transactions.length > 0 || state.workouts.length > 0 || state.dailyMetrics.length > 0 ||
    state.accounts.some(a => a.balance !== 0 || a.installmentRemaining > 0 || a.creditLimit);

  if (pullRes.hasCloudData && !localHasRecords) {
    if (pullRes.data.accounts.length) state.accounts = pullRes.data.accounts;
    state.transactions = pullRes.data.transactions;
    state.workouts = pullRes.data.workouts;
    state.dailyMetrics = pullRes.data.dailyMetrics;
    saveStore(state);
    renderAll();
    const msg = `已从云端拉取 ${state.transactions.length} 笔流水、${state.workouts.length} 条训练与 8 个账户`;
    if (statusEl) statusEl.textContent = msg;
    return { ok: true, message: msg };
  }

  if (pullRes.hasCloudData) {
    const localTxIds = new Set(state.transactions.map(t => t.id));
    pullRes.data.transactions.forEach(t => { if (!localTxIds.has(t.id)) state.transactions.push(t); });
    const localWkIds = new Set(state.workouts.map(w => w.id));
    pullRes.data.workouts.forEach(w => { if (!localWkIds.has(w.id)) state.workouts.push(w); });
    const localDmDates = new Set(state.dailyMetrics.map(m => m.date));
    pullRes.data.dailyMetrics.forEach(m => { if (!localDmDates.has(m.date)) state.dailyMetrics.push(m); });
    saveStore(state);
    renderAll();
  }

  const pushRes = await pushAllToSupabase(state);
  if (statusEl) statusEl.textContent = pushRes.message;
  return pushRes;
}

document.getElementById('syncConfigForm').addEventListener('submit', async e => {
  e.preventDefault();
  const statusEl = document.getElementById('sbStatusText');
  statusEl.textContent = '正在连接云端...';
  const res = await signInOrSignUp({
    url: document.getElementById('sbUrl').value.trim(),
    anonKey: document.getElementById('sbKey').value.trim(),
    email: document.getElementById('sbEmail').value.trim(),
    password: document.getElementById('sbPassword').value
  });
  if (!res.ok) {
    statusEl.textContent = res.message;
    return;
  }
  syncPressedStates();
  const syncRes = await runBidirectionalSync(statusEl);
  if (syncRes.ok) showToast('云同步已连接并同步完成');
});

document.getElementById('sbSyncNowBtn').addEventListener('click', async () => {
  const statusEl = document.getElementById('sbStatusText');
  const res = await runBidirectionalSync(statusEl);
  if (res.ok) showToast('双向云同步完成');
});

document.getElementById('sbSignOutBtn').addEventListener('click', () => {
  signOutSupabase();
  syncPressedStates();
  document.getElementById('sbStatusText').textContent = '已退出云端登录，本地数据已保留。';
  showToast('已退出云端登录');
});

document.querySelectorAll('.appearance-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.appearance = btn.dataset.appearancePick;
    saveStore(state);
    syncPressedStates();
    showToast(`已切换为${btn.textContent.trim()}模式`);
  });
});

document.getElementById('mobileAppearanceBtn').addEventListener('click', () => {
  const order = ['light', 'dark', 'system'];
  const next = order[(order.indexOf(state.appearance || 'light') + 1) % order.length];
  state.appearance = next;
  saveStore(state);
  syncPressedStates();
  const names = { light: '浅色', dark: '深色', system: '跟随系统' };
  showToast(`已切换为${names[next]}模式`);
});

document.getElementById('loadDemoBtn').addEventListener('click', () => {
  const curAppearance = state.appearance;
  state = resetStore();
  state.appearance = curAppearance;
  saveStore(state);
  ui.selectedAccountId = 'ALL';
  closeModal('syncModal');
  showToast('已载入示例预览数据');
  renderAll();
});

document.getElementById('clearAllBtn').addEventListener('click', () => {
  const curAppearance = state.appearance;
  state = clearStore();
  state.appearance = curAppearance;
  saveStore(state);
  ui.selectedAccountId = 'ALL';
  closeModal('syncModal');
  showToast('已清空全部流水与健身记录');
  renderAll();
});

renderAll();

// Auto-capture email confirmation redirect token, then sync if connected
(async () => {
  const captured = await handleAuthRedirectHash();
  if (captured) {
    syncPressedStates();
    const res = await runBidirectionalSync();
    if (res.ok) showToast('邮箱验证完成，已自动开启云同步');
  } else if (isCloudConnected()) {
    runBidirectionalSync();
  }
})();
