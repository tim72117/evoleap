// 示範用假頁面:按 play 顯示播放視窗;狀態只放根元素。
var root = document.querySelector('#vd-l');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (t && t.getAttribute('data-v') === 'play') root.classList.add('playing');
});
