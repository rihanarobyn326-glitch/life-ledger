// LifeLedger Supabase Auth + Full Bidirectional Sync Client (Zero external CDN dependencies)
const SB_CONFIG_KEY = 'life_ledger_supabase_cfg_v2';

export const DEFAULT_SUPABASE_URL = 'https://hwknvwguphjqewiwyqcy.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_b1ZWzA8J6EGfw5w2hta5UQ_GF2BILnn';

export function loadSupabaseConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(SB_CONFIG_KEY) || '{}');
    return {
      url: saved.url || DEFAULT_SUPABASE_URL,
      anonKey: saved.anonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
      email: saved.email || '',
      accessToken: saved.accessToken || '',
      refreshToken: saved.refreshToken || '',
      userId: saved.userId || '',
      expiresAt: saved.expiresAt || 0
    };
  } catch {
    return {
      url: DEFAULT_SUPABASE_URL,
      anonKey: DEFAULT_SUPABASE_PUBLISHABLE_KEY,
      email: '',
      accessToken: '',
      refreshToken: '',
      userId: '',
      expiresAt: 0
    };
  }
}

export function saveSupabaseConfig(cfg) {
  localStorage.setItem(SB_CONFIG_KEY, JSON.stringify(cfg));
}

export function signOutSupabase() {
  const cur = loadSupabaseConfig();
  saveSupabaseConfig({
    url: cur.url,
    anonKey: cur.anonKey,
    email: cur.email,
    accessToken: '',
    refreshToken: '',
    userId: '',
    expiresAt: 0
  });
}

export function isCloudConnected() {
  const cfg = loadSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey && cfg.accessToken && cfg.userId);
}

/**
 * Automatically capture Supabase session tokens when returning from an email confirmation redirect (#access_token=...)
 */
export async function handleAuthRedirectHash() {
  const hash = window.location.hash;
  if (!hash || !hash.includes('access_token=')) return false;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token') || '';
  const expiresIn = Number(params.get('expires_in')) || 3600;
  if (!accessToken) return false;

  const cur = loadSupabaseConfig();
  try {
    const res = await fetch(`${cur.url}/auth/v1/user`, {
      headers: { 'apikey': cur.anonKey, 'Authorization': `Bearer ${accessToken}` }
    });
    if (!res.ok) return false;
    const user = await res.json();
    saveSupabaseConfig({
      ...cur,
      email: user.email || cur.email,
      accessToken,
      refreshToken,
      userId: user.id || '',
      expiresAt: Date.now() + expiresIn * 1000
    });
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return true;
  } catch {
    return false;
  }
}

async function ensureFreshToken() {
  const cfg = loadSupabaseConfig();
  if (!cfg.url || !cfg.anonKey || !cfg.accessToken) return null;

  // Refresh if expiring within 60 seconds
  if (cfg.refreshToken && cfg.expiresAt && Date.now() > cfg.expiresAt - 60000) {
    try {
      const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { 'apikey': cfg.anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: cfg.refreshToken })
      });
      if (res.ok) {
        const data = await res.json();
        const updated = {
          ...cfg,
          accessToken: data.access_token,
          refreshToken: data.refresh_token || cfg.refreshToken,
          userId: data.user?.id || cfg.userId,
          expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000
        };
        saveSupabaseConfig(updated);
        return updated;
      }
    } catch {
      // Fall through to current token
    }
  }
  return cfg;
}

export async function signInOrSignUp({ url, anonKey, email, password }) {
  const baseUrl = (url || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const key = anonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  const headers = { 'apikey': key, 'Content-Type': 'application/json' };

  // 1. Try Password Sign-In
  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password })
  });

  if (res.ok) {
    const data = await res.json();
    const cfg = {
      url: baseUrl,
      anonKey: key,
      email,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || '',
      userId: data.user?.id || '',
      expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000
    };
    saveSupabaseConfig(cfg);
    return { ok: true, mode: 'signed_in', cfg };
  }

  // 2. Try Sign-Up if account does not exist yet
  const errData = await res.json().catch(() => ({}));
  const errText = (errData.error_description || errData.msg || '').toLowerCase();
  if (res.status === 400 && (errText.includes('invalid') || errText.includes('credentials'))) {
    const signRes = await fetch(`${baseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password })
    });
    const signData = await signRes.json().catch(() => ({}));
    if (signRes.ok && signData.access_token) {
      const cfg = {
        url: baseUrl,
        anonKey: key,
        email,
        accessToken: signData.access_token,
        refreshToken: signData.refresh_token || '',
        userId: signData.user?.id || '',
        expiresAt: Date.now() + (Number(signData.expires_in) || 3600) * 1000
      };
      saveSupabaseConfig(cfg);
      return { ok: true, mode: 'signed_up', cfg };
    }
    if (signRes.ok) {
      return {
        ok: false,
        needsEmailConfirm: true,
        message: '已向你的邮箱发送确认邮件，请点击邮件中的确认链接后，再回来点击一次「登录并同步」。'
      };
    }
    return { ok: false, message: signData.msg || signData.error_description || '账号或密码不正确，请重试。' };
  }

  return { ok: false, message: errData.msg || errData.error_description || `连接失败 (${res.status})` };
}

function authHeaders(cfg, extra = {}) {
  return {
    'apikey': cfg.anonKey,
    'Authorization': `Bearer ${cfg.accessToken}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

/**
 * Push full local state (accounts, transactions, workouts, dailyMetrics) to Supabase.
 */
export async function pushAllToSupabase(state) {
  const cfg = await ensureFreshToken();
  if (!cfg || !cfg.userId) return { ok: false, message: '请先登录云端账号。' };

  const upsertHdrs = authHeaders(cfg, { 'Prefer': 'resolution=merge-duplicates,return=minimal' });

  try {
    // 1. Accounts
    if (state.accounts.length) {
      const accPayload = state.accounts.map((a, idx) => ({
        user_id: cfg.userId,
        account_key: a.id,
        name: a.name,
        account_group: a.group,
        institution: a.institution,
        brand_color: a.brandColor,
        balance: Number(a.balance) || 0,
        credit_limit: a.creditLimit ?? null,
        statement_day: a.statementDay ?? null,
        due_day: a.dueDay ?? null,
        installment_count: Number(a.installmentCount) || 0,
        installment_remaining: Number(a.installmentRemaining) || 0,
        installment_periods_left: a.installmentPeriodsLeft ?? null,
        installment_monthly: Number(a.installmentMonthly) || 0,
        note: a.note || '',
        sort_order: idx
      }));
      const r1 = await fetch(`${cfg.url}/rest/v1/accounts?on_conflict=user_id,account_key`, {
        method: 'POST', headers: upsertHdrs, body: JSON.stringify(accPayload)
      });
      if (!r1.ok) return { ok: false, message: `账户同步失败：${(await r1.text()).slice(0, 120)}` };
    }

    // 2. Transactions
    if (state.transactions.length) {
      const txPayload = state.transactions.map(t => ({
        user_id: cfg.userId,
        client_id: t.id,
        occurred_on: t.date,
        tx_type: t.type,
        account_key: t.accountId,
        target_account_key: t.targetAccountId || null,
        category: t.category,
        amount: Number(t.amount),
        fitness_linked: Boolean(t.fitnessLinked),
        note: t.note || ''
      }));
      const r2 = await fetch(`${cfg.url}/rest/v1/transactions?on_conflict=user_id,client_id`, {
        method: 'POST', headers: upsertHdrs, body: JSON.stringify(txPayload)
      });
      if (!r2.ok) return { ok: false, message: `流水同步失败：${(await r2.text()).slice(0, 120)}` };
    }

    // 3. Workouts
    if (state.workouts.length) {
      const wkPayload = state.workouts.map(w => ({
        user_id: cfg.userId,
        client_id: w.id,
        workout_date: w.date,
        workout_type: w.type,
        title: w.title,
        duration_min: Math.max(1, Number(w.duration) || 1),
        calories_burned: Math.max(0, Number(w.calories) || 0),
        sets_json: Array.isArray(w.sets) ? w.sets : [],
        note: w.note || ''
      }));
      const r3 = await fetch(`${cfg.url}/rest/v1/workouts?on_conflict=user_id,client_id`, {
        method: 'POST', headers: upsertHdrs, body: JSON.stringify(wkPayload)
      });
      if (!r3.ok) return { ok: false, message: `健身同步失败：${(await r3.text()).slice(0, 120)}` };
    }

    // 4. Daily Metrics
    if (state.dailyMetrics.length) {
      const dmPayload = state.dailyMetrics.map(m => ({
        user_id: cfg.userId,
        metric_date: m.date,
        weight_kg: m.weight ? Number(m.weight) : null,
        body_fat_pct: m.bodyFat ? Number(m.bodyFat) : null,
        intake_kcal: Math.max(0, Number(m.calories) || 0),
        protein_g: Math.max(0, Number(m.protein) || 0),
        carbs_g: Math.max(0, Number(m.carbs) || 0),
        fat_g: Math.max(0, Number(m.fat) || 0),
        note: m.note || ''
      }));
      const r4 = await fetch(`${cfg.url}/rest/v1/daily_metrics?on_conflict=user_id,metric_date`, {
        method: 'POST', headers: upsertHdrs, body: JSON.stringify(dmPayload)
      });
      if (!r4.ok) return { ok: false, message: `饮食体征同步失败：${(await r4.text()).slice(0, 120)}` };
    }

    return {
      ok: true,
      message: `云端同步完成（${state.accounts.length} 账户 · ${state.transactions.length} 流水 · ${state.workouts.length} 训练 · ${state.dailyMetrics.length} 体征）`
    };
  } catch (err) {
    return { ok: false, message: `网络异常：${err.message}` };
  }
}

/**
 * Pull all user data from Supabase and map back into LifeLedger state structure.
 */
export async function pullAllFromSupabase() {
  const cfg = await ensureFreshToken();
  if (!cfg || !cfg.userId) return { ok: false, message: '请先登录云端账号。' };

  const hdrs = authHeaders(cfg);

  try {
    const [rAcc, rTx, rWk, rDm] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/accounts?select=*&order=sort_order.asc`, { headers: hdrs }),
      fetch(`${cfg.url}/rest/v1/transactions?select=*&order=occurred_on.desc`, { headers: hdrs }),
      fetch(`${cfg.url}/rest/v1/workouts?select=*&order=workout_date.desc`, { headers: hdrs }),
      fetch(`${cfg.url}/rest/v1/daily_metrics?select=*&order=metric_date.desc`, { headers: hdrs })
    ]);

    if (!rAcc.ok || !rTx.ok || !rWk.ok || !rDm.ok) {
      return { ok: false, message: '拉取云端数据失败，请确认登录未过期。' };
    }

    const [accs, txs, wks, dms] = await Promise.all([rAcc.json(), rTx.json(), rWk.json(), rDm.json()]);
    const hasCloudData = accs.length > 0 || txs.length > 0 || wks.length > 0 || dms.length > 0;

    return {
      ok: true,
      hasCloudData,
      data: {
        accounts: accs.map(a => ({
          id: a.account_key,
          name: a.name,
          group: a.account_group,
          institution: a.institution,
          brandColor: a.brand_color,
          balance: Number(a.balance) || 0,
          creditLimit: a.credit_limit !== null ? Number(a.credit_limit) : null,
          statementDay: a.statement_day !== null ? Number(a.statement_day) : null,
          dueDay: a.due_day !== null ? Number(a.due_day) : null,
          installmentCount: Number(a.installment_count) || 0,
          installmentRemaining: Number(a.installment_remaining) || 0,
          installmentPeriodsLeft: a.installment_periods_left !== null ? Number(a.installment_periods_left) : null,
          installmentMonthly: Number(a.installment_monthly) || 0,
          note: a.note || ''
        })),
        transactions: txs.map(t => ({
          id: t.client_id,
          date: t.occurred_on,
          type: t.tx_type,
          accountId: t.account_key,
          targetAccountId: t.target_account_key || null,
          category: t.category,
          amount: Number(t.amount),
          fitnessLinked: Boolean(t.fitness_linked),
          note: t.note || ''
        })),
        workouts: wks.map(w => ({
          id: w.client_id,
          date: w.workout_date,
          type: w.workout_type,
          title: w.title,
          duration: Number(w.duration_min),
          calories: Number(w.calories_burned) || 0,
          sets: Array.isArray(w.sets_json) ? w.sets_json : [],
          note: w.note || ''
        })),
        dailyMetrics: dms.map(m => ({
          id: 'dm_' + m.metric_date,
          date: m.metric_date,
          weight: m.weight_kg !== null ? Number(m.weight_kg) : null,
          bodyFat: m.body_fat_pct !== null ? Number(m.body_fat_pct) : null,
          calories: Number(m.intake_kcal) || 0,
          protein: Number(m.protein_g) || 0,
          carbs: Number(m.carbs_g) || 0,
          fat: Number(m.fat_g) || 0,
          note: m.note || ''
        }))
      }
    };
  } catch (err) {
    return { ok: false, message: `拉取失败：${err.message}` };
  }
}

export async function deleteCloudRow(table, matchColumn, matchValue) {
  const cfg = await ensureFreshToken();
  if (!cfg || !cfg.userId) return;
  try {
    await fetch(`${cfg.url}/rest/v1/${table}?${matchColumn}=eq.${encodeURIComponent(matchValue)}`, {
      method: 'DELETE',
      headers: authHeaders(cfg)
    });
  } catch {
    // Non-blocking background sync
  }
}
