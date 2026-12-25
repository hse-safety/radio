import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.8';
const URL='https://hiejxnffvbkrnexnipww.supabase.co';
const KEY='sb_publishable__YQ0oujCp1LZrxE7NrYRJw_bZJZ6l0p';
const client=createClient(URL,KEY,{auth:{storageKey:'meirum-radio-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let profile=null,loaded=false,busy=false,recoveryMode=false;
const PRODUCTION_URL='https://hse-safety.github.io/radio/';
const hasMinimumPasswordLength=password=>[...password].length>=6;
const root=document.createElement('section');root.id='account-shell';root.innerHTML=`
 <details class="language-menu account-language">
  <summary class="icon-button" aria-label="Vælg sprog" title="Vælg sprog"><svg aria-hidden="true"><use href="#i-globe"></use></svg></summary>
  <div class="language-bar" role="group" aria-label="Sprog">
   <button type="button" data-lang="en" aria-label="English" title="English"><span class="flag" aria-hidden="true">🇬🇧</span><span>English</span></button>
   <button type="button" data-lang="da" aria-label="Dansk" title="Dansk"><span class="flag" aria-hidden="true">🇩🇰</span><span>Dansk</span></button>
   <button type="button" data-lang="es" aria-label="Español" title="Español"><span class="flag" aria-hidden="true">🇪🇸</span><span>Español</span></button>
  </div>
 </details>
 <form class="account-card" novalidate>
  <img src="./brand-mark.svg" alt=""><h1>MEIRUM WORLD RADIO</h1><p>Log ind på din radio</p>
  <label for="radio-email">E-mail</label><input id="radio-email" type="email" autocomplete="username" required>
  <label for="radio-password">Adgangskode</label><input id="radio-password" type="password" autocomplete="current-password" minlength="6" required>
  <small class="account-help">Adgangskoden skal være mindst 6 tegn.</small>
  <button type="submit">Log ind</button>
  <button type="button" class="secondary" id="radio-forgot">Glemt adgangskode?</button>
  <button type="button" class="secondary" id="radio-owner">Første opsætning af administrator</button>
  <button type="button" class="secondary" id="radio-resend" hidden>Gensend bekræftelsesmail</button>
  <p class="account-message" role="status" aria-live="polite"></p>
  <small class="account-error-code" hidden><span>Teknisk reference:</span> <code></code></small>
  <small>Version 1.0 · Torben Meirum<br>Én aktiv enhed pr. bruger. Nyt login logger den tidligere enhed ud.</small>
 </form>`;document.body.append(root);
const form=root.querySelector('form'),message=root.querySelector('[role=status]');
const emailInput=form.querySelector('[type=email]'),passwordInput=form.querySelector('[type=password]'),emailLabel=form.querySelector('label[for=radio-email]'),passwordLabel=form.querySelector('label[for=radio-password]'),loginButton=form.querySelector('[type=submit]'),forgotButton=root.querySelector('#radio-forgot'),ownerButton=root.querySelector('#radio-owner'),resendButton=root.querySelector('#radio-resend'),errorCode=root.querySelector('.account-error-code'),errorCodeText=errorCode.querySelector('code');
const t=text=>window.AtlasI18n?.text(text)||text;
function validEmail(input){input.value=input.value.trim();return input.value.length>0&&input.validity.valid}
function showMessage(text,error=null){
 message.textContent=text;
 const reference=error?.code||error?.status;
 errorCode.hidden=!reference;
 errorCodeText.textContent=reference?String(reference):'';
}
function showInlineMessage(element,text,error=null){
 element.textContent=text;
 const diagnostic=element.parentElement.querySelector('.account-error-code');
 if(!diagnostic)return;
 const reference=error?.code||error?.status;
 diagnostic.hidden=!reference;
 diagnostic.querySelector('code').textContent=reference?String(reference):'';
}
function showResend(){resendButton.hidden=false}
function showPasswordRecovery(){
 recoveryMode=true;emailInput.hidden=true;emailLabel.hidden=true;forgotButton.hidden=true;ownerButton.hidden=true;resendButton.hidden=true;
 passwordLabel.textContent='Ny adgangskode';passwordInput.autocomplete='new-password';passwordInput.value='';
 loginButton.textContent='Gem ny adgangskode';
 showMessage('Indtast en ny adgangskode på mindst 6 tegn.');
}
function emailRedirectUrl(){return PRODUCTION_URL}
function authMessage(error,context='general'){
 const code=String(error?.code||'').toLowerCase(),text=String(error?.message||'').toLowerCase();
 if(error?.userCreated)return 'Kontoen blev oprettet, men bekræftelsesmailen kunne ikke sendes. Kontrollér SMTP-indstillingerne; brugeren kan prøve at gensende mailen.';
 if(code==='email_not_confirmed'||text.includes('email not confirmed'))return 'E-mailen er ikke bekræftet. Brug knappen Gensend bekræftelsesmail.';
 if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit'||code.includes('rate_limit')||text.includes('rate limit'))return 'Mailgrænsen er nået. Vent lidt, og prøv igen.';
 if(text.includes('redirect')||text.includes('redirect_to'))return 'Supabase afviste redirect-adressen. Administrator skal kontrollere Auth → URL Configuration.';
 if(text.includes('email address not authorized')||text.includes('confirmation email')||text.includes('error sending email')||text.includes('smtp'))return 'Supabase kunne ikke sende bekræftelsesmailen. Kontrollér SMTP-indstillingerne, og prøv igen.';
 if(code==='weak_password'||text.includes('password should be at least')||text.includes('password is too short')||text.includes('at least 6 characters')||text.includes('mindst 6 tegn'))return 'Adgangskoden skal være mindst 6 tegn.';
 if(code==='email_address_invalid'||text.includes('invalid email'))return 'Ugyldig e-mailadresse.';
 if(code==='user_already_exists'||text.includes('already registered')||text.includes('already exists'))return 'Der findes måske allerede en konto med den e-mail. Prøv at logge ind eller gensend bekræftelsesmailen.';
 if(text.includes('already confirmed'))return 'E-mailen er allerede bekræftet. Prøv at logge ind.';
 if(context==='login'&&(code==='invalid_credentials'||text.includes('invalid login credentials')))return 'E-mail eller adgangskode er forkert.';
 if(error instanceof TypeError||text.includes('failed to fetch')||text.includes('network'))return 'Netværksfejl. Kontrollér internetforbindelsen, og prøv igen.';
 return context==='signup'?'Der opstod en fejl under oprettelsen. Kontrollér e-mailen, adgangskoden og Supabase-mailopsætningen.':'Handlingen kunne ikke gennemføres. Prøv igen senere.';
}
function displayError(error,context='general'){showMessage(authMessage(error,context),error)}
for(const languageButton of root.querySelectorAll('[data-lang]'))languageButton.addEventListener('click',()=>{window.AtlasI18n?.setLanguage(languageButton.dataset.lang);languageButton.closest('details')?.removeAttribute('open')});
window.RadioAuth={allowed:false,storagePrefix:'meirum-radio-guest-',presence:async options=>{
 const {data,error}=await client.rpc('radio_presence');return new Response(JSON.stringify(data||{}),{status:error?403:200,headers:{'content-type':'application/json'}});
}};
function lock(text='Log ind for at fortsætte'){
 window.RadioAuth.allowed=false;document.body.classList.remove('radio-authenticated');
 document.querySelectorAll('audio,video').forEach(media=>{media.pause();media.removeAttribute('src');media.load()});showMessage(text);
 document.querySelectorAll('.account-panel[open]').forEach(x=>x.close());
}
async function check(claim=false){
 const {data,error}=await client.rpc('radio_session',{claim,device_name:navigator.userAgent});
 if(error){lock('Adgangen er afsluttet. Log ind igen. En anden enhed kan have overtaget login.');throw error;}
 profile=data;window.RadioAuth.allowed=true;window.RadioAuth.storagePrefix='meirum-radio-'+profile.id+'-';
 document.body.classList.add('radio-authenticated');showMessage('');
 if(!loaded){loaded=true;await startRadio();toolbar();}
 return data;
}
async function startRadio(){
 for(const name of ['station-streams.js','sync.js','app.js','christmas.js','update.js'])await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./'+name;s.onload=resolve;s.onerror=reject;document.body.append(s)});
}
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 if(!hasMinimumPasswordLength(passwordInput.value)){showMessage('Adgangskoden skal være mindst 6 tegn.');passwordInput.focus();return;}
 if(recoveryMode){
  busy=true;showMessage('Gemmer ny adgangskode…');
  try{const {error}=await client.auth.updateUser({password:passwordInput.value});if(error)throw error;await check(true);form.reset();}
  catch(error){displayError(error,'recovery');}finally{busy=false;}
  return;
 }
 if(!validEmail(emailInput)){showMessage('Ugyldig e-mailadresse.');emailInput.focus();return;}
 busy=true;showMessage('Logger ind…');
 try{
  const {error}=await client.auth.signInWithPassword({email:emailInput.value.trim(),password:passwordInput.value});if(error)throw error;
  if(loaded){location.reload();return;}await check(true);form.reset();
 }catch(error){if(String(error?.code||'').toLowerCase()==='email_not_confirmed'||String(error?.message||'').toLowerCase().includes('email not confirmed'))showResend();displayError(error,'login');}finally{busy=false;}
};
forgotButton.onclick=async()=>{
 if(busy)return;
 if(!validEmail(emailInput)){showMessage('Indtast din e-mailadresse for at modtage et nulstillingslink.');emailInput.focus();return;}
 busy=true;forgotButton.disabled=true;showMessage('Sender nulstillingslink…');
 try{
  const {error}=await client.auth.resetPasswordForEmail(emailInput.value,{redirectTo:PRODUCTION_URL});if(error)throw error;
  showMessage('Hvis der findes en konto med adressen, er et nulstillingslink sendt. Kontrollér indbakke og spam.');
 }catch(error){displayError(error,'recovery');}finally{busy=false;forgotButton.disabled=false;}
};
document.getElementById('radio-owner').onclick=async()=>{
 if(busy)return;const email=emailInput.value.trim().toLowerCase(),password=passwordInput.value;
 if(!validEmail(emailInput)){showMessage('Ugyldig e-mailadresse.');emailInput.focus();return;}
 if(email!=='torben@meirum.eu'){showMessage('Indtast torben@meirum.eu og vælg en adgangskode på mindst 6 tegn. Bekræft derefter din e-mail.');return;}
 if(!hasMinimumPasswordLength(password)){showMessage('Adgangskoden skal være mindst 6 tegn.');return;}
 busy=true;showMessage('Opretter konto…');
 try{
  const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:emailRedirectUrl()}});if(error)throw error;
  showResend();passwordInput.value='';
  if(data.session){const {error:signOutError}=await client.auth.signOut({scope:'local'});if(signOutError)throw signOutError;showMessage('E-mailbekræftelse er slået fra. Administrator skal aktivere bekræftelse i Supabase Auth.');return;}
  if(data.user?.identities?.length===0){showMessage('Der findes måske allerede en konto med den e-mail. Prøv at logge ind eller gensend bekræftelsesmailen.');return;}
  if(!data.user){showMessage('Handlingen kunne ikke gennemføres. Prøv igen senere.');return;}
  showMessage('Hvis kontoen er ny, er oprettelsen modtaget, og Supabase har forsøgt at sende en bekræftelsesmail. Kontrollér indbakke og spam.');
 }catch(error){showResend();displayError(error,'signup');}finally{busy=false;}
};
resendButton.onclick=async()=>{
 if(busy)return;
 if(!validEmail(emailInput)){showMessage('Indtast e-mailadressen for at gensende bekræftelsesmailen.');emailInput.focus();return;}
 const email=emailInput.value;
 busy=true;resendButton.disabled=true;showMessage('Sender bekræftelsesmail…');
 try{
  const {error}=await client.auth.resend({type:'signup',email,options:{emailRedirectTo:emailRedirectUrl()}});if(error)throw error;
  showResend();showMessage('Hvis kontoen mangler bekræftelse, er anmodningen om en ny mail modtaget. Kontrollér indbakke og spam.');
 }catch(error){showResend();displayError(error,'resend');}finally{busy=false;resendButton.disabled=false;}
};
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn()}catch(error){const reference=error?.code||error?.status;alert(t(authMessage(error,'admin'))+(reference?'\n'+t('Teknisk reference:')+' '+reference:''))}finally{b.disabled=false}};return b;}
async function action(body){
 const {data,error}=await client.functions.invoke('radio-admin',{body});
 if(error){
  let details={};
  if(error.context instanceof Response){try{details=await error.context.clone().json()}catch{}}
  throw Object.assign(new Error(details.error||error.message),{code:details.code,status:details.status||error.context?.status,userCreated:details.account_created===true});
 }
 if(data?.error)throw Object.assign(new Error(data.error),{code:data.code,status:data.status,userCreated:data.account_created===true});
 return data;
}
function toolbar(){
 const bar=document.createElement('nav');bar.className='account-toolbar';bar.setAttribute('aria-label','Konto');
 const text=document.createElement('span');text.textContent=profile.display_name||profile.email;bar.append(text);
 if(profile.role==='admin')bar.append(button('Brugeradministration',openAdmin));
 bar.append(button('Skift adgangskode',async()=>{const password=prompt(t('Ny adgangskode (mindst 6 tegn)'));if(password===null)return;if(!hasMinimumPasswordLength(password))throw Error('Brug mindst 6 tegn.');const {error}=await client.auth.updateUser({password});if(error)throw error;alert(t('Adgangskoden er ændret.'));}));
 bar.append(button('Log ud',async()=>{lock('Du er logget ud.');await client.auth.signOut({scope:'local'});location.reload()}));document.querySelector('.radio-header').append(bar);
}
async function openAdmin(){
 let panel=document.getElementById('radio-admin');if(panel)panel.remove();panel=document.createElement('dialog');panel.id='radio-admin';panel.className='account-panel';
 const title=document.createElement('h2');title.textContent='Brugeradministration';panel.append(title,button('Luk',()=>panel.close()));
 const create=document.createElement('form');create.className='account-form';create.noValidate=true;create.innerHTML='<h3>Opret bruger</h3><label>E-mail<input name="email" type="email" autocomplete="username" required></label><label>Adgangskode<input name="password" type="password" autocomplete="new-password" minlength="6" required></label><small>Adgangskoden skal være mindst 6 tegn.</small><button>Opret bruger</button><p role="status"></p><small class="account-error-code" hidden><span>Teknisk reference:</span> <code></code></small>';
 create.onsubmit=async e=>{
  e.preventDefault();const submit=create.querySelector('button'),status=create.querySelector('[role=status]'),createEmail=create.querySelector('[type=email]'),createPassword=create.querySelector('[type=password]');
  if(!validEmail(createEmail)){showInlineMessage(status,'Ugyldig e-mailadresse.');createEmail.focus();return;}
  if(!hasMinimumPasswordLength(createPassword.value)){showInlineMessage(status,'Adgangskoden skal være mindst 6 tegn.');createPassword.focus();return;}
  submit.disabled=true;let accountCreated=false;
  try{
   await action({action:'create',...Object.fromEntries(new FormData(create))});accountCreated=true;await openAdmin();
   const newStatus=document.querySelector('#radio-admin .account-form [role=status]');if(newStatus)showInlineMessage(newStatus,'Bruger oprettet. Supabase har accepteret anmodningen om bekræftelsesmail. Kontrollér indbakke og spam.');
  }catch(error){
   const currentStatus=document.querySelector('#radio-admin .account-form [role=status]')||status;
   showInlineMessage(currentStatus,error.userCreated?'Kontoen blev oprettet, men bekræftelsesmailen kunne ikke sendes. Kontrollér SMTP-indstillingerne; brugeren kan prøve at gensende mailen.':accountCreated?'Brugeren blev oprettet, men listen kunne ikke opdateres. Åbn brugeradministrationen igen.':authMessage(error,'signup'),error);
  }
  finally{submit.disabled=false;}
 };panel.append(create);document.body.append(panel);panel.showModal();
 const {users}=await action({action:'list'});
 for(const u of users){
  const row=document.createElement('section');row.className='account-user';const name=document.createElement('strong');name.textContent=u.display_name||u.email;
  const details=document.createElement('small'),role=document.createElement('span'),active=document.createElement('span'),lastLogin=document.createElement('span'),loginCount=document.createElement('span');
  const dateLocale={da:'da-DK',en:'en-GB',es:'es-ES'}[window.AtlasI18n?.language||'en'];
  role.textContent=u.role==='admin'?'Administrator':'Bruger';active.textContent=u.active?'Aktiv':'Deaktiveret';lastLogin.textContent=u.last_login_at?new Date(u.last_login_at).toLocaleString(dateLocale):'Aldrig';loginCount.textContent=String(u.login_count);
  details.append(document.createTextNode(u.email+' · '),role,document.createTextNode(' · '),active,document.createElement('br'),document.createTextNode('Seneste login: '),lastLogin,document.createTextNode(' · Antal login: '),loginCount,document.createElement('br'),document.createTextNode(u.device||''));row.append(name,details);
  const actions=document.createElement('div');actions.className='account-actions';const protectedUser=u.email==='torben@meirum.eu'||u.id===profile.id;
  const run=async body=>{await action({user_id:u.id,...body});await openAdmin()};
  if(!protectedUser){actions.append(button(u.active?'Deaktivér':'Aktivér',()=>run({action:'set_active',active:!u.active})),button(u.role==='admin'?'Gør til bruger':'Gør til administrator',()=>run({action:'set_role',role:u.role==='admin'?'user':'admin'})),button('Log bruger ud',()=>run({action:'revoke'})));}
  actions.append(button('Nulstil adgangskode',async()=>{const password=prompt(t('Ny adgangskode (mindst 6 tegn)'));if(password===null)return;if(!hasMinimumPasswordLength(password))throw Error('Brug mindst 6 tegn.');await run({action:'reset_password',password});}));
  if(!protectedUser){const del=button('Slet bruger',async()=>{if(confirm(t('Slet')+' '+u.email+' '+t('permanent?')))await run({action:'delete'});});del.className='danger';actions.append(del);}else{const note=document.createElement('small');note.textContent='Administratorkontoen er beskyttet mod sletning og deaktivering.';row.append(note);}
  row.append(actions);panel.append(row);
 }
}
setInterval(()=>{if(window.RadioAuth.allowed)void check().catch(()=>{});},10000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&loaded){window.RadioAuth.allowed=false;void check().catch(()=>{});}});
window.addEventListener('offline',()=>lock('Internetforbindelse kræves for at kontrollere login.'));
window.addEventListener('online',()=>{if(loaded)void check().catch(()=>{});});
client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')lock('Du er logget ud.');if(event==='PASSWORD_RECOVERY')showPasswordRecovery();});
const {data:{session}}=await client.auth.getSession();if(!recoveryMode){if(session){try{await check(true)}catch{}}else lock();}
