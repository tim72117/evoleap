var $ = function (id) { return document.getElementById(id) };
$('revoke').addEventListener('click', function () { $('oldTag').textContent = '已撤銷'; $('oldTag').className = 'tag bad'; $('revoke').classList.add('hide'); });
$('new').addEventListener('click', function () { $('made').classList.remove('hide'); $('new').classList.add('hide'); });
$('copy').addEventListener('click', function () { $('copied').classList.remove('hide'); });
