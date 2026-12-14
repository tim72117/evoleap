const $ = (id) => document.getElementById(id)
let failed = 0
const role = (v) => { const c = $('role'); if (c.textContent !== v) { c.textContent = v; c.className = 'chg' } }
const sub = (s) => {
  const tr = $('sub')
  tr.innerHTML = '<td>sub_01</td><td>7</td><td class="chg">' + s + '</td>'
}
const log = (name, ok, text) => {
  const tr = document.createElement('tr')
  tr.innerHTML = '<td>' + name + '</td><td class="' + (ok ? 'ok' : 'no') + '">' + text + '</td>'
  const table = $('log')
  table.rows[0].after(tr)
}
const on = (id, fn) => $(id).addEventListener('click', (e) => { $('role').className = ''; const td = $('sub').querySelector('.chg'); if (td) td.className = ''; e.currentTarget.classList.add('sent'); fn() })
on('e-created', () => { sub('active'); role('訂閱會員'); log('訂閱成立', true, '200 OK') })
on('e-failed', () => { failed += 1; if (failed > 1) sub('past_due'); log('續訂扣款失敗', true, '200 OK') })
on('e-canceled', () => { sub('canceled'); role('一般'); log('取消訂閱', true, '200 OK') })
on('e-dup', () => { log('取消訂閱（重送）', true, '200 OK') })
on('e-forged', () => { log('假冒的事件', false, '400 簽章驗證失敗') })
