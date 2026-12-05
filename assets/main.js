const zh=document.documentElement.lang==='zh';
const t=(en,cn)=>zh?cn:en;
const menu=document.querySelector('#menu-toggle');
menu?.addEventListener('click',()=>{
  const open=menu.getAttribute('aria-expanded')==='true';
  menu.setAttribute('aria-expanded',String(!open));
  document.querySelector('#main-nav').toggleAttribute('data-open',!open);
});
document.querySelectorAll('[data-compare]').forEach(compare=>{
  const input=compare.querySelector('input');
  const update=()=>compare.style.setProperty('--split',input.value+'%');
  input.addEventListener('input',update);
  update();
});
const dialog=document.querySelector('#cert-dialog');
document.querySelectorAll('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
  dialog.querySelector('img').src=button.dataset.zoom;
  dialog.showModal();
}));
dialog?.querySelector('button').addEventListener('click',()=>dialog.close());
const quote=document.querySelector('#quote-form');
const params=new URLSearchParams(location.search);
if(quote){
  const {service,damage,vehicle,notes}=quote.elements;
  const choices={full:'full-car-respray',panel:'panel-repainting',scratch:'scratch-repair',dent:'pdr',body:'body-repair'};
  const requested=params.get('service');
  if([...service.options].some(option=>option.value===requested))service.value=requested;
  const hint=document.querySelector('#service-hint');
  const guide=()=>{
    const suggestion=[...service.options].find(option=>option.value===choices[damage.value]);
    hint.textContent=suggestion?t('Suggested assessment: ','建议评估：')+suggestion.text+(damage.value==='dent'?t(' · Eligibility depends on inspection.',' · 是否适用需检查。'):''):'';
  };
  quote.addEventListener('change',guide);
  const result=document.querySelector('#quote-result');
  const draft=document.querySelector('#draft');
  const selected=element=>element.selectedOptions[0]?.text;
  quote.addEventListener('submit',event=>{
    event.preventDefault();
    const assigned=service.value==='unsure'&&choices[damage.value]?[...service.options].find(o=>o.value===choices[damage.value]).text:selected(service);
    draft.value=[
      t('Hi NEW SPEED WORKSHOP, I would like a repair assessment.','您好，我想向 NEW SPEED WORKSHOP 咨询维修评估。'),
      t('Service: ','服务：')+assigned,
      t('Damage: ','受损情况：')+selected(damage),
      t('Vehicle: ','车型：')+vehicle.value.trim(),
      notes.value.trim()?t('Notes: ','备注：')+notes.value.trim():null,
      t('I can share photos here.','我可以在这里发送照片。')
    ].filter(Boolean).join('\n');
    const wa=document.querySelector('#quote-wa');
    if(wa)wa.href='https://wa.me/'+quote.dataset.phone+'?text='+encodeURIComponent(draft.value);
    result.hidden=false;
    draft.focus();
  });
  document.querySelector('#copy').addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(draft.value);
      document.querySelector('#copy-status').textContent=t('Copied.','已复制。');
    }catch{
      draft.select();
      document.querySelector('#copy-status').textContent=t('Copy the selected message.','请复制已选中的信息。');
    }
  });
}

const {ga,pixel}=document.body.dataset;
const consentKey='nsw-analytics-consent';
const utmKey='nsw-attribution';
const enabled=Boolean(ga||pixel);
function stored(storage,key){try{return storage.getItem(key);}catch{return null;}}
function setStored(storage,key,val){try{storage.setItem(key,val);}catch{}}
let consent=stored(localStorage,consentKey);
function script(src){
  const tag=document.createElement('script');
  tag.src=src;
  tag.async=true;
  document.head.append(tag);
}
function captureUtm(){
  const current={};
  for(const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){
    const value=params.get(key);
    if(value&&/^[a-zA-Z0-9 _.-]{1,80}$/.test(value))current[key]=value;
  }
  if(Object.keys(current).length)setStored(sessionStorage,utmKey,JSON.stringify(current));
  try{return JSON.parse(stored(sessionStorage,utmKey)||'{}');}catch{return {};}
}
function attributionEventFields(utm){
  return Object.fromEntries(Object.entries(utm).map(([key,value])=>[key==='utm_content'?'campaign_content':key.replace('utm_','campaign_'),value]));
}
function activateTracking(){
  if(!enabled||consent!=='allow')return;
  const utm=captureUtm();
  const attributes=attributionEventFields(utm);
  const locationUrl=new URL(location.pathname,location.origin);
  const eventBase={...attributes,page_location:locationUrl.href,page_referrer:''};
  if(ga){
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('js',new Date());
    window.gtag('config',ga,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,...eventBase});
    window.gtag('event','page_view',eventBase);
    script('https://www.googletagmanager.com/gtag/js?id='+ga);
  }
  if(pixel){
    const fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments);};
    window.fbq=window._fbq=fbq;
    fbq.queue=[];fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';
    fbq('init',pixel);
    fbq('track','PageView',utm);
    script('https://connect.facebook.net/en_US/fbevents.js');
  }
  document.addEventListener('click',event=>{
    if(!event.target.closest('[data-wa]')||consent!=='allow')return;
    window.gtag?.('event','whatsapp_click',eventBase);
    window.fbq?.('trackCustom','WhatsAppClick',utm);
  });
}
const controls=document.querySelector('#privacy-controls');
if(enabled){
  activateTracking();
  const target=controls||(!consent?document.createElement('aside'):null);
  if(target){
    if(!controls){target.className='tile consent'; document.body.append(target);}
    const p=document.createElement('p');
    p.textContent=t('Allow optional analytics to measure page visits and WhatsApp clicks?','是否允许可选分析记录页面访问及 WhatsApp 点击？');
    target.append(p);
    for(const [choice,text] of [['allow',t('Allow','允许')],['deny',t('Decline','拒绝')]]){
      const button=document.createElement('button');
      button.className='btn '+(choice==='allow'?'primary':'secondary');
      button.textContent=text;
      button.addEventListener('click',()=>{
        if(choice==='deny'){
          window['ga-disable-'+ga]=true;
          window.fbq?.('consent','revoke');
          try{sessionStorage.removeItem(utmKey);}catch{}
          for(const entry of document.cookie.split(';')){
            const name=entry.trim().split('=')[0];
            if(/^(_ga(?:_.*)?|_fbp|_fbc)$/.test(name))document.cookie=name+'=; Path=/; Max-Age=0; SameSite=Lax';
          }
        }
        setStored(localStorage,consentKey,choice);
        if(stored(localStorage,consentKey)===choice){location.reload();return;}
        target.replaceChildren(document.createTextNode(t('Your browser could not save this privacy preference.','浏览器无法保存此隐私设置。')));
      });
      target.append(button);
    }
  }
}else if(controls)controls.textContent=t('Optional analytics is disabled for this website.','当前网站未启用可选分析。');
