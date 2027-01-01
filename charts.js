// LifeLedger Charts — Apple HIG Semantic Colors & Accessible SVG Visualization
// Grounded in dickwu/apple-design-skill: charting-data.md & color.md

export function fmtMoney(val, showSign = false) {
  const num = Number(val) || 0;
  const abs = Math.abs(num).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num < 0) return `-¥${abs}`;
  return (showSign && num > 0 ? '+' : '') + `¥${abs}`;
}

export function renderFinanceTrendChart(container, agg) {
  if (!agg.periodTxs.length) {
    container.innerHTML = `
      <div style="padding:48px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:6px;">
        <div class="t-headline">还没有财务流水</div>
        <div class="t-footnote t-secondary">点击右上角「记一笔」录入今天的收支后，这里会自动生成周 / 月 / 季度 / 年趋势图。</div>
      </div>
    `;
    return;
  }
  const series = agg.series;
  const w = 620;
  const h = 230;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxVal = Math.max(500, ...series.map(b => Math.max(b.income, b.expense))) * 1.18;
  const slotW = plotW / Math.max(1, series.length);
  const barW = Math.min(24, slotW * 0.26);
  const yOf = v => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const val = Math.round(maxVal * f);
    const y = padT + plotH * (1 - f);
    const label = val >= 10000 ? `${(val / 10000).toFixed(1)}w` : `${val}`;
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}"
            stroke="var(--separator)" stroke-opacity="${f === 0 ? '0.9' : '0.45'}" stroke-width="0.75"
            stroke-dasharray="${f === 0 ? 'none' : '3 3'}" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--label-2)" font-size="12" class="tabular-nums">${label}</text>
    `;
  }).join('');

  const bars = series.map((b, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const incH = (b.income / maxVal) * plotH;
    const expH = (b.expense / maxVal) * plotH;
    const incY = padT + plotH - incH;
    const expY = padT + plotH - expH;
    return `
      <rect x="${(cx - barW - 2.5).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, incH).toFixed(1)}"
            rx="5" fill="var(--green)">
        <title>${b.label} 收入：${fmtMoney(b.income)}</title>
      </rect>
      <rect x="${(cx + 2.5).toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, expH).toFixed(1)}"
            rx="5" fill="var(--red)">
        <title>${b.label} 支出：${fmtMoney(b.expense)}</title>
      </rect>
      <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="var(--label-2)" font-size="12">${b.shortLabel}</text>
    `;
  }).join('');

  const netPts = series.map((b, i) => ({
    x: padL + slotW * i + slotW / 2,
    y: yOf(Math.max(0, b.net)),
    net: b.net,
    label: b.label
  }));
  const netPath = netPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  container.innerHTML = `
    <svg role="img" aria-label="财务收支与净结余趋势图" viewBox="0 0 ${w} ${h}" style="width:100%; min-width:440px; height:auto; display:block;">
      ${gridLines}
      ${bars}
      <path d="${netPath}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${netPts.map(p => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--accent)" stroke="var(--bg-cell)" stroke-width="2">
          <title>${p.label} 净结余：${fmtMoney(p.net, true)}</title>
        </circle>
      `).join('')}
    </svg>
  `;
}

export function renderSpendingBreakdown(container, state, agg) {
  const expenses = agg.periodTxs.filter(t => t.type === 'expense');
  if (!expenses.length) {
    container.innerHTML = `<div class="t-footnote t-secondary" style="padding:36px 12px; text-align:center;">所选周期暂无支出记录</div>`;
    return;
  }

  const accMap = new Map(state.accounts.map(a => [a.id, a]));
  const totals = new Map();

  for (const tx of expenses) {
    const acc = accMap.get(tx.accountId);
    const key = state.breakdownMode === 'account' ? (acc ? acc.name : '其他账户') : tx.category;
    const prev = totals.get(key) || { amount: 0, color: acc ? acc.brandColor : null };
    prev.amount += tx.amount;
    totals.set(key, prev);
  }

  const applePalette = [
    'var(--accent)',
    'var(--red)',
    'var(--orange)',
    'var(--teal)',
    'var(--indigo)',
    'var(--green)'
  ];

  const entries = [...totals.entries()]
    .sort((a, b) => b[1].amount - a[1].amount)
    .slice(0, 6);

  const totalSum = entries.reduce((s, e) => s + e[1].amount, 0) || 1;
  const r = 42;
  const c = 2 * Math.PI * r;
  let offsetRatio = 0;

  const slices = entries.map(([name, info], idx) => {
    const ratio = info.amount / totalSum;
    const dash = ratio * c;
    const offset = -offsetRatio * c;
    offsetRatio += ratio;
    const color = applePalette[idx % applePalette.length];
    return `
      <circle cx="54" cy="54" r="${r}" fill="none" stroke="${color}" stroke-width="14"
              stroke-dasharray="${dash.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
              style="transform:rotate(-90deg); transform-origin:54px 54px;">
        <title>${name}：${fmtMoney(info.amount)} (${Math.round(ratio * 100)}%)</title>
      </circle>
    `;
  }).join('');

  const barsHtml = entries.map(([name, info], idx) => {
    const pct = Math.round((info.amount / totalSum) * 100);
    const color = applePalette[idx % applePalette.length];
    return `
      <div style="display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.8125rem;">
          <span style="display:flex; align-items:center; gap:7px; min-width:0;">
            <span style="width:9px; height:9px; border-radius:3px; background:${color}; flex-shrink:0;"></span>
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${name}</span>
          </span>
          <span class="tabular-nums t-secondary" style="flex-shrink:0;">${fmtMoney(info.amount)} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%; background:${color};"></div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="breakdown-wrap">
      <svg role="img" aria-label="支出占比环形图" width="108" height="108" viewBox="0 0 108 108" style="flex-shrink:0;">
        <circle cx="54" cy="54" r="${r}" fill="none" stroke="var(--fill-2)" stroke-width="14"></circle>
        ${slices}
        <text x="54" y="51" text-anchor="middle" fill="var(--label-2)" font-size="12">总支出</text>
        <text x="54" y="67" text-anchor="middle" fill="var(--label)" font-size="12" font-weight="700" class="tabular-nums">${Math.round(totalSum).toLocaleString()}</text>
      </svg>
      <div class="breakdown-bars">${barsHtml}</div>
    </div>
  `;
}

export function renderFitnessTrendChart(container, state, agg) {
  const hasFitnessData = agg.totalDuration > 0 || agg.totalVolume > 0 || agg.series.some(b => typeof b.weight === 'number');
  if (!hasFitnessData) {
    container.innerHTML = `
      <div style="padding:48px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:6px;">
        <div class="t-headline">还没有健身与体重数据</div>
        <div class="t-footnote t-secondary">记录今天的训练动作或体重后，这里会自动绘制训练时长 / 容量与体重变化曲线。</div>
      </div>
    `;
    return;
  }
  const series = agg.series;
  const isVol = state.fitnessMetric === 'volume';
  const w = 680;
  const h = 224;
  const padL = 56;
  const padR = 54;
  const padT = 26;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const vals = series.map(b => isVol ? b.volume : b.duration);
  const maxBar = Math.max(isVol ? 4000 : 60, ...vals) * 1.22;

  const weights = series.map(b => b.weight).filter(v => typeof v === 'number');
  const minW = weights.length ? Math.floor(Math.min(...weights) - 0.8) : 65;
  const maxW = weights.length ? Math.ceil(Math.max(...weights) + 0.8) : 75;
  const spanW = Math.max(1, maxW - minW);

  const slotW = plotW / Math.max(1, series.length);
  const barW = Math.min(36, slotW * 0.42);

  const gridLines = [0, 0.5, 1].map(f => {
    const y = padT + plotH * (1 - f);
    const leftVal = Math.round(maxBar * f);
    const leftText = isVol ? (leftVal >= 1000 ? `${(leftVal / 1000).toFixed(1)}k` : `${leftVal}`) : `${leftVal}m`;
    const rightText = `${(minW + spanW * f).toFixed(1)}kg`;
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--separator)" stroke-opacity="${f === 0 ? '0.9' : '0.45'}" stroke-width="0.75" stroke-dasharray="${f === 0 ? 'none' : '3 3'}" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--label-2)" font-size="12" class="tabular-nums">${leftText}</text>
      <text x="${w - padR + 8}" y="${y + 4}" text-anchor="start" fill="var(--label-2)" font-size="12" class="tabular-nums">${rightText}</text>
    `;
  }).join('');

  const bars = series.map((b, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const v = isVol ? b.volume : b.duration;
    const bh = (v / maxBar) * plotH;
    const by = padT + plotH - bh;
    const unit = isVol ? 'kg' : '分钟';
    return `
      <rect x="${(cx - barW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}"
            rx="6" fill="var(--teal)" fill-opacity="0.82">
        <title>${b.label} ${isVol ? '总容量' : '训练时长'}：${v.toLocaleString()} ${unit}</title>
      </rect>
      <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="var(--label-2)" font-size="12">${b.shortLabel}</text>
    `;
  }).join('');

  const wPts = series
    .map((b, i) => ({
      x: padL + slotW * i + slotW / 2,
      y: b.weight ? padT + plotH - ((b.weight - minW) / spanW) * plotH : null,
      weight: b.weight,
      label: b.label
    }))
    .filter(p => p.y !== null);

  const wPath = wPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  container.innerHTML = `
    <svg role="img" aria-label="健身训练量与体重变化趋势图" viewBox="0 0 ${w} ${h}" style="width:100%; min-width:460px; height:auto; display:block;">
      ${gridLines}
      ${bars}
      ${wPts.length > 1 ? `<path d="${wPath}" fill="none" stroke="var(--indigo)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${wPts.map(p => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--indigo)" stroke="var(--bg-cell)" stroke-width="2">
          <title>${p.label} 体重：${p.weight} kg</title>
        </circle>
        <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--label)" font-size="12" font-weight="600" class="tabular-nums">${p.weight}</text>
      `).join('')}
    </svg>
  `;
}

export function renderNutritionPanel(container, dateSubEl, state) {
  const sorted = [...state.dailyMetrics].sort((a, b) => b.date.localeCompare(a.date));
  const latest = sorted[0];
  if (!latest) {
    container.innerHTML = `<div class="t-footnote t-secondary" style="padding:24px; text-align:center;">暂无饮食与体征记录</div>`;
    return;
  }

  dateSubEl.textContent = `最新记录：${latest.date}`;
  const t = state.nutritionTargets;
  const calPct = Math.min(100, Math.round((latest.calories / t.calories) * 100));

  const macros = [
    { name: '蛋白质', val: latest.protein, target: t.protein, unit: 'g', color: 'var(--teal)' },
    { name: '碳水化合物', val: latest.carbs, target: t.carbs, unit: 'g', color: 'var(--orange)' },
    { name: '健康脂肪', val: latest.fat, target: t.fat, unit: 'g', color: 'var(--indigo)' }
  ];

  container.innerHTML = `
    <div class="macro-grid">
      <div class="macro-tile">
        <div class="t-caption-1 t-secondary">体重</div>
        <div class="tabular-nums" style="font-size:0.95rem; font-weight:700; color:var(--indigo-text); margin-top:2px; white-space:nowrap;">${latest.weight}<span style="font-size:0.75rem; font-weight:500; margin-left:2px;">kg</span></div>
      </div>
      <div class="macro-tile">
        <div class="t-caption-1 t-secondary">体脂率</div>
        <div class="tabular-nums" style="font-size:0.95rem; font-weight:700; color:var(--teal-text); margin-top:2px; white-space:nowrap;">${latest.bodyFat ? latest.bodyFat + '%' : '--'}</div>
      </div>
      <div class="macro-tile">
        <div class="t-caption-1 t-secondary">热量</div>
        <div class="tabular-nums" style="font-size:0.95rem; font-weight:700; margin-top:2px; white-space:nowrap;">${latest.calories}</div>
      </div>
    </div>

    <div class="form-stack" style="gap: 12px;">
      <div style="display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; justify-content:space-between; font-size:0.8125rem;">
          <span style="font-weight:600;">每日热量目标</span>
          <span class="tabular-nums t-secondary">${latest.calories} / ${t.calories} kcal (${calPct}%)</span>
        </div>
        <div class="progress-track" style="height:8px;">
          <div class="progress-fill" style="width:${calPct}%; background:var(--accent);"></div>
        </div>
      </div>

      ${macros.map(m => {
        const pct = Math.min(100, Math.round((m.val / m.target) * 100));
        return `
          <div style="display:flex; flex-direction:column; gap:5px;">
            <div style="display:flex; justify-content:space-between; font-size:0.8125rem;">
              <span class="t-secondary">${m.name}</span>
              <span class="tabular-nums t-secondary">${m.val} / ${m.target}${m.unit}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%; background:${m.color};"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function renderIncomeMonthlyChart(container, year, monthlyRows) {
  const hasAny = monthlyRows.some(r => r.work > 0 || r.side > 0);
  if (!hasAny) {
    container.innerHTML = `
      <div style="padding:46px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:6px;">
        <div class="t-headline">${year} 年暂无收入记录</div>
        <div class="t-footnote t-secondary">点击右上角「记录工作收入」或「记录副业收入」录入后，这里会自动生成 1–12 月收入对比柱状图。</div>
      </div>
    `;
    return;
  }

  const w = 780;
  const h = 236;
  const padL = 58;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxVal = Math.max(1000, ...monthlyRows.map(r => Math.max(r.work, r.side))) * 1.18;
  const slotW = plotW / 12;
  const barW = Math.min(18, slotW * 0.34);

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const val = Math.round(maxVal * f);
    const y = padT + plotH * (1 - f);
    const label = val >= 10000 ? `${(val / 10000).toFixed(1)}w` : `${val}`;
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}"
            stroke="var(--separator)" stroke-opacity="${f === 0 ? '0.9' : '0.45'}" stroke-width="0.75"
            stroke-dasharray="${f === 0 ? 'none' : '3 3'}" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--label-2)" font-size="12" class="tabular-nums">${label}</text>
    `;
  }).join('');

  const bars = monthlyRows.map((r, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const workH = (r.work / maxVal) * plotH;
    const sideH = (r.side / maxVal) * plotH;
    const workY = padT + plotH - workH;
    const sideY = padT + plotH - sideH;
    return `
      <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${workY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(r.work > 0 ? 3 : 0, workH).toFixed(1)}"
            rx="4" fill="var(--green)">
        <title>${year} 年 ${r.month} 月 · 工作收入：${fmtMoney(r.work)}</title>
      </rect>
      <rect x="${(cx + 1.5).toFixed(1)}" y="${sideY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(r.side > 0 ? 3 : 0, sideH).toFixed(1)}"
            rx="4" fill="var(--indigo)">
        <title>${year} 年 ${r.month} 月 · 副业收入：${fmtMoney(r.side)}（${r.sideCount} 笔）</title>
      </rect>
      <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="var(--label-2)" font-size="12" class="tabular-nums">${r.month}月</text>
    `;
  }).join('');

  container.innerHTML = `
    <svg role="img" aria-label="${year}年工作收入与副业收入月度对比图" viewBox="0 0 ${w} ${h}" style="width:100%; min-width:560px; height:auto; display:block;">
      ${gridLines}
      ${bars}
    </svg>
  `;
}
