// 示範用頁面:登入 → 會員空間 → 點「影片編輯」。播放器會凍結 CSS 動畫與過渡,所以動態全用 JS 逐格換狀態:
// 一開頁就在信箱欄位打字,按登入才往下演(腳本用自動點擊依序觸發),進會員空間後卡片依序出現、「影片編輯」分頁閃動,點下去轉圈。
var root = document.querySelector('#mk-n');
var MAIL = 'you@example.com';
var mail = root.querySelector('[data-mail]');
var pw = root.querySelector('[data-pw]');
var go = root.querySelector('.submit');
var ed = root.querySelector('[data-ed]');
var spin = root.querySelector('[data-spin]');
var cards = root.querySelectorAll('.p1,.p2,.p3');
var cur = root.querySelector('.cur');
var n = 0;
cur.classList.add('on');
// 每次載入都會重跑本檔:計時器集中管理,上一輪先清,root 脫離 DOM 時也自行停
var T = (window.__mkEnterT = window.__mkEnterT || { i: [], t: [] });
T.i.forEach(clearInterval); T.t.forEach(clearTimeout); T.i = []; T.t = [];
function every(f, ms) { var id = setInterval(function () { if (!root.isConnected) { clearInterval(id); return; } f(); }, ms); T.i.push(id); return id; }
function later(f, ms) { T.t.push(setTimeout(function () { if (root.isConnected) f(); }, ms)); }
var typer = every(function () {
  n++;
  if (n <= MAIL.length) { mail.textContent = MAIL.slice(0, n); root.classList.add('typing'); }
  else if (n <= MAIL.length + 8) { pw.textContent = '••••••••'.slice(0, n - MAIL.length); cur.classList.remove('on'); }
  else clearInterval(typer);
}, 110);
var beat = 0;
var pulse = every(function () {
  beat++;
  go.classList.toggle('pu', beat % 2 === 0 && !root.classList.contains('busy'));
  if (root.classList.contains('in') && !root.classList.contains('go-ed')) ed.classList.toggle('bl', beat % 2 === 0);
  if (root.classList.contains('go-ed')) ed.classList.remove('bl');
}, 450);
var deg = 0;
every(function () {
  if (!root.classList.contains('go-ed')) return;
  deg = (deg + 45) % 360;
  spin.style.transform = 'rotate(' + deg + 'deg)';
}, 90);
function reveal() {
  for (var i = 0; i < cards.length; i++) (function (c, d) { later(function () { c.classList.add('v'); }, d); })(cards[i], 300 + i * 1100);
}
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t) return;
  var v = t.getAttribute('data-v');
  if (v === 'login' && !root.classList.contains('busy')) {
    root.classList.add('busy');
    later(function () { root.classList.add('in'); root.setAttribute('data-bw-url', 'evoleap.io/member'); reveal(); }, 900);
  }
  if (v === 'edit' && root.classList.contains('in')) { root.classList.add('go-ed'); root.setAttribute('data-bw-url', 'evoleap.io/member/editor'); }
});
