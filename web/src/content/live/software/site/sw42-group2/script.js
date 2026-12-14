const ms = [...document.querySelectorAll('.m')]
let n = 0
for (const id of ['send', 'more']) document.getElementById(id).addEventListener('click', () => { if (ms[n]) ms[n++].classList.add('on') })
