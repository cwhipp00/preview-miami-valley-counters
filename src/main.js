import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {createHero} from './hero.js';
import {initLock} from './lock.js';

gsap.registerPlugin(ScrollTrigger);
const $= (s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const p2=t=>{t=clamp(t);return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;};
const held=t=>p2((t-.08)/.84);
const reducedMQ=window.matchMedia('(prefers-reduced-motion: reduce)');
let motion=!reducedMQ.matches;

const header=$('#site-header'),menu=$('#menu'),menuBtn=$('#menu-btn');
const headerH=()=>header.getBoundingClientRect().height;
let lenis=null,hero=null,lock=null;
let heroTarget=0,heroShown=0;
const scenes=[];
const listeners={};

function setStyle(el,prop,val){
 if(!el._w)el._w={};
 if(el._w[prop]!==val){el._w[prop]=val;el.style[prop]=val;}
}
function scrollToY(y,{instant=false}={}){
 const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
 y=clamp(y,0,max);
 if(lock)lock.suppress();
 if(lenis)lenis.scrollTo(y,instant?{immediate:true,force:true}:{duration:1.15,easing:t=>1-Math.pow(1-t,3),force:true});
 else window.scrollTo({top:y,left:0,behavior:instant?'instant':'smooth'});
}
function absTop(el){
 return el.getBoundingClientRect().top+window.scrollY;
}
function headingY(section){
 const h=section.querySelector('h2');
 if(!h)return absTop(section)-headerH();
 let off=h.getBoundingClientRect().top-section.getBoundingClientRect().top;
 for(let el=h;el&&el!==section;el=el.parentElement){
   const tr=getComputedStyle(el).transform;
   if(tr&&tr!=='none')off-=new DOMMatrixReadOnly(tr).m42;
 }
 const eb=h.parentElement.querySelector(':scope > .eyebrow');
 if(eb)off-=h.getBoundingClientRect().top-eb.getBoundingClientRect().top;
 return Math.max(0,absTop(section)+off-headerH()-24);
}
function targetFor(id){
 if(!id||id==='top'||id==='home')return 0;
 if(id==='main')return absTop($('#reviews'))-headerH();
 const el=document.getElementById(id);
 if(!el)return 0;
 if(motion){
   if(id==='countertops')return absTop(el)+horizontalLen()*.03;
   if(id==='gallery')return absTop(el)+galleryLen()*.92;
   if(id==='band')return absTop(el)+bandLen()*.48;
 }
 if(id==='cabinets')return absTop(el)-headerH()-20;
 if(el.matches('section')&&el.querySelector('h2'))return headingY(el);
 return absTop(el)-headerH()-16;
}

/* Menu */
function setMenu(open,restore=false){
 menu.hidden=!open;
 menuBtn.setAttribute('aria-expanded',String(open));
 $('#menu-label').textContent=open?'Close':'Menu';
 document.documentElement.classList.toggle('menu-open',open);
 if(lenis){if(open)lenis.stop();else lenis.start();}
 if(lock)lock.suppress();
 if(open){const first=menu.querySelector('a');if(first)first.focus({preventScroll:true});}
 else if(restore)menuBtn.focus({preventScroll:true});
}
menuBtn.addEventListener('click',()=>setMenu(menu.hidden));
document.addEventListener('keydown',e=>{
 if(menu.hidden)return;
 if(e.key==='Escape'){setMenu(false,true);return;}
 if(e.key==='Tab'){
   const f=[menuBtn,...menu.querySelectorAll('a,button')];
   const i=f.indexOf(document.activeElement);
   if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}
   else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}
 }
});
window.addEventListener('resize',()=>{if(innerWidth>=1100&&!menu.hidden)setMenu(false);});

const lightbox=$('#lightbox');
function closeLightbox(){if(lightbox.open)lightbox.close();}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(!a)return;
 const id=a.getAttribute('href').slice(1);
 if(id&& !document.getElementById(id))return;
 e.preventDefault();
 if(a.dataset.material){
   $('#form-service').value='Countertops';
   const m=$('#form-message');
   if(!m.value||m.dataset.auto){m.value='I’m interested in '+a.dataset.material.toLowerCase()+' countertops.';m.dataset.auto='1';}
 }
 if(!menu.hidden)setMenu(false);
 closeLightbox();
 const y=targetFor(id);
 scrollToY(y,{instant:!motion});
 history.replaceState(null,'',id&&id!=='top'?'#'+id:location.pathname+location.search);
});

/* Before/after fallback */
const compare=$('#compare');
function setCompare(){
 const v=Number(compare.value);
 $('#fb-before').style.clipPath='inset(0 '+(100-v)+'% 0 0)';
 $('#fb-handle').style.left=v+'%';
}
compare.addEventListener('input',setCompare);
setCompare();

/* Tabs */
function setupTabs(list,onSelect){
 const tabs=$$('[role="tab"]',list);
 function select(tab,focus=false){
   tabs.forEach(t=>{const on=t===tab;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;});
   if(focus)tab.focus();
   onSelect(tab);
 }
 tabs.forEach((t,i)=>{
   t.addEventListener('click',()=>select(t));
   t.addEventListener('keydown',e=>{
     let n=-1;
     if(e.key==='ArrowRight')n=(i+1)%tabs.length;
     if(e.key==='ArrowLeft')n=(i-1+tabs.length)%tabs.length;
     if(e.key==='Home')n=0;
     if(e.key==='End')n=tabs.length-1;
     if(n>=0){e.preventDefault();select(tabs[n],true);}
   });
 });
}
const wall=$('#gallery-wall');
setupTabs($('.gallery-head .tabs'),tab=>{
 const f=tab.dataset.filter;
 wall.setAttribute('aria-labelledby',tab.id);
 wall.dataset.filter=f;
 $$('.g-item',wall).forEach(g=>g.hidden=!(f==='all'||g.dataset.cat===f));
});

$$('.g-item').forEach(g=>g.addEventListener('click',()=>{
 const img=g.querySelector('img');
 $('#lightbox-img').src=img.currentSrc||img.src;
 $('#lightbox-img').alt=img.alt;
 $('#lightbox-title').textContent=g.dataset.title;
 if(lock)lock.suppress();
 lightbox.showModal();
 if(lenis)lenis.stop();
}));
$('#lightbox-close').addEventListener('click',closeLightbox);
lightbox.addEventListener('click',e=>{if(e.target===lightbox)closeLightbox();});
lightbox.addEventListener('close',()=>{if(lenis&&menu.hidden)lenis.start();});

/* Room planner */
let selectedRoom='Kitchen';
const roomData={
 Kitchen:{desc:'Update cabinets, countertops, or both. See the whole kitchen in 3D first.',chips:['Cabinets and countertops','Countertop replacement','New construction','Addition']},
 Bathroom:{desc:'Choose a vanity and a countertop that are easy to live with every morning.',chips:['Bathroom vanity','Bathroom countertop','Cabinets and countertops']},
 Commercial:{desc:'Hard-working countertops and cabinetry for break rooms, offices and new commercial spaces.',chips:['Commercial countertops','Commercial cabinets','New construction']}
};
function renderChips(){
 const box=$('#room-chips');box.replaceChildren();
 roomData[selectedRoom].chips.forEach(c=>{
   const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=c;
   b.addEventListener('click',()=>{
     $('#form-room').value=selectedRoom;
     const s=$('#form-service');
     if(c==='Countertop replacement'||/countertop/i.test(c)&&!/cabinets and/i.test(c)&&!/^Cabinets and/.test(c))s.value='Countertops';
     else if(/cabinet/i.test(c)&&!/countertop/i.test(c)||/vanity/i.test(c))s.value='Cabinets';
     else s.value='Cabinets and countertops';
     const project=$('select[name="project"]');
     if([...project.options].some(o=>o.value===c))project.value=c;
     const m=$('#form-message');m.value=selectedRoom+': '+c+'.';m.dataset.auto='1';
     $$('.chip',box).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
     $('#form-status').textContent='Added to your estimate form: '+selectedRoom+' — '+c+'.';
   });
   box.appendChild(b);
 });
}
setupTabs($('.planner-tabs'),tab=>{
 selectedRoom=tab.dataset.room;
 $('#room-panel').setAttribute('aria-labelledby',tab.id);
 $('#room-desc').textContent=roomData[selectedRoom].desc;
 $('#form-room').value=selectedRoom;
 renderChips();
});
renderChips();
$('#form-message').addEventListener('input',e=>{delete e.target.dataset.auto;});

$('#estimate-form').addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.currentTarget;
 if(!f.reportValidity())return;
 $('#form-status').textContent='This is a preview, so your request was not sent. To reach Miami Valley Counters, call (937) 865-0562.';
});

/* Word split */
const wordsEl=$('#word-reveal');
const wordText=wordsEl.textContent.trim();
wordsEl.setAttribute('aria-label',wordText);
wordsEl.innerHTML=wordText.split(/\s+/).map(w=>'<span class="word" aria-hidden="true">'+w+'</span>').join(' ');
const words=$$('.word',wordsEl);

/* Lengths */
function isDesktop(){return innerWidth>=1024&&matchMedia('(hover: hover) and (pointer: fine)').matches;}
function horizontalLen(){return innerWidth>=768?innerHeight*3.5:0;}
function galleryLen(){return innerWidth>=768?innerHeight*2.2:innerHeight*1.6;}
function bandLen(){return innerHeight*1.8;}

function setLengths(){
 const set=(sel,len,pinSel)=>{
   const el=$(sel);
   if(!motion){el.style.height='';return;}
   el.style.height=(len+$(pinSel).offsetHeight)+'px';
 };
 if(innerWidth>=768)set('#countertops',horizontalLen(),'#counter-pin');
 else $('#countertops').style.height='';
 set('#gallery',galleryLen(),'#gallery-pin');
 set('#band',bandLen(),'.band-pin');
}

/* Horizontal track */
const track=$('#track'),viewport=$('#track-viewport');
const dots=$$('[data-dot]');
let trackIndex=-1;
function travel(){return Math.max(0,track.scrollWidth-viewport.clientWidth);}
function goTrack(i){
 i=clamp(i,0,3);
 if(motion&&innerWidth>=768){
   const frac=i/3;
   // Invert the end holds approximately so the chosen card is reached.
   let target;
   if(i===0)target=.08;
   else if(i===3)target=.92;
   else{
     // solve power2.inOut for e
     const e=frac;
     const inv=e<.5?Math.sqrt(e/2):1-Math.sqrt((1-e)/2);
     target=.08+.84*inv;
   }
   scrollToY(absTop($('#countertops'))+horizontalLen()*target);
 }else{
   const card=track.children[i];
   viewport.scrollTo({left:card.offsetLeft-parseFloat(getComputedStyle(track).paddingLeft||0),behavior:motion?'smooth':'instant'});
 }
}
dots.forEach((d,i)=>d.addEventListener('click',()=>goTrack(i)));
$$('[data-track]').forEach(b=>b.addEventListener('click',()=>goTrack((trackIndex<0?0:trackIndex)+Number(b.dataset.track))));
function setTrackIndex(i){
 if(i===trackIndex)return;
 trackIndex=i;
 dots.forEach((d,k)=>d.setAttribute('aria-current',String(k===i)));
}
viewport.addEventListener('scroll',()=>{
 if(innerWidth<768||!motion){
   const max=viewport.scrollWidth-viewport.clientWidth;
   setTrackIndex(max>0?Math.round(viewport.scrollLeft/max*3):0);
 }
},{passive:true});

/* Dust overlay */
const dust=$('#dust');
for(let i=0;i<18;i++){
 const s=document.createElement('i');
 s.style.left=((i*37+11)%100)+'%';
 s.style.top=((i*61+7)%100)+'%';
 const size=2+(i%3);
 s.style.width=size+'px';s.style.height=size+'px';
 dust.appendChild(s);
}

/* Generic smoothed scenes */
function addScene(el,render,{start=0,end=0,mode='pass'}={}){
 const sc={el,render,start,end,mode,target:0,shown:0,visible:true,last:null};
 scenes.push(sc);return sc;
}
function readScene(sc,y,vh){
 const r=sc.rect;
 if(!r)return 0;
 if(sc.mode==='pin'){
   return clamp((y-r.top)/Math.max(1,r.height-vh));
 }
 // Unpinned scenes progress over a 2.5x-normal distance:
 // from the moment the section is 1 screen below to well after it leaves.
 const start=r.top-vh*1.0;
 const end=r.top+Math.max(r.height,vh)*1.5;
 return clamp((y-start)/Math.max(1,end-start));
}

function initScenes(){
 scenes.length=0;

 addScene($('#reviews'),(p,raw)=>{
   // Reviews should be readable when the visitor reaches the heading.
 },{});

 /* Cache geometry each refresh; render function receives raw and eased values
    selected per scene below. */
}

// We'll use a simpler custom timeline: each scene defines its measurement.
function make(el, range, render){
 const sc={el,range,render,target:0,shown:0,top:0,height:0,initialized:false};
 scenes.push(sc);return sc;
}

function buildScenes(){
 scenes.length=0;
 const vh=()=>innerHeight;

 // Color flow across the body.
 const flow=[
  ['#reviews',[248,247,243]],
  ['#countertops',[220,233,245]],
  ['#services',[248,247,243]],
  ['#about',[233,230,241]],
  ['#gallery',[248,247,243]],
  ['#band',[37,49,118]],
  ['#estimate',[233,230,241]]
 ];
 let lastColor='';
 make(document.body, y=>y, y=>{});

 // Ribbon and handoff
 make($('#handoff'),(y,r)=>clamp((y-(r.top-vh()))/(vh()*2.5)),(p,raw)=>{
   const e=held(p);
   setStyle($('#ribbon'),'transform','rotate('+(-4+2*e).toFixed(3)+'deg) scale(1.06)');
 });

 // Reviews
 const reviewEls=$$('.review');
 make($('#reviews'),(y,r)=>clamp((y-(r.top-vh()*.9))/(vh()*1.0)),(p)=>{
   const e=held(p);
   reviewEls.forEach((el,i)=>{
     const q=held(clamp((p-i*.08)/(1-i*.08)));
     setStyle(el,'transform','translate3d(0,'+((1-q)*(i?90:55)).toFixed(2)+'px,0) rotate('+((1-q)*(i?2:-1)).toFixed(3)+'deg)');
   });
 });

 // Counters
 $$('[data-counter]').forEach(el=>{
   const section=el.closest('section');
   const value=Number(el.dataset.counter),dec=Number(el.dataset.decimals||0);
   make(section,(y,r)=>clamp((y-(r.top-vh()*.85))/(vh()*.95)),p=>{
     const txt=(value*held(p)).toFixed(dec);
     if(el.textContent!==txt)el.textContent=txt;
   });
 });

 // Horizontal materials
 make($('#countertops'),(y,r)=>clamp((y-r.top)/Math.max(1,horizontalLen())),(p)=>{
   if(innerWidth<768){
     setStyle(track,'transform','');
     return;
   }
   const e=held(p);
   setStyle(track,'transform','translate3d('+(-travel()*e).toFixed(2)+'px,0,0)');
   setTrackIndex(Math.round(e*3));
 });

 // Services reveal
 $$('.service-panel').forEach((el,i)=>{
   make(el,(y,r)=>clamp((y-(r.top-vh()))/(vh()*1.4)),p=>{
     const e=held(p);
     setStyle(el,'transform','translate3d(0,'+((1-e)*70).toFixed(2)+'px,0)');
     const img=el.querySelector('img');
     setStyle(img,'transform','scale('+(1.12-.12*e).toFixed(4)+') translate3d(0,'+((1-e)*2).toFixed(2)+'%,0)');
   });
 });

 // Fan of cabinet samples
 const swatches=$$('.swatch');
 make($('#cabinet-lines'),(y,r)=>clamp((y-(r.top-vh()*.9))/(vh()*1.6)),p=>{
   const e=held(p);
   swatches.forEach((sw,i)=>{
     const k=i-2;
     const angle=k*(innerWidth<768?5:8);
     const spread=innerWidth<768? .62 : 1;
     // Cards start stacked at center and fan outward.
     const cardW=sw.offsetWidth;
     const gap=parseFloat(getComputedStyle($('#fan')).columnGap)||0;
     const startX=-k*(cardW+gap);
     const x=startX*(1-e);
     const yy=(Math.abs(k)*(innerWidth<768?10:18))*e;
     if(innerWidth<768){
       const side=i%2===0?-1:1;
       setStyle(sw,'transform','translate3d(0,'+((1-e)*(35+i*9)).toFixed(2)+'px,0) rotate('+(side*(1-e)*5).toFixed(3)+'deg)');
       return;
     }
     setStyle(sw,'transform','translate3d('+x.toFixed(2)+'px,'+yy.toFixed(2)+'px,0) rotate('+(angle*e-(1-e)*0).toFixed(3)+'deg)');
   });
 });

 // About
 make($('#about'),(y,r)=>clamp((y-(r.top-vh()*.85))/(vh()*1.5)),p=>{
   const e=held(p);
   const n=words.length;
   words.forEach((w,i)=>{
     const q=clamp((p-.08)/.7*n-i);
     // Keep unread words sufficiently legible as a muted but accessible color.
     setStyle(w,'opacity',(.72+.28*q).toFixed(3));
     setStyle(w,'transform','translate3d(0,'+((1-q)*8).toFixed(2)+'px,0)');
   });
   const amp=innerWidth<768?12:35;
   setStyle($('#about-photo img'),'transform','scale(1.12) translate3d(0,'+((e-.5)*-amp).toFixed(2)+'px,0)');
   setStyle($('#blueprint'),'transform','translate3d(0,'+((1-e)*60).toFixed(2)+'px,0) rotate('+(-3+3*e).toFixed(2)+'deg)');
   setStyle($('.badge-seal'),'transform','rotate('+(-40+100*e).toFixed(2)+'deg)');
   $$('.bp').forEach(path=>{
     setStyle(path,'strokeDashoffset',(1-clamp(e*1.5)).toFixed(4));
   });
 });

 // Gallery wall
 const gis=$$('.g-item');
 const from=[[-18,18, .72,-5],[22,-16,.65,6],[-12,24,.8,4],[16,20,.7,-6],[0,28,.75,3]];
 make($('#gallery'),(y,r)=>clamp((y-r.top+vh()*.25)/Math.max(1,galleryLen()+vh()*.25)),p=>{
   const e=held(clamp(p/.65));
   gis.forEach((g,i)=>{
     const f=from[i];
     const depth=innerWidth<768?.55:1;
     setStyle(g,'transform','translate3d('+(f[0]*(1-e)*depth).toFixed(2)+'%,'+(f[1]*(1-e)*depth).toFixed(2)+'% ,0) scale('+(f[2]+(1-f[2])*e).toFixed(4)+') rotate('+(f[3]*(1-e)).toFixed(2)+'deg)');
   });
 });

 // Text band: slide in, words rise, readable middle, fade, glide out.
 const bandWords=$('#band-heading');
 if(!bandWords.dataset.split){
   bandWords.dataset.split='1';
   // Preserve authored emphasis while wrapping words.
   const wrapWords=node=>{
     [...node.childNodes].forEach(ch=>{
       if(ch.nodeType===3){
         const frag=document.createDocumentFragment();
         ch.textContent.split(/(\s+)/).forEach(part=>{
           if(!part)return;
           if(/^\s+$/.test(part))frag.appendChild(document.createTextNode(part));
           else{const s=document.createElement('span');s.className='bw';s.textContent=part;frag.appendChild(s);}
         });
         ch.replaceWith(frag);
       }else if(ch.nodeType===1&&ch.tagName!=='BR')wrapWords(ch);
     });
   };
   wrapWords(bandWords);
 }
 const bws=$$('.bw',bandWords);
 const sine=t=>-(Math.cos(Math.PI*clamp(t))-1)/2;
 make($('#band'),(y,r)=>clamp((y-r.top)/Math.max(1,bandLen())),p=>{
   const panel=$('#band-panel');
   let x=0;
   if(p<.30)x=100*(1-sine(p/.30));
   else if(p>.78)x=-100*sine((p-.78)/.22);
   setStyle(panel,'transform','translate3d('+x.toFixed(3)+'%,0,0) skewY('+(-2).toFixed(2)+'deg)');
   bws.forEach((w,i)=>{
     const enter=sine((p-.12-i*.018)/.16);
     const leave=sine((p-.65)/.13);
     const vis=enter*(1-leave);
     setStyle(w,'transform','translate3d(0,'+((1-enter)*35-leave*18).toFixed(2)+'px,0)');
     setStyle(w,'opacity',vis.toFixed(3));
   });
   const eyebrow=$('#band .eyebrow');
   setStyle(eyebrow,'opacity',(sine((p-.12)/.16)*(1-sine((p-.65)/.13))).toFixed(3));
 });

 // Contact and FAQ
 make($('#estimate'),(y,r)=>clamp((y-(r.top-vh()))/(vh()*1.2)),p=>{
   const e=held(p);
   setStyle($('#estimate-form'),'transform','translate3d(0,'+((1-e)*65).toFixed(2)+'px,0)');
 });

 // Footer finale
 make($('#footer'),(y,r)=>{
   const max=document.documentElement.scrollHeight-vh();
   const start=Math.max(0,r.top-vh());
   return clamp((y-start)/Math.max(1,max-start));
 },p=>{
   const e=held(p);
   const ss=$$('.footer-giant span');
   setStyle(ss[0],'transform','translate3d('+((1-e)*-12).toFixed(2)+'%, '+((1-e)*35).toFixed(2)+'%,0)');
   setStyle(ss[1],'transform','translate3d('+((1-e)*12).toFixed(2)+'%, '+((1-e)*35).toFixed(2)+'%,0)');
   setStyle($('.footer-logo img'),'transform','translate3d(0,'+((1-e)*20).toFixed(2)+'px,0) scale('+(.9+.1*e).toFixed(4)+')');
 });

 // Background color flow
 make(document.documentElement,y=>y,()=>{});
}

let colorCache='';
const flowStops=[
 ['#reviews',[248,247,243]],
 ['#countertops',[220,233,245]],
 ['#services',[248,247,243]],
 ['#about',[233,230,241]],
 ['#gallery',[248,247,243]],
 ['#band',[37,49,118]],
 ['#estimate',[233,230,241]],
 ['#footer',[37,49,118]]
];
let flowPos=[];

function measure(){
 // Read all layout first.
 const docY=window.scrollY;
 scenes.forEach(sc=>{
   const r=sc.el.getBoundingClientRect();
   sc.top=r.top+docY;sc.height=r.height;
 });
 flowPos=flowStops.map(([id,c])=>({top:absTop($(id)),c}));
}

let ribbonOffset=0, ribbonDir=1, prevY=0, velocity=0;
let lastTime=performance.now();
const ribbonTrack=$('#ribbon-track');
const ribbon=$('#ribbon');
let callHidden=null;

function tick(time){
 const now=performance.now();
 const dt=Math.min(.1,Math.max(0,(now-lastTime)/1000));lastTime=now;
 const y=lenis?lenis.animatedScroll:window.scrollY;

 heroTarget=clamp((y-heroTop())/Math.max(1,hero.total));
 const a=1-Math.exp(-dt/.42);
 heroShown+=(heroTarget-heroShown)*a;
 if(Math.abs(heroTarget-heroShown)<.00002)heroShown=heroTarget;
 if(y<heroTop()+hero.total+innerHeight*1.5||Math.abs(heroTarget-heroShown)>.0001){
   hero.render(heroShown);
 }

 const b=1-Math.exp(-dt/.6);
 for(const sc of scenes){
   const raw=sc.range(y,{top:sc.top,height:sc.height});
   sc.target=raw;
   if(!sc.initialized){sc.shown=raw;sc.initialized=true;}
   else sc.shown+=(raw-sc.shown)*b;
   if(Math.abs(raw-sc.shown)<.0001)sc.shown=raw;

   // Skip rendering sections that are far off screen, after their final frame.
   const near=sc.top<y+innerHeight*1.8&&sc.top+sc.height>y-innerHeight*.8;
   if(sc.shown!==sc.lastRendered || !sc.rendered){
     if(near||!sc.rendered){
       sc.render(sc.shown,raw);
       sc.lastRendered=sc.shown;sc.rendered=true;
     }
   }
 }

 // Ribbon moves with scroll and reverses when scrolling up.
 const dy=y-prevY;prevY=y;
 if(Math.abs(dy)>.05)ribbonDir=Math.sign(dy);
 velocity+=(dy-velocity)*.1;
 const handoff=$('#handoff');
 const hr=flowPos.length?flowPos[0].top:0;
 if(y<hr+innerHeight){
   ribbonOffset+=dy*.45;
   const half=ribbonTrack.scrollWidth/2;
   if(half>0){
     let x=((-ribbonOffset)%half+half)%half;
     setStyle(ribbonTrack,'transform','translate3d('+(-x).toFixed(2)+'px,0,0)');
   }
 }

 // Background flow
 if(flowPos.length){
   let c=flowPos[0].c;
   const probe=y+innerHeight*.5;
   for(let i=0;i<flowPos.length;i++){
     const cur=flowPos[i],next=flowPos[i+1];
     if(probe>=cur.top){
       c=cur.c;
       if(next){
         const q=clamp((probe-(next.top-innerHeight*.5))/innerHeight);
         c=cur.c.map((v,k)=>Math.round(v+(next.c[k]-v)*p2(q)));
       }
     }
   }
   const col='rgb('+c.join(',')+')';
   if(col!==colorCache){colorCache=col;document.body.style.backgroundColor=col;}
 }

 updateChrome(y);
}

function heroTop(){return hero? (hero._top||0):0;}

let lastProgress='';
function updateChrome(y){
 const max=document.documentElement.scrollHeight-innerHeight;
 const p=max>0?clamp(y/max):0;
 const s=p.toFixed(4);
 if(s!==lastProgress){lastProgress=s;setStyle($('#page-progress'),'transform','scaleX('+s+')');}
 const scrolled=y>8;
 if(header.classList.contains('scrolled')!==scrolled)header.classList.toggle('scrolled',scrolled);

 // Hide the sticky call bar when it would cover footer links, and while in the hero.
 const fr=$('#footer').getBoundingClientRect();
 const hide=y<(motion?hero.track.offsetTop+hero.total-innerHeight*.15:innerHeight*.65)||fr.top<innerHeight-10;
 if(hide!==callHidden){callHidden=hide;$('#callbar').classList.toggle('hide',hide);}
}

/* Magnetic cursor */
const cursor=$('#tool-cursor');
if(matchMedia('(hover:hover) and (pointer:fine)').matches){
 window.addEventListener('pointermove',e=>{
   const over=motion&&e.target.closest&&e.target.closest('#hero')&&!e.target.closest('a,button,input');
   cursor.classList.toggle('on',!!over);
   if(over)cursor.style.transform='translate3d('+(e.clientX+12)+'px,'+(e.clientY+10)+'px,0)';
 },{passive:true});
 $$('.magnetic').forEach(btn=>{
   btn.addEventListener('pointermove',e=>{
     if(!motion)return;
     const r=btn.getBoundingClientRect();
     btn.style.transform='translate3d('+((e.clientX-r.left-r.width/2)*.12).toFixed(1)+'px,'+((e.clientY-r.top-r.height/2)*.16).toFixed(1)+'px,0)';
   });
   btn.addEventListener('pointerleave',()=>{btn.style.transform='';});
 });
}

/* Setup */
let lastStage=-1;
function setupMotion(){
 document.documentElement.classList.add('motion');
 document.documentElement.classList.remove('reduced');
 motion=true;
 if(isDesktop()){
   lenis=new Lenis({smoothWheel:true,lerp:.05,wheelMultiplier:.58,autoRaf:false,prevent:node=>!!node.closest?.('#menu,dialog')});
   lenis.on('scroll',ScrollTrigger.update);
 }
 hero=hero||createHero({onStage:s=>{
   if(lastStage>=0&&s!==lastStage&&matchMedia('(pointer:coarse)').matches&&navigator.vibrate&&navigator.userActivation?.isActive){
     try{navigator.vibrate(6);}catch(e){}
   }
   lastStage=s;
 }});
 hero.layout();
 setLengths();

 if(!hero._started){hero._started=true;hero.init();}
 buildScenes();

 $$('.bp').forEach(path=>{
   path.setAttribute('pathLength','1');
   path.style.strokeDasharray='1';
 });

 ScrollTrigger.create({
   id:'hero',trigger:'#top',start:0,
   end:()=>Math.max(1,hero.total),
   invalidateOnRefresh:true
 });

 $$('[data-step]').forEach(b=>{
   if(b._bound)return;b._bound=true;
   b.addEventListener('click',()=>{
     if(!motion)return;
     scrollToY(heroTop()+hero.stagePosition(Number(b.dataset.step)));
   });
 });

 const refresh=()=>{
   hero.layout();setLengths();
   hero._top=absTop($('#top'));
   measure();
 };
 ScrollTrigger.addEventListener('refresh',refresh);

 let resizeTimer=0,lastW=innerWidth,lastH=innerHeight;
 window.addEventListener('resize',onResize);
 function onResize(){
   clearTimeout(resizeTimer);
   resizeTimer=setTimeout(()=>{
     const wChanged=innerWidth!==lastW,hChanged=Math.abs(innerHeight-lastH)>100;
     lastW=innerWidth;lastH=innerHeight;
     if(!wChanged&&!hChanged&&!isDesktop())return;
     // Switching between desktop and touch layouts requires changing Lenis.
     if(motion&&(isDesktop()!==!!lenis)){location.reload();return;}
     refresh();ScrollTrigger.refresh();
   },180);
 }

 lock=initLock({
   gsap,ScrollTrigger,getLenis:()=>lenis,
   isBlocked:()=>!motion||!menu.hidden||lightbox.open,
   getPoints:()=>{
     const vh=innerHeight,pts=[];
     const ht=heroTop();
     pts.push({label:'start',y:0,radius:Math.min(hero.segments[0].len*.1,vh*.28)});
     for(let i=1;i<=4;i++){
       pts.push({label:'hero-stage-'+(i+1),y:ht+hero.stagePosition(i),radius:Math.min(hero.segments[i-1].len*.1,vh*.28)});
     }
     ['reviews','services','about','estimate','faqs'].forEach(id=>{
       const el=document.getElementById(id);
       pts.push({label:id,y:headingY(el),radius:Math.min(el.offsetHeight*.1,vh*.28)});
     });
     const cabinets=$('#cabinet-lines');
     pts.push({label:'cabinet-lines',y:absTop(cabinets)-headerH()-24,radius:Math.min(cabinets.offsetHeight*.1,vh*.28)});

     if(innerWidth>=768){
       const c=absTop($('#countertops')),len=horizontalLen();
       for(let i=0;i<4;i++){
         const e=i/3;
         const inv=i===0?0:i===3?1:(e<.5?Math.sqrt(e/2):1-Math.sqrt((1-e)/2));
         pts.push({label:'countertops-'+i,y:c+len*(.08+.84*inv),radius:Math.min(len/3*.1,vh*.28)});
       }
     }else pts.push({label:'countertops',y:absTop($('#countertops'))-headerH(),radius:vh*.15});

     pts.push({label:'gallery',y:absTop($('#gallery'))+galleryLen()*.72,radius:Math.min(galleryLen()*.1,vh*.28)});
     pts.push({label:'band',y:absTop($('#band'))+bandLen()*.48,radius:Math.min(bandLen()*.1,vh*.28)});
     pts.push({label:'end',y:document.documentElement.scrollHeight-vh,radius:vh*.1});
     return pts.sort((a,b)=>a.y-b.y);
   }
 });

 gsap.ticker.add(tickerFn);
 gsap.ticker.lagSmoothing(0);
 refresh();
 ScrollTrigger.refresh();
}

function tickerFn(time){
 if(lenis)lenis.raf(time*1000);
 if(motion&&hero)tick(time);
}

function cleanupToReduced(){
 // Reload is the simplest way to restore a fully static document.
 location.reload();
}

if(motion){
 setupMotion();
}else{
 setTrackIndex(0);
}
window.addEventListener('scroll',()=>{if(!motion)updateChrome(window.scrollY);},{passive:true});
updateChrome(window.scrollY);

reducedMQ.addEventListener('change',()=>cleanupToReduced());
window.addEventListener('load',()=>{
 if(motion){measure();ScrollTrigger.refresh();}
 if(location.hash){
   const id=decodeURIComponent(location.hash.slice(1));
   if(document.getElementById(id))setTimeout(()=>scrollToY(targetFor(id),{instant:true}),100);
 }
});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(motion){measure();ScrollTrigger.refresh();}});

window.__mvc={
 get hero(){return hero;},
 get lenis(){return lenis;},
 scrollToY,
 setHero(p){if(hero){heroShown=p;hero.render(p,true);}},
 settle(y){
   scrollToY(y,{instant:true});
   heroShown=clamp((y-heroTop())/Math.max(1,hero.total));
   if(hero)hero.render(heroShown,true);
   for(const sc of scenes){
     sc.shown=sc.range(y,{top:sc.top,height:sc.height});
     sc.render(sc.shown,sc.shown);sc.lastRendered=sc.shown;sc.rendered=true;
   }
 },
 get shown(){return heroShown;},
 targetFor,
 scenes
};
