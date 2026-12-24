'use strict';
// Known DR HLS lists and legacy links resolve to the verified matching HTTPS
// MP3 streams. Use broadcaster host/path identity, never an untrusted label.
(()=>{
 // Perla is absent from Radio Browser. Its official player at perla106fm.com
 // supplies this stable HTTPS MP3 URL (verified 21 December 2026).
 const perla=Object.freeze({stationuuid:'meirum-perla-1063-fm',name:'Perla 106.3 FM',url:'https://stream.zeno.fm/ejbfs7ubm8dtv',url_resolved:'https://stream.zeno.fm/ejbfs7ubm8dtv',favicon:'https://perla106fm.com/img/logo-media.png',countrycode:'DO',tags:'music,spanish,puerto plata',codec:'MP3',bitrate:128,hls:0});
 function catalog(country='',query=''){
  return (!country||country===perla.countrycode)&&perla.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())?[{...perla}]:[];
 }
 const channels={p1:'03',p2:'04',p3:'05',p5:'25',p5bornholm:'30',p5fyn:'02',p5kobenhavn:'25',p5midtvest:'17',p5nordjylland:'18',p5sjaelland:'19',p5syd:'20',p5trekanten:'23',p5ostjylland:'24',p5esbjerg:'26',p6:'29',p6beat:'29',p8:'22',p8jazz:'22',p4bornholm:'06',p4fyn:'07',p4kobenhavn:'08',p4midtvest:'09',p4nordjylland:'10',p4sjaelland:'11',p4syd:'12',p4trekanten:'13',p4ostjylland:'14',p4esbjerg:'15'};
 const names={'02':'DR P5 Fyn','03':'DR P1','04':'DR P2','05':'DR P3','06':'DR P4 Bornholm','07':'DR P4 Fyn','08':'DR P4 København','09':'DR P4 Midt & Vest','10':'DR P4 Nordjylland','11':'DR P4 Sjælland','12':'DR P4 Syd','13':'DR P4 Trekanten','14':'DR P4 Østjylland','15':'DR P4 Esbjerg','17':'DR P5 Midt & Vest','18':'DR P5 Nordjylland','19':'DR P5 Sjælland','20':'DR P5 Syd','22':'DR P8 Jazz','23':'DR P5 Trekanten','24':'DR P5 Østjylland','25':'DR P5 København','26':'DR P5 Esbjerg','29':'DR P6 Beat','30':'DR P5 Bornholm'};
 function preferred(station){
  if(!station||typeof station!=='object')return null;
  if(station.stationuuid===perla.stationuuid)return {...perla};
  let url;try{url=new URL(station.url_resolved||station.url)}catch{return null}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port)return null;
  let channel;
  if(/^drliveradio[12]?\.akamaized\.net$/.test(url.hostname)){
   const match=url.pathname.match(/^\/hls\/live\/\d+(?:-b)?\/(p[a-z0-9]+)\/[^/]+\.m3u8$/);
   if(match)channel=channels[match[1]];
  }else if(['live-icy.dr.dk','live-icy.gss.dr.dk','live-icy.gslb01.dr.dk'].includes(url.hostname)){
   const match=url.pathname.match(/^\/(?:A\/)?A(\d{2})[HL](?:_master2)?\.mp3(?:\.m3u)?$/);
   if(match&&names[match[1]])channel=match[1];
  }
  return channel?{url:`https://live-icy.dr.dk/A/A${channel}H.mp3`,hls:0,codec:'MP3',bitrate:128,name:names[channel]}:null;
 }
 const api={preferred,catalog};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.RadioStreams=api;
})();
