// 示範用假頁面:按 who 顯示一般會員看到的訊息;狀態只放根元素。
var root = document.querySelector('#vd-s');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (t && t.getAttribute('data-v') === 'who') root.classList.add('shown');
});
