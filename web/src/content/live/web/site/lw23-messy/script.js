
// 講解用的重點框:點 [data-hl="選擇器"] 框起那個元素(空字串清掉)
document.querySelectorAll('[data-hl]').forEach(function (b) {
  b.addEventListener('click', function () {
    document.querySelectorAll('.lw-hl').forEach(function (e) { e.classList.remove('lw-hl'); });
    var el = b.getAttribute('data-hl') && document.querySelector(b.getAttribute('data-hl'));
    if (el) el.classList.add('lw-hl');
  });
});
