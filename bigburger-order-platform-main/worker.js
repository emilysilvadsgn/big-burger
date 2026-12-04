const cors={"content-type":"application/json; charset=utf-8","access-control-allow-origin":"","access-control-allow-methods":"GET,POST,PUT,DELETE,OPTIONS","access-control-allow-headers":"Content-Type","access-control-allow-credentials":"true","vary":"Origin"};
const json=(data,status=200,origin="")=>new Response(JSON.stringify(data),{status,headers:{...cors,"access-control-allow-origin":origin,"cache-control":"no-store"}});
const enc=new TextEncoder(),dec=new TextDecoder(),SESSION_MS=8*60*60*1000,LOGIN_WINDOW_MS=15*60*1000,LOGIN_LIMIT=5;
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const fromB64url=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((s.length+3)%4)),c=>c.charCodeAt(0));
async function digest(value){return b64url(await crypto.subtle.digest("SHA-256",typeof value==="string"?enc.encode(value):value))}
function constantTimeEqual(a,b){const x=enc.encode(String(a)),y=enc.encode(String(b));let diff=x.length^y.length;for(let i=0;i<Math.max(x.length,y.length);i++)diff|=(x[i]||0)^(y[i]||0);return diff===0}
async function verifyPassword(password,stored){
 const [salt,iterationsText,expected]=String(stored||"").split(":");const iterations=Number(iterationsText);
 if(!salt||!expected||!Number.isInteger(iterations)||iterations<100000||iterations>1000000)return false;
 try{const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations,hash:"SHA-256"},material,256);return constantTimeEqual(b64url(bits),expected)}catch{return false}
}
function randomToken(){const bytes=crypto.getRandomValues(new Uint8Array(32));return b64url(bytes)}
function getCookie(request){return(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("bb_admin="))?.slice(9)||""}
function cookie(value,maxAge){return`bb_admin=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}`}
const safeName=s=>String(s||"").trim().slice(0,120);
function normalizeGroups(groups){
 if(!Array.isArray(groups)||groups.length>30)throw new Error("Grupos de opções inválidos.");
 return groups.map(g=>{if(!g||typeof g!=="object")throw new Error("Revise os grupos de opções.");const name=safeName(g.name),type=g.type==="radio"?"single":"multiple",items=Array.isArray(g.items)?g.items:[];if(!name||items.length>50||(g.required&&!items.length))throw new Error("Revise os grupos e opções obrigatórias.");return{name,type,required:!!g.required,min_select:g.required?1:0,max_select:type==="single"?1:null,items:items.map(i=>{if(!i||typeof i!=="object")throw new Error("Revise os ingredientes e adicionais.");const itemName=safeName(i.name??i[0]),price=Math.round(Number(i.price??i[1]??0)*100);if(!itemName||!Number.isFinite(price)||price<0)throw new Error("Nome e preço de cada opção devem ser válidos.");return{name:itemName,price}})}})
}
async function writeGroups(db,productId,groups){
 await db.prepare("DELETE FROM product_option_groups WHERE product_id=?").bind(productId).run();
 for(const group of groups){const result=await db.prepare("INSERT INTO product_option_groups(product_id,name,selection_type,required,min_select,max_select) VALUES(?,?,?,?,?,?)").bind(productId,group.name,group.type,group.required?1:0,group.min_select,group.max_select).run();const groupId=result.meta.last_row_id;for(const item of group.items)await db.prepare("INSERT INTO product_options(group_id,name,price_delta_cents,available) VALUES(?,?,?,1)").bind(groupId,item.name,item.price).run()}
}
async function readGroups(db,productId){const {results:groups}=await db.prepare("SELECT id,name,selection_type,required FROM product_option_groups WHERE product_id=? ORDER BY id").bind(productId).all();const out=[];for(const g of groups||[]){const {results:items}=await db.prepare("SELECT name,price_delta_cents FROM product_options WHERE group_id=? AND available=1 ORDER BY id").bind(g.id).all();out.push({name:g.name,required:!!g.required,type:g.selection_type==="single"?"radio":"check",items:(items||[]).map(i=>[i.name,(i.price_delta_cents/100).toString()])})}return out}
async function sessionEmail(request,env){const token=getCookie(request);if(!token)return null;const row=await env.DB.prepare("SELECT email,expires_at FROM admin_sessions WHERE token_hash=?").bind(await digest(token)).first();if(!row||row.expires_at<=Date.now()){if(row)await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await digest(token)).run();return null}return row.email===env.ADMIN_EMAIL?row.email:null}
async function requireAdmin(request,env,origin){return await sessionEmail(request,env)?null:json({error:"Não autorizado."},401,origin)}
function read32(b,i){return(b[i]*0x1000000)+(b[i+1]<<16)+(b[i+2]<<8)+b[i+3]}
function validImage(bytes,type){
 const b=bytes,ascii=(start,end)=>String.fromCharCode(...b.slice(start,end));
 if(type==="image/png"){
  if(b.length<45||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return false;let pos=8,ihdr=false,idat=false,iend=false;
  while(pos+12<=b.length){const len=read32(b,pos),tag=ascii(pos+4,pos+8),end=pos+12+len;if(end>b.length)return false;if(!ihdr){if(tag!=="IHDR"||len!==13||read32(b,pos+8)<=0||read32(b,pos+12)<=0)return false;ihdr=true}else if(tag==="IDAT"&&len>0)idat=true;else if(tag==="IEND"){if(len!==0||end!==b.length)return false;iend=true;break}pos=end}
  return ihdr&&idat&&iend;
 }
 if(type==="image/jpeg"){
  if(b.length<20||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)return false;let pos=2,hasFrame=false,hasScan=false;
  while(pos<b.length-2){if(b[pos++]!==255)return false;while(pos<b.length&&b[pos]===255)pos++;const marker=b[pos++];if(marker===217)break;if(marker===218){hasScan=true;break}if(marker===1||(marker>=208&&marker<=215))continue;if(pos+2>b.length)return false;const len=(b[pos]<<8)|b[pos+1];if(len<2||pos+len>b.length)return false;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(len<8||((b[pos+3]<<8)|b[pos+4])===0||((b[pos+5]<<8)|b[pos+6])===0)return false;hasFrame=true}pos+=len}
  return hasFrame&&hasScan;
 }
 if(type==="image/webp"){
  if(b.length<20||ascii(0,4)!=="RIFF"||ascii(8,12)!=="WEBP"||read32(b,4)!==b.length-8)return false;const kind=ascii(12,16),size=read32(b,16);return["VP8 ","VP8L","VP8X"].includes(kind)&&size>0&&20+size<=b.length;
 }
 if(type==="image/avif"){
  if(b.length<24)return false;let pos=0,hasFtyp=false,hasMeta=false;
  while(pos+8<=b.length){let size=read32(b,pos);const type=ascii(pos+4,pos+8);if(size===1){if(pos+16>b.length)return false;size=read32(b,pos+8)*0x100000000+read32(b,pos+12);if(size<16)return false}else if(size===0)size=b.length-pos;else if(size<8)return false;if(pos+size>b.length)return false;if(type==="ftyp"){if(size<16||!(["avif","avis"].includes(ascii(pos+8,pos+12))||["avif","avis"].includes(ascii(pos+16,pos+20))))return false;hasFtyp=true}else if(type==="meta"&&size>12)hasMeta=true;pos+=size}
  return pos===b.length&&hasFtyp&&hasMeta;
 }
 return false;
}
async function removeImageIfUnused(env,key){if(!key||!key.startsWith("products/"))return;const ref=await env.DB.prepare("SELECT id FROM products WHERE image_key=? LIMIT 1").bind(key).first();if(!ref)await env.PRODUCT_IMAGES.delete(key)}
export default{async fetch(request,env){
 const url=new URL(request.url),origin=request.headers.get("Origin")||url.origin,allowed=env.APP_ORIGIN||url.origin;
 if(origin!==allowed)return json({error:"Origem não autorizada."},403,allowed);
 if(request.method==="OPTIONS")return new Response(null,{headers:{...cors,"access-control-allow-origin":allowed}});
 try{
  if(url.pathname==="/api/health")return json({ok:true,store:env.STORE_SLUG||"unconfigured"},200,allowed);
  if(url.pathname==="/api/menu"&&request.method==="GET"){
   const {results}=await env.DB.prepare("SELECT p.id,p.name,p.description,p.image_key,p.price_cents,p.available,p.featured,c.name AS category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.available=1 ORDER BY p.sort_order,p.id").all();
   const products=[];for(const p of results||[])products.push({...p,price:p.price_cents/100,image_url:p.image_key?`/api/images/${encodeURIComponent(p.image_key)}`:null,options:await readGroups(env.DB,p.id)});
   return json({products},200,allowed);
  }
  if(url.pathname.startsWith("/api/images/")&&request.method==="GET"){
   const key=decodeURIComponent(url.pathname.slice("/api/images/".length));if(!key.startsWith("products/"))return new Response("Not found",{status:404});const obj=await env.PRODUCT_IMAGES.get(key);if(!obj)return new Response("Not found",{status:404});return new Response(obj.body,{headers:{"content-type":obj.httpMetadata?.contentType||"application/octet-stream","x-content-type-options":"nosniff","cache-control":"public, max-age=86400"}});
  }
  if(url.pathname==="/api/admin/login"&&request.method==="POST"){
   if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD_HASH)return json({error:"Autenticação ainda não configurada no servidor."},503,allowed);
   const ip=request.headers.get("CF-Connecting-IP")||"unknown",ipHash=await digest(ip),now=Date.now();let attempt=await env.DB.prepare("SELECT attempts,window_started,locked_until FROM admin_login_attempts WHERE ip_hash=?").bind(ipHash).first();
   if(attempt?.locked_until>now)return json({error:"Muitas tentativas. Aguarde 15 minutos e tente novamente."},429,allowed);
   if(attempt&&now-attempt.window_started>=LOGIN_WINDOW_MS){await env.DB.prepare("DELETE FROM admin_login_attempts WHERE ip_hash=?").bind(ipHash).run();attempt=null}
   let body={};try{body=await request.json()}catch{return json({error:"Solicitação inválida."},400,allowed)}
   const ok=String(body.email||"").trim().toLowerCase()===env.ADMIN_EMAIL.toLowerCase()&&await verifyPassword(String(body.password||""),env.ADMIN_PASSWORD_HASH);
   if(!ok){const count=(attempt?.attempts||0)+1,locked=count>=LOGIN_LIMIT?now+LOGIN_WINDOW_MS:0;await env.DB.prepare("INSERT INTO admin_login_attempts(ip_hash,attempts,window_started,locked_until) VALUES(?,?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,window_started=CASE WHEN admin_login_attempts.window_started<=? THEN excluded.window_started ELSE admin_login_attempts.window_started END,locked_until=MAX(admin_login_attempts.locked_until,excluded.locked_until)").bind(ipHash,count,attempt?.window_started||now,locked,now-LOGIN_WINDOW_MS).run();return json({error:locked?"Muitas tentativas. Aguarde 15 minutos e tente novamente.":"E-mail ou senha inválidos."},locked?429:401,allowed)}
   await env.DB.prepare("DELETE FROM admin_login_attempts WHERE ip_hash=?").bind(ipHash).run();await env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at<=? OR email=?").bind(now,env.ADMIN_EMAIL).run();const token=randomToken(),expires=now+SESSION_MS;await env.DB.prepare("INSERT INTO admin_sessions(token_hash,email,expires_at) VALUES(?,?,?)").bind(await digest(token),env.ADMIN_EMAIL,expires).run();return new Response(JSON.stringify({ok:true,email:env.ADMIN_EMAIL}),{headers:{...cors,"content-type":"application/json","access-control-allow-origin":allowed,"set-cookie":cookie(token,SESSION_MS/1000),"cache-control":"no-store"}});
  }
  if(url.pathname.startsWith("/api/admin/")){
   if(url.pathname==="/api/admin/logout"&&request.method==="POST"){const token=getCookie(request);if(token)await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await digest(token)).run();return new Response(JSON.stringify({ok:true}),{headers:{...cors,"content-type":"application/json","access-control-allow-origin":allowed,"set-cookie":cookie("",0),"cache-control":"no-store"}})}
   const denied=await requireAdmin(request,env,allowed);if(denied)return denied;
   if(url.pathname==="/api/admin/me"&&request.method==="GET")return json({ok:true,email:env.ADMIN_EMAIL},200,allowed);
   if(url.pathname==="/api/admin/products"&&request.method==="GET"){const {results}=await env.DB.prepare("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.sort_order,p.id").all();const products=[];for(const p of results||[])products.push({...p,options:await readGroups(env.DB,p.id)});return json({products},200,allowed)}
   if(url.pathname==="/api/admin/categories"&&request.method==="GET"){const {results}=await env.DB.prepare("SELECT id,name FROM categories WHERE active=1 ORDER BY sort_order,id").all();return json({categories:results||[]},200,allowed)}
   if(url.pathname==="/api/admin/products"&&(request.method==="POST"||request.method==="PUT")){
    const body=await request.json(),name=safeName(body.name),price=Math.round(Number(body.price)*100);if(!name||!Number.isFinite(price)||price<0||price>100000000)return json({error:"Informe nome e preço válidos."},400,allowed);
    let groups;try{groups=normalizeGroups(body.options||[])}catch(e){return json({error:e.message},400,allowed)}
    let categoryId=null;if(body.category){const cat=safeName(body.category);let c=await env.DB.prepare("SELECT id FROM categories WHERE name=?").bind(cat).first();if(!c){const ins=await env.DB.prepare("INSERT INTO categories(name) VALUES(?)").bind(cat).run();categoryId=ins.meta.last_row_id}else categoryId=c.id}
    const imageKey=body.image_key&&String(body.image_key).startsWith("products/")?String(body.image_key):null,values=[categoryId,name,String(body.description||"").slice(0,1000),imageKey,price,body.available===false?0:1,body.featured?1:0];let id,oldImage=null;
    if(request.method==="POST"){const r=await env.DB.prepare("INSERT INTO products(category_id,name,description,image_key,price_cents,available,featured) VALUES(?,?,?,?,?,?,?)").bind(...values).run();id=r.meta.last_row_id}else{id=Number(body.id);if(!Number.isInteger(id))return json({error:"ID inválido."},400,allowed);const existing=await env.DB.prepare("SELECT image_key FROM products WHERE id=?").bind(id).first();if(!existing)return json({error:"Produto não encontrado."},404,allowed);oldImage=existing.image_key;await env.DB.prepare("UPDATE products SET category_id=?,name=?,description=?,image_key=?,price_cents=?,available=?,featured=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(...values,id).run()}
    await writeGroups(env.DB,id,groups);if(oldImage&&oldImage!==imageKey)await removeImageIfUnused(env,oldImage);return json({ok:true,id},request.method==="POST"?201:200,allowed);
   }
   const match=url.pathname.match(/^\/api\/admin\/products\/(\d+)$/);
   if(match&&request.method==="DELETE"){const id=Number(match[1]),p=await env.DB.prepare("SELECT image_key FROM products WHERE id=?").bind(id).first();if(!p)return json({error:"Produto não encontrado."},404,allowed);await env.DB.prepare("DELETE FROM products WHERE id=?").bind(id).run();await removeImageIfUnused(env,p.image_key);return json({ok:true},200,allowed)}
   if(url.pathname==="/api/admin/upload"&&request.method==="POST"){
    const form=await request.formData(),file=form.get("file");if(!file||typeof file==="string"||file.size<12||file.size>5*1024*1024)return json({error:"Envie uma imagem válida de até 5 MB."},400,allowed);
    const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"}[file.type];if(!ext)return json({error:"Formato permitido: JPG, PNG, WebP ou AVIF."},400,allowed);const bytes=new Uint8Array(await file.arrayBuffer());if(!validImage(bytes,file.type))return json({error:"O conteúdo do arquivo não corresponde a uma imagem válida do formato informado."},400,allowed);
    const key=`products/${crypto.randomUUID()}.${ext}`;await env.PRODUCT_IMAGES.put(key,bytes,{httpMetadata:{contentType:file.type}});return json({ok:true,image_key:key,image_url:`/api/images/${encodeURIComponent(key)}`},201,allowed);
   }
   if(url.pathname==="/api/admin/upload/delete"&&request.method==="POST"){const body=await request.json();const key=String(body.image_key||"");await removeImageIfUnused(env,key);return json({ok:true},200,allowed)}
   return json({error:"Rota administrativa não encontrada."},404,allowed);
  }
  if(url.pathname==="/api/orders"&&request.method==="POST")return json({error:"Criação de pedidos ainda não configurada."},501,allowed);
  if(url.pathname==="/api/payments"&&request.method==="POST")return json({error:"Mercado Pago ainda não configurado."},501,allowed);
  if(url.pathname==="/api/webhooks/mercadopago"&&request.method==="POST")return json({error:"Webhook ainda não configurado."},501,allowed);
  return json({error:"Not found"},404,allowed);
 }catch(err){return json({error:"Erro interno da API."},500,allowed)}
}};
