var root=document.getElementById('vc');
function tog(sel){document.querySelectorAll(sel).forEach(function(c){c.addEventListener('click',function(){
 document.querySelectorAll(sel).forEach(function(x){x.classList.remove('sel')});c.classList.add('sel');});});}
tog('[data-v^="media-"]');tog('[data-v^="clip-"]');tog('[data-v^="sub-"]');

var pm=document.querySelector('.pm');
if(pm){
 var g=pm.querySelector('[data-v="grp-edit"]');
 if(g)pm.scrollTop=g.offsetTop-48;
 pm.querySelectorAll('.sw').forEach(function(b){b.addEventListener('click',function(){
  var on=!b.classList.contains('on');b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false');b.querySelector('span').textContent=on?'允許':'停用';});});
}
