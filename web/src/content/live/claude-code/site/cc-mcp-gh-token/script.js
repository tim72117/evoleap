// 點選專案範圍、Issue 權限、產生權杖;狀態只放在根元素的 data-*(決定性,可重播)。
var root = document.querySelector('#cc-gh');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t) return;
  var v = t.getAttribute('data-v');
  if (v === 'repo-all' || v === 'repo-only') root.setAttribute('data-repo', v);
  if (v === 'perm-issues') root.setAttribute('data-issues', 'read');
  if (v === 'gen') root.classList.add('done');
});
