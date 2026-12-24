// NAGA ACC - Authentication (Supabase + hardcoded fallback)
const HC_ADMIN = { user: 'admin', pass: 'nagaacc124' };
const HC_KASIR = { user: 'kasir', pass: 'kasir' };

async function loginKasir(username, password) {
  try {
    await db.init();
    const user = await db.loginUser(username, password);
    if (user && user.role === 'kasir') {
      sessionStorage.setItem('naga_kasir', 'true');
      sessionStorage.setItem('naga_user', username);
      return true;
    }
  } catch (e) {
    console.warn('DB login failed, trying hardcoded fallback:', e.message);
  }
  if (username === HC_KASIR.user && password === HC_KASIR.pass) {
    sessionStorage.setItem('naga_kasir', 'true');
    sessionStorage.setItem('naga_user', username);
    return true;
  }
  return false;
}

async function loginAdmin(username, password) {
  try {
    await db.init();
    const user = await db.loginUser(username, password);
    if (user && user.role === 'admin') {
      sessionStorage.setItem('naga_admin', 'true');
      sessionStorage.setItem('naga_user', username);
      return true;
    }
  } catch (e) {
    console.warn('DB login failed, trying hardcoded fallback:', e.message);
  }
  if (username === HC_ADMIN.user && password === HC_ADMIN.pass) {
    sessionStorage.setItem('naga_admin', 'true');
    sessionStorage.setItem('naga_user', username);
    return true;
  }
  return false;
}

function logoutKasir() {
  sessionStorage.removeItem('naga_kasir');
  sessionStorage.removeItem('naga_user');
  window.location.href = '/index.html';
}

function checkKasirAuth() {
  const isAuth = sessionStorage.getItem('naga_kasir') === 'true';
  if (!isAuth) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

function isKasirLoggedIn() {
  return sessionStorage.getItem('naga_kasir') === 'true';
}

function logoutAdmin() {
  sessionStorage.removeItem('naga_admin');
  sessionStorage.removeItem('naga_user');
  window.location.href = '/index.html';
}

function checkAdminAuth() {
  const isAuth = sessionStorage.getItem('naga_admin') === 'true';
  if (!isAuth) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

function isAdminLoggedIn() {
  return sessionStorage.getItem('naga_admin') === 'true';
}

function getCurrentUser() {
  return sessionStorage.getItem('naga_user') || '';
}
