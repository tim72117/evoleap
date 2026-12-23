// 狀態放在 .page 的 data-*:點 [data-set="鍵=值 鍵=值"] 改狀態;[data-if="鍵=值|值"] 符合才顯示;
// [data-k="名稱"] 在 hi=名稱 時框起來。換畫面(v)時框選清掉,網址列跟著換(data-bw-url)。
// 填欄位(#text、#link、#draft、#add)後,貼文、後台預覽與讀回比對的內容跟著更新。
var page = document.querySelector('.page');
var URLS = {
  post: 'https://social.example/komori-bakery',
  note: 'https://notes.example/手動發一次貼文',
  token: 'https://developers.social.example/apps',
  env: 'file:///komori-bakery/.env',
  approve: 'http://localhost:4321/admin/drafts',
  log: 'http://localhost:4321/admin/log'
};
function value(id) {
  var el = page.querySelector(id);
  return el ? el.value.trim() : '';
}
function render() {
  page.querySelectorAll('[data-if]').forEach(function (el) {
    el.hidden = !el.getAttribute('data-if').split(' ').every(function (p) {
      var i = p.indexOf('=');
      return p.slice(i + 1).split('|').indexOf(page.getAttribute('data-' + p.slice(0, i))) >= 0;
    });
  });
  var hi = page.getAttribute('data-hi');
  page.querySelectorAll('[data-k]').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-k') === hi); });
  var v = page.getAttribute('data-v');
  page.setAttribute('data-bw-url', URLS[v] || URLS.post);
  page.querySelectorAll('.marks [data-set]').forEach(function (b) {
    b.classList.toggle('cur', b.getAttribute('data-set') === 'v=' + (v === 'log' ? 'approve' : v));
  });
}
function copy() {
  var text = value('#text');
  if (text) page.querySelector('#mytext').textContent = text;
  page.setAttribute('data-lk', value('#link') ? '1' : '0');
  var add = value('#add');
  var final = value('#draft') + (add ? '\n' + add : '');
  page.querySelector('#pubtext').textContent = final;
  page.querySelectorAll('.final').forEach(function (el) { el.textContent = final; });
  render();
}
page.addEventListener('input', function (e) {
  // 直接填貼文欄位(沒先點「建立貼文」)也把視窗打開
  if (e.target.id === 'text' || e.target.id === 'link') page.setAttribute('data-c', '1');
  copy();
});
page.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-set]') : null;
  if (!b) return;
  b.getAttribute('data-set').split(' ').forEach(function (pair) {
    var i = pair.indexOf('=');
    var key = pair.slice(0, i);
    page.setAttribute('data-' + key, pair.slice(i + 1));
    if (key === 'v') page.setAttribute('data-hi', 'none');
  });
  render();
});
render();
