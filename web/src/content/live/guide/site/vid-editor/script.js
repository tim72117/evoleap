// 示範用假頁面:切換頁籤(script/voice/export)、改旁白(edit);狀態只放根元素。
var root = document.querySelector('#vd-e');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t) return;
  var v = t.getAttribute('data-v');
  if (v === 'edit') root.classList.add('edited');
  if (v === 'script' || v === 'voice' || v === 'export') {
    root.classList.remove('v-voice', 'v-export');
    if (v !== 'script') root.classList.add('v-' + v);
  }
});
