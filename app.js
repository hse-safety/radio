'use strict';
const $=id=>document.getElementById(id);
let audio=$('audio');
let language=window.AtlasI18n?.language||'en';
let displayNames=new Intl.DisplayNames([language,'en'],{type:'region'});
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(window.RadioAuth.storagePrefix+key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(window.RadioAuth.storagePrefix+key,JSON.stringify(value));return true}catch{return false}};
const flag=code=>/^[A-Z]{2}$/.test(code)?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0))):'🌐';
const countryName=code=>{const normalized=String(code||'').toUpperCase();const labels={DO:{en:'Dominican Republic',da:'Den Dominikanske Republik',es:'República Dominicana'},DM:{en:'Dominica',da:'Dominica',es:'Dominica'}};if(labels[normalized])return labels[normalized][language]||labels[normalized].en;try{return normalized?displayNames.of(normalized):window.AtlasI18n.text('Hele verden')}catch{return normalized||'Hele verden'}};
const https=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}};
const station=value=>{
 if(!value||typeof value!=='object'||!value.stationuuid)return null;
 const preferred=window.RadioStreams?.preferred(value),stream=https(preferred?.url||value.url_resolved||value.url);if(!stream)return null;
 const code=String(value.countrycode||'').toUpperCase().replace(/^UK$/,'GB');
 return {stationuuid:String(value.stationuuid),name:preferred?.name||String(value.name||'Unavngivet station').trim(),url:stream,url_resolved:stream,favicon:https(value.favicon),countrycode:/^[A-Z]{2}$/.test(code)?code:'',tags:String(value.tags||''),bitrate:preferred?.bitrate||Number(value.bitrate)||0,codec:preferred?.codec||String(value.codec||''),hls:preferred?preferred.hls:Number(value.hls)||0};
};
const normalize=list=>{const seen=new Set();return (Array.isArray(list)?list:[]).map(station).filter(s=>s&&!seen.has(s.stationuuid)&&seen.add(s.stationuuid))};
const cachedFavorites=read('favorites',[]);
let favorites=normalize(cachedFavorites),current=station(read('last-station',null));
let country=String(read('country','DK'));if(!/^[A-Z]{2}$/.test(country)&&country!=='')country='DK';
let countries=[],stations=[],view='discover',query='',requestId=0,controller=null;
let loading=false,audioState='idle',playEpoch=0,playTimer=null,searchTimer=null,toastTimer=null,installPrompt=null,metadataEpoch=0,metadataController=null,metadataTimer=null;
let presenceTimer=null,sleepTimerInterval=null,sleepTimerDeadline=Number(read('sleep-timer',0))||0;
const PAGE=500;
let virtualStart=-1,scrollFrame=false;
const rowHeight=()=>matchMedia('(max-width:540px)').matches?104:108;
const columnCount=()=>matchMedia('(min-width:1000px)').matches?2:1;
function firstVisible(length){const cols=columnCount();return Math.min(Math.max(0,Math.floor((length-1)/cols)*cols),Math.max(0,Math.floor(-$('stationGrid').getBoundingClientRect().top/rowHeight())-6)*cols)}
let servers=['https://de1.api.radio-browser.info','https://at1.api.radio-browser.info','https://nl1.api.radio-browser.info'];
const number=n=>new Intl.NumberFormat(language).format(n);
function icon(name){const el=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(el.namespaceURI,'use');use.setAttribute('href','#i-'+name);el.append(use);return el}
function el(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node}
function flagEl(code){const node=el('span','flag',flag(code));node.setAttribute('role','img');node.setAttribute('aria-label',countryName(code));return node}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function sleepTimerText(key){return window.AtlasI18n?.text(key)||key}
function formatCountdown(milliseconds){const seconds=Math.max(0,Math.ceil(milliseconds/1000)),minutes=Math.floor(seconds/60),rest=seconds%60;return `${String(minutes).padStart(2,'0')}:${String(rest).padStart(2,'0')}`}
function updateSleepTimerUI(){
 const active=sleepTimerDeadline>Date.now(),button=$('sleepTimerButton'),status=$('sleepTimerStatus'),cancel=$('cancelSleepTimer');
 if(!button||!status)return;
 const label=active?`${sleepTimerText('Slukker om')} ${formatCountdown(sleepTimerDeadline-Date.now())}`:sleepTimerText('Sluk timer');
 button.classList.toggle('timer-active',active);button.title=label;button.setAttribute('aria-label',label);
 status.textContent=active?label:sleepTimerText('Ingen sluk timer er aktiv.');
 if(cancel)cancel.hidden=!active;
}
function stopRadio(fromTimer=false){
 playEpoch++;clearTimeout(playTimer);audio.pause();audio.removeAttribute('src');audio.load();audioState=current?'paused':'idle';audioMessage();stopTrackMetadata(sleepTimerText('Afspil for at hente sanginfo'));renderPlayer();renderStations();
 if(fromTimer)toast(sleepTimerText('Radioen er slukket af timeren'));
}
function clearSleepTimer(notify=false){
 sleepTimerDeadline=0;save('sleep-timer',0);clearInterval(sleepTimerInterval);sleepTimerInterval=null;updateSleepTimerUI();
 if(notify)toast(sleepTimerText('Sluk timer annulleret'));
}
function checkSleepTimer(){
 if(!sleepTimerDeadline)return;
 if(sleepTimerDeadline<=Date.now()){clearSleepTimer();stopRadio(true);return}
 updateSleepTimerUI();
}
function startSleepTimer(minutes){
 sleepTimerDeadline=Date.now()+minutes*60*1000;save('sleep-timer',sleepTimerDeadline);clearInterval(sleepTimerInterval);sleepTimerInterval=setInterval(checkSleepTimer,1000);updateSleepTimerUI();$('sleepTimerDialog').close();toast(sleepTimerText('Sluk timer startet'));
}
function isFavorite(s){return !!s&&favorites.some(f=>f.stationuuid===s.stationuuid)}
function toggleFavorite(s){if(!s)return;const saved=isFavorite(s);favorites=saved?favorites.filter(f=>f.stationuuid!==s.stationuuid):[s,...favorites];if(!save('favorites',favorites))toast('Favoritten er gemt for denne session. Enhedens lager er ikke tilgængeligt.');else toast(saved?'Fjernet fra dine favoritter':'Gemt i dine favoritter');renderStations();renderPlayer();updateCounts()}
function updateCounts(){$('mobileFavCount').textContent=favorites.length}
function initials(name){return name.replace(/[^\p{L}\p{N}\s]/gu,'').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase()||'FM'}
const colors=[['#576d53','#29382b'],['#906447','#3a2b23'],['#4b657e','#233441'],['#806170','#3c293a'],['#66816e','#25392f'],['#8d7f44','#3c361f']];
function artwork(s,container,large=false){
 container.replaceChildren();if(!s){container.append(icon('headphones'));return}
 const index=[...s.stationuuid].reduce((a,c)=>a+c.charCodeAt(0),0)%colors.length;
 container.style.setProperty('--station-gradient',`linear-gradient(145deg,${colors[index][0]},${colors[index][1]})`);
 if(container.classList.contains('station-artwork'))container.textContent=initials(s.name);else container.append(icon('headphones'));
 if(s.favicon){const img=new Image();img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=s.favicon;img.onerror=()=>img.remove();container.append(img)}
}
function visibleStations(){
 const list=view==='favorites'?favorites.filter(s=>(!country||s.countrycode===country)&&s.name.toLocaleLowerCase(language).includes(query.toLocaleLowerCase(language))):stations;
 return list;
}
function renderStations(){
 const list=visibleStations(),grid=$('stationGrid'),focused=document.activeElement,focusedId=focused?.closest('.station-card')?.dataset.station,focusedFavorite=focused?.classList.contains('favorite-button');
 const virtual=list.length>200,first=virtual?firstVisible(list.length):0,last=virtual?Math.min(list.length,first+(Math.ceil(innerHeight/rowHeight())+14)*columnCount()):list.length;
 virtualStart=first;grid.classList.toggle('virtual',virtual);grid.style.height=virtual?(Math.ceil(list.length/columnCount())*rowHeight()-12)+'px':'';grid.setAttribute('role','list');grid.setAttribute('aria-busy',String(loading));grid.setAttribute('aria-live',virtual?'off':'polite');grid.replaceChildren();
 if(loading&&!stations.length&&view==='discover'){$('resultCount').textContent='Henter stationer…';for(let i=0;i<6;i++)grid.append(el('div','skeleton'));$('emptyState').hidden=true;return}
 for(let index=first;index<last;index++){
  const s=list[index];
  const active=current?.stationuuid===s.stationuuid,playing=active&&audioState==='playing';
  const card=el('article','station-card'+(active?' current':''));card.dataset.station=s.stationuuid;card.setAttribute('role','listitem');card.setAttribute('aria-posinset',String(index+1));card.setAttribute('aria-setsize',String(loading?-1:list.length));if(virtual){card.style.top=(Math.floor(index/columnCount())*rowHeight())+'px';card.style.height=(rowHeight()-12)+'px'}
  const fav=el('button','favorite-button'+(isFavorite(s)?' saved':''));fav.type='button';fav.setAttribute('aria-label',(isFavorite(s)?'Fjern ':'Gem ')+s.name+(isFavorite(s)?' fra favoritter':' som favorit'));fav.setAttribute('aria-pressed',String(isFavorite(s)));fav.append(icon('heart'));fav.onclick=()=>toggleFavorite(s);
  const button=el('button','station-select');button.type='button';button.setAttribute('aria-label',(playing?'Sæt ':'Afspil ')+s.name+(playing?' på pause':'')+', '+countryName(s.countrycode));
  const art=el('div','station-artwork');artwork(s,art);const title=el('h3','',s.name);title.title=s.name;
  const location=el('p','station-country');location.append(flagEl(s.countrycode),document.createTextNode(countryName(s.countrycode)));
  const bottom=el('div','station-bottom'),tag=el('span','station-tag',s.tags.split(',').filter(Boolean).slice(0,2).join(' · ')||[s.codec,s.bitrate?`${s.bitrate} kbps`:''].filter(Boolean).join(' · ')||'Live radio');
  if(playing){const activePlay=el('span','card-play');activePlay.setAttribute('aria-label','Afspilles');activePlay.append(icon('pause'));bottom.append(tag,activePlay)}else{const play=el('span','card-play');play.append(icon(active&&audioState==='loading'?'pause':'play'));bottom.append(tag,play)}
  button.append(art,title,location,bottom);button.onclick=()=>active?togglePlay():playStation(s);card.append(button,fav);grid.append(card);
 }
 if(focusedId){const replacement=[...grid.children].find(card=>card.dataset.station===focusedId);replacement?.querySelector(focusedFavorite?'.favorite-button':'.station-select')?.focus({preventScroll:true})}
 $('emptyState').hidden=list.length>0||loading;
 if(view==='favorites'){$('emptyTitle').textContent=favorites.length?'Ingen favoritter endnu':'Din personlige radiorejse starter her';$('emptyText').textContent=favorites.length?'Prøv at vælge Hele verden eller et andet søgeord.':'Tryk på hjertet ved en station for at gemme den her.';$('retryButton').hidden=true}
 else{$('emptyTitle').textContent='Ingen stationer fundet';$('emptyText').textContent='Prøv et andet stationsnavn eller vælg et andet land.'}
 $('resultCount').replaceChildren(el('span','',view==='favorites'?`${list.length} ${list.length===1?'favorit':'favoritter'}`:`${number(list.length)} ${list.length===1?'station':'stationer'}`));
 if(loading)$('resultCount').append(el('span','loading-label','Henter stationer…'));
}
function renderPlayer(){
 const playing=audioState==='playing',loadingAudio=audioState==='loading';
 document.body.classList.toggle('is-playing',playing);
 const state=playing?'Spiller live':loadingAudio?'Forbinder…':audioState==='error'?'Kan ikke afspilles':current?'På pause':'Klar til at lytte';
 $('playerName').textContent=current?.name||window.AtlasI18n.text('Vælg en station');
 $('playerState').textContent=playing?'LIVE':loadingAudio?'FORBINDER':current?'PÅ PAUSE':'VÆLG EN STATION';
 for(const id of ['playerCountry']){const target=$(id);target.replaceChildren();if(current){target.append(flagEl(current.countrycode),document.createTextNode(countryName(current.countrycode)+(id==='nowCountry'&&current.bitrate?` · ${current.bitrate} kbps`:'')))}else target.textContent=id==='nowCountry'?'Vælg en station, og tag verden med.':'Vælg en station for at lytte'}
 artwork(current,$('playerArtwork'));
 for(const id of ['playButton']){const b=$(id);b.replaceChildren(icon(playing||loadingAudio?'pause':'play'));b.setAttribute('aria-label',current?(playing||loadingAudio?'Sæt '+current.name+' på pause':'Afspil '+current.name):'Find en radiostation')}
 $('playButton').disabled=!current;$('previousButton').disabled=!current||visibleStations().length<2;$('nextButton').disabled=!current||visibleStations().length<2;
 $('playerFavorite').disabled=!current;$('playerFavorite').setAttribute('aria-pressed',String(isFavorite(current)));$('playerFavorite').setAttribute('aria-label',isFavorite(current)?'Fjern den aktuelle station fra favoritter':'Gem den aktuelle station som favorit');
 if('mediaSession' in navigator){
  try{navigator.mediaSession.playbackState=playing?'playing':current?'paused':'none';if(current)navigator.mediaSession.metadata=new MediaMetadata({title:current.name,artist:countryName(current.countrycode),album:'MEIRUM WORLD RADIO',artwork:[{src:new URL('./icon-512.png',location.href).href,sizes:'512x512',type:'image/png'}]})}catch{}
 }
 requestAnimationFrame(measurePlayer);
}
function setTrackTicker(text,scroll=false){$('trackTicker').hidden=!scroll;const node=$('trackTickerText');node.textContent=text;node.dataset.text=text;$('trackTicker').classList.toggle('has-track',scroll&&text.length>24)}
function stopTrackMetadata(text){metadataEpoch++;metadataController?.abort();metadataController=null;clearTimeout(metadataTimer);setTrackTicker(text||window.AtlasI18n.text('Sanginfo ikke tilgængelig fra stationen'))}
function showTrackMetadata(raw){const clean=String(raw||'').replace(/[\u0000-\u001f]/g,'').trim().replace(/^['"]|['"]$/g,'');if(!clean)return false;const match=clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);const label=match?`${match[1].trim()} — ${match[2].trim()}`:clean;setTrackTicker(label,true);if('mediaSession'in navigator&&current){try{navigator.mediaSession.metadata=new MediaMetadata({title:match?match[2].trim():clean,artist:match?match[1].trim():countryName(current.countrycode),album:current.name,artwork:[{src:new URL('./icon-512.png',location.href).href,sizes:'512x512',type:'image/png'}]})}catch{}}return true}
async function pollTrackMetadata(uuid,epoch){
 if(epoch!==metadataEpoch||audio.paused||!current)return;
 const controller=new AbortController();metadataController=controller;let reader;
 const timeout=setTimeout(()=>controller.abort(),11000);
 try{
  const response=new Response(JSON.stringify({title:null}),{headers:{'content-type':'application/json'}});
  if(!response.ok)throw Error('Song info unavailable');
  const data=await response.json();
  if(data.title)showTrackMetadata(data.title);
  else setTrackTicker(window.AtlasI18n.text('Sanginfo ikke tilgængelig fra stationen'));
 }catch{if(epoch===metadataEpoch&&current&&!audio.paused)setTrackTicker(window.AtlasI18n.text('Sanginfo ikke tilgængelig fra stationen'))}
 finally{clearTimeout(timeout);if(reader){try{await reader.cancel()}catch{}}if(metadataController===controller)metadataController=null}
 if(epoch===metadataEpoch&&current&&!audio.paused)metadataTimer=setTimeout(()=>void pollTrackMetadata(uuid,epoch),25000);
}
function startTrackMetadata(uuid){stopTrackMetadata();if(!/^[a-f0-9-]{36}$/i.test(uuid))return;const epoch=metadataEpoch;setTrackTicker(window.AtlasI18n.text('Henter sanginfo…'));void pollTrackMetadata(uuid,epoch)}
function audioMessage(text=''){$('audioMessage').textContent=text;$('audioMessage').hidden=!text;requestAnimationFrame(measurePlayer)}
function failAudio(epoch,message){if(epoch!==playEpoch)return;clearTimeout(playTimer);audio.pause();audioState='error';audioMessage(message||'Stationen svarer ikke lige nu. Prøv igen, eller vælg en anden station.');renderPlayer();renderStations()}
function playStation(s){if(!window.RadioAuth?.allowed)return;
 playEpoch++;const epoch=playEpoch;clearTimeout(playTimer);
 stopTrackMetadata(window.AtlasI18n.text('Henter sanginfo…'));audio.pause();audio.removeAttribute('src');audio.load();current=s;save('last-station',s);
 audioMessage();audioState='loading';renderPlayer();renderStations();
 if(navigator.onLine===false){failAudio(epoch,'Du er offline. Forbind til internet for at lytte til radio.');return}
 if(s.hls&&!audio.canPlayType('application/vnd.apple.mpegurl')){failAudio(epoch,'Denne station bruger et format til Safari. Vælg en anden station, eller åbn appen i Safari.');return}
 audio.src=s.url;audio.volume=Number($('volume').value);
 // Start directly in the tap handler: iPhone requires a user gesture for audio.
 const promise=audio.play();if(promise)promise.catch(error=>{if(error.name!=='AbortError')failAudio(epoch,error.name==='NotAllowedError'?'Tryk på play igen for at starte lyden.':undefined)});
 playTimer=setTimeout(()=>{if(epoch===playEpoch&&audioState==='loading')failAudio(epoch,'Det tager for lang tid at forbinde til stationen. Prøv igen, eller vælg en anden.');},18000);
 void countClick(s.stationuuid);
}
function togglePlay(){if(!current){$('stationSearch').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});return}if(audioState==='playing'||audioState==='loading'){playEpoch++;clearTimeout(playTimer);audio.pause();audioState='paused';audioMessage();renderPlayer();renderStations()}else playStation(current)}
function skip(delta){const list=visibleStations();if(!list.length)return;const index=list.findIndex(s=>s.stationuuid===current?.stationuuid);playStation(list[index<0?(delta<0?list.length-1:0):(index+delta+list.length)%list.length])}
$('sleepTimerButton').onclick=()=>{updateSleepTimerUI();$('sleepTimerDialog').showModal()};
for(const button of document.querySelectorAll('[data-sleep-minutes]'))button.onclick=()=>startSleepTimer(Number(button.dataset.sleepMinutes));
$('stopRadioNow').onclick=()=>{clearSleepTimer();$('sleepTimerDialog').close();stopRadio(true)};
$('cancelSleepTimer').onclick=()=>clearSleepTimer(true);
sleepTimerInterval=setInterval(checkSleepTimer,1000);checkSleepTimer();
document.addEventListener('visibilitychange',checkSleepTimer);window.addEventListener('pageshow',checkSleepTimer);
$('playButton').onclick=togglePlay;$('playerFavorite').onclick=()=>toggleFavorite(current);$('previousButton').onclick=()=>skip(-1);$('nextButton').onclick=()=>skip(1);$('volume').oninput=e=>audio.volume=Number(e.target.value);
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);if(apple)document.querySelector('.volume-control').hidden=true;
// Ignore obsolete media events after changing stations by checking current media state.
function bindAudioEvents(){
audio.addEventListener('playing',()=>{if(!current||audio.paused)return;clearTimeout(playTimer);audioState='playing';startTrackMetadata(current.stationuuid);audioMessage();renderPlayer();renderStations()});
audio.addEventListener('waiting',()=>{if(current&&!audio.paused){audioState='loading';renderPlayer()}});
audio.addEventListener('pause',()=>{if(audio.paused){stopTrackMetadata(current?window.AtlasI18n.text('Afspil for at hente sanginfo'):'Vælg en station for sanginfo');if(audioState==='playing'){audioState='paused';renderPlayer();renderStations()}}});
audio.addEventListener('error',()=>{if(audio.getAttribute('src')){failAudio(playEpoch)}});
audio.addEventListener('ended',()=>{if(current)failAudio(playEpoch,'Forbindelsen til stationen blev afsluttet. Tryk play for at forbinde igen.')});
}
bindAudioEvents();
if('mediaSession' in navigator){for(const [action,handler]of Object.entries({play:()=>current&&playStation(current),pause:()=>{if(audioState==='playing'||audioState==='loading')togglePlay()},previoustrack:()=>skip(-1),nexttrack:()=>skip(1)})){try{navigator.mediaSession.setActionHandler(action,handler)}catch{}}}
async function api(path,signal){
 let failure;
 for(const base of servers){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const timeout=AbortSignal.timeout(6500);let abort;
  const combined=new AbortController();const stop=()=>combined.abort();timeout.addEventListener('abort',stop,{once:true});signal?.addEventListener('abort',stop,{once:true});
  try{const response=await fetch(base+path,{signal:combined.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});if(!response.ok)throw Error('Stationstjenesten svarer ikke');const data=await response.json();if(!Array.isArray(data))throw Error('Ugyldigt svar fra stationstjenesten');return data}catch(error){if(signal?.aborted)throw error;failure=error}finally{timeout.removeEventListener('abort',stop);signal?.removeEventListener('abort',stop)}
 }
 throw failure||Error('Ingen forbindelse til stationstjenesten');
}
async function countClick(id){if(!/^[a-f0-9-]{36}$/i.test(id))return;try{await fetch(servers[0]+'/json/url/'+encodeURIComponent(id),{signal:AbortSignal.timeout(5000)})}catch{}}
async function discoverServers(){try{const response=await fetch(servers[0]+'/json/servers',{signal:AbortSignal.timeout(5000)});const list=await response.json();const discovered=list.map(s=>s.name).filter(s=>typeof s==='string'&&/^[a-z0-9-]+\.api\.radio-browser\.info$/.test(s)).map(s=>'https://'+s);if(discovered.length)servers=[...new Set([...servers,...discovered])].slice(0,6)}catch{}}
function setView(next,selectedCountry){
 view=next;query='';$('stationSearch').value='';controller?.abort();requestId++;loading=false;
 document.querySelectorAll('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
 document.querySelector('.directory').hidden=false;
 document.querySelector('.filters').hidden=view==='favorites';
 $('sectionEyebrow').hidden=view==='favorites';$('sectionEyebrow').textContent='Udforsk verden, én radiostation ad gangen.';$('directoryTitle').textContent=view==='favorites'?'Dine favoritter':'Find din station';
 if(view==='favorites'){country='';$('browseCountrySearch').value='';notice('');renderCountry();renderStations();renderPlayer()}else{country=selectedCountry===undefined?read('country','DK'):selectedCountry;if(!/^[A-Z]{2}$/.test(country)&&country!=='')country='DK';save('country',country);$('browseCountrySearch').value=country?countryName(country):'';renderCountry();void loadStations()}
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
function renderBrowseCountries(showAll=false){
 const term=showAll?'':$('browseCountrySearch').value.trim().toLocaleLowerCase(language),target=$('browseCountryGrid');target.replaceChildren();
 const priority=['DK','DO','US','ES','GB'];const sorted=[...countries].sort((a,b)=>{const ai=priority.indexOf(a.code),bi=priority.indexOf(b.code);return (ai<0?99:ai)-(bi<0?99:bi)||countryName(a.code).localeCompare(countryName(b.code),language)});
 const candidates=[{code:''},...sorted].filter(c=>{const name=countryName(c.code);return !term||name.toLocaleLowerCase(language).includes(term)||c.code.toLowerCase().includes(term)});
 for(const c of candidates){
  const name=countryName(c.code);if(term&&!name.toLocaleLowerCase(language).includes(term)&&!c.code.toLowerCase().includes(term))continue;
  const button=el('button','country-suggestion');button.type='button';button.dataset.country=c.code;button.append(flagEl(c.code),el('span','',name));
  if(c.count)button.append(el('small','',number(c.count)+' stationer'));
  button.onclick=()=>{setView('discover',c.code);setCountryBrowse(false);$('stationSearch').focus()};target.append(button);
 }
 $('browseCountryEmpty').hidden=target.childElementCount>0;
}
function setCountryBrowse(open){$('countryBrowse').hidden=!open;$('browseCountrySearch').setAttribute('aria-expanded',String(open));if(!open)$('browseCountrySearch').value=countryName(country)}
$('browseCountrySearch').addEventListener('focus',()=>{$('browseCountrySearch').select();setCountryBrowse(true);renderBrowseCountries(true)});
$('browseCountrySearch').addEventListener('input',()=>{setCountryBrowse(true);renderBrowseCountries()});
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.country-search-wrap'))setCountryBrowse(false)});
$('browseCountrySearch').addEventListener('keydown',event=>{if(event.key==='Escape'){setCountryBrowse(false);return}if(event.key==='ArrowDown'){event.preventDefault();setCountryBrowse(true);renderBrowseCountries($('browseCountrySearch').value===countryName(country));$('browseCountryGrid').querySelector('button')?.focus()}if(event.key==='Enter'){const buttons=$('browseCountryGrid').querySelectorAll('button');if(buttons.length===1){event.preventDefault();buttons[0].click()}}});
$('countryBrowse').addEventListener('keydown',event=>{const buttons=[...$('browseCountryGrid').querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(event.key==='Escape'){event.preventDefault();$('browseCountrySearch').focus();setCountryBrowse(false)}else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();buttons[(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()}});
document.querySelector('.country-search-wrap').addEventListener('focusout',event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))setCountryBrowse(false)});
function notice(text=''){$('directoryNotice').textContent=text;$('directoryNotice').hidden=!text}
function renderCountry(){
 const label=view==='favorites'?'DINE GEMTE STATIONER':query?'SØGERESULTATER':country?'STATIONER I '+countryName(country).toLocaleUpperCase(language):'ALLE RADIOSTATIONER';$('listLabel').textContent=label;$('selectedCountryFlag').textContent=country?flag(country):'🌐';

}
function selectCountry(code){country=code;save('country',country);$('browseCountrySearch').value=country?countryName(country):'';$('countryDialog').close();$('countrySearch').value='';notice('');renderCountry();if(view==='favorites'){renderStations();renderPlayer()}else void loadStations()}
function renderCountryList(){const term=$('countrySearch').value.trim().toLocaleLowerCase('da'),target=$('countryList');target.replaceChildren();const all=[{code:'',count:0},...countries];let shown=0;for(const c of all){const name=countryName(c.code);if(term&&!name.toLocaleLowerCase('da').includes(term)&&!c.code.toLowerCase().includes(term))continue;shown++;const b=el('button','country-row'+(c.code===country?' chosen':''));b.type='button';b.append(flagEl(c.code),el('span','',name));if(c.count)b.append(el('span','country-count',number(c.count)+' stationer'));b.onclick=()=>selectCountry(c.code);target.append(b)}if(!shown)target.append(el('p','', 'Intet land matcher din søgning.'))}
$('countryButton')?.addEventListener('click',()=>{renderCountryList();$('countryDialog').showModal();setTimeout(()=>$('countrySearch').focus(),80)});$('countrySearch').oninput=renderCountryList;
$('stationSearch').addEventListener('input',()=>{query=$('stationSearch').value.trim();clearTimeout(searchTimer);renderCountry();if(view==='favorites'){renderStations();return}controller?.abort();requestId++;searchTimer=setTimeout(()=>void loadStations(),350)});
function cacheKey(){return 'stations-'+(country||'world')}
async function loadStations({background=false}={}){
 if(view!=='discover')return;controller?.abort();controller=new AbortController();const signal=controller.signal,id=++requestId;
 const requestedCountry=country,requestedQuery=query,key=cacheKey();
 const additional=normalize(globalThis.RadioStreams?.catalog?.(requestedCountry,requestedQuery)||[]);
 const supplement=list=>additional.length?normalize([...additional,...list]).sort((a,b)=>a.name.localeCompare(b.name)):list;
 loading=true;notice('');$('retryButton').hidden=true;
 if(!background)stations=[];const cached=globalThis.RadioCatalog?(await globalThis.RadioCatalog.get(key))||read(key,null):read(key,null);if(id!==requestId||signal.aborted||view!=='discover')return;if(!requestedQuery&&cached?.items&&(!background||!stations.length))stations=normalize(cached.items);const keepExisting=stations.length>0&&(!requestedQuery||background);
 stations=supplement(stations);renderStations();
 if(navigator.onLine===false){loading=false;notice('Du er offline. Dine gemte lister og favoritter vises, men radio kræver internet.');renderStations();return}
 const params=new URLSearchParams({is_https:'true',hidebroken:'true',order:'name',reverse:'false',limit:String(PAGE),offset:'0'});
 if(requestedCountry)params.set('countrycode',requestedCountry);if(requestedQuery)params.set('name',requestedQuery);
 const all=[...additional],seen=new Set(all.map(s=>s.stationuuid));let offset=0,previousPage=null;
 try{
  while(true){
   params.set('offset',String(offset));
   const data=await api('/json/stations/search?'+params,signal);if(id!==requestId||signal.aborted||view!=='discover')return;
   const signature=data.map(s=>s.stationuuid).join(',');
   if(data.length&&signature===previousPage)throw Error('Station paging did not advance');
   previousPage=signature;
   for(const s of normalize(data))if((!requestedCountry||s.countrycode===requestedCountry)&&!seen.has(s.stationuuid)){seen.add(s.stationuuid);all.push(s)}
   if(!keepExisting){stations=supplement(all);renderStations();}
   if(data.length<PAGE)break;
   offset+=data.length;
  }
  if(!requestedQuery){const snapshot={items:supplement(all),at:Date.now(),complete:true};if(globalThis.RadioCatalog)await globalThis.RadioCatalog.put(key,snapshot);else save(key,snapshot);if(id!==requestId||signal.aborted||view!=='discover')return;}
  stations=supplement(all);loading=false;renderStations();renderPlayer();
 }catch(error){if(id!==requestId||signal.aborted)return;loading=false;
  notice(all.length?'Kunne ikke hente alle stationer. Prøv igen for at hente hele listen.':stations.length?'Stationstjenesten er midlertidigt utilgængelig. Den senest gemte liste vises.':'Kunne ikke hente stationer. Kontrollér forbindelsen og prøv igen.');
  renderStations();$('retryButton').hidden=false;if(!stations.length){$('emptyTitle').textContent='Verden er lige et øjeblik væk';$('emptyText').textContent='Stationstjenesten kan ikke nås lige nu. Dine favoritter er stadig tilgængelige.'}
 }
}
$('retryButton').onclick=()=>void loadStations();
window.addEventListener('scroll',()=>{if(scrollFrame||!$('stationGrid').classList.contains('virtual'))return;scrollFrame=true;requestAnimationFrame(()=>{scrollFrame=false;if(firstVisible(visibleStations().length)!==virtualStart)renderStations()})},{passive:true});
window.addEventListener('resize',()=>{if($('stationGrid').classList.contains('virtual'))renderStations()},{passive:true});
async function loadCountries(){
 const normalizeCountries=list=>(Array.isArray(list)?list:[]).map(c=>({code:String(c.name||c.iso_3166_1||'').toUpperCase(),count:Number(c.stationcount)||0})).filter(c=>/^[A-Z]{2}$/.test(c.code)&&c.count>0).sort((a,b)=>countryName(a.code).localeCompare(countryName(b.code),language));
 try{countries=normalizeCountries(await(await fetch('./countries.json')).json())}catch{countries=[]}
 renderCountry();renderCountryList();renderBrowseCountries();renderVisitorCountryOptions();
 try{const fresh=normalizeCountries(await api('/json/countrycodes?hidebroken=true'));if(fresh.length){countries=fresh;save('countries',countries);renderCountryList();renderBrowseCountries();renderVisitorCountryOptions()}}catch{const saved=read('countries',[]);if(saved.length)countries=saved;renderBrowseCountries();renderVisitorCountryOptions()}
}
function alignPlayerToVisibleViewport(){const viewport=window.visualViewport,player=document.querySelector('.player');if(!viewport||!player)return;const top=Math.max(0,viewport.offsetTop+viewport.height-player.getBoundingClientRect().height);player.style.top=`${top}px`;player.style.bottom='auto'}
function measurePlayer(){const player=document.querySelector('.player'),h=Math.ceil(player.getBoundingClientRect().height);document.documentElement.style.setProperty('--player-h',h+'px');alignPlayerToVisibleViewport()}
function visitorId(){
 let id=read('visitor-id','');
 if(!/^[a-f0-9-]{36}$/i.test(id)){id=crypto.randomUUID();save('visitor-id',id)}
 return id;
}
function renderVisitorCountryOptions(){
 const select=$('visitorCountrySelect');if(!select)return;
 const chosen=read('visitor-country-override',''),options=new Map(countries.map(item=>[item.code,item]));
 for(const code of ['DO','DM','US'])if(!options.has(code))options.set(code,{code,count:0});
 select.replaceChildren(new Option(window.AtlasI18n?.text('Automatisk (AUTO)')||'Automatisk (AUTO)',''));
 for(const item of [...options.values()].sort((a,b)=>countryName(a.code).localeCompare(countryName(b.code),language)))select.add(new Option(`${flag(item.code)} ${countryName(item.code)} (${item.code})`,item.code));
 select.value=/^[A-Z]{2}$/.test(chosen)?chosen:'';
 select.onchange=()=>{const code=select.value;save('visitor-country-override',/^[A-Z]{2}$/.test(code)?code:'');$('visitorCountryDialog').close();void updateVisitorCounter()};
}
function renderVisitorLocation(code=''){
 const button=$('visitorCountryButton'),icon=$('visitorCountryFlag');if(!icon)return;
 const normalized=/^[A-Z]{2}$/.test(String(code||''))&&code!=='XX'?code:'';
 if(normalized){icon.textContent=flag(normalized);icon.classList.add('flag');icon.removeAttribute('aria-hidden')}
 else{icon.classList.remove('flag');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg aria-hidden="true"><use href="#i-location"/></svg>'}
 const label=normalized?`${countryName(normalized)} (${normalized})`:(window.AtlasI18n?.text('Automatisk (AUTO)')||'Automatisk (AUTO)');
 icon.title=label;icon.setAttribute('aria-label',label);if(button){button.title=label;button.setAttribute('aria-label',`${window.AtlasI18n?.text('Vælg placering')||'Vælg placering'}: ${label}`);}
}
async function updateVisitorCounter(){
 const node=$('visitorCounter'),onlineCount=$('visitorOnlineCount'),uniqueCount=$('visitorUniqueCount'),countriesNode=$('visitorCountries');if(!node||!onlineCount||!uniqueCount||!countriesNode)return;
 try{
  const countryCode=''; // Location is always detected automatically; no manual override.
  const response=await window.RadioAuth.presence({method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({visitorId:visitorId(),countryCode})});
  if(!response.ok)throw Error('Counter unavailable');
  const data=await response.json();
  renderVisitorLocation(data.country);
  onlineCount.textContent=number(Number(data.online)||0);uniqueCount.textContent=number(Number(data.unique)||0);
  countriesNode.replaceChildren();
  const rankedCountries=(Array.isArray(data.countries)?data.countries:[]).filter(item=>/^[A-Z]{2}$/.test(String(item.code||'').toUpperCase())&&String(item.code||'').toUpperCase()!=='XX'&&Number(item.online)>0).sort((a,b)=>(Number(b.online)||0)-(Number(a.online)||0)||(Number(b.unique)||0)-(Number(a.unique)||0)).slice(0,12);
  for(const item of rankedCountries){
   const code=String(item.code||'').toUpperCase();
   const name=countryName(code),country=el('span','visitor-country');country.append(flagEl(code),el('span','visitor-country-name',name),el('span','visitor-country-code',code),el('span','visitor-country-count',number(Number(item.online)||0)));
   country.title=`${name} (${code}): ${number(Number(item.online)||0)} online`;
   country.setAttribute('aria-label',country.title);countriesNode.append(country);
  }
 }catch{onlineCount.textContent='—';uniqueCount.textContent='—';countriesNode.replaceChildren()}
}
$('visitorCountryButton')?.addEventListener('click',()=>$('visitorCountryDialog')?.showModal());
void updateVisitorCounter();presenceTimer=setInterval(()=>{if(document.visibilityState==='visible')void updateVisitorCounter()},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void updateVisitorCounter()});
new ResizeObserver(measurePlayer).observe(document.querySelector('.player'));window.addEventListener('resize',measurePlayer,{passive:true});window.visualViewport?.addEventListener('resize',measurePlayer,{passive:true});window.visualViewport?.addEventListener('scroll',alignPlayerToVisibleViewport,{passive:true});window.addEventListener('orientationchange',measurePlayer,{passive:true});
for(const dialog of document.querySelectorAll('dialog')){dialog.querySelectorAll('.close-dialog').forEach(b=>b.onclick=()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}})}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event});
for(const b of document.querySelectorAll('.install-trigger'))b.onclick=async()=>{if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt()}else $('installDialog').showModal()};
function installed(){if(navigator.standalone||matchMedia('(display-mode: standalone)').matches)document.querySelectorAll('.install-trigger').forEach(b=>b.hidden=true)}installed();window.addEventListener('appinstalled',installed);
window.addEventListener('offline',()=>{notice('Du er offline. Forbind til internet for at lytte til radio.');if(audioState==='loading')failAudio(playEpoch,'Du er offline. Forbind til internet for at lytte.')});
window.addEventListener('online',()=>{notice('');if(view==='discover')void loadStations()});
async function boot(){
 updateCounts();renderCountry();renderPlayer();measurePlayer();
 if(!read('stations-DK',null)){try{const seed=normalize(await(await fetch('./stations-seed.json')).json());save('stations-DK',{items:seed,at:Date.now()});if(country==='DK')stations=seed}catch{}}
 void loadCountries();void discoverServers();setView('discover');window.AtlasRadioReady=true;window.dispatchEvent(new Event('atlas-ready'));

}
window.addEventListener('atlas-language',event=>{language=event.detail;displayNames=new Intl.DisplayNames([language,'en'],{type:'region'});countries.sort((a,b)=>countryName(a.code).localeCompare(countryName(b.code),language));$('directoryTitle').textContent=view==='favorites'?'Dine favoritter':'Find din station';$('sectionEyebrow').textContent='Udforsk verden, én radiostation ad gangen.';$('browseCountrySearch').value=country?countryName(country):'';renderCountry();renderCountryList();if(!$('countryBrowse').hidden)renderBrowseCountries();renderVisitorCountryOptions();renderStations();renderPlayer();});
void boot();
