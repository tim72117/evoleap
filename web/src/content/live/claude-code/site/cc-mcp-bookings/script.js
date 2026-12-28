// 按刪除:唯讀帳號沒有權限,只顯示失敗訊息(決定性,可重播)。
var root = document.querySelector('#cc-bk');
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (t && t.getAttribute('data-v') === 'del') root.classList.add('tried');
});
