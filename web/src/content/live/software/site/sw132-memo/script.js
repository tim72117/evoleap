// 按「下一步」:步數加一;data-show 的到步數才出現,data-hide 到步數就收起,data-cls 換樣式(只切換 class,沒有計時器)
const app = document.getElementById('app');
let k = 0;
const paint = () => {
  app.querySelectorAll('[data-show],[data-hide]').forEach((el) => {
    el.classList.toggle('off', (el.dataset.show && k < +el.dataset.show) || (el.dataset.hide && k >= +el.dataset.hide));
  });
  app.querySelectorAll('[data-cls]').forEach((el) => {
    let cls = '';
    let sub = el.dataset.sub || '';
    el.dataset.cls.split(';').forEach((p) => {
      const [at, c, text] = p.split(':');
      if (k >= +at) { cls = c; if (text) sub = text; }
    });
    ['on', 'ok', 'warn', 'dim'].forEach((c) => el.classList.toggle(c, c === cls));
    const s = el.querySelector('small');
    if (s) s.textContent = sub;
  });
};
document.getElementById('next').addEventListener('click', () => { k += 1; paint(); });
paint();
