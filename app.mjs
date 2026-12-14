import * as THREE from './vendor/three.module.js';
import {summerSound} from './audio.mjs';

const $=id=>document.getElementById(id);
const canvas=$('field'),enter=$('enter'),bank=$('bank'),near=$('focus'),notice=$('notice');
const body=document.body;
const coarse=matchMedia('(pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=THREE.MathUtils.clamp, mix=THREE.MathUtils.lerp;
const sceneReview=new URLSearchParams(location.search).get('shot');
const marks=['opening','close','path','front','side','back','stems'];
const meter=summerSound();
const set=state=>{body.dataset.state=state;};
const say=text=>{notice.hidden=false;notice.textContent=text;};
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:!coarse,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.NoToneMapping;
  start(await import('./world.mjs'));
} catch(error) {
  console.error(error);
  body.dataset.error=String(error?.message||error);
  set('blocked');
  say(renderer?'场景未能启动。请刷新后再试。':'未能启动 WebGL 2，请用启用了硬件加速的 Edge 或 Chrome 打开。');
}

function start({cameraMark,between,releaseWeight,fit,assemble}){
  const world=assemble({mobile:coarse}),ground=world.terrain;
  const camera=new THREE.PerspectiveCamera(55,1,.046,1690);
  const desired=new THREE.Vector2(),velocity=new THREE.Vector2(),ray=new THREE.Vector3();
  const keys=new Set(),fingers=new Map();
  const groundAt=(x,z)=>ground.walkHeightAt?.(x,z)??ground.heightAt(x,z);
  let review=marks.includes(sceneReview),preset=review?sceneReview:'opening';
  let aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  let pose=cameraMark(preset,aspect,world),launch={...pose},transition=null;
  let active=false,ready=false,fail=false,pending=false,quality=1;
  let travel=0,foot=0,crouch=0,gait=0,muted=false,sinceResize=0;
  let time=0,frames=0,previous=0,rateAge=0,rateCount=0;
  let lastTouch=null;

  function clear(){
    keys.clear();fingers.clear();velocity.set(0,0);lastTouch=null;gait=0;
  }
  function buttons(){
    const isClose=preset==='close',isPath=preset==='path',free=preset==='free';
    near.setAttribute('aria-pressed',String(isClose));bank.setAttribute('aria-pressed',String(isPath));
    near.lastElementChild.textContent=isClose?'远景':free?'开场':'近景';
    near.title=isClose?'回到远景 (C)':free?'回到开场 (C)':'看近景 (C)';
    bank.lastElementChild.textContent=isPath?'青田':'田埂';
    bank.title=isPath?'回到青田 (V)':'到田埂 (V)';
    body.dataset.view=preset;
  }
  function choose(name,animate=true){
    if(fail)return;
    const dest=cameraMark(name,aspect,world);
    const canDolly=!reduced&&animate&&!active&&
      (preset==='opening'||preset==='close')&&(name==='opening'||name==='close');
    transition=canDolly?{from:{...pose},dest,elapsed:0}:null;
    if(!transition)pose={...dest};
    preset=name;launch={...dest};travel=foot=crouch=0;
    clear();buttons();
    if(!active){
      body.dataset.resumed='false';
      enter.lastElementChild.textContent='进入稻田';
    }
  }
  function changeFocus(){if(ready&&!active)choose(preset==='close'||preset==='free'?'opening':'close');}
  function changeBank(){if(ready&&!active)choose(preset==='path'?'opening':'path');}
  near.addEventListener('click',changeFocus);
  bank.addEventListener('click',changeBank);
  function resize(){
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    aspect=width/height;
    const fresh=cameraMark(preset,aspect,world);
    if(!active&&preset!=='free'){
      transition=null;pose={...fresh};launch={...fresh};travel=crouch=0;
    }else{
      pose.aspect=launch.aspect=aspect;
      pose.fov=launch.fov=fresh.fov;
    }
    const dpr=devicePixelRatio||1;
    const scale=coarse?Math.min(1.32,dpr):Math.min(1.50,Math.max(1.25,dpr));
    const budget=coarse?1600000:2750000;
    renderer.setPixelRatio(Math.min(scale,Math.sqrt(budget/(width*height)))*quality);
    renderer.setSize(width,height,false);
    body.dataset.renderScale=quality.toFixed(2);sinceResize=0;
  }
  resize();buttons();
  window.addEventListener('resize',resize);
  function enterChange(yes){
    active=yes;pending=false;notice.hidden=true;clear();
    set(yes?'inside':'ready');
    if(yes){
      // If someone clicks during a dolly, take control exactly where it is.
      if(transition){transition=null;preset='free';launch={...pose};travel=0;}
      review=false;
      if(!muted)meter.enable();
    }else{
      meter.pause();
      body.dataset.resumed='true';enter.lastElementChild.textContent='继续';
      buttons();enter.focus({preventScroll:true});
    }
  }
  function lockError(e){
    if(active||fail)return;
    pending=false;meter.pause();
    body.dataset.pointerError=e?.name||'PointerLockUnavailable';
    say('鼠标未锁定。请在独立的桌面浏览器标签中打开，再点击进入。');
  }
  function enterField(){
    if(!ready||active||pending||fail)return;
    pending=true;notice.hidden=true;canvas.focus({preventScroll:true});
    if(coarse){enterChange(true);return;}
    try{
      if(!canvas.requestPointerLock){lockError();return;}
      const request=canvas.requestPointerLock();
      if(!muted)meter.enable();
      request?.catch?.(lockError);
    }catch(error){lockError(error);}
  }
  function release(){
    if(coarse)enterChange(false);
    else if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  enter.addEventListener('click',enterField);
  document.addEventListener('pointerlockchange',()=>{
    if(!coarse&&!fail)enterChange(document.pointerLockElement===canvas);
  });
  document.addEventListener('pointerlockerror',()=>lockError());
  function freeLook(dx,dy,rate){
    if(!dx&&!dy)return;
    pose.yaw-=clamp(dx,-320,320)*rate;
    pose.pitch=clamp(pose.pitch-clamp(dy,-320,320)*rate,-1.31,1.15);
    preset='free';
  }
  document.addEventListener('mousemove',e=>{
    if(active&&!coarse)freeLook(e.movementX,e.movementY,.00193);
  });
  const moveKey=/^(Key[WASDQ]|Arrow(Left|Right|Up|Down)|Shift(Left|Right))$/;
  document.addEventListener('keydown',e=>{
    if(!ready||fail||e.ctrlKey||e.metaKey||e.altKey)return;
    if(active&&e.code==='Escape'){release();return;}
    if(!e.repeat){
      if(e.code==='KeyR'){choose('opening',false);return;}
      if(!active&&e.code==='KeyC'){changeFocus();return;}
      if(!active&&e.code==='KeyV'){changeBank();return;}
      if(e.code==='KeyM'){muted=!muted;if(muted)meter.pause();else if(active)meter.enable();return;}
    }
    if(!active||!moveKey.test(e.code))return;
    e.preventDefault();keys.add(e.code);
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{clear();meter.pause();});
  window.addEventListener('focus',()=>{if(active&&!muted)meter.enable();});
  document.addEventListener('visibilitychange',()=>{previous=0;if(document.hidden){clear();meter.pause();}else if(active&&!muted)meter.enable();});

  if(coarse){
    $('help').textContent='左下拖动行走 · 右侧环顾 · 双指轻点退出';
    canvas.addEventListener('pointerdown',e=>{
      if(!active||e.pointerType!=='touch')return;
      canvas.setPointerCapture(e.pointerId);
      const walk=e.clientX<innerWidth*.46&&e.clientY>innerHeight*.45;
      fingers.set(e.pointerId,{walk,x:e.clientX,y:e.clientY,dx:0,dy:0});
      if(fingers.size===2)lastTouch=e.timeStamp;
    });
    canvas.addEventListener('pointermove',e=>{
      const p=fingers.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(dx*dx+dy*dy>16)lastTouch=null;
      if(p.walk){p.dx=clamp(dx/48,-1,1);p.dy=clamp(dy/48,-1,1);}
      else{freeLook(dx,dy,.0039);p.x=e.clientX;p.y=e.clientY;}
    });
    canvas.addEventListener('pointerup',e=>{
      const wasPair=fingers.size===2;fingers.delete(e.pointerId);
      if(active&&wasPair&&lastTouch!==null&&e.timeStamp-lastTouch<270)release();
      lastTouch=null;
    });
    for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>fingers.delete(e.pointerId));
  }
  canvas.addEventListener('click',()=>{
    if(review)return;
    if(!active){enterField();return;}
    if(coarse)return;
    // Intersect the centre of the lens with the crop tops, rather than
    // always planting the impulse the same number of metres in front.
    ray.set(0,0,.5).unproject(camera).sub(camera.position).normalize();
    const reach=ray.y<-.065?clamp((.8-camera.position.y)/ray.y,1.05,7.5):5.2;
    world.rice?.gust?.(pose.x+ray.x*reach,pose.z+ray.z*reach);
    if(!muted)meter.gust();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();fail=true;meter.pause();if(active)release();
    set('blocked');say('WebGL 已中断，请刷新页面。');
  });
  const held=(a,b)=>Number(keys.has(a)||keys.has(b));
  function walk(dt){
    desired.set(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),held('KeyS','ArrowDown')-held('KeyW','ArrowUp'));
    for(const p of fingers.values())if(p.walk){desired.x+=p.dx;desired.y+=p.dy;break;}
    const low=keys.has('KeyQ');
    if(desired.lengthSq()>1)desired.normalize();
    desired.multiplyScalar(low?.48:held('ShiftLeft','ShiftRight')?2.16:1.42);
    velocity.lerp(desired,1-Math.exp(-8*dt));
    const oldX=pose.x,oldZ=pose.z;
    const a=Math.cos(pose.yaw),b=Math.sin(pose.yaw);
    const dx=(velocity.x*a+velocity.y*b)*dt,dz=(velocity.y*a-velocity.x*b)*dt;
    const allowed=(x,z)=>ground.walkable?.(x,z)!==false&&Math.hypot(x-world.feet.x,z-world.feet.z)>.61;
    if(allowed(oldX+dx,oldZ+dz)){pose.x+=dx;pose.z+=dz;}
    else{
      if(allowed(oldX+dx,oldZ))pose.x+=dx;
      if(allowed(pose.x,oldZ+dz))pose.z+=dz;
    }
    const distance=Math.hypot(pose.x-oldX,pose.z-oldZ);
    travel+=distance;foot+=distance;
    if(distance>1e-5||low)preset='free';
    const floor=groundAt(pose.x,pose.z);
    const release=releaseWeight(travel,launch.y-groundAt(launch.x,launch.z));
    crouch=mix(crouch,Number(low),1-Math.exp(-6.9*dt));
    if(crouch<.001)crouch=0;
    // Retain a little more field than sky at the natural eye line. Do not
    // reframe the bank, or overwrite a free user's pitch.
    const eyeShift=launch.shift<-.025?-.055:0;
    pose.shift=mix(eyeShift,launch.shift,release)*(1-crouch);
    pose.roll=launch.roll*release*(1-crouch);
    const eye=floor+mix(1.67,launch.y-groundAt(launch.x,launch.z),release);
    pose.y=mix(pose.y,mix(eye,floor+.36,crouch),1-Math.exp(-15*dt));
    gait=mix(gait,Math.min(1,distance/Math.max(.001,dt)),1-Math.exp(-10*dt));
    if(!muted){
      const path=clamp(1.55-Math.abs(pose.z-ground.trackAt(pose.x)),0,1);
      meter.step(distance,path);meter.wind(time,pose.x,pose.z,pose.yaw,path);
    }
  }
  function tick(now){
    if(fail)return;
    const dt=previous?clamp((now-previous)/1000,0,.08):0;
    previous=now;
    if(document.hidden){requestAnimationFrame(tick);return;}
    time+=dt*(reduced?.45:1);sinceResize+=dt;
    if(active)walk(dt);
    else if(transition){
      transition.elapsed+=dt;
      const u=clamp(transition.elapsed/.90,0,1);
      pose=between(transition.from,transition.dest,u);
      if(u===1){pose={...transition.dest};transition=null;}
    }
    const extra=review||reduced?0:active?
      Math.sin(foot*9.8)*.011*gait*(1-crouch):
      (preset==='free'?0:.0075*Math.sin(.72*time));
    fit(camera,pose);
    if(extra){camera.position.y+=extra;camera.updateMatrixWorld(true);}
    world.update(time,camera);
    renderer.render(world.scene,camera);
    if(!ready){
      ready=true;
      for(const button of [enter,near,bank])button.disabled=false;
      body.dataset.ready='true';body.dataset.engine='webgl2';
      body.dataset.revision='aether-afternoon-1';
      set(review?'review':'ready');
    }
    if(frames++%6===0){
      body.dataset.camera=[pose.x,pose.y,pose.z,pose.yaw,pose.pitch].map(v=>v.toFixed(3)).join(',');
      body.dataset.calls=renderer.info.render.calls;body.dataset.triangles=renderer.info.render.triangles;
      body.dataset.pointerLocked=String(document.pointerLockElement===canvas);
      body.dataset.view=preset;
    }
    if(!rateCount)rateAge=now;
    rateCount++;
    if(now-rateAge>1800&&rateCount>=5){
      const fps=(rateCount-1)*1000/(now-rateAge);body.dataset.fps=fps.toFixed(1);
      if(!review&&!transition&&sinceResize>3.6&&fps<25&&quality>.65){
        quality=Math.max(.65,quality*.84);resize();
      }
      rateCount=0;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
