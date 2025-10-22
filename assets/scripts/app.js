import { initSupabaseFromEnv } from './supabaseClient.js';

const state = {
  supabase: null,
  authSub: null,
  txChannel: null,
};

// DOM refs
const setupSection = document.getElementById('setupSection');
const authSection = document.getElementById('authSection');
const appSection = document.getElementById('appSection');
const authBar = document.getElementById('authBar');
const userEmailEl = document.getElementById('userEmail');
const signOutBtn = document.getElementById('signOutBtn');
const balanceValue = document.getElementById('balanceValue');
const txList = document.getElementById('txList');
const toast = document.getElementById('toast');

// Auth forms
const tabSignIn = document.getElementById('tabSignIn');
const tabSignUp = document.getElementById('tabSignUp');
const signInPane = document.getElementById('signInPane');
const signUpPane = document.getElementById('signUpPane');
const signInForm = document.getElementById('signInForm');
const signUpForm = document.getElementById('signUpForm');

const signInEmail = document.getElementById('signInEmail');
const signInPassword = document.getElementById('signInPassword');
const signUpEmail = document.getElementById('signUpEmail');
const signUpPassword = document.getElementById('signUpPassword');
const signUpName = document.getElementById('signUpName');

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('hidden', false);
  toast.style.borderColor = isError ? 'var(--danger)' : 'var(--border)';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

function setLoading(form, loading) {
  const btn = form.querySelector('button[type="submit"], button:not([type])');
  if (!btn) return;
  btn.disabled = !!loading;
  btn.textContent = loading ? 'Please wait…' : btn.dataset.label || btn.textContent;
}

function switchTab(target) {
  [tabSignIn, tabSignUp].forEach(b => b.classList.toggle('active', b.dataset.target === target));
  [signInPane, signUpPane].forEach(p => p.classList.toggle('active', p.id === target));
}

tabSignIn?.addEventListener('click', () => switchTab('signInPane'));

tabSignUp?.addEventListener('click', () => switchTab('signUpPane'));

function showSection(section) {
  setupSection.classList.add('hidden');
  authSection.classList.add('hidden');
  appSection.classList.add('hidden');
  section.classList.remove('hidden');
}

async function refreshBalance() {
  const { data, error } = await state.supabase.rpc('get_points_balance');
  if (error) {
    console.error(error);
    showToast('Failed to fetch balance', true);
    return;
  }
  const balance = Array.isArray(data) ? data[0] : data; // SQL returns bigint or result
  balanceValue.textContent = (typeof balance === 'object' && balance?.new_balance != null) ? balance.new_balance : (balance ?? 0);
}

async function refreshTransactions() {
  const { data, error } = await state.supabase
    .from('loyalty_transactions')
    .select('id, delta, description, created_at')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) {
    console.error(error);
    showToast('Failed to load activity', true);
    return;
  }
  renderTransactions(data || []);
}

function renderTransactions(rows) {
  txList.innerHTML = '';
  if (!rows.length) {
    const li = document.createElement('li');
    li.textContent = 'No activity yet';
    li.classList.add('muted');
    txList.appendChild(li);
    return;
  }
  for (const r of rows) {
    const li = document.createElement('li');
    const amount = document.createElement('div');
    amount.textContent = (r.delta > 0 ? '+' : '') + r.delta;
    amount.className = r.delta > 0 ? 'pos' : 'neg';
    const info = document.createElement('div');
    const when = new Date(r.created_at).toLocaleString();
    info.textContent = `${r.description || ''} ${when}`.trim();
    li.appendChild(info);
    li.appendChild(amount);
    txList.appendChild(li);
  }
}

async function handleSignIn(e) {
  e.preventDefault();
  setLoading(signInForm, true);
  try {
    const { error } = await state.supabase.auth.signInWithPassword({
      email: signInEmail.value,
      password: signInPassword.value,
    });
    if (error) throw error;
    showToast('Signed in');
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Sign in failed', true);
  } finally {
    setLoading(signInForm, false);
  }
}

async function handleSignUp(e) {
  e.preventDefault();
  setLoading(signUpForm, true);
  try {
    const { error } = await state.supabase.auth.signUp({
      email: signUpEmail.value,
      password: signUpPassword.value,
      options: { data: { full_name: signUpName.value || null } },
    });
    if (error) throw error;
    showToast('Check your email to confirm');
    switchTab('signInPane');
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Sign up failed', true);
  } finally {
    setLoading(signUpForm, false);
  }
}

async function handleSignOut() {
  try {
    await state.supabase.auth.signOut();
  } catch (err) {
    console.error(err);
  }
}

async function handleEarn(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const points = parseInt(document.getElementById('earnPoints').value, 10);
  const desc = document.getElementById('earnDesc').value || '';
  if (!Number.isFinite(points) || points <= 0) return;
  setLoading(form, true);
  try {
    const { data, error } = await state.supabase.rpc('earn_points', { p_points: points, p_description: desc });
    if (error) throw error;
    const newBalance = Array.isArray(data) ? data[0]?.new_balance : data?.new_balance;
    balanceValue.textContent = newBalance ?? balanceValue.textContent;
    await refreshTransactions();
    form.reset();
    showToast(`Added ${points} points`);
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Failed to add points', true);
  } finally {
    setLoading(form, false);
  }
}

async function handleRedeem(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const points = parseInt(document.getElementById('redeemPoints').value, 10);
  const desc = document.getElementById('redeemDesc').value || '';
  if (!Number.isFinite(points) || points <= 0) return;
  setLoading(form, true);
  try {
    const { data, error } = await state.supabase.rpc('redeem_points', { p_points: points, p_description: desc });
    if (error) throw error;
    const newBalance = Array.isArray(data) ? data[0]?.new_balance : data?.new_balance;
    balanceValue.textContent = newBalance ?? balanceValue.textContent;
    await refreshTransactions();
    form.reset();
    showToast(`Redeemed ${points} points`);
  } catch (err) {
    console.error(err);
    const msg = (err.message || '').includes('INSUFFICIENT_FUNDS') ? 'Insufficient points' : (err.message || 'Failed to redeem');
    showToast(msg, true);
  } finally {
    setLoading(form, false);
  }
}

function setupRealtime(userId) {
  teardownRealtime();
  state.txChannel = state.supabase.channel('tx-updates')
    .on('postgres_changes', {
      event: '*', schema: 'public', table: 'loyalty_transactions', filter: `user_id=eq.${userId}`
    }, async () => {
      await refreshBalance();
      await refreshTransactions();
    })
    .subscribe();
}

function teardownRealtime() {
  if (state.txChannel) {
    state.supabase.removeChannel(state.txChannel);
    state.txChannel = null;
  }
}

async function onAuthChanged(session) {
  const user = session?.user || null;
  if (!user) {
    authBar.classList.add('hidden');
    userEmailEl.textContent = '';
    showSection(authSection);
    teardownRealtime();
    return;
  }

  authBar.classList.remove('hidden');
  userEmailEl.textContent = user.email || user.id;
  showSection(appSection);

  setupRealtime(user.id);
  await refreshBalance();
  await refreshTransactions();
}

function init() {
  const { supabase, error } = initSupabaseFromEnv();
  if (error || !supabase) {
    console.warn(error);
    showSection(setupSection);
    return;
  }
  state.supabase = supabase;

  // Prefill button data-labels for loading toggles
  document.querySelectorAll('button').forEach(b => {
    if (!b.dataset.label) b.dataset.label = b.textContent;
  });

  signInForm.addEventListener('submit', handleSignIn);
  signUpForm.addEventListener('submit', handleSignUp);
  signOutBtn.addEventListener('click', handleSignOut);
  document.getElementById('earnForm').addEventListener('submit', handleEarn);
  document.getElementById('redeemForm').addEventListener('submit', handleRedeem);

  state.authSub = state.supabase.auth.onAuthStateChange((_event, session) => {
    onAuthChanged(session);
  });

  // Initialize UI with current session
  state.supabase.auth.getSession().then(({ data }) => onAuthChanged(data.session));
}

init();
