// Direction-only section locking. ScrollTrigger snap zones decide when to settle.
export function initLock({gsap,ScrollTrigger,getLenis,getPoints,isBlocked}){
 const ease=gsap.parseEase('power3.inOut');
 let active=null, armed=false, dir=0, touching=false, pointer=false;
 let lastInput=-Infinity,lastMove=-Infinity,retry=0,cache=null;
 let touchesX=0,touchesY=0;
 const log=[];window.__snapLog=log;

 const maxY=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
 const points=()=>cache||(cache=getPoints());
 window.__snapState=()=>({active:active?.label||null,dir,armed,points:points().map(p=>({label:p.label,y:Math.round(p.y),r:Math.round(p.radius)}))});

 function cancel(stop=true){
   clearTimeout(retry);retry=0;
   if(!active)return;
   const a=active;active=null;
   if(a.tween)a.tween.kill();
   const l=getLenis();
   if(stop&&l&&a.lenis)l.scrollTo(window.scrollY,{immediate:true,force:true});
 }
 function finish(a){
   if(active!==a)return;
   active=null;armed=false;lastMove=performance.now();
   log.push({ev:'finish',label:a.label,y:Math.round(window.scrollY)});
 }
 function blocked(){
   if(!armed||active||isBlocked())return true;
   const el=document.activeElement;
   return !!(el&&el.matches&&el.matches('input,textarea,select,[contenteditable="true"]'));
 }
 function waiting(){
   const now=performance.now(),l=getLenis();
   if(touching||pointer||ScrollTrigger.isRefreshing)return true;
   if(now-lastInput<200||now-lastMove<200)return true;
   if(l&&Math.abs(l.targetScroll-l.animatedScroll)>3)return true;
   return false;
 }
 function choose(){
   const y=window.scrollY;
   let best=null,bd=Infinity;
   if(!dir)return null;
   for(const p of points()){
     const delta=p.y-y,d=Math.abs(delta);
     if(d<2||d>p.radius)continue;
     const ahead=Math.sign(delta)===dir;
     // Never pull the visitor backward. Only a tiny overshoot may settle,
     // and even then we leave the page where the visitor stopped if it is negligible.
     if(!ahead)continue;
     if(d<bd){best=p;bd=d;}
   }
   return best;
 }
 function start(p){
   if(active)return;
   const from=window.scrollY;
   const target=Math.max(0,Math.min(maxY(),Math.round(p.y)));
   if(Math.abs(target-from)<=2)return;
   const duration=.9+.4*Math.min(1,Math.abs(target-from)/(window.innerHeight*.28));
   const l=getLenis();
   const a={label:p.label,lenis:!!l,tween:null};
   active=a;
   log.push({ev:'start',label:p.label,from:Math.round(from),to:target,dir});
   if(l){
     if(Math.abs(l.animatedScroll-from)>1)l.scrollTo(from,{immediate:true,force:true});
     l.scrollTo(target,{duration,easing:ease,lock:false,onComplete:()=>finish(a)});
   }else{
     const s={y:from};
     a.tween=gsap.to(s,{y:target,duration,ease:'power3.inOut',
       onUpdate:()=>window.scrollTo({top:s.y,left:0,behavior:'instant'}),
       onComplete:()=>{window.scrollTo({top:target,left:0,behavior:'instant'});finish(a);}});
   }
 }
 function schedule(){
   if(retry||!armed||active)return;
   retry=setTimeout(()=>{
     retry=0;
     if(blocked())return;
     if(waiting()){schedule();return;}
     const p=choose();
     if(p)start(p);else armed=false;
   },200);
 }
 function suppress(){cancel(false);armed=false;dir=0;}

 const pc={passive:true,capture:true};
 function input(e){
   if(e.type==='pointerdown'&&e.pointerType!=='mouse')return;
   const target=e.target;
   // Scrolling inside a nested horizontal track or the menu shouldn't move the page.
   cancel(true);
   lastInput=performance.now();

   if(e.type==='wheel'){
     if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){armed=false;return;}
     if(e.deltaY)dir=Math.sign(e.deltaY);
   }else if(e.type==='touchstart'){
     touching=e.touches.length>0;
     if(e.touches[0]){touchesX=e.touches[0].clientX;touchesY=e.touches[0].clientY;}
     dir=0;armed=false;return;
   }else if(e.type==='touchmove'){
     touching=e.touches.length>0;
     if(e.touches[0]){
       const dx=e.touches[0].clientX-touchesX,dy=touchesY-e.touches[0].clientY;
       if(Math.abs(dy)>5&&Math.abs(dy)>=Math.abs(dx))dir=Math.sign(dy);
       else if(Math.abs(dx)>6&&Math.abs(dx)>Math.abs(dy)){dir=0;armed=false;return;}
     }
   }else if(e.type==='keydown'){
     if(['ArrowDown','PageDown','End'].includes(e.key))dir=1;
     else if(['ArrowUp','PageUp','Home'].includes(e.key))dir=-1;
     else if(e.key===' ')dir=e.shiftKey?-1:1;
     else return;
   }else if(e.type==='pointerdown'){
     // Mouse scrollbar dragging: follow the resulting scroll direction.
     pointer=true;armed=false;dir=0;
     return;
   }
   if(target&&target.closest&&target.closest('#menu,.estimate-form input,textarea,select')){armed=false;return;}
   if(dir){armed=true;schedule();}
 }
 ['wheel','touchstart','touchmove','pointerdown'].forEach(t=>window.addEventListener(t,input,pc));
 ['touchend','touchcancel'].forEach(t=>window.addEventListener(t,e=>{
   touching=e.touches.length>0;lastInput=performance.now();if(armed)schedule();
 },pc));
 ['pointerup','pointercancel'].forEach(t=>window.addEventListener(t,e=>{
   if(e.pointerType==='mouse'){pointer=false;lastInput=performance.now();}
 },pc));
 window.addEventListener('keydown',e=>{
   if(!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key))return;
   if(e.target.closest&&e.target.closest('input,textarea,select,button,summary,[contenteditable="true"],#track-viewport')){
     if(!e.target.closest('#track-viewport')||['ArrowLeft','ArrowRight'].includes(e.key)){
       if(e.target.closest('input,textarea,select')){suppress();return;}
       if(e.key===' '&&e.target.closest('button,summary'))return;
     }
   }
   input(e);
 },pc);

 let lastY=window.scrollY;
 window.addEventListener('scroll',()=>{
   const y=window.scrollY;
   if(Math.abs(y-lastY)>.4){
     if(pointer&&!active){
       dir=Math.sign(y-lastY);
       armed=true;schedule();
     }
     lastY=y;
     if(!active)lastMove=performance.now();
   }
 },{passive:true});
 window.addEventListener('blur',()=>{touching=false;pointer=false;});
 document.addEventListener('focusin',e=>{
   if(e.target.matches&&e.target.matches('input,textarea,select,[contenteditable="true"]'))suppress();
 });
 document.addEventListener('click',e=>{
   if(e.target.closest&&e.target.closest('a,button,summary'))suppress();
 },true);
 window.addEventListener('hashchange',suppress);

 let zones=[],rebuildTimer=0;
 function build(){
   zones.forEach(z=>z.kill());zones=[];cache=null;
   points().forEach(p=>{
     zones.push(ScrollTrigger.create({
       trigger:document.body,
       start:Math.max(0,p.y-p.radius),
       end:Math.max(1,p.y+p.radius),
       snap:{
         snapTo:(progress,self)=>{
           if(blocked())return progress;
           if(waiting()){schedule();return progress;}
           const chosen=choose();
           if(!chosen)return progress;
           self._mvcPoint=chosen;
           return (chosen.y-self.start)/Math.max(1,self.end-self.start);
         },
         delay:.2,duration:{min:.9,max:1.3},ease:'power3.inOut',inertia:false,directional:false,
         onStart:(self,tween)=>{
           if(tween)tween.kill();
           self.tweenTo.tween=0;
           const chosen=self._mvcPoint;self._mvcPoint=null;
           if(!chosen||blocked())return;
           if(waiting()){schedule();return;}
           clearTimeout(retry);retry=0;
           start(chosen);
         }
       }
     }));
   });
 }
 ScrollTrigger.addEventListener('refresh',()=>{
   cache=null;clearTimeout(rebuildTimer);
   rebuildTimer=setTimeout(build,250);
 });
 rebuildTimer=setTimeout(build,300);
 return {
   suppress,
   destroy(){cancel(false);zones.forEach(z=>z.kill());clearTimeout(rebuildTimer);}
 };
}
