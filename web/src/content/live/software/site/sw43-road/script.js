const li = [...document.querySelectorAll('li')]
let n = 1
document.getElementById('next').addEventListener('click', () => { if (li[n]) li[n++].classList.add('on') })
