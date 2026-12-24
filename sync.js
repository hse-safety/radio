'use strict';
// Refresh the catalogue and saved stream addresses while the radio is in use.
// A UUID lookup never changes the active media source or removes saved stations.
(()=>{
 const MIN_REFRESH=60*1000,ACTIVE_REFRESH=5*60*1000,BATCH_SIZE=40;
 let ready=false,lastAttempt=0,inFlight=null,statusKey='Opdateres automatisk';
 const text=key=>window.AtlasI18n?.text(key)||key;
 function status(key,state='ready'){
  statusKey=key;
  const node=document.getElementById('syncStatus');
  if(node){node.textContent=text(key);node.dataset.state=state;}
 }
 function validId(value){return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);}
 async function refreshSaved(){
  const beforeFavorites=new Map(favorites.map(item=>[item.stationuuid,item]));
  const beforeCurrent=current,beforePlay=playEpoch;
  const ids=[...new Set([...beforeFavorites.keys(),beforeCurrent?.stationuuid].filter(id=>id&&validId(id)))];
  const updates=new Map();let failed=false;
  const abort=new AbortController();
  for(let offset=0;offset<ids.length;offset+=BATCH_SIZE){
   const chunk=ids.slice(offset,offset+BATCH_SIZE),requested=new Set(chunk);
   try{
    const records=await api('/json/stations/byuuid?'+new URLSearchParams({uuids:chunk.join(',')}),abort.signal);
    for(const item of normalize(records))if(requested.has(item.stationuuid))updates.set(item.stationuuid,item);
   }catch{failed=true;break;}
  }
  let favoritesChanged=false;
  // Map the latest favorites, so removals and additions made during the request win.
  const nextFavorites=favorites.map(item=>{
   const fresh=updates.get(item.stationuuid);
   if(!fresh||beforeFavorites.get(item.stationuuid)!==item)return item;
   if(JSON.stringify(fresh)===JSON.stringify(item))return item;
   favoritesChanged=true;return fresh;
  });
  if(favoritesChanged){favorites=nextFavorites;save('favorites',favorites);}
  let currentChanged=false;
  if(beforeCurrent&&current===beforeCurrent&&playEpoch===beforePlay){
   const fresh=updates.get(beforeCurrent.stationuuid);
   if(fresh&&JSON.stringify(fresh)!==JSON.stringify(current)){
    current=fresh;save('last-station',current);currentChanged=true;
   }
  }
  if(favoritesChanged||currentChanged){renderStations();renderPlayer();updateCounts();}
  return {failed,checked:ids.length};
 }
 async function perform(includeDirectory){
  status('Synkroniserer stationer…','syncing');
  // Directory loaders preserve the selected country/query and fetch every page.
  // Avoid cancelling a user's search or another directory load already in progress.
  const reloadDirectory=includeDirectory&&view==='discover'&&!loading;
  const tasks=[refreshSaved()];
  if(includeDirectory)tasks.push(loadCountries());
  if(reloadDirectory)tasks.push(loadStations({background:true}));
  const results=await Promise.allSettled(tasks);
  const failed=results.some(result=>result.status==='rejected')||
   (results[0].status==='fulfilled'&&results[0].value.failed);
  if(navigator.onLine===false){status('Offline · gemte stationer vises','offline');return;}
  const notice=document.getElementById('directoryNotice');
  if(failed||(reloadDirectory&&notice&&!notice.hidden))status('Gemte stationer bevares · prøver igen senere','cached');
  else status('Opdateres automatisk','ready');
 }
 function refresh(includeDirectory=false,force=false){
  if(!ready||document.visibilityState==='hidden')return Promise.resolve();
  if(navigator.onLine===false){status('Offline · gemte stationer vises','offline');return Promise.resolve();}
  if(inFlight)return inFlight;
  const now=Date.now();
  if(!force&&now-lastAttempt<MIN_REFRESH)return Promise.resolve();
  lastAttempt=now;
  inFlight=perform(includeDirectory).catch(()=>status('Gemte stationer bevares · prøver igen senere','cached')).finally(()=>{inFlight=null;});
  return inFlight;
 }
 function start(){if(ready)return;ready=true;void refresh(false,true);}
 window.addEventListener('atlas-ready',start);
 if(window.AtlasRadioReady)start();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void refresh(true);});
 window.addEventListener('pageshow',()=>{void refresh(true);});
 window.addEventListener('online',()=>{void refresh(true);});
 window.addEventListener('offline',()=>status('Offline · gemte stationer vises','offline'));
 window.addEventListener('atlas-language',()=>{
  const node=document.getElementById('syncStatus');
  if(node)node.textContent=text(statusKey);
 });
 setInterval(()=>{void refresh(true);},ACTIVE_REFRESH);
})();
