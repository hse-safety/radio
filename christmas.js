'use strict';
(()=>{
 const layer=document.createElement('div');layer.className='winter-snow';layer.setAttribute('aria-hidden','true');
 for(let i=0;i<42;i++){
  const flake=document.createElement('span');const crystal=i%6===0;
  flake.className=crystal?'winter-flake ice-crystal':'winter-flake snow-puff';
  if(crystal)flake.textContent=i%12===0?'❄':'❅';
  flake.style.cssText=`--x:${(i*37.13)%100}%;--size:${crystal?19+(i%4)*5:5+(i%5)*3}px;--duration:${15+(i%8)*2}s;--delay:-${(i*3.7)%31}s;--drift:${i%2===0?36:-28}px;--alpha:${.3+(i%5)*.12};--blur:${crystal?0:(i%3)*.65}px`;
  layer.append(flake);
 }
 document.body.append(layer);
})();
