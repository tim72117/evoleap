
document.querySelectorAll('[data-sim]').forEach(function (b) {
  b.addEventListener('click', function () {
    var w = b.getAttribute('data-sim');
    document.getElementById('sim').setAttribute('data-w', w);
    document.querySelectorAll('[data-sim]').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
});
