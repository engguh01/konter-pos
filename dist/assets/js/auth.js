// KONTER POS - Authentication (Local SQLite / IndexedDB + fallback)
const HC_ADMIN = { user: 'admin', pass: 'admin123' };
const HC_KASIR = { user: 'kasir', pass: 'kasir' };

async function loginKasir(username, password) {
  try {
    await db.init();
    const user = await db.loginUser(username, password);
    if (user && (user.role === 'kasir' || user.role === 'admin')) {
      sessionStorage.setItem('konter_kasir', 'true');
      sessionStorage.setItem('konter_user', username);
      return true;
    }
    return false;
  } catch (e) {
    console.warn('DB login failed, trying emergency fallback:', e.message);
    if (username === HC_KASIR.user && password === HC_KASIR.pass) {
      sessionStorage.setItem('konter_kasir', 'true');
      sessionStorage.setItem('konter_user', username);
      return true;
    }
    return false;
  }
}

async function loginAdmin(username, password) {
  try {
    await db.init();
    const user = await db.loginUser(username, password);
    if (user && user.role === 'admin') {
      sessionStorage.setItem('konter_admin', 'true');
      sessionStorage.setItem('konter_user', username);
      return true;
    }
    return false;
  } catch (e) {
    console.warn('DB login failed, trying emergency fallback:', e.message);
    if (username === HC_ADMIN.user && password === HC_ADMIN.pass) {
      sessionStorage.setItem('konter_admin', 'true');
      sessionStorage.setItem('konter_user', username);
      return true;
    }
    return false;
  }
}

function logoutKasir() {
  sessionStorage.removeItem('konter_kasir');
  sessionStorage.removeItem('konter_user');
  window.location.href = 'index.html';
}

function checkKasirAuth() {
  const isAuth = sessionStorage.getItem('konter_kasir') === 'true';
  if (!isAuth) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function isKasirLoggedIn() {
  return sessionStorage.getItem('konter_kasir') === 'true';
}

function logoutAdmin() {
  sessionStorage.removeItem('konter_admin');
  sessionStorage.removeItem('konter_user');
  window.location.href = 'index.html';
}

function checkAdminAuth() {
  const isAuth = sessionStorage.getItem('konter_admin') === 'true';
  if (!isAuth) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function isAdminLoggedIn() {
  return sessionStorage.getItem('konter_admin') === 'true';
}

function getCurrentUser() {
  return sessionStorage.getItem('konter_user') || '';
}
