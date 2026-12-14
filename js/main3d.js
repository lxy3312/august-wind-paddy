import * as THREE from './vendor/three.module.js';
import { createWorld } from './world3d.js';
import { createPortrait } from './portrait3d.js';

const $=id=>document.getElementById(id);
const canvas=$('field'), body=document.body;
const clamp=THREE.MathUtils.clamp, mix=THREE.MathUtils.lerp;
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const coarse=matchMedia('(pointer: coarse)');
const buttonIds=['walk','focus','cinema'];
const rawLabels=Object.fromEntries(buttonIds.map(k=>[k,$(k)?.querySelector('span')?.textContent]));
const retina=()=>Math.min(devicePixelRatio||1,coarse.matches?1.45:1.65);
const dayIcon=$('light')?.querySelector('svg')?.innerHTML;
const bundled=globalThis.AUGUST_INLINE;

function restore2D(error){
  console.warn('August: using Canvas fallback.',error);
  const replacement=canvas.cloneNode(false); canvas.replaceWith(replacement);
  body.dataset.engine='canvas'; body.classList.add('legacy');
  
  if(bundled?.fallback){for(const source of bundled.fallback){const s=document.createElement('script');s.textContent=source;body.append(s);}return;}
  let promise=Promise.resolve();
  for(const file of ['world','film','scene'])promise=promise.then(()=>new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='js/'+file+'.js';s.onload=resolve;s.onerror=reject;body.append(s);
  }));
  promise.catch(()=>{$('toast').textContent='此浏览器无法打开场景';$('toast').classList.add('on');});
}

function start(){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!coarse.matches,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.NoToneMapping;
  renderer.setClearColor(0xc6e8ef);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.045,450);
  const world=createWorld(scene,coarse.matches?.68:1);
  const portrait=createPortrait(scene,bundled?.portrait||'assets/headphones.png');
  portrait.ready?.catch(error=>console.warn('August: portrait texture',error));
  const save=$('savePhoto');
  if(save)save.href=bundled?.portrait||'assets/headphones.png';
  body.dataset.engine='webgl';
  const state={x:6.60,y:1.57,z:4.20,yaw:0,pitch:0,fov:46};
  const free={...state};
  const keys=new Set(),touchKeys=new Map();
  const moveAliases={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
  const padMap={forward:'w',back:'s',left:'a',right:'d'};
  let mode='free',evening=false,dusk=0,hide=false,place=false,aspect=1;
  let time=0,last=0,clock=0,inputAt=performance.now(),walkT=0,movieT=0;
  let audioCtx,audio,sounding=false,soundTimer,toastTimer,look,joy,entry,previous,raf=0,renderLost=false;
  let speed=0,phase=0,performanceStart=0,performanceFrames=0,scale=1,frames=0;
  let cx=0,cz=0,joyX=0,joyY=0;
  const vector=new THREE.Vector3(),pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.45);
  const pp=$('guide'),hud=$('ui');

  function defaultShot(){
    const mobile=aspect<.84;
    return point(mobile?5.86:6.60,mobile?1.55:1.57,mobile?4.03:4.20,mobile?-.18:-.53,mobile?1.18:1.12,mobile?.35:.84,mobile?49:44);
  }
  function point(x,y,z,tx,ty,tz,fov){
    return {x,y,z,yaw:Math.atan2(tx-x,z-tz),pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z)),fov};
  }
  function closeShot(){
    return point(-.60,1.50,2.55,aspect<.84?-.05:-.14,1.18,0,aspect<.84?49:45);
  }
  const path=[
    [6.80,1.57,4.12,-.49,1.14,.82,44],
    [5.90,1.55,4.46,-.39,1.14,.60,44],
    [4.08,1.51,3.79,-.29,1.16,.30,44],
    [2.13,1.47,3.00,-.20,1.21,.07,45],
    [.13,1.52,2.73,-.23,1.18,.05,46],
    [-2.25,1.58,4.19,-.53,1.19,-.04,45],
    [-6.00,1.65,6.63,-.73,1.19,-.02,44]
  ];
  const cinemaLines=path[0].map((_,i)=>new THREE.CatmullRomCurve3(path.map((p,j)=>new THREE.Vector3(j,p[i],0)),false,'catmullrom',.45));
  function cinematic(t){
    const u=clamp(t/42.4,0,1);
    const p=cinemaLines.map(line=>line.getPoint(u*u*(3-2*u)).y);
    const slip=clamp((u-.67)/.33),eased=slip*slip*(3-2*slip);
    const lateral=Math.atan2(p[2],p[0]);
    p[3]+=Math.sin(lateral)*eased*.62;p[5]-=Math.cos(lateral)*eased*.62;
    p[4]-=Math.sin(Math.PI*u)**2*.23;
    if(aspect<.84){p[3]*=.65;p[5]*=.71;p[6]+=5;}
    return point(...p);
  }
  function blendState(to,alpha){
    for(const k of ['x','y','z','pitch','fov'])state[k]=mix(state[k],to[k],alpha);
    state.yaw+=angle(state.yaw,to.yaw)*alpha;
  }
  function setPressed(id,v){$(id)?.setAttribute('aria-pressed',String(v));}
  function wake(){inputAt=performance.now();body.classList.remove('idle');}
  function updateModeControls(){
    for(const [id,selected,label] of [['walk',mode==='walk','停下'],['focus',mode==='close','远景'],['cinema',mode==='cinema','退出运镜']]){
      setPressed(id,selected);const el=$(id)?.querySelector('span');if(el)el.textContent=selected?label:rawLabels[id];
    }
    body.dataset.mode=mode;
  }
  function toast(s){
    if(hide)return;
    clearTimeout(toastTimer);const e=$('toast');e.textContent=s;e.classList.add('on');
    toastTimer=setTimeout(()=>e.classList.remove('on'),1550);
  }
  function enter(name){
    wake(); if(name===mode){manual(true);return;}
    if(mode==='free')previous={...free}; else previous=null;
    mode=name; entry={...state};movieT=0;walkT=0;updateModeControls();
  }
  function manual(returnPrevious=false){
    if(mode==='free')return;
    Object.assign(free,returnPrevious&&mode==='close'&&previous?previous:state);
    mode='free';updateModeControls();wake();
  }
  function toggleTime(){
    wake();evening=!evening;const e=$('light');if(!e)return;
    e.querySelector('span').textContent=evening?'18:12':'14:30';
    if(e.querySelector('small'))e.querySelector('small').textContent=evening?'傍晚':'午后';
    e.title=(evening?'切换到午后':'切换到傍晚')+' (T)';e.setAttribute('aria-label',e.title);
    e.querySelector('svg').innerHTML=evening?'<path d="M2 16h20M6 20h12M6 16a6 6 0 1 1 12 0M12 3v3M3 8l2 2m16-2-2 2"/>':dayIcon;
    setPressed('light',evening);
  }
  function pure(next=!hide){
    hide=next;body.classList.toggle('no-ui',hide);body.classList.toggle('hidden',hide);
    hud.inert=hide;const button=$('wake');if(button){button.tabIndex=hide?0:-1;button.setAttribute('aria-hidden',String(!hide));}
    if(hide){pp.close();$('toast').classList.remove('on');}
    wake();
  }
  function reset(silent=false){
    clear();mode='free';previous=null;Object.assign(free,defaultShot());cx=cz=0;speed=0;phase=0;place=false;
    if($('place'))$('place').textContent='走到田埂';updateModeControls();
    if(!silent){pp.close();wake();toast('已回到起点');}
  }
  function switchPlace(){
    manual();place=!place;
    Object.assign(free,place?point(7.25,1.56,3.9,7.1,1.28,-15,aspect<.84?53:44):defaultShot());
    $('place').textContent=place?'走回青田':'走到田埂';pp.close();wake();
  }
  function fullscreen(){
    wake();
    if(!document.fullscreenEnabled){pure();return;}
    (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('当前窗口不能全屏'));
  }
  function openHelp(){clear();wake();if(!pp.open)pp.showModal();}
  async function toggleAudio(){
    wake();clearTimeout(soundTimer);
    try{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC||!window.makeSummerAudio)throw Error('Web Audio unavailable');
      if(!sounding){
        audioCtx??=new AC();
        const pending=audioCtx.resume();
        audio??=window.makeSummerAudio(audioCtx);
        sounding=true;setPressed('sound',true);await pending;if(sounding)audio.set(.74);
      }else{
        sounding=false;audio?.set(0);setPressed('sound',false);
        soundTimer=setTimeout(()=>{if(!sounding)audioCtx.suspend().catch(()=>{});},800);
      }
      $('sound').title=(sounding?'关闭':'打开')+'蝉鸣与风声 (M)';
    }catch(e){console.warn(e);sounding=false;setPressed('sound',false);toast('点一下蝉鸣按钮重试');}
  }
  function gust(x,y){
    pointer.set(x/innerWidth*2-1,1-y/innerHeight*2);
    camera.updateMatrixWorld();ray.setFromCamera(pointer,camera);
    if(!ray.ray.intersectPlane(ground,vector)||vector.distanceToSquared(camera.position)>625)
      ray.ray.at(6,vector);
    world.gust(vector.x,vector.z,clock);
    if(sounding)audio?.gust(pointer.x,.90);
  }
  function stopJoy(){
    const stick=$('stick');if(stick){stick.style.display='none';stick.firstElementChild.style.transform='';}
    joy=null;joyX=joyY=0;
  }
  function clear(){keys.clear();touchKeys.clear();look=null;stopJoy();}
  function noteTouch(x,y){
    if(hide){pure(false);return true;}wake();return false;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(noteTouch(e.clientX,e.clientY))return;
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType==='touch'&&e.clientX<innerWidth*.37&&e.clientY>innerHeight*.62&&!joy){
      joy={id:e.pointerId,x:e.clientX,y:e.clientY};const stick=$('stick');if(stick)Object.assign(stick.style,{display:'flex',left:joy.x+'px',top:joy.y+'px'});
    }else if(!look)look={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch'&&!hide)wake();
    if(joy?.id===e.pointerId){
      wake();const x=e.clientX-joy.x,y=e.clientY-joy.y,r=Math.max(36,Math.hypot(x,y));
      joyX=x/r;joyY=-y/r;if(Math.abs(joyX)+Math.abs(joyY)>.07)manual();
      const stick=$('stick');if(stick)stick.firstElementChild.style.transform=`translate(${joyX*25}px,${-joyY*25}px)`;return;
    }
    if(look?.id!==e.pointerId)return;
    if(!look.moved&&Math.hypot(e.clientX-look.ox,e.clientY-look.oy)<4)return;
    manual();look.moved=true;wake();
    const sens=e.pointerType==='touch'?.00355:.00245;
    free.yaw-=(e.clientX-look.x)*sens;
    free.pitch=clamp(free.pitch+(e.clientY-look.y)*sens*.78,-.63,.67);
    look.x=e.clientX;look.y=e.clientY;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(look?.id===e.pointerId){if(!look.moved&&type==='pointerup')gust(e.clientX,e.clientY);look=null;}
    if(joy?.id===e.pointerId){if(Math.abs(joyX)+Math.abs(joyY)<.09&&type==='pointerup')gust(e.clientX,e.clientY);stopJoy();}
  });
  for(const button of document.querySelectorAll('[data-move]')){
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,padMap[button.dataset.move]);manual();wake();});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>touchKeys.delete(e.pointerId));
  }
  const actions={walk:()=>enter('walk'),focus:()=>enter('close'),cinema:()=>enter('cinema'),light:toggleTime,sound:toggleAudio,
    full:fullscreen,hide:()=>pure(true),wake:()=>pure(false),help:openHelp,back:()=>reset(),place:switchPlace};
  for(const [id,fn] of Object.entries(actions))$(id)?.addEventListener('click',fn);
  hud.addEventListener('focusin',wake);hud.addEventListener('pointermove',wake);
  pp.addEventListener('click',e=>{if(e.target===pp)pp.close();});
  document.addEventListener('fullscreenchange',()=>setPressed('full',!!document.fullscreenElement));
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||pp.open)return;
    const raw=e.key.toLowerCase(),k=moveAliases[raw]||raw;
    if(['w','a','s','d','shift'].includes(k)){e.preventDefault();manual();keys.add(k);wake();return;}
    if(e.repeat||(k===' '&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')))return;
    const fn={' ':actions.walk,c:actions.focus,p:actions.cinema,t:toggleTime,m:toggleAudio,f:fullscreen,v:switchPlace,
      h:()=>pure(),r:()=>reset(),'?':openHelp,escape:()=>{if(hide)pure(false);else manual();}}[k];
    if(fn){e.preventDefault();fn();}
  });
  window.addEventListener('keyup',e=>{const raw=e.key.toLowerCase();keys.delete(moveAliases[raw]||raw);});
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{
    clear();last=0;
    if(document.hidden){
      cancelAnimationFrame(raf);raf=0;if(audioCtx&&sounding)audioCtx.suspend().catch(()=>{});
    }else{
      if(audioCtx&&sounding)audioCtx.resume().catch(()=>{});if(!raf&&!renderLost)raf=requestAnimationFrame(frame);
    }
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderLost=true;cancelAnimationFrame(raf);raf=0;});
  canvas.addEventListener('webglcontextrestored',()=>{renderLost=false;last=0;if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);});
  function size(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),old=aspect;aspect=w/h;
    camera.aspect=aspect;renderer.setPixelRatio(Math.min(retina()*scale,Math.sqrt(1920000/(w*h))));
    renderer.setSize(w,h,false);camera.updateProjectionMatrix();
    if(frames===0)Object.assign(state,defaultShot());
    if(mode==='free'&&Math.abs(free.x-defaultShot().x)<1&&Math.abs(free.z-defaultShot().z)<1&&((old<.84)!==(aspect<.84)))Object.assign(free,defaultShot());
  }
  window.addEventListener('resize',size);window.visualViewport?.addEventListener('resize',size);
  size();reset(true);Object.assign(state,free);

  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const grit=tile.getContext('2d');const pixel=grit.createImageData(128,128);
  for(let i=0;i<pixel.data.length;i+=4){const g=Math.round(70+Math.random()*115);pixel.data[i]=pixel.data[i+1]=pixel.data[i+2]=g;pixel.data[i+3]=255;}
  grit.putImageData(pixel,0,0);if($('grain'))$('grain').style.backgroundImage='url('+tile.toDataURL()+')';

  function held(k){return keys.has(k)||Array.from(touchKeys.values()).includes(k);}
  function frame(ms){
    raf=0;if(document.hidden||renderLost)return;
    const dt=last?Math.min((ms-last)/1000,.05):1/60;last=ms;time+=dt;clock+=dt*(reduced.matches?.48:1);
    dusk=mix(dusk,Number(evening),1-Math.exp(-dt*2.25));
    const grade=dusk>.97?'evening':dusk<.03?'day':'transition';if(body.dataset.grade!==grade)body.dataset.grade=grade;
    const x=Number(held('d'))-Number(held('a'))+joyX,z=Number(held('w'))-Number(held('s'))+joyY;
    const mag=Math.hypot(x,z),nominal=mode==='walk'?.8:held('shift')?2.4:1.43;
    const wanted=mode==='walk'?1:Math.min(1,mag);
    speed=mix(speed,wanted*nominal,1-Math.exp(-dt*5.4));
    phase+=dt*speed*6.6;
    if(mode==='free'){
      const denom=Math.max(mag,1),dx=x/denom,dz=z/denom;
      let vx=(Math.cos(free.yaw)*dx+Math.sin(free.yaw)*dz)*nominal;
      let vz=(Math.sin(free.yaw)*dx-Math.cos(free.yaw)*dz)*nominal;
      cx=mix(cx,vx,1-Math.exp(-dt*7.2));cz=mix(cz,vz,1-Math.exp(-dt*7.2));
      free.x=clamp(free.x+cx*dt,-43,43);free.z=clamp(free.z+cz*dt,-62,59);
      const d=Math.hypot(free.x,free.z);if(d<1.26){if(d>.001){free.x*=1.26/d;free.z*=1.26/d;}else free.z=1.26;}
      free.fov=aspect<.84?49:44;
      const t=reduced.matches?Math.min(1,dt*30):1-Math.exp(-dt*7.5);
      blendState(free,t);
    }else if(mode==='close'){
      movieT+=dt;
      const dest=closeShot(),a0=Math.atan2(entry.x,entry.z),a1=Math.atan2(dest.x,dest.z);
      const t=clamp(movieT/2.35,0,1),z=t*t*(3-2*t),a=a0+angle(a0,a1)*z;
      const r=mix(Math.hypot(entry.x,entry.z),Math.hypot(dest.x,dest.z),z);
      if(t<1){
        dest.x=r*Math.sin(a);dest.z=r*Math.cos(a);dest.y=mix(entry.y,dest.y,z);
        const facing=point(dest.x,dest.y,dest.z,aspect<.84?-.05:-.14,1.18,0,dest.fov);
        dest.yaw=entry.yaw+angle(entry.yaw,facing.yaw)*clamp(z*1.25,0,1);dest.pitch=mix(entry.pitch,facing.pitch,z);
      }
      blendState(dest,1-Math.exp(-dt*7.6));
    }else if(mode==='cinema'){
      movieT+=dt;const t=clamp((movieT-2.15)/4.05,0,1),f=t*t*(3-2*t);
      const shot=cinematic(movieT-2.6);
      if(f<1){for(const k of ['x','y','z','pitch','fov'])shot[k]=mix(entry[k],shot[k],f);shot.yaw=entry.yaw+angle(entry.yaw,shot.yaw)*f;}
      blendState(shot,1-Math.exp(-dt*7));
      if(movieT>=50)manual();
    }else{
      walkT+=dt;
      const base=entry.yaw;
      const b=Math.sin(walkT*.11)*.24;
      const x=clamp(entry.x+Math.sin(base)*walkT*.68+Math.cos(base)*b,-33,33);
      const z=clamp(entry.z-Math.cos(base)*walkT*.68+Math.sin(base)*b,-50,50);
      const d=Math.hypot(x,z);
      const trial={...entry,x:d<1.55?(x||1e-3)*1.55/Math.max(.01,d):x,z:d<1.55?z*1.55/Math.max(.01,d):z,y:1.54,
        yaw:base+b*.30,pitch:mix(entry.pitch,-.076,Math.min(walkT*.22,1))};
      blendState(trial,1-Math.exp(-dt*3.7));
      if(walkT>64)manual();
    }
    const bob=reduced.matches?0:Math.min(speed*.009,.022)*Math.sin(phase);
    const breath=reduced.matches?0:Math.sin(clock*.84)*.005;
    const roll=reduced.matches?0:-.013+Math.sin(clock*.48)*.0026+Math.sin(phase*.5)*Math.min(speed*.002,.0048)+(mode==='cinema'?.019*Math.sin(movieT*.21-.9):0);
    camera.position.set(state.x,state.y+bob+breath,state.z);
    camera.rotation.set(state.pitch,-state.yaw,roll,'YXZ');
    if(Math.abs(camera.fov-state.fov)>.025){camera.fov=state.fov;camera.updateProjectionMatrix();}
    world.update(clock,camera,dusk,place?1:0);portrait.update(clock,camera,dusk);
    if(sounding)audio?.update?.(time,dusk,Math.min(speed/1.5,1),state.yaw);
    renderer.render(scene,camera);
    if(!hide&&!pp.open&&ms-inputAt>4700&&!hud.querySelector(':focus-visible')&&!keys.size&&!touchKeys.size&&!look&&!joy)body.classList.add('idle');
    if(!performanceStart)performanceStart=ms;
    performanceFrames++;frames++;
    if(ms-performanceStart>3500){
      const actual=performanceFrames*1000/(ms-performanceStart);
      if(actual<36&&scale>.58){scale=Math.max(.58,scale*.86);size();}
      performanceStart=ms;performanceFrames=0;
    }
    if(frames===1)body.dataset.ready='true';
    const stage=mode==='cinema'?(movieT<2.6?'hold':movieT<19?'approach':movieT<36?'side':'release'):'still';if(body.dataset.stage!==stage)body.dataset.stage=stage;
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
}
try{start();}catch(error){restore2D(error);}
