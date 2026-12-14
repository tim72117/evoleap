// 示範網域商的 DNS 頁:刪除、新增、儲存都在頁面裡做,下面的檢查依目前的紀錄即時算
const GH_IPS = ['198.51.100.11', '198.51.100.12', '198.51.100.13', '198.51.100.14'];
const GH_NAME = 'your-name.github.io';
const recs = [
  { key: 'a-old', type: 'A', name: '@', value: '203.0.113.10', ttl: 3600 },
  { key: 'www-old', type: 'CNAME', name: 'www', value: 'parking.registrar-b.example', ttl: 3600 },
  { key: 'mx', type: 'MX', name: '@', value: '10 mx.forward.registrar-b.example', ttl: 3600 },
  { key: 'txt', type: 'TXT', name: '@', value: 'v=spf1 include:spf.registrar-b.example ~all', ttl: 3600 },
  { key: 'ns', type: 'NS', name: '@', value: 'ns1.registrar-b.example', ttl: 3600, locked: true },
];
let seq = 0;
let dirty = false;
const $ = (id) => document.getElementById(id);
const norm = (s) => String(s).trim().toLowerCase().replace(/\.$/, '');

function render() {
  const rows = $('rows');
  rows.innerHTML = '';
  for (const r of recs) {
    const tr = document.createElement('tr');
    tr.setAttribute('data-key', r.key);
    if (r.fresh) tr.className = 'fresh';
    const act = r.locked ? '<span class="lock">系統管理</span>' : '<button type="button" class="del">刪除</button>';
    tr.innerHTML = '<td><span class="type"></span></td><td></td><td class="val"></td><td></td><td>' + act + '</td>';
    tr.children[0].firstChild.textContent = r.type;
    tr.children[1].textContent = r.name;
    tr.children[2].textContent = r.value;
    tr.children[3].textContent = r.ttl;
    rows.appendChild(tr);
  }
  const roots = recs.filter((r) => r.type === 'A' && r.name === '@').map((r) => r.value);
  const www = recs.filter((r) => r.name === 'www' && r.type === 'CNAME').map((r) => r.value);
  const setLine = (id, cls, text) => { const el = $(id); el.className = cls; el.textContent = text; };
  if (roots.length && roots.every((v) => GH_IPS.includes(v)) && GH_IPS.every((v) => roots.includes(v))) setLine('c-root', 'ok', '✓ 網域本身：四筆 A 都指到 GitHub Pages');
  else if (roots.some((v) => !GH_IPS.includes(v))) setLine('c-root', 'bad', '✗ 網域本身：還有指到別處的 A 紀錄（' + roots.filter((v) => !GH_IPS.includes(v)).join('、') + '）');
  else if (roots.length) setLine('c-root', 'wait', '… 網域本身：只有 ' + roots.length + ' 筆，GitHub 要四筆');
  else setLine('c-root', 'wait', '… 網域本身：還沒有 A 紀錄，網址會打不開');
  if (www.length === 1 && norm(www[0]) === GH_NAME) setLine('c-www', 'ok', '✓ www：指到 ' + GH_NAME);
  else if (www.length) setLine('c-www', 'bad', '✗ www：現在指到 ' + www.join('、'));
  else setLine('c-www', 'wait', '… www：還沒有 CNAME，www 開頭的網址會打不開');
  const hasMx = recs.some((r) => r.type === 'MX');
  const hasTxt = recs.some((r) => r.type === 'TXT');
  if (hasMx && hasTxt) setLine('c-mail', 'ok', '✓ 信件：MX、TXT 都還在');
  else setLine('c-mail', 'bad', '✗ 信件：' + (!hasMx ? 'MX ' : '') + (!hasTxt ? 'TXT ' : '') + '不見了，這個網域的信會收不到');
  const b = $('banner');
  b.className = 'banner ' + (dirty ? 'dirty' : 'saved');
  b.textContent = dirty ? '有還沒儲存的變更：按「儲存變更」才會改到電話簿' : '已儲存';
}

$('rows').addEventListener('click', (e) => {
  const btn = e.target.closest ? e.target.closest('.del') : null;
  if (!btn) return;
  const key = btn.parentNode.parentNode.getAttribute('data-key');
  const i = recs.findIndex((r) => r.key === key);
  if (i < 0) return;
  recs.splice(i, 1);
  dirty = true;
  render();
});

$('add').addEventListener('click', () => {
  const type = $('type').value;
  const name = $('name').value.trim();
  const value = $('value').value.trim();
  const err = $('err');
  if (!name || !value) { err.textContent = '名稱和值都要填。'; err.hidden = false; return; }
  err.hidden = true;
  seq += 1;
  recs.push({ key: 'new-' + seq, type, name, value, ttl: Number($('ttl').value), fresh: true });
  $('name').value = '';
  $('value').value = '';
  dirty = true;
  render();
});

$('save').addEventListener('click', () => {
  dirty = false;
  recs.forEach((r) => { r.fresh = false; });
  render();
});

render();
