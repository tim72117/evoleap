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

function N(id, tag, text, kids) { return { id: id, tag: tag, text: text, kids: kids || null }; }
var root = N('root', 'body', '', [
  N('title', 'h1', '小森咖啡'),
  N('picks', 'section', '', [N('picks-title', 'h2', '本週推薦'), N('latte', 'div', '', [N('latte-img', 'img', '🥛'), N('latte-text', 'p', '拿鐵 NT$ 120')])]),
  N('pour', 'div', '', [N('pour-img', 'img', '☕'), N('pour-text', 'p', '手沖 NT$ 150'), N('buy', 'button', '加入購物車')])
]);
var COLOR = { body: '#4f6bed', section: '#4f6bed', div: '#4f6bed', h1: '#0f9d74', h2: '#0f9d74', p: '#0f9d74', img: '#e07b39', button: '#a855f7' };
var picked = null;
function find(id, n, parent) {
  if (n.id === id) return { node: n, parent: parent };
  var k = n.kids || [];
  for (var i = 0; i < k.length; i++) { var r = find(id, k[i], n); if (r) return r; }
  return null;
}
function move(id, to) {
  var a = find(id, root, null), b = find(to, root, null);
  if (!a || !b || !a.parent || id === to || find(to, a.node, null)) return;
  var from = a.parent.kids;
  from.splice(from.indexOf(a.node), 1);
  if (b.node.kids) b.node.kids.push(a.node);
  else b.parent.kids.splice(b.parent.kids.indexOf(b.node), 0, a.node);
}
var drawn, stop;
function paint(n, box) {
  if (stop) return;
  var el;
  if (n.tag === 'img') { el = document.createElement('div'); el.className = 'r img'; el.textContent = n.text; }
  else if (n.tag === 'button') { el = document.createElement('div'); el.className = 'r'; el.innerHTML = '<span class="btn">' + n.text + '</span>'; }
  else if (n.kids) { el = document.createElement(n.tag === 'section' ? 'section' : 'div'); el.className = 'r' + (n.tag === 'div' ? ' box' : ''); }
  else { el = document.createElement(n.tag === 'h1' ? 'h2' : n.tag); el.className = 'r'; el.textContent = n.text; if (n.tag === 'h1') el.style.fontSize = '1.7em'; }
  box.appendChild(el);
  if (n.id === get('draw')) stop = true;
  (n.kids || []).forEach(function (c) { paint(c, el); });
}
function node(n, box) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'node' + (picked === n.id ? ' sel' : '') + (get('hi') === n.id ? ' mark' : '');
  b.style.setProperty('--c', COLOR[n.tag]);
  b.setAttribute('data-n', n.id);
  b.innerHTML = n.tag + (n.kids || n.tag === 'img' ? '' : '<small>' + n.text + '</small>');
  var wrap = document.createElement('div');
  wrap.appendChild(b);
  if (n.kids && n.kids.length) {
    var kids = document.createElement('div');
    kids.className = 'kids';
    n.kids.forEach(function (c) { node(c, kids); });
    wrap.appendChild(kids);
  }
  box.appendChild(wrap);
}
function render() {
  var out = document.querySelector('#render');
  out.innerHTML = '';
  stop = get('draw') === 'none';
  root.kids.forEach(function (c) { paint(c, out); });
  var tree = document.querySelector('#tree');
  tree.innerHTML = '';
  node(root, tree);
  document.querySelector('#g1').classList.toggle('done', !!find('pour', find('picks', root, null).node, null));
  document.querySelector('#g2').classList.toggle('done', find('buy', root, null).parent.id === 'root');
}
page.addEventListener('click', function (e) {
  var m = e.target.closest ? e.target.closest('[data-move]') : null;
  if (m) { var p = m.getAttribute('data-move').split('|'); picked = null; move(p[0], p[1]); render(); return; }
  var b = e.target.closest ? e.target.closest('[data-n]') : null;
  if (!b) return;
  var id = b.getAttribute('data-n');
  if (!picked) { if (id !== 'root') picked = id; }
  else { if (picked !== id) move(picked, id); picked = null; }
  render();
});
render();
