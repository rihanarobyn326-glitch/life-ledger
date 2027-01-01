// LifeLedger Store & Period Aggregation Engine (Week / Month / Quarter / Year)
const STORAGE_KEY = 'life_ledger_v4_live';

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createCleanData() {
  return {
    appearance: 'light',
    period: 'month',
    breakdownMode: 'account',
    fitnessMetric: 'duration',
    nutritionTargets: {
      calories: 2200,
      protein: 155,
      carbs: 230,
      fat: 65
    },
    accounts: [
      { id: 'acc_cmb_cc',  name: '招商银行信用卡', group: 'credit', institution: '招商银行', brandColor: '#E11D48', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_cmbc_cc', name: '民生银行信用卡', group: 'credit', institution: '民生银行', brandColor: '#0D9488', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_cgb_cc',  name: '广发银行信用卡', group: 'credit', institution: '广发银行', brandColor: '#EA580C', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_wechat',  name: '微信支付',       group: 'wallet', institution: '微信',     brandColor: '#07C160', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_alipay',  name: '支付宝',         group: 'wallet', institution: '支付宝',   brandColor: '#1677FF', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_ccb_dc',  name: '建设银行储蓄卡', group: 'debit',  institution: '建设银行', brandColor: '#1D4ED8', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_cmb_dc',  name: '招商银行储蓄卡', group: 'debit',  institution: '招商银行', brandColor: '#BE123C', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' },
      { id: 'acc_boc_dc',  name: '中国银行储蓄卡', group: 'debit',  institution: '中国银行', brandColor: '#991B1B', balance: 0, creditLimit: null, statementDay: null, dueDay: null, installmentCount: 0, installmentRemaining: 0, installmentPeriodsLeft: null, installmentMonthly: 0, note: '' }
    ],
    transactions: [],
    workouts: [],
    dailyMetrics: []
  };
}

export function createSeedData() {
  return {
    appearance: 'light',
    period: 'month',
    breakdownMode: 'account',
    fitnessMetric: 'duration',
    nutritionTargets: {
      calories: 2200,
      protein: 155,
      carbs: 230,
      fat: 65
    },
    accounts: [
      // 信用卡 (3)
      {
        id: 'acc_cmb_cc',
        name: '招商银行信用卡',
        group: 'credit',
        institution: '招商银行',
        brandColor: '#E11D48',
        balance: -2860.00,
        creditLimit: 35000,
        statementDay: 5,
        dueDay: 23,
        note: '主力消费 / 餐饮积分'
      },
      {
        id: 'acc_cmbc_cc',
        name: '民生银行信用卡',
        group: 'credit',
        institution: '民生银行',
        brandColor: '#0D9488',
        balance: -1240.50,
        creditLimit: 20000,
        statementDay: 12,
        dueDay: 1,
        note: '健身与日常线上消费'
      },
      {
        id: 'acc_cgb_cc',
        name: '广发银行信用卡',
        group: 'credit',
        institution: '广发银行',
        brandColor: '#EA580C',
        balance: -920.00,
        creditLimit: 25000,
        statementDay: 18,
        dueDay: 7,
        note: '商超与周五返现'
      },
      // 第三方支付 (2)
      {
        id: 'acc_wechat',
        name: '微信支付',
        group: 'wallet',
        institution: '微信',
        brandColor: '#07C160',
        balance: 3680.50,
        creditLimit: null,
        statementDay: null,
        dueDay: null,
        note: '零钱 + 零钱通'
      },
      {
        id: 'acc_alipay',
        name: '支付宝',
        group: 'wallet',
        institution: '支付宝',
        brandColor: '#1677FF',
        balance: 6420.00,
        creditLimit: null,
        statementDay: null,
        dueDay: null,
        note: '余额 + 余额宝'
      },
      // 储蓄卡 (3)
      {
        id: 'acc_ccb_dc',
        name: '建设银行储蓄卡',
        group: 'debit',
        institution: '建设银行',
        brandColor: '#1D4ED8',
        balance: 32500.00,
        creditLimit: null,
        statementDay: null,
        dueDay: null,
        note: '中长期储蓄账户'
      },
      {
        id: 'acc_cmb_dc',
        name: '招商银行储蓄卡',
        group: 'debit',
        institution: '招商银行',
        brandColor: '#BE123C',
        balance: 48600.00,
        creditLimit: null,
        statementDay: null,
        dueDay: null,
        note: '工资入账主卡'
      },
      {
        id: 'acc_boc_dc',
        name: '中国银行储蓄卡',
        group: 'debit',
        institution: '中国银行',
        brandColor: '#991B1B',
        balance: 21800.00,
        creditLimit: null,
        statementDay: null,
        dueDay: null,
        note: '应急备用金'
      }
    ],
    transactions: [
      // Recent (2027-01 & 2026-12) + multi-quarter history so Week/Month/Quarter/Year charts show rich real data
      { id: 'tx_101', date: '2027-01-01', type: 'expense', accountId: 'acc_cmb_cc', targetAccountId: null, category: '健身补剂/装备', amount: 388.00, fitnessLinked: true, note: '分离乳清蛋白粉 2 磅 + 肌酸' },
      { id: 'tx_102', date: '2027-01-01', type: 'expense', accountId: 'acc_wechat', targetAccountId: null, category: '餐饮轻食', amount: 46.50, fitnessLinked: true, note: '鸡胸肉牛油果沙拉 + 黑咖啡' },
      { id: 'tx_103', date: '2026-12-31', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 19500.00, fitnessLinked: false, note: '12 月薪资入账' },
      { id: 'tx_104', date: '2026-12-30', type: 'expense', accountId: 'acc_cgb_cc', targetAccountId: null, category: '健身补剂/装备', amount: 599.00, fitnessLinked: true, note: '健身房季度卡续费' },
      { id: 'tx_105', date: '2026-12-29', type: 'repayment', accountId: 'acc_cmb_dc', targetAccountId: 'acc_cmb_cc', category: '信用卡还款', amount: 2200.00, fitnessLinked: false, note: '招行储蓄卡还招行信用卡上期账单' },
      { id: 'tx_106', date: '2026-12-28', type: 'expense', accountId: 'acc_cmbc_cc', targetAccountId: null, category: '数码娱乐', amount: 460.00, fitnessLinked: true, note: '运动心率带与防滑镁粉' },
      { id: 'tx_107', date: '2026-12-27', type: 'expense', accountId: 'acc_alipay', targetAccountId: null, category: '居家日用', amount: 285.00, fitnessLinked: false, note: '生鲜食材与生活日用' },
      { id: 'tx_108', date: '2026-12-26', type: 'expense', accountId: 'acc_wechat', targetAccountId: null, category: '交通出行', amount: 72.00, fitnessLinked: false, note: '地铁通勤与晚间打车' },
      { id: 'tx_109', date: '2026-12-22', type: 'income',  accountId: 'acc_ccb_dc', targetAccountId: null, category: '理财副业', amount: 1800.00, fitnessLinked: false, note: '项目外包结款' },
      { id: 'tx_110', date: '2026-12-19', type: 'expense', accountId: 'acc_cmb_cc', targetAccountId: null, category: '餐饮轻食', amount: 640.00, fitnessLinked: false, note: '朋友聚餐与咖啡' },
      { id: 'tx_111', date: '2026-12-14', type: 'expense', accountId: 'acc_boc_dc', targetAccountId: null, category: '居家日用', amount: 1200.00, fitnessLinked: false, note: '水电物业与宽带年费' },
      { id: 'tx_112', date: '2026-12-08', type: 'expense', accountId: 'acc_cmbc_cc', targetAccountId: null, category: '健身补剂/装备', amount: 780.00, fitnessLinked: true, note: '举重腰带 + 训练鞋' },
      // Earlier months for Quarter & Year charts
      { id: 'tx_113', date: '2026-11-28', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 19500.00, fitnessLinked: false, note: '11 月薪资入账' },
      { id: 'tx_114', date: '2026-11-18', type: 'expense', accountId: 'acc_cmb_cc', targetAccountId: null, category: '数码娱乐', amount: 2450.00, fitnessLinked: false, note: '双十一装备采购' },
      { id: 'tx_115', date: '2026-11-11', type: 'expense', accountId: 'acc_alipay', targetAccountId: null, category: '餐饮轻食', amount: 1980.00, fitnessLinked: true, note: '11 月轻食与囤鸡胸肉' },
      { id: 'tx_116', date: '2026-11-05', type: 'expense', accountId: 'acc_cgb_cc', targetAccountId: null, category: '居家日用', amount: 1320.00, fitnessLinked: false, note: '冬季家居补货' },
      { id: 'tx_117', date: '2026-10-30', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 19500.00, fitnessLinked: false, note: '10 月薪资入账' },
      { id: 'tx_118', date: '2026-10-16', type: 'expense', accountId: 'acc_cmb_cc', targetAccountId: null, category: '餐饮轻食', amount: 2180.00, fitnessLinked: false, note: '国庆假期聚餐与出行' },
      { id: 'tx_119', date: '2026-10-08', type: 'expense', accountId: 'acc_cmbc_cc', targetAccountId: null, category: '健身补剂/装备', amount: 1480.00, fitnessLinked: true, note: '私教体态评估课程' },
      { id: 'tx_120', date: '2026-08-25', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 56000.00, fitnessLinked: false, note: 'Q3 季度薪资汇总' },
      { id: 'tx_121', date: '2026-08-14', type: 'expense', accountId: 'acc_cmb_cc', targetAccountId: null, category: '餐饮轻食', amount: 18400.00, fitnessLinked: false, note: 'Q3 综合生活开支' },
      { id: 'tx_122', date: '2026-05-20', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 55000.00, fitnessLinked: false, note: 'Q2 季度薪资汇总' },
      { id: 'tx_123', date: '2026-05-12', type: 'expense', accountId: 'acc_alipay', targetAccountId: null, category: '居家日用', amount: 17600.00, fitnessLinked: false, note: 'Q2 综合生活开支' },
      { id: 'tx_124', date: '2026-02-25', type: 'income',  accountId: 'acc_cmb_dc', targetAccountId: null, category: '工资奖金', amount: 54000.00, fitnessLinked: false, note: 'Q1 季度薪资汇总' },
      { id: 'tx_125', date: '2026-02-10', type: 'expense', accountId: 'acc_cgb_cc', targetAccountId: null, category: '餐饮轻食', amount: 19200.00, fitnessLinked: false, note: 'Q1 春节与日常开支' }
    ],
    workouts: [
      {
        id: 'wk_201',
        date: '2027-01-01',
        type: '力量训练',
        title: '推胸 + 三头强化日',
        duration: 58,
        calories: 430,
        note: '平板卧推状态极佳，最后一组突破 72.5kg',
        sets: [
          { exercise: '杠铃平板卧推', sets: 4, reps: 8, weight: 70 },
          { exercise: '上斜哑铃推举', sets: 4, reps: 10, weight: 24 },
          { exercise: '龙门架绳索下压', sets: 3, reps: 12, weight: 25 }
        ]
      },
      {
        id: 'wk_202',
        date: '2026-12-31',
        type: '有氧耐力',
        title: '户外有氧慢跑 6km',
        duration: 36,
        calories: 390,
        note: '配速 5:58/km，平均心率 147 bpm',
        sets: []
      },
      {
        id: 'wk_203',
        date: '2026-12-29',
        type: '力量训练',
        title: '拉背 + 二头肌群',
        duration: 54,
        calories: 395,
        note: '引体向上全程控制离心，背阔肌泵感明显',
        sets: [
          { exercise: '高位下拉', sets: 4, reps: 10, weight: 55 },
          { exercise: '坐姿划船', sets: 4, reps: 10, weight: 50 },
          { exercise: '哑铃弯举', sets: 3, reps: 12, weight: 14 }
        ]
      },
      {
        id: 'wk_204',
        date: '2026-12-27',
        type: '力量训练',
        title: '下肢深蹲与硬拉日',
        duration: 62,
        calories: 495,
        note: '深蹲 4×8×90kg 稳定蹲到底',
        sets: [
          { exercise: '杠铃颈后深蹲', sets: 4, reps: 8, weight: 90 },
          { exercise: '罗马尼亚硬拉', sets: 4, reps: 10, weight: 75 },
          { exercise: '保加利亚分腿蹲', sets: 3, reps: 10, weight: 20 }
        ]
      },
      {
        id: 'wk_205',
        date: '2026-12-20',
        type: '力量训练',
        title: '推肩 + 核心稳定',
        duration: 48,
        calories: 350,
        note: '推举肩膀无代偿',
        sets: [
          { exercise: '坐姿哑铃推举', sets: 4, reps: 10, weight: 20 },
          { exercise: '哑铃侧平举', sets: 4, reps: 15, weight: 10 }
        ]
      },
      {
        id: 'wk_206',
        date: '2026-12-12',
        type: '有氧耐力',
        title: '间歇跑 + 爬坡快走',
        duration: 45,
        calories: 460,
        note: '燃脂心率区间维持 32 分钟',
        sets: []
      },
      {
        id: 'wk_207',
        date: '2026-11-18',
        type: '力量训练',
        title: '11 月上肢力量汇总样本',
        duration: 210,
        calories: 1620,
        note: '11 月稳定保持每周 4 练',
        sets: [{ exercise: '综合力量容量', sets: 24, reps: 10, weight: 62 }]
      },
      {
        id: 'wk_208',
        date: '2026-10-15',
        type: '力量训练',
        title: '10 月基础力量周期',
        duration: 190,
        calories: 1450,
        note: '国庆后恢复系统训练',
        sets: [{ exercise: '综合力量容量', sets: 20, reps: 10, weight: 58 }]
      },
      {
        id: 'wk_209',
        date: '2026-08-15',
        type: '力量训练',
        title: 'Q3 增肌周期阶段训练',
        duration: 640,
        calories: 4800,
        note: 'Q3 训练频次提升',
        sets: [{ exercise: '阶段复合动作', sets: 60, reps: 10, weight: 60 }]
      },
      {
        id: 'wk_210',
        date: '2026-05-15',
        type: '有氧耐力',
        title: 'Q2 减脂有氧阶段',
        duration: 580,
        calories: 4600,
        note: '体脂稳步下降 1.8%',
        sets: [{ exercise: '阶段综合训练', sets: 48, reps: 10, weight: 52 }]
      }
    ],
    dailyMetrics: [
      { id: 'dm_1', date: '2027-01-01', weight: 69.6, bodyFat: 16.2, calories: 2140, protein: 158, carbs: 212, fat: 61, note: '练胸高碳水高蛋白，状态饱满' },
      { id: 'dm_2', date: '2026-12-31', weight: 69.8, bodyFat: 16.3, calories: 1980, protein: 146, carbs: 195, fat: 58, note: '慢跑日，控制晚间碳水' },
      { id: 'dm_3', date: '2026-12-29', weight: 70.1, bodyFat: 16.5, calories: 2210, protein: 160, carbs: 228, fat: 63, note: '拉背日，补一勺蛋白粉' },
      { id: 'dm_4', date: '2026-12-27', weight: 70.3, bodyFat: 16.6, calories: 2320, protein: 162, carbs: 245, fat: 66, note: '练腿日补充优质碳水' },
      { id: 'dm_5', date: '2026-12-18', weight: 70.8, bodyFat: 16.9, calories: 2100, protein: 148, carbs: 215, fat: 62, note: '中旬平稳期' },
      { id: 'dm_6', date: '2026-11-20', weight: 71.5, bodyFat: 17.4, calories: 2180, protein: 142, carbs: 230, fat: 68, note: '11 月体测记录' },
      { id: 'dm_7', date: '2026-10-18', weight: 72.3, bodyFat: 18.0, calories: 2240, protein: 138, carbs: 240, fat: 70, note: '10 月体测记录' },
      { id: 'dm_8', date: '2026-08-18', weight: 73.2, bodyFat: 18.8, calories: 2300, protein: 135, carbs: 250, fat: 72, note: 'Q3 阶段记录' },
      { id: 'dm_9', date: '2026-05-18', weight: 74.6, bodyFat: 19.7, calories: 2150, protein: 130, carbs: 220, fat: 68, note: 'Q2 阶段记录' }
    ]
  };
}

export function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const clean = createCleanData();
      saveStore(clean);
      return clean;
    }
    const parsed = JSON.parse(raw);
    if (!parsed.accounts || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.workouts)) {
      const clean = createCleanData();
      saveStore(clean);
      return clean;
    }
    if (!parsed.appearance) parsed.appearance = 'light';
    // Migrate existing saved accounts cleanly without losing user data
    parsed.accounts = parsed.accounts.map(a => ({
      installmentCount: 0,
      installmentRemaining: 0,
      installmentPeriodsLeft: null,
      installmentMonthly: 0,
      ...a
    }));
    return parsed;
  } catch {
    const clean = createCleanData();
    saveStore(clean);
    return clean;
  }
}

export function saveStore(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearStore() {
  const clean = createCleanData();
  saveStore(clean);
  return clean;
}

export function resetStore() {
  const seed = createSeedData();
  saveStore(seed);
  return seed;
}

export function calcWorkoutVolume(workout) {
  if (!workout.sets || !workout.sets.length) return 0;
  return workout.sets.reduce((sum, s) => sum + (Number(s.sets) || 0) * (Number(s.reps) || 0) * (Number(s.weight) || 0), 0);
}

export function daysUntilDayOfMonth(targetDay) {
  if (!targetDay) return null;
  const now = new Date();
  const today = now.getDate();
  if (targetDay >= today) return targetDay - today;
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, targetDay);
  const diff = Math.ceil((nextMonth - now) / (1000 * 60 * 60 * 24));
  return diff;
}

/**
 * Real dynamic period aggregation for: week (last 7 days), month (last 4 weeks),
 * quarter (last 3 months), year (last 4 quarters).
 * Anchored at the latest date present in the dataset or today (whichever is newer).
 */
export function aggregateByPeriod(state, period) {
  const allDates = [
    ...state.transactions.map(t => t.date),
    ...state.workouts.map(w => w.date),
    ...state.dailyMetrics.map(m => m.date)
  ].filter(Boolean).sort();

  const anchorStr = allDates.length ? allDates[allDates.length - 1] : getTodayISO();
  const anchor = new Date(anchorStr + 'T00:00:00');

  let buckets = [];
  let title = '';

  if (period === 'week') {
    title = '近 7 天（按日）';
    const dayLabels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - i);
      const iso = toISO(d);
      buckets.push({
        label: `${d.getMonth() + 1}/${d.getDate()} ${dayLabels[d.getDay()]}`,
        shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
        start: iso,
        end: iso
      });
    }
  } else if (period === 'month') {
    title = '近 4 周（按周）';
    for (let i = 3; i >= 0; i--) {
      const endD = new Date(anchor);
      endD.setDate(anchor.getDate() - i * 7);
      const startD = new Date(endD);
      startD.setDate(endD.getDate() - 6);
      buckets.push({
        label: `${startD.getMonth() + 1}/${startD.getDate()}~${endD.getMonth() + 1}/${endD.getDate()}`,
        shortLabel: i === 0 ? '近 7 天' : `前第 ${i + 1} 周`,
        start: toISO(startD),
        end: toISO(endD)
      });
    }
  } else if (period === 'quarter') {
    title = '近 3 个月（按月）';
    // Anchor on the month containing the most recent month-end or anchor month
    const baseYear = anchor.getFullYear();
    const baseMonth = anchor.getDate() <= 2 ? anchor.getMonth() - 1 : anchor.getMonth();
    for (let i = 2; i >= 0; i--) {
      const dStart = new Date(baseYear, baseMonth - i, 1);
      const dEnd = new Date(baseYear, baseMonth - i + 1, 0);
      // Include Jan 1st inside latest bucket if anchor is Jan 1-2
      const endIso = (i === 0 && anchor > dEnd) ? toISO(anchor) : toISO(dEnd);
      buckets.push({
        label: `${dStart.getFullYear()}-${String(dStart.getMonth() + 1).padStart(2, '0')}`,
        shortLabel: `${dStart.getMonth() + 1} 月`,
        start: toISO(dStart),
        end: endIso
      });
    }
  } else {
    title = '近 4 个季度（年度）';
    const baseYear = anchor.getDate() <= 2 && anchor.getMonth() === 0 ? anchor.getFullYear() - 1 : anchor.getFullYear();
    const qRanges = [
      { shortLabel: `${baseYear} Q1`, start: `${baseYear}-01-01`, end: `${baseYear}-03-31` },
      { shortLabel: `${baseYear} Q2`, start: `${baseYear}-04-01`, end: `${baseYear}-06-30` },
      { shortLabel: `${baseYear} Q3`, start: `${baseYear}-07-01`, end: `${baseYear}-09-30` },
      { shortLabel: `${baseYear} Q4`, start: `${baseYear}-10-01`, end: anchorStr > `${baseYear}-12-31` ? anchorStr : `${baseYear}-12-31` }
    ];
    buckets = qRanges.map(q => ({ ...q, label: q.shortLabel }));
  }

  const rangeStart = buckets[0].start;
  const rangeEnd = buckets[buckets.length - 1].end;

  let lastKnownWeight = null;
  const sortedMetrics = [...state.dailyMetrics].sort((a, b) => a.date.localeCompare(b.date));
  for (const m of sortedMetrics) {
    if (m.date <= rangeStart && m.weight) lastKnownWeight = m.weight;
  }
  if (lastKnownWeight === null && sortedMetrics.length) {
    lastKnownWeight = sortedMetrics[0].weight;
  }

  const series = buckets.map(b => {
    const txs = state.transactions.filter(t => t.date >= b.start && t.date <= b.end);
    const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const wks = state.workouts.filter(w => w.date >= b.start && w.date <= b.end);
    const duration = wks.reduce((s, w) => s + (Number(w.duration) || 0), 0);
    const volume = wks.reduce((s, w) => s + calcWorkoutVolume(w), 0);

    const mets = state.dailyMetrics.filter(m => m.date >= b.start && m.date <= b.end && m.weight);
    let weight = lastKnownWeight;
    if (mets.length) {
      weight = Number((mets.reduce((s, m) => s + Number(m.weight), 0) / mets.length).toFixed(1));
      lastKnownWeight = weight;
    }

    return { ...b, income, expense, net: income - expense, duration, volume, weight };
  });

  const periodTxs = state.transactions.filter(t => t.date >= rangeStart && t.date <= rangeEnd);
  const periodWorkouts = state.workouts.filter(w => w.date >= rangeStart && w.date <= rangeEnd);

  return {
    title,
    rangeStart,
    rangeEnd,
    series,
    totalIncome: series.reduce((s, b) => s + b.income, 0),
    totalExpense: series.reduce((s, b) => s + b.expense, 0),
    totalDuration: series.reduce((s, b) => s + b.duration, 0),
    totalVolume: series.reduce((s, b) => s + b.volume, 0),
    workoutCount: periodWorkouts.length,
    periodTxs
  };
}

function toISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
