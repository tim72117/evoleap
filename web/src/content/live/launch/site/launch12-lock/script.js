const $ = (id) => document.getElementById(id);
const KINDS = {
  http: {
    ic: '⚠️', lab: '不安全', cls: 'warn', url: 'http://xiaosen-bakery.example/',
    note: '網址是 http 開頭，傳送的內容沒有加密。',
    sniff: 'POST /reserve\n預約人=阿哲\n取貨=週六 10:00\n（誰都讀得懂）', sniffCls: 'plain',
    cert: '沒有。連線沒加密，也沒辦法確認對面真的是這個網站。',
  },
  https: {
    ic: '🔒', lab: '安全', cls: 'safe', url: 'https://xiaosen-bakery.example/',
    note: '網址是 https 開頭，傳送時有加密，網址列出現鎖頭。',
    sniff: 'x9#kL2@Qp7!vZ0\n4mT%e8^Rb1&sNd\nu6*Hc3(Xa5)jWf\n（只看到亂碼）', sniffCls: 'mix',
    cert: '發給：xiaosen-bakery.example、www.xiaosen-bakery.example\n到期：2027-03-12\n狀態：有效。GitHub Pages 會自動申請，到期前自動換新。',
  },
  nocert: {
    ic: '⛔', lab: '憑證對不上', cls: 'warn', url: 'https://xiaosen-bakery.example/',
    note: '憑證還沒發下來，瀏覽器擋下來，跳出警告。先不要按「仍要繼續」。',
    sniff: 'x9#kL2@Qp7!vZ0\n（有加密，但沒辦法確認對面是不是你的網站）', sniffCls: 'mix',
    cert: '發給：*.github.io（不是你的網域）\n狀態：對不上。GitHub 還在替 xiaosen-bakery.example 申請憑證，DNS 要對，才發得下來。',
  },
  expired: {
    ic: '⛔', lab: '憑證已過期', cls: 'warn', url: 'https://old-shop.example/',
    note: '瀏覽器擋下來，跳出警告。看到這種畫面，先不要按「仍要繼續」。',
    sniff: 'x9#kL2@Qp7!vZ0\n（有加密，但沒辦法確認對面是不是真的網站）', sniffCls: 'mix',
    cert: '發給：old-shop.example\n到期：2025-01-12\n狀態：已過期。要請網站管理者換新，訪客這邊做不了。',
  },
};
let current = '';
let certReady = false;
let enforce = false;
function show(k, extra) {
  if (k === 'https' && !certReady) k = 'nocert';
  const d = KINDS[k];
  current = k;
  for (const b of document.querySelectorAll('.pick')) b.classList.toggle('on', b.dataset.k === k || (k === 'nocert' && b.dataset.k === 'https') || (extra && b.dataset.k === 'https'));
  $('addr').className = 'addr ' + d.cls;
  $('ic').textContent = d.ic;
  $('lab').textContent = d.lab;
  $('url').textContent = d.url;
  $('note').textContent = (extra ? extra + ' ' : '') + d.note;
  $('sniff').className = d.sniffCls;
  $('sniff').textContent = d.sniff;
  $('cert').textContent = d.cert;
  $('cert').style.whiteSpace = 'pre-line';
  $('route').hidden = k !== 'http' && !extra;
  if (k === 'http') $('steps').innerHTML = '';
}
function go() {
  if (enforce) {
    $('steps').innerHTML = '<li>瀏覽器用 http 向網站要網頁</li><li>網站回 <b>301</b>：永久搬家，請改走 https</li><li>瀏覽器自動換成 https 的網址，再要一次</li>';
    show('https', '轉址完成：');
  } else {
    show('http');
    $('steps').innerHTML = '<li>瀏覽器用 http 向網站要網頁</li><li>網站直接回 <b>200</b>，沒有轉址</li><li>網頁照樣用沒加密的方式送出，偷看的人讀得懂。要勾「強制 HTTPS」才會轉址</li>';
  }
  $('route').hidden = false;
  $('go').hidden = true;
}
function gh() {
  $('enf').disabled = !certReady;
  $('certWait').disabled = certReady;
  const s = $('ghs');
  s.className = 'gh-s' + (certReady ? ' ok' : '');
  s.textContent = certReady ? '憑證已發下來，可以勾了' : '憑證申請中⋯⋯DNS 要對才發得下來，幾分鐘到幾小時';
}
$('certWait').addEventListener('click', () => { certReady = true; gh(); if (current === 'nocert') show('https'); });
$('enf').addEventListener('change', () => { enforce = $('enf').checked; });
for (const b of document.querySelectorAll('.pick')) b.addEventListener('click', () => { $('go').hidden = false; show(b.dataset.k); });
$('go').addEventListener('click', go);
gh();
show('http');
