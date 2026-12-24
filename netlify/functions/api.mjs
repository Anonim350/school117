import {getStore} from '@netlify/blobs';
import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
const db=()=>getStore('school117-content'),media=()=>getStore('school117-media');
const json=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-headers':'content-type, authorization','access-control-allow-methods':'GET, POST, OPTIONS'}});
const read=async(k,f)=>await (await db().get(k,{type:'json'}))??f;
const secret=()=>process.env.ADMIN_SESSION_SECRET||'';
const sign=x=>createHmac('sha256',secret()).update(x).digest('hex');
const auth=req=>{if(!secret())return false;let [b,s]=(req.headers.get('authorization')||'').replace(/^Bearer\\s+/i,'').split('.');if(!b||!s)return false;let v;try{v=Buffer.from(b,'base64url').toString()}catch{return false}let e=sign(v);if(s.length!==e.length||!timingSafeEqual(Buffer.from(s),Buffer.from(e)))return false;let [role,exp]=v.split(':');return role==='admin'&&Number(exp)>Date.now()};
const clean=(v,n=4000)=>String(v??'').trim().slice(0,n);
export default async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204});
 const a=new URL(req.url).searchParams.get('action')||'content';
 try{
 if(a==='login'&&req.method==='POST'){let {password}=await req.json(),p=Buffer.from(String(password||'')),q=Buffer.from(process.env.SCHOOL_ADMIN_PASSWORD||'');if(!q.length||!secret())return json({error:'Админ-доступ не настроен в Netlify.'},503);if(p.length!==q.length||!timingSafeEqual(p,q))return json({error:'Неверный пароль.'},401);let body='admin:'+ (Date.now()+28800000);return json({token:Buffer.from(body).toString('base64url')+'.'+sign(body)})}
 if(a==='content'&&req.method==='GET'){let posts=await read('posts',[]),teachers=await read('teachers',[]),today=new Date().toISOString().slice(0,10);return json({posts:posts.filter(p=>p.status==='published'&&(!p.expiryDate||p.expiryDate>=today)),archive:posts.filter(p=>p.status==='published'&&p.expiryDate&&p.expiryDate<today),teachers})}
 if(!auth(req))return json({error:'Требуется вход администратора.'},401);
 if(a==='admin-data')return json({posts:await read('posts',[]),teachers:await read('teachers',[])});
 if(a==='save-post'){let p=await req.json(),arr=await read('posts',[]),item={...p,id:clean(p.id,80)||randomBytes(8).toString('hex'),title:clean(p.title,180),lead:clean(p.lead,500),body:clean(p.body,12000),category:['news','event','announcement'].includes(p.category)?p.category:'news',status:p.status==='draft'?'draft':'published',expiryDate:clean(p.expiryDate,10),images:Array.isArray(p.images)?p.images.filter(x=>typeof x==='string'&&x.startsWith('/media/')).slice(0,5):[],updatedAt:new Date().toISOString()};if(!item.title||!item.body)return json({error:'Заполните заголовок и текст.'},400);let i=arr.findIndex(x=>x.id===item.id);if(i<0)arr.unshift(item);else arr[i]=item;await db().setJSON('posts',arr);return json({ok:true})}
 if(a==='delete-post'){let {id}=await req.json();await db().setJSON('posts',(await read('posts',[])).filter(p=>p.id!==id));return json({ok:true})}
 if(a==='save-teacher'){let t=await req.json(),arr=await read('teachers',[]),item={...t,id:clean(t.id,80)||randomBytes(8).toString('hex'),name:clean(t.name,140),role:clean(t.role,140),bio:clean(t.bio,3000),experience:clean(t.experience,100),education:clean(t.education,500),photo:clean(t.photo,300)};if(!item.name)return json({error:'Укажите имя педагога.'},400);let i=arr.findIndex(x=>x.id===item.id);if(i<0)arr.push(item);else arr[i]=item;await db().setJSON('teachers',arr);return json({ok:true})}
 if(a==='delete-teacher'){let {id}=await req.json();await db().setJSON('teachers',(await read('teachers',[])).filter(t=>t.id!==id));return json({ok:true})}
 if(a==='upload'){let {name,data}=await req.json();let m=typeof data==='string'&&data.match(/^data:(image\\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);if(!m)return json({error:'Загрузите изображение JPG, PNG, WEBP или GIF.'},400);if(data.length>5000000)return json({error:'Файл слишком большой.'},413);let key=Date.now()+'-'+randomBytes(5).toString('hex');await media().set(key,Buffer.from(m[2],'base64'),{metadata:{contentType:m[1],name:clean(name,120)}});return json({url:'/media/'+key})}
 return json({error:'Неизвестное действие.'},404)
 }catch(e){return json({error:'Внутренняя ошибка сервера.'},500)}
};
