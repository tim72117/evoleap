// 漢堡選單:點一下展開導覽,再點一下收起來
const btn = document.getElementById('menu-btn');
const nav = document.getElementById('nav');
btn.addEventListener('click', () => {
  nav.classList.toggle('open');
  btn.classList.toggle('on');
});

document.querySelectorAll('[data-sim]').forEach(function (b) {
  b.addEventListener('click', function () {
    var w = b.getAttribute('data-sim');
    document.getElementById('sim').setAttribute('data-w', w);
    document.querySelectorAll('[data-sim]').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
});
