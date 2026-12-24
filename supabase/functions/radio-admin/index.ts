import { createClient } from 'npm:@supabase/supabase-js@2.49.8';
const url=Deno.env.get('SUPABASE_URL')!;
const service=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 try{
  const authorization=req.headers.get('Authorization')||'';
  const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:identity,error:identityError}=await caller.auth.getUser();
  if(identityError||!identity.user)return reply({error:'Login required'},401);
  const {data:profile,error:sessionError}=await caller.rpc('radio_session',{claim:false});
  if(sessionError||profile?.role!=='admin')return reply({error:'Active administrator session required'},403);
  const b=await req.json();
  if(b.action==='list'){
   const {data,error}=await service.from('radio_profiles').select('id,email,display_name,role,active,last_login_at,login_count,device').order('email');
   if(error)throw error;return reply({users:data});
  }
  if(b.action==='create'){
   const email=String(b.email||'').trim().toLowerCase(),name=String(b.display_name||'').trim(),password=String(b.password||'');
   if(!name||!email.includes('@')||password.length<12)return reply({error:'Name, email and a password of at least 12 characters required'},400);
   const {data,error}=await service.auth.admin.createUser({email,password,email_confirm:true});if(error)throw error;
   const {error:pe}=await service.from('radio_profiles').insert({id:data.user.id,email,display_name:name});
   if(pe){await service.auth.admin.deleteUser(data.user.id);throw pe;}return reply({message:'User created'});
  }
  const {data:target,error:targetError}=await service.from('radio_profiles').select('id,email').eq('id',b.user_id).single();
  if(targetError||!target)return reply({error:'User not found'},404);
  const protectedOwner=target.email.toLowerCase()==='torben@meirum.eu';
  if((protectedOwner||target.id===profile.id)&&['delete','set_active','set_role','revoke'].includes(b.action))return reply({error:'Owner/current administrator is protected'},400);
  if(b.action==='set_active'){
   if(typeof b.active!=='boolean')return reply({error:'Invalid active value'},400);
   const {error}=await service.from('radio_profiles').update({active:b.active,active_session:null,invalidated_at:new Date().toISOString()}).eq('id',target.id);if(error)throw error;
  }else if(b.action==='set_role'){
   if(!['user','admin'].includes(b.role))return reply({error:'Invalid role'},400);
   const {error}=await service.from('radio_profiles').update({role:b.role,active_session:null,invalidated_at:new Date().toISOString()}).eq('id',target.id);if(error)throw error;
  }else if(b.action==='reset_password'){
   if(String(b.password||'').length<12)return reply({error:'Use at least 12 characters'},400);
   const {error}=await service.auth.admin.updateUserById(target.id,{password:b.password});if(error)throw error;
   const {error:pe}=await service.from('radio_profiles').update({active_session:null,invalidated_at:new Date().toISOString()}).eq('id',target.id);if(pe)throw pe;
  }else if(b.action==='revoke'){
   const {error}=await service.from('radio_profiles').update({active_session:null,invalidated_at:new Date().toISOString()}).eq('id',target.id);if(error)throw error;
  }else if(b.action==='delete'){
   const {error}=await service.auth.admin.deleteUser(target.id);if(error)throw error;
  }else return reply({error:'Unknown action'},400);
  return reply({message:'Saved'});
 }catch(error){return reply({error:error instanceof Error?error.message:'Request failed'},400);}
});
