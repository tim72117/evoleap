// 示範用頁面:「播出來的樣子」放進真正的 bobo 演員做一小段模擬演出(evo.miniShow);按播放才演,旁白字幕跟著換。
var root = document.querySelector('#mk-s');
var show = null;
var btn = root.querySelector('[data-v="run"]');
function hint(on) { if (evo && evo.mark && btn) (on ? evo.mark : evo.unmark)(btn); }
if (evo && evo.miniShow) show = evo.miniShow(root.querySelector('[data-show]'), { caption: root.querySelector('[data-cap]'), onEnd: function () { hint(true); } });
hint(true);
root.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-v]') : null;
  if (t && t.getAttribute('data-v') === 'run' && show) { hint(false); show.play(); }
});
