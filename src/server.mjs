import {createServer} from 'node:http';
import {randomBytes, randomUUID, createHmac, createHash, timingSafeEqual} from 'node:crypto';
import {createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {config, adminEnabled} from './config.mjs';
import {services, publicRoutes, localizedPaths} from './content.mjs';
import {render, esc} from './views.mjs';

const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
const dataFile=join(config.dataDir,'content.json');
const mediaDir=join(config.dataDir,'media');
mkdirSync(mediaDir,{recursive:true,mode:0o700});
const getContent=()=>existsSync(dataFile)?JSON.parse(readFileSync(dataFile,'utf8')):{entries:[]};
const saveContent=content=>{
  const tmp=dataFile+'.'+randomUUID();
  writeFileSync(tmp,JSON.stringify(content,null,2)+'\n',{mode:0o600});
  renameSync(tmp,dataFile);
};
const types={css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',webp:'image/webp',jpg:'image/jpeg',png:'image/png'};
const cookie='nsw_session';
const revoked=new Map();
const sign=value=>createHmac('sha256',config.secret).update(value).digest('base64url');
const equal=(a,b)=>timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
function session(req){
  const token=(req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1);
  if(!token||!adminEnabled)return '';
  const [id,expires,signature,...rest]=token.split('.');
  if(!id||!expires||!signature||rest.length||!/^\d{13}$/.test(expires)||Number(expires)<Date.now()||revoked.has(id)||!equal(signature,sign(id+'.'+expires)))return '';
  return id;
}
function cookieHeader(value,maxAge){
  return `${cookie}=${value}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${config.secureCookies?'; Secure':''}`;
}
function headers(res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'"+(config.analyticsAllowed?" https://www.googletagmanager.com https://connect.facebook.net":"")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:"+(config.analyticsAllowed?" https://www.facebook.com https://www.google-analytics.com":"")+"; connect-src 'self'"+(config.analyticsAllowed?" https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com https://www.googletagmanager.com":"")+"; frame-ancestors 'self'; form-action 'self'; base-uri 'self'; object-src 'none'");
  if(!config.live)res.setHeader('X-Robots-Tag','noindex, nofollow');
}
function send(res,status,body,type='text/html; charset=utf-8'){
  res.writeHead(status,{'Content-Type':type});
  res.end(body);
}
function redirect(res,url){
  res.writeHead(303,{Location:url});
  res.end();
}
async function requestBody(req,max=28000){
  const chunks=[];
  let length=0;
  for await(const chunk of req){
    length+=chunk.length;
    if(length>max)throw Object.assign(new Error('Request too large.'),{status:413});
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function fileResponse(res,path,kind){
  if(!existsSync(path)||!statSync(path).isFile())return send(res,404,'Asset not found','text/plain');
  res.writeHead(200,{'Content-Type':types[kind],'Content-Length':statSync(path).size,'Cache-Control':'public, max-age=3600'});
  createReadStream(path).pipe(res);
}
function getImageType(data){
  if(data.length<16)return '';
  if(data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return 'png';
  if(data.subarray(0,3).equals(Buffer.from('ffd8ff','hex')))return 'jpg';
  if(data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP')return 'webp';
  return '';
}
const mediaUrl=/^\/(?:media\/[a-f\d-]{36}\.(?:webp|jpg|png)|assets\/[a-z0-9-]+\.(?:webp|jpg|png))$/;
const throttle={count:0,until:0};
const nonce=()=>randomBytes(24).toString('base64url');
const layout=(body)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Workshop CMS</title><link rel="stylesheet" href="/assets/style.css"><script defer src="/assets/admin.js"></script></head><body><main class="wrap section reading"><a href="/">← Website</a><h1>Workshop CMS</h1>${body}</main></body></html>`;
const login=(message='')=>layout(`<p class="danger">${esc(message)}</p><form class="tile admin-form" method="post" action="/admin/login"><label>Username<input name="user" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="btn primary">Sign in</button></form>`);
const field=(text,key,value='',required=false)=>`<label>${text}<input name="${key}" value="${esc(value)}" ${required?'required':''}></label>`;
function adminPage(content,id,entry={},message=''){
  const token=sign(id);
  const csrf=`<input type="hidden" name="csrf" value="${token}">`;
  const kind=entry.kind||'case';
  const options=['case','certificate','service','page'].map(v=>`<option value="${v}"${kind===v?' selected':''}>${v}</option>`).join('');
  const serviceOptions=services.map(s=>`<option value="${s.slug}"${entry.service===s.slug?' selected':''}>${s.en}</option>`).join('');
  return layout(`<div class="admin-row"><a class="btn secondary" href="/admin">New entry</a><a class="btn secondary" href="/admin/export">Export content JSON</a><form action="/admin/logout" method="post">${csrf}<button class="btn secondary">Sign out</button></form></div><p class="danger">${esc(message)}</p><p>Save a draft or publish it to this website. Certificate slugs use 1–6. Cases require two verified photos to publish. Services appear in Services and the quote guide. Pages appear in Knowledge Centre.</p>
  <form class="tile admin-form" method="post" action="/admin/save" data-admin>
  ${csrf}<input type="hidden" name="id" value="${esc(entry.id||'')}">
  <label>Type<select name="kind">${options}</select></label>
  ${field('URL slug','slug',entry.slug,true)}
  ${field('Title (English)','title',entry.title,true)}${field('Title (中文)','titleZh',entry.titleZh)}
  <label>Description (English)<textarea name="body" rows="3">${esc(entry.body)}</textarea></label>
  <label>Description (中文)<textarea name="bodyZh" rows="3">${esc(entry.bodyZh)}</textarea></label>
  <label>Case service<select name="service">${serviceOptions}</select></label>
  ${field('Primary image URL or case photo before repair','image',entry.image)}<label>Upload primary image<input data-upload="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
  ${field('Case photo after repair','image2',entry.image2)}<label>Upload after photo<input data-upload="image2" type="file" accept="image/png,image/jpeg,image/webp"></label>
  <p data-upload-status aria-live="polite"></p>
  <label><span><input type="checkbox" name="published"${entry.published?' checked':''}> Published</span></label>
  <button class="btn primary">Save entry</button></form>
  ${entry.id?`<form class="admin-row" method="post" action="/admin/delete">${csrf}<input type="hidden" name="id" value="${esc(entry.id)}"><button class="btn secondary">Delete entry</button></form>`:''}
  <h2>Entries</h2>${content.entries.map(e=>`<div class="tile admin-record"><a href="/admin?edit=${esc(e.id)}">${esc(e.title)}</a> · ${esc(e.kind)} · ${e.published?'Published':'Draft'}</div>`).join('')||'<p>No entries yet.</p>'}`);
}
function sameOrigin(req){
  try{return new URL(req.headers.origin).host===(req.headers['x-forwarded-host']||req.headers.host)&&(!config.live||req.headers.origin===config.siteUrl);}catch{return false;}
}
async function admin(req,res,url){
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'");
  if(!adminEnabled)return send(res,503,layout('<p>Administrator access requires server-side configuration. See the setup guide.</p>'));
  const id=session(req);
  const {pathname}=url;
  if(req.method==='GET'){
    if(!id)return send(res,200,login());
    if(pathname==='/admin/export'){
      res.setHeader('Content-Disposition','attachment; filename="workshop-content.json"');
      return send(res,200,JSON.stringify(getContent(),null,2),'application/json');
    }
    if(pathname!=='/admin')return send(res,404,layout('<p>Page not found.</p>'));
    const content=getContent();
    return send(res,200,adminPage(content,id,content.entries.find(e=>e.id===url.searchParams.get('edit'))));
  }
  if(req.method!=='POST'||!sameOrigin(req))return send(res,403,layout('<p>Request denied.</p>'));
  if(pathname==='/admin/upload'){
    if(!id||!equal(String(req.headers['x-csrf-token']||''),sign(id)))return send(res,403,'Forbidden','text/plain');
    const data=await requestBody(req,8*1024*1024);
    const ext=getImageType(data);
    if(!ext)return send(res,415,'Use a PNG, JPEG or WebP image.','text/plain');
    const filename=randomUUID()+'.'+ext;
    writeFileSync(join(mediaDir,filename),data,{mode:0o600});
    return send(res,201,JSON.stringify({url:'/media/'+filename}),'application/json');
  }
  const form=new URLSearchParams((await requestBody(req)).toString());
  if(pathname==='/admin/login'){
    const now=Date.now();
    if(now>=throttle.until){throttle.until=now+600000;throttle.count=0;}
    if(throttle.count>=12)return send(res,429,login('Try again in a few minutes.'));
    if(!equal(form.get('user')||'',config.adminUser)||!equal(form.get('password')||'',config.adminPassword)){
      throttle.count++;
      return send(res,401,login('Incorrect username or password.'));
    }
    throttle.count=0;
    const value=nonce()+'.'+(now+28800000);
    res.setHeader('Set-Cookie',cookieHeader(value+'.'+sign(value),28800));
    return redirect(res,'/admin');
  }
  if(!id||!equal(form.get('csrf')||'',sign(id)))return send(res,403,layout('<p>Request denied.</p>'));
  if(pathname==='/admin/logout'){
    const now=Date.now();
    for(const [key,expires] of revoked)if(expires<now)revoked.delete(key);
    revoked.set(id,now+28800000);
    res.setHeader('Set-Cookie',cookieHeader('',0));
    return redirect(res,'/admin');
  }
  const content=getContent();
  const existing=content.entries.find(e=>e.id===form.get('id'));
  if(form.get('id')&&!existing)return send(res,404,layout('<p>Entry no longer exists.</p>'));
  if(pathname==='/admin/delete'&&existing){
    content.entries=content.entries.filter(e=>e.id!==existing.id);
    saveContent(content);
    return redirect(res,'/admin');
  }
  if(pathname!=='/admin/save')return send(res,404,layout('<p>Page not found.</p>'));
  const get=(key,max)=> (form.get(key)||'').trim().slice(0,max);
  const entry={id:existing?.id||randomUUID(),kind:get('kind',20),slug:get('slug',80),title:get('title',160),titleZh:get('titleZh',160),body:get('body',2400),bodyZh:get('bodyZh',2400),service:get('service',80),image:get('image',160),image2:get('image2',160),published:form.get('published')==='on'};
  const badImage=[entry.image,entry.image2].some(v=>v&&(!mediaUrl.test(v)||!existsSync(v.startsWith('/media/')?join(mediaDir,v.slice(7)):join(publicDir,v.slice(8)))));
  const invalid=!['case','certificate','service','page'].includes(entry.kind)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)||!entry.title||badImage||
    (entry.kind==='certificate'&&(!/^[1-6]$/.test(entry.slug)||(entry.published&&!entry.image)))||
    (entry.kind==='case'&&(!services.some(s=>s.slug===entry.service)||(entry.published&&(!entry.image||!entry.image2||entry.image===entry.image2))))||
    (entry.kind==='service'&&services.some(s=>s.slug===entry.slug))||
    content.entries.some(e=>e.kind===entry.kind&&e.slug===entry.slug&&e.id!==entry.id);
  if(invalid)return send(res,422,adminPage(content,id,entry,'Check the slug, title and required images. Each slug must be unique for its type.'));
  content.entries=content.entries.filter(e=>e.id!==entry.id);
  content.entries.push(entry);
  saveContent(content);
  return redirect(res,'/admin?edit='+entry.id);
}

createServer(async(req,res)=>{
  headers(res);
  try{
    const url=new URL(req.url,'http://local.invalid');
    const pathname=url.pathname.replace(/\/$/,'')||'/';
    if(pathname==='/admin'||pathname.startsWith('/admin/'))return await admin(req,res,url);
    if(!['GET','HEAD'].includes(req.method))return send(res,405,'Method not allowed','text/plain');
    const staticMatch=pathname.match(/^\/assets\/([a-z0-9-]+\.(css|js|webp|jpg|png))$/);
    if(staticMatch)return fileResponse(res,join(publicDir,staticMatch[1]),staticMatch[2]);
    const uploadMatch=pathname.match(/^\/media\/([a-f0-9-]{36}\.(webp|jpg|png))$/);
    if(uploadMatch){
      const content=getContent();
      if(!content.entries.some(e=>e.published&&[e.image,e.image2].includes(pathname)))return send(res,404,'Asset not published','text/plain');
      return fileResponse(res,join(mediaDir,uploadMatch[1]),uploadMatch[2]);
    }
    if(pathname==='/robots.txt')return send(res,200,config.live?`User-agent: *\nDisallow: /admin\nSitemap: ${config.siteUrl}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n','text/plain');
    const content=getContent();
    const allRoutes=publicRoutes(content);
    if(pathname==='/sitemap.xml'){
      const origin=config.siteUrl||config.previewUrl;
      const sitemap=origin?localizedPaths(content).filter(p=>!p.endsWith('/privacy')).map(p=>`<url><loc>${esc(origin+p)}</loc></url>`).join(''):'';
      return send(res,200,`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemap}</urlset>`,'application/xml');
    }
    const lang=pathname==='/zh'||pathname.startsWith('/zh/')?'zh':'en';
    const path=lang==='zh'?pathname.slice(3)||'/':pathname;
    const missing=!allRoutes.includes(path);
    const asset=name=>existsSync(join(publicDir,name))?'/assets/'+name:'';
    return send(res,missing?404:200,render({path,lang,content,missing,assetHero:asset('hero.webp'),assetLogo:asset('logo.webp'),assetPdr:asset('pdr-workshop.webp')}));
  }catch(error){
    if(!error.status)console.error(error);
    if(!res.headersSent)send(res,error.status||500,error.status?error.message:'Service temporarily unavailable','text/plain');
    else res.end();
  }
}).listen(config.port,'0.0.0.0',()=>console.log(`NEW SPEED WORKSHOP on port ${config.port}`));
