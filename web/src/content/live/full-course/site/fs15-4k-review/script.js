// 狀態放在 .page 的 data-*:點 [data-set="鍵=值"] 改狀態;[data-if="鍵=值|值"] 符合才顯示;
// [data-k="名稱"] 在 hi=名稱 時框起來。換畫面(v)時框選清掉。
var page = document.querySelector('.page');
function render() {
  page.querySelectorAll('[data-if]').forEach(function (el) {
    el.hidden = !el.getAttribute('data-if').split(' ').every(function (p) {
      var i = p.indexOf('=');
      return p.slice(i + 1).split('|').indexOf(page.getAttribute('data-' + p.slice(0, i))) >= 0;
    });
  });
  var hi = page.getAttribute('data-hi');
  page.querySelectorAll('[data-k]').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-k').split(' ').indexOf(hi) >= 0); });
  page.querySelectorAll('nav [data-set]').forEach(function (b) { b.classList.toggle('cur', b.getAttribute('data-set') === 'v=' + page.getAttribute('data-v')); });
}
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
