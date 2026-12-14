var rows = document.querySelectorAll('.f');
rows.forEach(function (r) { r.addEventListener('click', function () { rows.forEach(function (x) { x.classList.remove('on'); }); r.classList.add('on'); }); });
