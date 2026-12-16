// 點官方網站那一筆:換成官方下載頁(網址列、步驟代號跟著換);按「下載桌面版」:下方出現「已開始下載」,步驟走到下一段(示範畫面不會真的下載檔案)
var page = document.querySelector('#page');
document.querySelector('#official').addEventListener('click', function (e) {
  e.currentTarget.classList.add('picked');
  page.setAttribute('data-v', 'dl');
  page.setAttribute('data-bw-url', 'https://claude.com/download');
  page.setAttribute('data-bw-stage', 'download');
  page.scrollIntoView({ block: 'start' });
});
document.querySelector('#dl').addEventListener('click', function () {
  document.querySelector('#saved').classList.add('on');
  page.setAttribute('data-bw-stage', 'installed');
});

// 安裝後的登入(示意):先出登入頁,再換成登入成功
function view(v) { page.setAttribute('data-v', v); page.setAttribute('data-bw-url', 'https://claude.com/login'); }
document.querySelector('#login-show').addEventListener('click', function () { view('login'); });
document.querySelector('#login-ok').addEventListener('click', function () { view('in'); });
