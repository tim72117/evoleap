// Create the practice folder, open it, go back
const $ = (s) => document.querySelector(s)
const show = (inside) => {
  $('#docs').classList.toggle('hidden', inside)
  $('#inside').classList.toggle('hidden', !inside)
  $('#back').classList.toggle('on', inside)
  $('#where').textContent = inside ? 'practice' : 'Documents'
}
$('#new').addEventListener('click', () => $('#practice').classList.remove('hidden'))
$('#practice').addEventListener('click', () => show(true))
$('#back').addEventListener('click', () => show(false))
