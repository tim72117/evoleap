// 開關：點 [data-set="鍵=值 鍵=值"] 把 .page 的 data-鍵 設成值，畫面只由點過哪些東西決定。
var page = document.querySelector('.page');
function get(k) { return page.getAttribute('data-' + k); }
function put(k, v) { page.setAttribute('data-' + k, v); }
page.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-set]') : null;
  if (!b) return;
  b.getAttribute('data-set').split(' ').forEach(function (pair) {
    var i = pair.indexOf('=');
    put(pair.slice(0, i), pair.slice(i + 1));
  });
  if (typeof render === 'function') render();
});

var mainEl = document.querySelector('[data-x=main]');
var KIND = { main: 'box', card: 'box', title: 'text', photo: 'media', intro: 'text', price: 'text', add: 'action' };
var COLOR = { box: '#4f6bed', text: '#0f9d74', media: '#e07b39', action: '#a855f7' };
var TAG = { main: 'main', card: 'div', title: 'h1 小森咖啡', photo: 'img', intro: 'p 介紹', price: 'p 價錢', add: 'button' };
var INSIDE = ['photo', 'intro', 'price', 'add'];
var faded = {};
function el(id) { return document.querySelector('.cols [data-x=' + id + ']'); }
function wrap() {
  var on = get('card') === 'on', card = el('card');
  if (on && !card) {
    card = document.createElement('div');
    card.className = 'el card k-box';
    card.setAttribute('data-x', 'card');
    card.setAttribute('data-tag', '<div>');
    mainEl.appendChild(card);
    INSIDE.forEach(function (id) { card.appendChild(el(id)); });
  } else if (!on && card) {
    INSIDE.forEach(function (id) { mainEl.appendChild(el(id)); });
    card.remove();
  }
}
function node(id) {
  var b = document.createElement('button');
  b.type = 'button';
  var shown = el(id) && el(id).classList.contains('show');
  b.className = 'node' + (shown ? ' on' : '') + (faded[id] ? ' faded' : '');
  b.style.setProperty('--c', COLOR[KIND[id]]);
  b.setAttribute('data-node', id);
  b.textContent = TAG[id];
  return b;
}
function branch(id, parent) {
  parent.appendChild(node(id));
  var kids = Array.prototype.filter.call(el(id).children, function (c) { return c.getAttribute('data-x'); });
  if (!kids.length) return;
  var box = document.createElement('div');
  box.className = 'kids';
  kids.forEach(function (c) { branch(c.getAttribute('data-x'), box); });
  parent.appendChild(box);
}
function render() {
  wrap();
  var tree = document.querySelector('#tree');
  tree.innerHTML = '';
  branch('main', tree);
}
page.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-node]') : null;
  if (t) {
    var id = t.getAttribute('data-node');
    faded[id] = !faded[id];
    el(id).classList.toggle('gone', faded[id]);
    render();
    return;
  }
  var x = e.target.closest ? e.target.closest('.cols [data-x]') : null;
  if (x) { x.classList.toggle('show'); render(); }
});
render();
