// 選工作區、按允許;狀態只放在根元素(決定性,可重播)。
var root = document.querySelector('#cc-na');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t) return;
  var v = t.getAttribute('data-v');
  if (v === 'ws-team' || v === 'ws-me') root.setAttribute('data-ws', v);
  if (v === 'allow' && root.getAttribute('data-ws') !== 'none') root.classList.add('done');
});
