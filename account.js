import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.8';
const URL='https://hiejxnffvbkrnexnipww.supabase.co';
const KEY='sb_publishable__YQ0oujCp1LZrxE7NrYRJw_bZJZ6l0p';
const client=createClient(URL,KEY,{auth:{storageKey:'meirum-radio-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let profile=null,loaded=false,busy=false;
const hasMinimumPasswordLength=password=>[...password].length>=6;
const root=document.createElement('section');root.id='account-shell';root.innerHTML=`<form class="account-card"><img src="./brand-mark.svg" alt=""><h1>MEIRUM WORLD RADIO</h1><p>Log ind på din radio</p><label for="radio-email">E-mail</label><input id="radio-email" type="email" autocomplete="username" required><label for="radio-password">Adgangskode</label><input id="radio-password" type="password" autocomplete="current-password" required minlength="6"><button type="submit">Log ind</button><button type="button" class="secondary" id="radio-owner">Første opsætning af administrator</button><p class="account-message" role="status"></p><small>Version 1.0 · Torben Meirum<br>Én aktiv enhed pr. bruger. Nyt login logger den tidligere enhed ud.</small></form>`;document.body.append(root);
const form=root.querySelector('form'),message=root.querySelector('[role=status]');
window.RadioAuth={allowed:false,storagePrefix:'meirum-radio-guest-',presence:async options=>{
 const {data,error}=await client.rpc('radio_presence');return new Response(JSON.stringify(data||{}),{status:error?403:200,headers:{'content-type':'application/json'}});
}};
function lock(text='Log ind for at fortsætte'){
 window.RadioAuth.allowed=false;document.body.classList.remove('radio-authenticated');
 document.querySelectorAll('audio,video').forEach(media=>{media.pause();media.removeAttribute('src');media.load()});message.textContent=text;
 document.querySelectorAll('.account-panel[open]').forEach(x=>x.close());
}
async function check(claim=false){
 const {data,error}=await client.rpc('radio_session',{claim,device_name:navigator.userAgent});
 if(error){lock('Adgangen er afsluttet. Log ind igen. En anden enhed kan have overtaget login.');throw error;}
 profile=data;window.RadioAuth.allowed=true;window.RadioAuth.storagePrefix='meirum-radio-'+profile.id+'-';
 document.body.classList.add('radio-authenticated');message.textContent='';
 if(!loaded){loaded=true;await startRadio();toolbar();}
 return data;
}
async function startRadio(){
 for(const name of ['i18n.js','station-streams.js','sync.js','app.js','christmas.js','update.js'])await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./'+name;s.onload=resolve;s.onerror=reject;document.body.append(s)});
}
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;message.textContent='Logger ind…';
 try{
  const {error}=await client.auth.signInWithPassword({email:form.querySelector('[type=email]').value.trim(),password:form.querySelector('[type=password]').value});if(error)throw error;
  if(loaded){location.reload();return;}await check(true);form.reset();
 }catch(error){message.textContent=error.message;}finally{busy=false;}
};
document.getElementById('radio-owner').onclick=async()=>{
 if(busy)return;const email=form.querySelector('[type=email]').value.trim().toLowerCase(),password=form.querySelector('[type=password]').value;
 if(email!=='torben@meirum.eu'||!hasMinimumPasswordLength(password)){message.textContent='Indtast torben@meirum.eu og vælg en adgangskode på mindst 6 tegn. Bekræft derefter din e-mail.';return;}
 busy=true;try{const {error}=await client.auth.signUp({email,password});if(error)throw error;message.textContent='Kontrollér din e-mail og bekræft kontoen. Gå derefter tilbage til radioen og log ind.';}catch(error){message.textContent=error.message;}finally{busy=false;}
};
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn()}catch(error){alert(error.message)}finally{b.disabled=false}};return b;}
async function action(body){const {data,error}=await client.functions.invoke('radio-admin',{body});if(error||data?.error)throw Error(data?.error||error.message);return data;}
function toolbar(){
 const bar=document.createElement('nav');bar.className='account-toolbar';bar.setAttribute('aria-label','Konto');
 const text=document.createElement('span');text.textContent=profile.display_name||profile.email;bar.append(text);
 if(profile.role==='admin')bar.append(button('Brugeradministration',openAdmin));
 bar.append(button('Skift adgangskode',async()=>{const password=prompt('Ny adgangskode (mindst 6 tegn)');if(password===null)return;if(!hasMinimumPasswordLength(password))throw Error('Adgangskoden skal være mindst 6 tegn');const {error}=await client.auth.updateUser({password});if(error)throw error;alert('Adgangskoden er ændret');}));
 bar.append(button('Log ud',async()=>{lock();await client.auth.signOut({scope:'local'});location.reload()}));document.querySelector('.radio-header').append(bar);
}
async function openAdmin(){
 let panel=document.getElementById('radio-admin');if(panel)panel.remove();panel=document.createElement('dialog');panel.id='radio-admin';panel.className='account-panel';
 const title=document.createElement('h2');title.textContent='Brugeradministration';panel.append(title,button('Luk',()=>panel.close()));
 const create=document.createElement('form');create.className='account-form';create.innerHTML='<h3>Opret bruger</h3><label>E-mail<input name="email" type="email" autocomplete="username" required></label><label>Adgangskode<input name="password" type="password" autocomplete="new-password" minlength="6" required></label><button>Opret bruger</button><p role="status"></p>';
 create.onsubmit=async e=>{e.preventDefault();const submit=create.querySelector('button');submit.disabled=true;try{await action({action:'create',...Object.fromEntries(new FormData(create))});await openAdmin();}catch(error){create.querySelector('[role=status]').textContent=error.message;}finally{submit.disabled=false;}};panel.append(create);document.body.append(panel);panel.showModal();
 const {users}=await action({action:'list'});
 for(const u of users){
  const row=document.createElement('section');row.className='account-user';const name=document.createElement('strong');name.textContent=u.display_name||u.email;
  const details=document.createElement('small');details.textContent=`${u.email} · ${u.role==='admin'?'Administrator':'Bruger'} · ${u.active?'Aktiv':'Deaktiveret'}\nSeneste login: ${u.last_login_at?new Date(u.last_login_at).toLocaleString('da-DK'):'Aldrig'} · Antal login: ${u.login_count}\n${u.device||''}`;row.append(name,details);
  const actions=document.createElement('div');actions.className='account-actions';const protectedUser=u.email==='torben@meirum.eu'||u.id===profile.id;
  const run=async body=>{await action({user_id:u.id,...body});await openAdmin()};
  if(!protectedUser){actions.append(button(u.active?'Deaktivér':'Aktivér',()=>run({action:'set_active',active:!u.active})),button(u.role==='admin'?'Gør til bruger':'Gør til administrator',()=>run({action:'set_role',role:u.role==='admin'?'user':'admin'})),button('Log bruger ud',()=>run({action:'revoke'})));}
  actions.append(button('Nulstil adgangskode',async()=>{const password=prompt('Ny adgangskode (mindst 6 tegn)');if(password===null)return;if(!hasMinimumPasswordLength(password))throw Error('Adgangskoden skal være mindst 6 tegn');await run({action:'reset_password',password});}));
  if(!protectedUser){const del=button('Slet bruger',async()=>{if(confirm('Slet '+u.email+' permanent?'))await run({action:'delete'});});del.className='danger';actions.append(del);}else{const note=document.createElement('small');note.textContent='Administratorkontoen er beskyttet mod sletning og deaktivering.';row.append(note);}
  row.append(actions);panel.append(row);
 }
}
setInterval(()=>{if(window.RadioAuth.allowed)void check().catch(()=>{});},10000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&loaded){window.RadioAuth.allowed=false;void check().catch(()=>{});}});
window.addEventListener('offline',()=>lock('Internetforbindelse kræves for at kontrollere login.'));
window.addEventListener('online',()=>{if(loaded)void check().catch(()=>{});});
client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')lock('Du er logget ud.');});
const {data:{session}}=await client.auth.getSession();if(session){try{await check(true)}catch{}}else lock();
