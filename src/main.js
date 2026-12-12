const { app, BrowserWindow, WebContentsView, ipcMain, session, safeStorage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cfg = require('../config.json');

const SIDEBAR = 300;
let win = null, store = [], activeId = null;
const views = new Map();

const file = () => path.join(app.getPath('userData'), 'accounts.json');
const load = () => { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return []; } };
const save = () => fs.writeFileSync(file(), JSON.stringify(store, null, 2));
const fixUrl = (u) => { u = (u || '').trim() || 'https://www.google.com'; return /^https?:\/\//i.test(u) ? u : 'https://' + u; };
const part = (id) => 'persist:acc-' + id;

// Sandi disimpan terenkripsi (Windows DPAPI lewat safeStorage), hanya bisa dibuka di komputer ini.
const enc = (s) => {
  if (!s) return '';
  try { if (safeStorage.isEncryptionAvailable()) return 'e:' + safeStorage.encryptString(s).toString('base64'); } catch {}
  return 'p:' + Buffer.from(s, 'utf8').toString('base64');
};
const dec = (s) => {
  if (!s) return '';
  try {
    const t = s.slice(2);
    return s[0] === 'e' ? safeStorage.decryptString(Buffer.from(t, 'base64')) : Buffer.from(t, 'base64').toString('utf8');
  } catch { return ''; }
};
const pub = (a) => ({ id: a.id, name: a.name, url: a.url, proxy: a.proxy || '', email: a.email || '', hasPw: !!a.pw });

function layout() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  const v = views.get(activeId);
  if (v) v.setBounds({ x: SIDEBAR, y: 0, width: Math.max(w - SIDEBAR, 0), height: h });
}

async function getView(acc) {
  if (views.has(acc.id)) return views.get(acc.id);
  const ses = session.fromPartition(part(acc.id));
  await ses.setProxy(acc.proxy ? { proxyRules: acc.proxy } : { mode: 'direct' });
  const v = new WebContentsView({ webPreferences: { session: ses, sandbox: true } });
  v.webContents.setWindowOpenHandler(({ url }) => { v.webContents.loadURL(url); return { action: 'deny' }; });
  v.webContents.loadURL(fixUrl(acc.url));
  views.set(acc.id, v);
  return v;
}

async function openAccount(id) {
  const acc = store.find((a) => a.id === id);
  if (!acc) return;
  const v = await getView(acc);
  const old = views.get(activeId);
  if (old && old !== v) win.contentView.removeChildView(old);
  win.contentView.addChildView(v);
  activeId = id;
  layout();
}

function detach(id) {
  const v = views.get(id);
  if (!v) return;
  try { win.contentView.removeChildView(v); } catch {}
  try { v.webContents.close(); } catch {}
  views.delete(id);
  if (activeId === id) activeId = null;
}

/* ---------- Cookies ---------- */
async function getCookies(id) {
  const all = await session.fromPartition(part(id)).cookies.get({});
  return all.map((c) => ({
    name: c.name, value: c.value, domain: c.domain, path: c.path, secure: c.secure, httpOnly: c.httpOnly,
    hostOnly: c.hostOnly, session: c.session, expirationDate: c.expirationDate, sameSite: c.sameSite
  }));
}

const SAME = { no_restriction: 'no_restriction', none: 'no_restriction', lax: 'lax', strict: 'strict', unspecified: 'unspecified' };

async function setCookies(id, cookies) {
  const ses = session.fromPartition(part(id));
  const now = Date.now() / 1000;
  let n = 0;
  for (const c of cookies) {
    try {
      if (!c || !c.name || !c.domain) continue;
      const dom = String(c.domain);
      const host = dom.replace(/^\./, '');
      const secure = !!c.secure;
      const o = {
        url: `http${secure ? 's' : ''}://${host}${c.path || '/'}`,
        name: c.name, value: String(c.value ?? ''), path: c.path || '/', secure, httpOnly: !!c.httpOnly
      };
      if (c.hostOnly === false || (c.hostOnly === undefined && dom.startsWith('.'))) o.domain = '.' + host;
      const ss = SAME[String(c.sameSite || 'unspecified').toLowerCase()];
      if (ss) o.sameSite = ss;
      const exp = Number(c.expirationDate || c.expires);
      // Cookie sesi diberi masa berlaku 30 hari agar tidak hilang saat aplikasi ditutup.
      o.expirationDate = exp > now ? exp : now + 30 * 86400;
      await ses.cookies.set(o);
      n++;
    } catch {}
  }
  await ses.cookies.flushStore();
  return n;
}

/* ---------- Akun ---------- */
ipcMain.handle('list', () => ({ name: cfg.appName, accounts: store.map(pub), activeId }));

ipcMain.handle('secret', (_e, id) => { const a = store.find((x) => x.id === id); return a ? dec(a.pw) : ''; });

ipcMain.handle('add', (_e, d) => {
  const acc = {
    id: crypto.randomUUID(), name: (d.name || '').trim() || 'Akun baru', url: fixUrl(d.url),
    proxy: (d.proxy || '').trim(), email: (d.email || '').trim(), pw: enc(d.password || '')
  };
  store.push(acc); save();
  return acc.id;
});

ipcMain.handle('update', (_e, d) => {
  const acc = store.find((a) => a.id === d.id);
  if (!acc) return;
  const reload = fixUrl(d.url) !== acc.url || (d.proxy || '').trim() !== (acc.proxy || '');
  acc.name = (d.name || '').trim() || acc.name;
  acc.url = fixUrl(d.url);
  acc.proxy = (d.proxy || '').trim();
  acc.email = (d.email || '').trim();
  if (typeof d.password === 'string') acc.pw = enc(d.password);
  save();
  if (reload && views.has(acc.id)) { const wasActive = activeId === acc.id; detach(acc.id); if (wasActive) openAccount(acc.id); }
});

ipcMain.handle('remove', async (_e, id) => {
  detach(id);
  store = store.filter((a) => a.id !== id); save();
  try { await session.fromPartition(part(id)).clearStorageData(); } catch {}
});

ipcMain.handle('open', (_e, id) => openAccount(id));

/* ---------- Ekspor / Impor ---------- */
ipcMain.handle('export', async (_e, { id, withSecret }) => {
  const list = id ? store.filter((a) => a.id === id) : store;
  if (!list.length) return { ok: false, msg: 'Belum ada akun untuk diekspor.' };
  const accounts = [];
  for (const a of list) {
    const o = { name: a.name, url: a.url, proxy: a.proxy || '', cookies: await getCookies(a.id) };
    if (withSecret) { o.email = a.email || ''; o.password = dec(a.pw); }
    accounts.push(o);
  }
  const base = id ? list[0].name.replace(/[\\/:*?"<>|]/g, '_') : 'semua-akun';
  const r = await dialog.showSaveDialog(win, { defaultPath: base + '.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return { ok: false, msg: '' };
  fs.writeFileSync(r.filePath, JSON.stringify({ app: 'multi-akun', version: 2, exportedAt: new Date().toISOString(), accounts }, null, 2));
  return { ok: true, msg: `${accounts.length} akun diekspor.` };
});

ipcMain.handle('import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json', 'txt'] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, msg: '' };
  let data;
  try { data = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); }
  catch { return { ok: false, msg: 'File tidak bisa dibaca. Pastikan formatnya JSON.' }; }

  // Daftar cookies saja (mis. hasil ekspor ekstensi browser): masuk ke akun yang sedang dibuka.
  const arr = Array.isArray(data) ? data : (!data.accounts && Array.isArray(data.cookies) ? data.cookies : null);
  if (arr) {
    const acc = store.find((a) => a.id === activeId);
    if (!acc) return { ok: false, msg: 'File ini berisi cookies saja. Buka akun tujuan dulu, lalu impor lagi.' };
    const n = await setCookies(acc.id, arr);
    const v = views.get(acc.id); if (v) v.webContents.reload();
    return { ok: true, msg: `${n} cookies diimpor ke ${acc.name}.` };
  }

  const items = Array.isArray(data.accounts) ? data.accounts : (data.url || data.name ? [data] : []);
  if (!items.length) return { ok: false, msg: 'Format file tidak dikenali.' };
  let made = 0, ck = 0;
  for (const it of items) {
    const acc = {
      id: crypto.randomUUID(), name: String(it.name || 'Akun impor').trim(), url: fixUrl(it.url),
      proxy: String(it.proxy || '').trim(), email: String(it.email || '').trim(), pw: enc(it.password || '')
    };
    store.push(acc);
    ck += await setCookies(acc.id, Array.isArray(it.cookies) ? it.cookies : []);
    made++;
  }
  save();
  return { ok: true, msg: `${made} akun diimpor (${ck} cookies).` };
});

app.whenReady().then(() => {
  store = load();
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 820, minHeight: 520,
    title: cfg.appName, backgroundColor: '#161E24', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('resize', layout);
  win.on('maximize', layout);
  win.on('unmaximize', layout);
});

app.on('window-all-closed', () => app.quit());
