
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=t=>{t=clamp(t);return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;};
const out=t=>{t=clamp(t);return 1-Math.pow(1-t,3);};

// Coordinates are percentages of the 16:9 scene.
export const LABELS=[
 {title:'',sub:''},
 {title:'The old kitchen comes out.',sub:'Worn cabinets, counters and tile are cleared away.'},
 {title:'New cabinets go in.',sub:'Base cabinets rise into place. Uppers are set above them.'},
 {title:'The countertops slide home.',sub:'Quartz slabs are set and joined along the new cabinets.'},
 {title:'Finished, right on golden hour.',sub:'A new tile backsplash completes the kitchen.'}
];

function row(image,y,h,cuts,kind,start=0,end=1,extra={}){
 const n=cuts.length-1, arr=[];
 for(let i=0;i<n;i++){
   const dur=(end-start)* (extra.dur||0.46);
   const s=start+(n===1?0:(i/(n-1))*((end-start)-dur));
   arr.push({image,x:cuts[i],y,w:cuts[i+1]-cuts[i],h,kind,s,d:dur,flip:i%2===1,...extra});
 }
 return arr;
}

const box=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];

// Traced object shapes. Coordinates are percentages of the locked 16:9 scene.
export const TRANSITIONS=[
 {mode:'remove',image:0,pieces:[
  {poly:box(21.1,0,36.5,36),kind:'door-off',s:0,d:.38},
  {poly:box(36.5,0,43.4,36),kind:'door-off',s:.05,d:.36,flip:true},
  {poly:box(43.4,0,58.8,32.4),kind:'door-off',s:.10,d:.36},
  {poly:box(58.8,0,78.6,36),kind:'door-off',s:.15,d:.38,flip:true},
  {poly:box(78.6,0,97.7,23),kind:'door-off',s:.20,d:.36},
  ...[0,1,2,3,4,5].flatMap(c=>[0,1].map(r=>({
     poly:box(21.1+c*(57.5/6),36+r*8,21.1+(c+1)*(57.5/6),44+r*8),
     kind:'tile-off',s:.24+c*.035+r*.045,d:.35
  }))),
  {poly:[[0,54],[25.6,53.4],[25.6,81.5],[10,91.5],[0,89.5]],kind:'box-out',s:.38,d:.44},
  {poly:box(25.6,53.4,41.7,81.8),kind:'box-out',s:.44,d:.43},
  {poly:[[41.7,52],[59.3,52],[59.3,57],[58,57],[58,86.7],[41.7,84.6]],kind:'box-out',s:.36,d:.44},
  {poly:box(59.3,53.6,78.6,88.5),kind:'box-out',s:.49,d:.42},
  {poly:box(78.6,23,97.7,94),kind:'slide-out',s:.39,d:.46}
 ]},
 {mode:'install',image:2,pieces:[
  {poly:[[0,58.5],[25.4,53.6],[26.5,53.6],[26.5,80.2],[10,92],[0,89.8]],kind:'rise',s:0,d:.35},
  {poly:[[26.5,53.6],[36,53.6],[47,54.2],[47,76.5],[43.2,82.5],[26.5,80.2]],kind:'rise',s:.07,d:.35},
  {poly:box(56,54.7,78.5,88.3),kind:'rise',s:.14,d:.35},
  {poly:[[21.1,10.5],[35,8.4],[43.5,7.5],[43.5,34.3],[21.1,35.6]],kind:'drop',s:.30,d:.34},
  {poly:[[43.5,7.5],[59.3,6.5],[59.3,27.2],[43.5,27.3]],kind:'drop',s:.40,d:.34},
  {poly:[[59.3,6.5],[78.2,4.5],[78.2,32.7],[59.3,33.8]],kind:'drop',s:.50,d:.34},
  {poly:[[78.2,4.5],[97.3,2.8],[97.3,21.3],[78.2,22.8]],kind:'drop',s:.62,d:.34}
 ]},
 {mode:'install',image:3,pieces:[
  {poly:[[0,51.4],[10.6,51.1],[10.8,44.5],[11.5,42.6],[13.1,42],[14.3,43.8],[15.2,48.7],[13.9,49.4],[12.7,44.4],[11.6,45.2],[11.7,50.9],[47.3,50.3],[47.3,55.7],[43.1,57.5],[26,56.5],[10.2,61.3],[0,60.5]],kind:'slab',dir:-1,s:0,d:.55},
  {poly:[[56.2,50.3],[78.3,50.3],[78.3,60.0],[56.2,58.2]],kind:'slab',dir:1,s:.28,d:.55}
 ]},
 {mode:'finish',image:4,pieces:[
  {poly:[[42.5,25.4],[58.2,25.1],[58.2,31.2],[44.1,31.6],[42.5,30.9]],kind:'lower',s:.32,d:.25},
  {poly:[[42.6,52.4],[59.7,52.4],[59.7,54],[56.2,55],[56.2,84.3],[42.7,82.4]],kind:'rise',s:.39,d:.32},
  {poly:box(78.3,21.4,97.5,91.5),kind:'fridge',s:.45,d:.33}
 ]}
];

export function createHero({onStage}={}){
 const $=s=>document.querySelector(s);
 const track=$('#top'), pin=$('#hero'), win=$('#hero-window'), camera=$('#camera'), scene=$('#scene');
 const base=$('#layer-base'), piecesEl=$('#layer-pieces');
 const fillA=$('#fill-a'),fillB=$('#fill-b'),light=$('#hero-light'),dust=$('#dust');
 const progress=$('#step-progress');
 const steps=[...document.querySelectorAll('[data-step]')];

 let mobile=false, touchLayout=false;
 let segments=[], total=1, motion=0;
 let sources=[], loaded=[false,false,false,false,false], readyPromise=null;
 let current=-2, lastP=-1, activeStage=-1;
 let groups=[];
 let cache=new WeakMap();

 function write(el,prop,val){
   let m=cache.get(el); if(!m){m={};cache.set(el,m);}
   if(m[prop]===val)return;
   m[prop]=val;
   if(prop==='hidden')el.style.visibility=val?'hidden':'visible';
   else el.style[prop]=val;
 }

 const SVG='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(SVG,'svg');
 svg.setAttribute('width','0');svg.setAttribute('height','0');
 svg.setAttribute('aria-hidden','true');
 svg.style.position='absolute';
 const defs=document.createElementNS(SVG,'defs');svg.appendChild(defs);
 const cp=document.createElementNS(SVG,'clipPath');
 cp.setAttribute('id','mvc-finish-clip');cp.setAttribute('clipPathUnits','objectBoundingBox');
 const path=document.createElementNS(SVG,'path');cp.appendChild(path);defs.appendChild(cp);
 document.body.appendChild(svg);

 function chooseWidth(){
   const w=window.innerWidth, dpr=Math.min(window.devicePixelRatio||1,2);
   if(w<768) return 1600<=0?900:(w*dpr>1100?1600:900);
   return w*dpr>1700?2560:1600;
 }
 // Keep phones light: one 900px set is enough for most, use 1600 on larger touch screens.
 function widthFor(){
   if(window.innerWidth<768) return 900;
   if(window.innerWidth<1100) return 1600;
   return 2560;
 }

 const supportsAvif=(()=>{try{return document.createElement('canvas').toDataURL('image/avif').startsWith('data:image/avif');}catch(e){return false;}})();

 async function detectAvif(){
   return await new Promise(res=>{
     const im=new Image();
     im.onload=()=>res(im.width>0);
     im.onerror=()=>res(false);
     im.src='data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQ==';
   });
 }

 let avif=true;
 async function load(i){
   if(sources[i]) return sources[i];
   const w=widthFor();
   const src='images/hero/stage-'+(i+1)+'-'+w+(avif?'.avif':'.webp');
   const im=new Image(); im.decoding='async';
   if(i===0) im.fetchPriority='high';
   sources[i]=new Promise((resolve)=>{
     im.onload=async()=>{try{await im.decode();}catch(e){} loaded[i]=true; resolve(im);};
     im.onerror=()=>{
       if(!im.src.endsWith('.webp')){im.src='images/hero/stage-'+(i+1)+'-'+w+'.webp';}
       else resolve(im);
     };
   });
   im.src=src;
   return sources[i];
 }
 const imgs=[];

 function full(i){
   const d=document.createElement('div');
   d.className='full-img';
   d.style.backgroundImage='url("'+imgs[i].src+'")';
   return d;
 }

 let clipId=0;
 function pathOf(points){
   return 'M'+points.map(([x,y])=>(x/100).toFixed(4)+' '+(y/100).toFixed(4)).join('L')+'Z';
 }
 function makePiece(p,tr){
   const el=full(tr.image);el.classList.add('cut');
   el.style.clipPath='polygon('+p.poly.map(([x,y])=>x+'% '+y+'%').join(',')+')';
   const xs=p.poly.map(v=>v[0]),ys=p.poly.map(v=>v[1]);
   p.x=Math.min(...xs);p.y=Math.min(...ys);
   p.w=Math.max(...xs)-p.x;p.h=Math.max(...ys)-p.y;
   el.style.transformOrigin=(p.flip?p.x+p.w:p.x)+'% 50%';
   p.slot=el;
   return el;
 }

 // Backsplash tiles
 const tiles=[];
 {
   const rows=7;
   for(let r=0;r<rows;r++){
     const y2=54-r*(320/720*100-0)/1; // placeholder replaced below
   }
   tiles.length=0;
   const top=33.5,bottom=54.5,rh=(bottom-top)/rows;
   for(let r=0;r<rows;r++){
     const yy=bottom-(r+1)*rh;
     let x=0,c=0;
     const tw=5.2;
     // Start at the back-wall corner and move right, then cover left wall.
     const cells=[];
     cells.push([0,24]);
     for(let xx=24;xx<100;xx+=tw)cells.push([xx,Math.min(100,xx+tw)]);
     cells.forEach((cell,ci)=>{
       let parts=[cell];
       if(ci===0){
         parts=[];
         for(let xx=0;xx<24;xx+=6)parts.push([xx,Math.min(24,xx+6)]);
       }
       parts.forEach(pt=>{
         const order=(r/rows)*.72 + (pt[0]/100)*.28;
         tiles.push({x:pt[0],y:yy,w:pt[1]-pt[0],h:rh,order:r*0.1 + (pt[0]/100)*0.55 + 0});
       });
     });
   }
 }
 // Normalize tile order
 const maxOrder=Math.max(...tiles.map(t=>t.order));
 tiles.forEach(t=>{t.s=(t.order/maxOrder)*.42;t.d=.075;});

 function build(){
   for(let i=0;i<5;i++)base.appendChild(full(i));
   TRANSITIONS.forEach((tr,ti)=>{
     const g=document.createElement('div');g.className='piece-group';
     if(tr.mode==='finish'){
       const f=full(4);f.classList.add('finish-layer');
       f.style.clipPath='url(#mvc-finish-clip)';
       g.appendChild(f);tr.finish=f;
     }else{
       // Surrounding walls and floor change only where no moving object sits.
       tr.remain=[];
       const regions=ti===2
         ?[[0,0,100,53.3,'up'],[0,52.7,100,100,'down']]
         :[[0,0,25.25,100,'down'],[24.75,0,50.25,100,'down'],[49.75,0,78.75,100,'down'],[78.25,0,100,100,'down']];
       regions.forEach((rg,i)=>{
         const wrapper=document.createElement('div');wrapper.className='full-img';
         // Shared complement mask: reuse one SVG clip path per transition.
         if(i===0){
           const id='mvc-rest-'+(++clipId);
           const c=document.createElementNS(SVG,'clipPath');
           c.setAttribute('id',id);c.setAttribute('clipPathUnits','objectBoundingBox');
           const pa=document.createElementNS(SVG,'path');
           pa.setAttribute('clip-rule','evenodd');
           pa.setAttribute('d',pathOf(box(0,0,100,100))+tr.pieces.map(q=>pathOf(q.poly)).join(''));
           c.appendChild(pa);defs.appendChild(c);tr.restId=id;
         }
         const inner=full(tr.image);
         inner.style.clipPath='url(#'+tr.restId+')';
         wrapper.appendChild(inner);g.appendChild(wrapper);
         tr.remain.push({wrapper,rg,s:tr.mode==='remove'?.28+i*.10:.42+i*.09,d:tr.mode==='remove'?.40:.30});
       });
     }
     tr.pieces.forEach(q=>g.appendChild(makePiece(q,tr)));
     piecesEl.appendChild(g);groups.push(g);
   });
 }

 function fillSrc(n){return 'images/hero/fill-'+(mobile?'p-':'')+n+'.webp';}
 function layout(){
   const W=window.innerWidth,H=pin.clientHeight||window.innerHeight;
   mobile=W<768;
   touchLayout=W<1024 || !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
   const unit=touchLayout?2000:640;
   const hold=touchLayout?1200:300;
   const weights=[1,2,1,1];
   let acc=0;
   segments=weights.map(w=>{const s={start:acc,len:unit*w};acc+=unit*w;return s;});
   motion=acc; total=acc+hold;
   if(document.documentElement.classList.contains('motion')){
     track.style.height=(H+total)+'px';
   }else track.style.height='';

   const ww=win.clientWidth||W, wh=win.clientHeight||H;
   let sw,sh;
   if(mobile){
     // Tall phone frame: the scene fills the window height (about 62-70% of svh)
     // and is cropped sideways around a per-stage focal point.
     sh=wh;
     sw=sh*16/9;
     if(sw<ww){sw=ww;sh=sw*9/16;}
   }else{
     sw=Math.max(ww,wh*16/9); sh=sw*9/16;
   }
   scene.style.width=sw+'px';scene.style.height=sh+'px';
   const wantFill=fillSrc(Math.max(1,activeStage+1));
   if(!fillA.getAttribute('src')||!fillA.getAttribute('src').endsWith(wantFill.split('/').pop()))fillA.src=wantFill;
   scene.dataset.w=sw;scene.dataset.h=sh;
   lastP=-1;
 }

 // Focal points: desktop stays nearly centered; phone follows the work.
 const focalD=[.52,.50,.52,.50,.50];
 const focalM=[.50,.56,.50,.47,.52];

 function smoothFocus(arr,p){
   // interpolate focal point across each transition
   let i=segmentIndex(p);
   if(p*total>=motion)return arr[4];
   const seg=segments[i];
   const local=clamp((p*total-seg.start)/seg.len);
   const t=ease((local-.15)/.85);
   return arr[i]+(arr[i+1]-arr[i])*t;
 }

 function segmentIndex(p){
   const y=p*total;
   for(let i=segments.length-1;i>=0;i--)if(y>=segments[i].start)return i;
   return 0;
 }

 function showBase(i){
   [...base.children].forEach((el,k)=>write(el,'hidden',k!==i));
 }

 function render(p,force=false){
   p=clamp(p);
   if(!force && Math.abs(p-lastP)<0.000001)return;
   lastP=p;
   if(!imgs.length)return;
   const y=p*total;
   const finished=y>=motion-.5;
   const idx=finished?3:segmentIndex(p);
   const seg=segments[idx];
   const local=finished?1:clamp((y-seg.start)/seg.len);
   const t=finished?1:clamp((local-.15)/.85);

   let stage;
   if(finished)stage=4;
   else if(t>=.999)stage=idx+1;
   else if(t<=0)stage=idx;
   else stage=-1;

   let groupIndex=-1;
   if(stage>=0){
     showBase(stage);
   }else{
     const tr=TRANSITIONS[idx];
     groupIndex=idx;
     // Removing old pieces reveals the next image underneath.
     showBase(tr.mode==='remove'?idx+1:idx);
     tr.pieces.forEach(pc=>renderPiece(pc,t));
     renderRemainder(tr,t);
     if(tr.mode==='finish')renderFinish(t);
   }
   groups.forEach((g,k)=>write(g,'display',k!==groupIndex?'none':'block'));

   // Camera push-in shared by every layer: all stages remain aligned.
   const cp_=clamp(y/motion);
   const scale=1+.12*ease(cp_);
   const ww=win.clientWidth,wh=win.clientHeight;
   const sw=scene.clientWidth,sh=scene.clientHeight;
   const f=smoothFocus(mobile?focalM:focalD,p);
   // Position scene so focal point is centered, clamped to cover.
   let left=ww/2-f*sw;
   left=clamp(left,ww-sw,0);
   let top=(wh-sh)/2;
   if(!mobile)top=(wh-sh)*.45;

   // On mobile the image may be taller/wider; ensure coverage.
   write(scene,'transform', 'translate3d('+left.toFixed(2)+'px,'+top.toFixed(2)+'px,0)');
   const originX=ww/2, originY=wh*.52;
   write(camera,'transformOrigin',originX.toFixed(1)+'px '+originY.toFixed(1)+'px');
   write(camera,'transform','scale('+scale.toFixed(4)+')');

   const shown=stage>=0?stage:(t<.5?idx:idx+1);
   const captionStage=finished?4:(local<.15?idx:idx+1);
   const cs=p<=.0001?0:captionStage;

   // Fill changes only between completed scenes; use a static fill governed by stage.
   if(shown!==activeStage){
     const prev=activeStage;
     activeStage=shown;
     fillA.src=fillSrc(shown+1);
   }

   write(light,'opacity',(finished?1:idx===3?ease((t-.55)/.45):0).toFixed(3));
   if(dust)write(dust,'transform','translate3d('+(cp_*-18).toFixed(2)+'px,'+(cp_*-30).toFixed(2)+'px,0)');
   write(progress,'transform','scaleX('+p.toFixed(4)+')');

   updateUI(cs,p);
 }

 let lastUI=-1,lastIntro=null;
 function updateUI(cs,p){
   const intro=p<.075;
   if(intro!==lastIntro){
     lastIntro=intro;
     pin.classList.toggle('is-moving',!intro);
   }
   if(cs!==lastUI){
     lastUI=cs;
     steps.forEach((b,i)=>{if(i===cs)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
     if(cs>0){
       $('#stage-num').textContent='0'+(cs+1);
       $('#stage-title').textContent=LABELS[cs].title;
       $('#stage-sub').textContent=LABELS[cs].sub;
     }
     if(onStage)onStage(cs);
   }
 }

 function renderRemainder(tr,t){
   if(!tr.remain)return;
   tr.remain.forEach(({wrapper,rg,s,d})=>{
     const e=ease((t-s)/d);
     const [l,top,r,b,dir]=rg;
     let a=top,z=b;
     if(tr.mode==='remove'){
       a=top+(b-top)*e;
     }else if(dir==='up'){
       a=b-(b-top)*e;
     }else if(tr.image===3){
       z=top+(b-top)*e;
     }else{
       a=b-(b-top)*e;
     }
     write(wrapper,'clipPath','inset('+a.toFixed(2)+'% '+(100-r).toFixed(2)+'% '+(100-z).toFixed(2)+'% '+l.toFixed(2)+'%)');
   });
 }

 function renderPiece(p,t){
   const q=clamp((t-p.s)/p.d),e=ease(q);
   let tf='translate3d(0,0,0)',hidden=false;
   switch(p.kind){
    case 'door-off':
      hidden=q>=1;
      tf='perspective(1400px) rotateY('+((p.flip?1:-1)*90*e).toFixed(2)+'deg)';
      break;
    case 'tile-off':
    case 'box-out':
      hidden=q>=1;
      tf='translate3d(0,'+((100-p.y+2)*e).toFixed(2)+'%,0)';
      break;
    case 'slide-out':
      hidden=q>=1;
      tf='translate3d('+((100-p.x+2)*e).toFixed(2)+'%,0,0)';
      break;
    case 'rise':
      hidden=q<=0;
      tf='translate3d(0,'+((1-e)*(100-p.y+1)).toFixed(2)+'%,0)';
      break;
    case 'drop':
      hidden=q<=0;
      if(q<.72){
        const a=out(q/.72);
        tf='translate3d(0,'+(-(1-a)*(p.y+p.h+1)).toFixed(2)+'%,0)';
      }else{
        const a=ease((q-.72)/.28);
        tf='perspective(1400px) rotateY('+((p.x<50?-1:1)*38*(1-a)).toFixed(2)+'deg)';
      }
      break;
    case 'lower':
      hidden=q<=0;
      tf='translate3d(0,'+(-(1-e)*18).toFixed(2)+'%,0)';
      break;
    case 'slab':
      hidden=q<=0;
      tf='translate3d('+(p.dir*(1-e)*(p.dir<0?p.x+p.w+1:101-p.x)).toFixed(2)+'%,0,0)';
      break;
    case 'fridge':
      hidden=q<=0;
      tf='translate3d('+((1-e)*(101-p.x)).toFixed(2)+'%,0,0)';
      break;
   }
   write(p.slot,'hidden',hidden);
   if(!hidden)write(p.slot,'transform',tf);
 }

 function rect(x,y,w,h){
   x/=100;y/=100;w/=100;h/=100;
   return 'M'+x.toFixed(4)+' '+y.toFixed(4)+'h'+w.toFixed(4)+'v'+h.toFixed(4)+'h'+(-w).toFixed(4)+'Z';
 }
 function poly(points){
   return 'M'+points.map(([x,y])=>(x/100).toFixed(4)+' '+(y/100).toFixed(4)).join('L')+'Z';
 }

 // Clip a polygon to an axis-aligned rectangle.
 function clipRect(points,x1,y1,x2,y2){
   const edges=[
    [p=>p[0]>=x1,(a,b)=>[x1,a[1]+(b[1]-a[1])*(x1-a[0])/(b[0]-a[0])]],
    [p=>p[0]<=x2,(a,b)=>[x2,a[1]+(b[1]-a[1])*(x2-a[0])/(b[0]-a[0])]],
    [p=>p[1]>=y1,(a,b)=>[a[0]+(b[0]-a[0])*(y1-a[1])/(b[1]-a[1]),y1]],
    [p=>p[1]<=y2,(a,b)=>[a[0]+(b[0]-a[0])*(y2-a[1])/(b[1]-a[1]),y2]]
   ];
   let output=points;
   for(const [inside,intersect] of edges){
     const input=output;output=[];
     for(let i=0;i<input.length;i++){
       const a=input[i],b=input[(i+1)%input.length];
       // Standard Sutherland-Hodgman iterates polygon order.
     }
     output=[];
     for(let i=0;i<input.length;i++){
       const cur=input[i],prev=input[(i+input.length-1)%input.length];
       if(inside(cur)){
         if(!inside(prev))output.push(intersect(prev,cur));
         output.push(cur);
       }else if(inside(prev))output.push(intersect(prev,cur));
     }
   }
   return output;
 }

 let lastPath='';
 function renderFinish(t){
   let d='';
   for(const tile of tiles){
     const q=clamp((t-tile.s)/tile.d);
     if(q<=0)continue;
     // Each tile lowers into its course from above.
     const e=out(q);
     d+=rect(tile.x,tile.y,tile.w+.08,(tile.h+.08)*e);
   }

   // Golden light enters through the window as broad, hard-edged shafts.
   // Three staggered shafts expand and merge until the whole room is lit.
   const lq=clamp((t-.58)/.42);
   if(lq>0){
     if(lq>=1){
       d=rect(0,0,100,100);
     }else{
       const shafts=5;
       for(let i=0;i<shafts;i++){
         const local=clamp((lq-i*.10)/.60);
         if(local<=0)continue;
         const center=-12+i*28;
         const half= (center>-100? 32:32)*ease(local);
         // slanted shafts
         const pts=[[center-half+24,0],[center+half+24,0],[center+half-24,100],[center-half-24,100]];
         d+=poly(clipRect(pts,0,0,100,100));
       }
     }
   }
   if(!d)d='M0 0Z';
   if(d!==lastPath){path.setAttribute('d',d);lastPath=d;}
 }

 async function init(){
   // Prefer AVIF where supported.
   avif=await new Promise(resolve=>{
     const image=new Image();
     image.onload=()=>resolve(image.width===1 || image.width>0);
     image.onerror=()=>resolve(false);
     image.src='images/hero/stage-1-900.avif';
     // Don't let detection pick a different image; first stage is needed anyway.
   }).catch(()=>false);
   // Avoid loading an extra small image on desktop: use the preloaded responsive image below.
   imgs[0]=await load(0);
   fillA.src=fillSrc(1);
   // Rest load immediately after first paint of the first stage.
   const rest=await Promise.all([1,2,3,4].map(load));
   rest.forEach((im,i)=>imgs[i+1]=im);
   build();
   layout();
   render(Math.max(0,pending),true);
   heroReady=true;
 }
 let pending=0, heroReady=false;

 // Make the first image visible before later stages finish loading.
 async function initFast(){
   const probe=document.createElement('canvas');
   // Use AVIF by default in browsers that support it.
   avif=document.documentElement.dataset.avif!=='0';
   if(!avif)avif=false;
   const first=await loadFirst();
   imgs[0]=first;
   const firstEl=full(0);
   $('#layer-before').appendChild(firstEl);
   fillA.src=fillSrc(1);
   layout();
   positionOnly();
   const rest=await Promise.all([1,2,3,4].map(load));
   rest.forEach((im,i)=>imgs[i+1]=im);
   build();
   layout();
   render(pending,true);
   firstEl.remove();
   heroReady=true;
 }
 async function loadFirst(){
   // Decode the browser-selected AVIF. Fall back to WebP if decoding fails.
   avif=true;
   const im=await load(0);
   if(!im.naturalWidth){
     sources=[];loaded.fill(false);avif=false;
     return load(0);
   }
   return im;
 }
 function positionOnly(){
   const ww=win.clientWidth,wh=win.clientHeight,sw=scene.clientWidth,sh=scene.clientHeight;
   const f=mobile?focalM[0]:focalD[0];
   const left=clamp(ww/2-f*sw,ww-sw,0);
   const top=!mobile?(wh-sh)*.45:(wh-sh)/2;
   scene.style.transform='translate3d('+left+'px,'+top+'px,0)';
 }

 return {
   init:initFast,layout,
   render(p,force){pending=p;if(heroReady)render(p,force);},
   get total(){return total;},
   get motion(){return motion;},
   get segments(){return segments;},
   get touchLayout(){return touchLayout;},
   stagePosition(i){
     if(i<=0)return 0;
     const s=segments[i-1];
     // A little into the following hold keeps the completed stage fully visible.
     const end=s.start+s.len;
     return i===4?end+Math.min(60,(total-motion)/2):end+segments[i].len*.04;
   },
   track,pin
 };
}
