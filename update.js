'use strict';
// Installed iPhone apps check when opened or foregrounded. Never stop live audio.
(()=>{
 if(!('serviceWorker' in navigator))return;
 let registration,lastCheck=0,pending=false,reloading=false;
 let audio=document.getElementById('audio');
 function apply(){
  if(!pending||reloading||document.visibilityState==='hidden'||(audio&&!audio.paused))return;
  reloading=true;location.reload();
 }
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  // First installation has no old app to replace.
  if(!hadController){hadController=true;return}
  pending=true;apply();
 });
 let hadController=!!navigator.serviceWorker.controller;
 async function check(){
  if(document.visibilityState==='hidden')return;
  apply();
  if(!registration||Date.now()-lastCheck<60000)return;
  lastCheck=Date.now();try{await registration.update()}catch{}
 }
 function bindAudio(){audio=document.getElementById('audio');audio?.addEventListener('pause',()=>setTimeout(apply,0));audio?.addEventListener('ended',apply)}
 bindAudio();window.addEventListener('atlas-audio-change',bindAudio);
 document.addEventListener('visibilitychange',check);
 window.addEventListener('pageshow',check);
 window.addEventListener('online',check);
 setInterval(check,60*60*1000);
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  .then(r=>{registration=r;void check()}).catch(()=>{});
})();
