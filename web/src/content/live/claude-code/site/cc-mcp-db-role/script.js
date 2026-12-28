// 勾選權限、建立角色;狀態放在元素 class(決定性,可重播)。
var root = document.querySelector('#cc-db');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t) return;
  var v = t.getAttribute('data-v');
  if (v.indexOf('priv-') === 0) t.classList.toggle('on');
  if (v === 'create') root.classList.add('done');
});
