var root=document.getElementById('vc');
var allow=document.querySelector('[data-v="allow"]');
var deny=document.querySelector('[data-v="deny"]');
if(allow)allow.addEventListener('click',function(){root.classList.add('done');});
if(deny)deny.addEventListener('click',function(){root.classList.remove('done');});
