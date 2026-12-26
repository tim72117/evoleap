// 示範用頁面:版面、文字、配色都照真實的影片編輯器(/member/editor,模擬項目顯示、AI · MCP 頁籤)。
// 預覽區放進真正的 bobo 演員做一小段模擬演出(evo.miniShow);按 ▶(data-v="run")才演,時間軸的播放頭跟著走;
// 按時間軸的「＋ 插入」(data-v="add")加上腳本裡真有的「今天好好玩喔！」(步驟 49),預覽跟著變長。播放器會凍結 CSS 動畫,動態全用 JS 換狀態。
var root = document.querySelector('#mk-e');
var cap = root.querySelector('[data-cap]');
var now = root.querySelectorAll('[data-now]');
var tots = root.querySelectorAll('[data-tot]');
var ph = root.querySelector('[data-ph]');
var ROWS = [['play','波波是一隻愛玩的小熊。今天在公園裡，他跳…'],['play','他在沙坑裡挖了一條好長的隧道。沙子跑進了…'],['play','他還在草地上滾來滾去，變成了一隻泥巴熊。'],['say',''],['go','回到家，晚餐是蜂蜜鬆餅和玉米。'],['eat','甜甜黏黏的，沾在嘴角，也黏在牙齒上。'],['wait','吃飽了，波波打了一個大呵欠。'],['say',''],['wait','媽媽沒有生氣，只是摸摸他的頭說：「好。那…'],['go','波波咚咚咚跑進房間。'],['sleep','沒有洗澡，就直接鑽進被窩。'],['toss','可是，身上的泥巴乾了，皮膚好癢。床單上的…'],['toss','他用舌頭舔一舔牙齒，牙齒毛毛的、黏黏的，…'],['say','']];
var TAIL = [['say',''],['go',''],['undress',''],['wash',''],['wash','洗澡、刷牙，是波波照顧自己的方法。玩得髒…'],['wait','']];
var listEl = root.querySelector('[data-list]');
function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function paintList(rows, from, newIdx) {
  var h = '';
  for (var i = 0; i < rows.length; i++) {
    var n = from + i;
    h += '<li' + (n === newIdx ? ' class="new"' : '') + '><span class="idx">' + n + '</span><span class="kind">' + rows[i][0] + '</span><span class="el">' + esc(rows[i][1]) + '</span></li>';
  }
  listEl.innerHTML = h;
}
paintList(ROWS, 1, 0);
function fmt(ms, f) {
  var t = Math.max(0, Math.round(ms / (f ? 100 : 10)));
  var d = f ? 10 : 100;
  var s = Math.floor(t / d);
  var fr = t % d;
  var m = Math.floor(s / 60);
  var ss = s % 60;
  var out = f ? (m < 10 ? '0' : '') + m : String(m);
  return out + ':' + (ss < 10 ? '0' : '') + ss + '.' + (f ? fr : (fr < 10 ? '0' : '') + fr);
}
function clock(ms) {
  for (var i = 0; i < now.length; i++) now[i].textContent = fmt(ms, now[i].hasAttribute('data-f'));
}
var pv = root.querySelector('.pvview');
var frame = root.querySelector('.frame');
function fit() {
  var w = pv.clientWidth - 16;
  var h = pv.clientHeight - 16;
  if (w <= 0 || h <= 0) return;
  var fw = Math.min(w, h * 16 / 9);
  frame.style.width = fw + 'px';
}
fit();
if (window.ResizeObserver) new ResizeObserver(fit).observe(pv);
else window.addEventListener('resize', fit);
var show = null;
var K = 60;
var HW = 170;
var total = 0;
function setTot() {
  total = show ? show.total() : 0;
  for (var i = 0; i < tots.length; i++) tots[i].textContent = fmt(total, tots[i].hasAttribute('data-f'));
}
function tick(ms) {
  clock(ms);
  ph.style.left = (HW + ms / 1000 * K) + 'px';
}
function put(el, a, b) {
  el.style.left = (a / 1000 * K) + 'px';
  el.style.width = (Math.max(b - a, 200) / 1000 * K) + 'px';
}
var TL = null;
// 時間軸的區塊位置與長度,一律依演出的真實時間表(毫秒)算;橫向比例同真實編輯器(每秒 60px),窄螢幕縮小到放得下
function layout(m) {
  TL = m.timeline();
  var hdr = root.querySelector('.hdr');
  HW = hdr ? hdr.offsetWidth : 170;
  ph.style.left = HW + 'px';
  var ruler = root.querySelector('[data-ruler]');
  var laneW = ruler.clientWidth || 600;
  var last = TL[TL.length - 1];
  var endMs = last.start + last.dur;
  K = Math.min(60, (laneW - 16) / (endMs / 1000 + 0.6));
  var stepS = 2;
  while (stepS * K < 44) stepS *= 2;
  var h = '';
  for (var s = 0; s * K < laneW; s += stepS) h += '<i style="left:' + (s * K) + 'px">' + (Math.floor(s / 60) < 10 ? '0' : '') + Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60) + '</i>';
  ruler.innerHTML = h;
  var els = root.querySelectorAll('.nr[data-i],.bl[data-i]');
  for (var i = 0; i < els.length; i++) {
    var e = TL[+els[i].getAttribute('data-i')];
    if (e) put(els[i], e.start, e.start + e.dur);
  }
  setTot();
  tick(0);
}
var runBtn = root.querySelector('[data-v="run"]');
function hint(on) { if (evo && evo.mark && runBtn) (on ? evo.mark : evo.unmark)(runBtn); }
hint(true);
if (evo && evo.miniShow) {
  show = evo.miniShow(root.querySelector('[data-show]'), { count: 2, caption: cap, onTick: tick, onReady: layout, onEnd: function () { hint(true); } });
}
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (!t || !show) return;
  var v = t.getAttribute('data-v');
  if (v === 'run') { hint(false); show.play(); }
  if (v === 'add' && !root.classList.contains('added')) {
    root.classList.add('added');
    show.setCount(3);
    paintList(TAIL.slice(4).concat([['say', '今天好好玩喔！']]), 47, 49);
    setTot();
    // 從頭演一遍,最後接上新增的那一步
    show.seek(0);
    hint(false);
    show.play();
  }
});
