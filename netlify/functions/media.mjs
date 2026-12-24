import { getStore } from '@netlify/blobs';
export default async req => {
 const key=new URL(req.url).searchParams.get('key');
 if(!key||key.includes('..')||key.includes('/'))return new Response('Not found',{status:404});
 const item=await getStore('school117-media').getWithMetadata(key);
 if(!item)return new Response('Not found',{status:404});
 return new Response(item.data,{headers:{'content-type':item.metadata?.contentType||'application/octet-stream','cache-control':'public,max-age=31536000,immutable','x-content-type-options':'nosniff'}});
};
