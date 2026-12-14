// 開關：點 [data-set="鍵=值 鍵=值"] 把 .page 的 data-鍵 設成值，畫面只由點過哪些東西決定。
var page = document.querySelector('.page');
function get(k) { return page.getAttribute('data-' + k); }
function put(k, v) { page.setAttribute('data-' + k, v); }
page.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-set]') : null;
  if (!b) return;
  b.getAttribute('data-set').split(' ').forEach(function (pair) {
    var i = pair.indexOf('=');
    put(pair.slice(0, i), pair.slice(i + 1));
  });
  if (typeof render === 'function') render();
});
