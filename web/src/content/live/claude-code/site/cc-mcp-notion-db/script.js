// 按 edit:切換成「改完」的樣子;狀態只放在根元素(決定性,可重播)。
var root = document.querySelector('#cc-nd');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (t && t.getAttribute('data-v') === 'edit') root.classList.add('edited');
});
