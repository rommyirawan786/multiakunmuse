const $ = (id) => document.getElementById(id);
let state = { accounts: [], activeId: null }, editId = null;
const colors = ['#4FB3A5','#E8B04A','#7FA6E8','#D98BB0','#A5C96B','#E5896A','#9C8FE0'];
const color = (s) => colors[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % colors.length];
let timer;
function say(r) {
  if (!r || !r.msg) return;
  const el = $('status'); el.textContent = r.msg; el.className = r.ok ? '' : 'err';
  clearTimeout(timer); timer = setTimeout(() => { el.textContent = ''; }, 6000);
}
const host = (u) => { try { return new URL(u).host; } catch { return u; } };

async function refresh() {
  const r = await api.list();
  state = r;
  $('appname').textContent = r.name; document.title = r.name;
  $('count').textContent = r.accounts.length + ' akun, tanpa batas';
  const list = $('list'); list.textContent = '';
  for (const a of r.accounts) {
    const row = document.createElement('div');
    row.className = 'acc' + (a.id === state.activeId ? ' on' : '');
    row.innerHTML = '<div class="av"></div><div class="meta"><b></b><span></span></div><div class="act"><button class="ib ed">Ubah</button><button class="ib ex">Ekspor</button><button class="ib del">Hapus</button></div>';
    const av = row.querySelector('.av'); av.textContent = a.name.charAt(0).toUpperCase(); av.style.background = color(a.id);
    row.querySelector('b').textContent = a.name;
    row.querySelector('span').textContent = host(a.url) + (a.proxy ? ' (proxy)' : '');
    row.onclick = async () => { state.activeId = a.id; $('empty').style.display = 'none'; await api.open(a.id); refresh(); };
    row.querySelector('.ed').onclick = (e) => { e.stopPropagation(); startEdit(a); };
    row.querySelector('.ex').onclick = async (e) => { e.stopPropagation(); say(await api.exportData({ id: a.id, withSecret: $('withSecret').checked })); };
    row.querySelector('.del').onclick = async (e) => {
      e.stopPropagation();
      const b = e.currentTarget;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yakin?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Hapus'; }, 2500); return; }
      await api.remove(a.id); if (editId === a.id) stopEdit(); refresh();
      if (state.activeId === a.id) $('empty').style.display = '';
    };
    list.appendChild(row);
  }
}

async function startEdit(a) {
  editId = a.id; $('name').value = a.name; $('url').value = a.url; $('proxy').value = a.proxy || '';
  $('email').value = a.email || ''; $('password').value = await api.secret(a.id);
  $('ftitle').textContent = 'Ubah akun'; $('save').textContent = 'Simpan perubahan'; $('cancel').hidden = false;
}
function stopEdit() {
  editId = null; $('f').reset(); $('password').type = 'password'; $('showpw').textContent = 'Lihat';
  $('ftitle').textContent = 'Tambah akun'; $('save').textContent = 'Tambah akun'; $('cancel').hidden = true;
}
$('cancel').onclick = stopEdit;

$('f').onsubmit = async (e) => {
  e.preventDefault();
  const d = { name: $('name').value, url: $('url').value, proxy: $('proxy').value, email: $('email').value, password: $('password').value };
  if (editId) { await api.update({ id: editId, ...d }); stopEdit(); }
  else { const id = await api.add(d); $('f').reset(); await api.open(id); $('empty').style.display = 'none'; state.activeId = id; }
  refresh();
};

$('showpw').onclick = () => { const p = $('password'); const show = p.type === 'password'; p.type = show ? 'text' : 'password'; $('showpw').textContent = show ? 'Sembunyi' : 'Lihat'; };
$('expall').onclick = async () => say(await api.exportData({ withSecret: $('withSecret').checked }));
$('imp').onclick = async () => { const r = await api.importData(); say(r); if (r && r.ok) refresh(); };

refresh();
