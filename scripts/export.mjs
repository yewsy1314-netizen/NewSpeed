import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {config} from '../src/config.mjs';
import {localizedPaths} from '../src/content.mjs';
import {esc,render} from '../src/views.mjs';

const target=resolve(process.argv[2]||'dist');
if(existsSync(target))throw new Error('Export destination already exists. Choose a new directory.');
mkdirSync(dirname(target),{recursive:true});
const staging=mkdtempSync(join(dirname(target),'.workshop-export-'));
const source=join(config.dataDir,'content.json');
const content=existsSync(source)?JSON.parse(readFileSync(source,'utf8')):{entries:[]};
cpSync('public',join(staging,'assets'),{recursive:true});
const assets={assetHero:'/assets/hero.webp',assetLogo:'/assets/logo.webp',assetPdr:'/assets/pdr-workshop.webp'};
const paths=localizedPaths(content);
for(const route of paths){
  const lang=route==='/zh'||route.startsWith('/zh/')?'zh':'en';
  const path=lang==='zh'?route.slice(3)||'/':route;
  const dir=join(staging,route);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'index.html'),render({path,lang,content,...assets}));
}
for(const e of content.entries.filter(e=>e.published)){
  for(const value of [e.image,e.image2]){
    if(!/^\/media\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/.test(value||''))continue;
    mkdirSync(join(staging,'media'),{recursive:true});
    cpSync(join(config.dataDir,value),join(staging,value));
  }
}
const xml=config.siteUrl?paths.filter(p=>!p.endsWith('/privacy')).map(p=>`<url><loc>${esc(config.siteUrl+p)}</loc></url>`).join(''):'';
writeFileSync(join(staging,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`);
writeFileSync(join(staging,'robots.txt'),config.live?`User-agent: *\nSitemap: ${config.siteUrl}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n');
writeFileSync(join(staging,'404.html'),render({path:'/404',lang:'en',content,missing:true}));
writeFileSync(join(staging,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n${config.live?'':'  X-Robots-Tag: noindex, nofollow\n'}`);
renameSync(staging,target);
console.log(`Exported ${paths.length} HTML pages to ${target}`);
