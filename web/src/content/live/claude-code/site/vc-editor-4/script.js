var root=document.getElementById('vc');
function tog(sel){document.querySelectorAll(sel).forEach(function(c){c.addEventListener('click',function(){
 document.querySelectorAll(sel).forEach(function(x){x.classList.remove('sel')});c.classList.add('sel');});});}
tog('[data-v^="media-"]');tog('[data-v^="clip-"]');tog('[data-v^="sub-"]');
var nw=document.querySelector('[data-v="media-3"]');if(nw){var ul=nw.closest('.bin');ul.scrollTop=ul.scrollHeight;}
