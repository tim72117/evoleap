// 新增 practice 資料夾、點進去、回到文件
const $ = (s) => document.querySelector(s)
const show = (inside) => {
  $('#docs').classList.toggle('hidden', inside)
  $('#inside').classList.toggle('hidden', !inside)
  $('#back').classList.toggle('on', inside)
  $('#where').textContent = inside ? 'practice' : '文件'
}
$('#new').addEventListener('click', () => $('#practice').classList.remove('hidden'))
$('#practice').addEventListener('click', () => show(true))
$('#back').addEventListener('click', () => show(false))
