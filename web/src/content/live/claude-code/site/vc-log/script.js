var root=document.getElementById('vc');
function tog(sel){document.querySelectorAll(sel).forEach(function(c){c.addEventListener('click',function(){
 document.querySelectorAll(sel).forEach(function(x){x.classList.remove('sel')});c.classList.add('sel');});});}
tog('[data-v^="media-"]');tog('[data-v^="clip-"]');tog('[data-v^="sub-"]');

var lg=document.querySelector('.lg');
if(lg){
 var ft=lg.querySelector('[data-v="f-tool"]'),fs=lg.querySelector('[data-v="f-status"]');
 var lis=lg.querySelectorAll('li');
 function apply(){var n=0;lis.forEach(function(li){var ok=(!ft.value||li.dataset.tool===ft.value)&&(!fs.value||li.dataset.status===fs.value);li.hidden=!ok;if(ok)n++;});lg.classList.toggle('none',n===0);}
 ft.addEventListener('change',apply);fs.addEventListener('change',apply);
 var op=lg.querySelector('li.open');if(op)op.scrollIntoView({block:'nearest'});
 lis.forEach(function(li){li.querySelector('.rb').addEventListener('click',function(){var o=li.classList.contains('open');lis.forEach(function(x){x.classList.remove('open');x.querySelector('.rb').setAttribute('aria-expanded','false');});if(!o){li.classList.add('open');this.setAttribute('aria-expanded','true');}});});
}
