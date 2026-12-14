'use strict';
const keys=new Set(),guide=$('guide'),walk=$('walk'),light=$('light'),sound=$('sound'),full=$('full');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let on=false,auto=false,evening=false,hidden=false,actx,audio,pointer=null,joystick=null,joyX=0,joyY=0;
let messageId,frameTime=0,phase=0,autoDirection=1,nextGust=9,res=1,soundId;
const dayIcon=light.firstElementChild.innerHTML,playIcon=walk.firstElementChild.innerHTML;
let movie=false,movieTime=0,movieStart=null,idleAt=performance.now();
let arc=0,trackRadius=4.53,targetAngle=0,follow=false,walkHeight=false,orbitTime=0;
const initialYaw=()=>innerWidth/innerHeight<.71?.195:.079;
function size(){
  const w=innerWidth,h=innerHeight;
  const scale=min(devicePixelRatio||1,1.8,1740/w,1.52e3/sqrt(w*h))*res;
  W=field.width=round(w*scale);H=field.height=round(h*scale);
  F=max(W*.545,H*(W<H?.714:.89));
  personX=clamp(.688*w/h,.29,1.17);personZ=3.84;
}
function message(text){
  clearTimeout(messageId);$('toast').textContent=text;$('toast').classList.add('on');
  messageId=setTimeout(()=>$('toast').classList.remove('on'),1600);
}
function awake(){idleAt=performance.now();document.body.classList.remove('idle')}
function moved(){document.body.classList.add('away');awake()}
function toggleMovie(state=!movie){
  if(!cinema&&state)switchFields();
  if(state){toggleWalk(false);closeShot(false);movieTime=0;movieStart={...camera};moved();}
  movie=state;
  const control=$('cinema');control?.setAttribute('aria-pressed',String(movie));
  if(control?.querySelector('span'))control.querySelector('span').textContent=movie?'退出运镜':'运镜';
  if(!movie){eye=camera.y;}
}
function movieFrame(dt){
  movieTime+=dt;
  const path=[[6.0,1.62,-3.55],[5.4,1.58,-3.85],[4.1,1.49,-3.65],[2.7,1.48,-3.2],[.9,1.54,-2.75],[-2.8,1.64,-4.65],[-6.8,1.71,-6.7]];
  const t=clamp((movieTime-2.6)/42.4),u=t*t*(3-2*t)*(path.length-1),i=min(path.length-2,floor(u)),q=u-i;
  const get=(k,j)=>path[min(path.length-1,max(0,i+k))][j];
  const pos=[0,1,2].map(j=>.5*((2*get(0,j))+(-get(-1,j)+get(1,j))*q+(2*get(-1,j)-5*get(0,j)+4*get(1,j)-get(2,j))*q*q+(-get(-1,j)+3*get(0,j)-3*get(1,j)+get(2,j))*q*q*q));
  const a=clamp((movieTime-2.15)/4.05),f=a*a*(3-2*a);
  camera.x=movieStart.x+(personX+pos[0]-movieStart.x)*f;
  camera.z=movieStart.z+(personZ+pos[2]-movieStart.z)*f;
  eye=movieStart.y+(pos[1]-movieStart.y)*f;
  const slip=clamp((movieTime-32)/13);
  const lapse=slip*slip*(3-2*slip);
  const bias=(W<H?.065:.122)-lapse*(W<H?.175:.315);
  const raw=Math.atan2(personX-camera.x,personZ-camera.z)-bias;
  const yaw=movieStart.yaw+Math.atan2(sin(raw-movieStart.yaw),cos(raw-movieStart.yaw))*f;
  camera.yaw+=Math.atan2(sin(yaw-camera.yaw),cos(yaw-camera.yaw))*min(1,dt*3.6);
  camera.pitch=movieStart.pitch+(-.113-.077*sin(PI*t)**2-movieStart.pitch)*f;
  if(movieTime>=50)toggleMovie(false);
}
$('cinema') && ($('cinema').onclick=()=>toggleMovie());
function toggleWalk(state=!auto){
  if(state&&movie)toggleMovie(false); awake(); auto=state;
  walk.firstElementChild.innerHTML=auto?'<path d=\x22M9 5v14m6-14v14\x22 stroke-width=\x223.3\x22/>':playIcon;
  walk.setAttribute('aria-pressed',String(auto));
  walk.lastElementChild.textContent=auto?'停下':'漫步';
  walk.title=auto?'停下 (空格)':cinema?'在青田中漫步 (空格)':'沿田埂漫步 (空格)';
  if(cinema){
    if(auto){
      moved();follow=true;orbitTime=0;walkHeight=false;
      arc=Math.atan2(camera.x-personX,personZ-camera.z);
      trackRadius=hypot(camera.x-personX,camera.z-personZ);
    }
    return;
  }
  if(auto){moved();autoDirection=camera.z>32?-1:camera.z< -32?1:cos(camera.yaw)>0?1:-1;
    let target=autoDirection===1?initialYaw():PI+initialYaw();
    camera.yaw+=Math.atan2(sin(target-camera.yaw),cos(target-camera.yaw));
    camera.pitch=.058;
  }
}
function changeTime(){
  awake();evening=!evening;light.querySelector('span').textContent=evening?'18:12':'14:30';
  light.lastElementChild.textContent=evening?'傍晚':'午后';
  let text=evening?'切换到午后':'切换到傍晚';
  light.title=text+' (T)';light.setAttribute('aria-label',text);
  light.firstElementChild.innerHTML=evening?'<path d=\x22M2 16h20M6 20h12M6 16a6 6 0 1 1 12 0M12 3v3M3 8l2 2m16-2-2 2\x22/>':dayIcon;
}
async function toggleAudio(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    actx??=new Audio();
    clearTimeout(soundId);
    if(!on){
      await actx.resume();
      audio??=makeSummerAudio(actx);
      audio.set(.85);on=true;
    }else{
      audio.set(0);on=false;
      soundId=setTimeout(()=>{if(!on)actx.suspend().catch(()=>{})},800);
    }
    sound.setAttribute('aria-pressed',String(on));sound.title=(on?'关闭':'打开')+'蝉鸣与风声 (M)';
    message(on?'蝉鸣已开启':'声音已关闭');
  }catch{message('浏览器未能播放声音，请重试')}
}
function clearInput(){keys.clear();pointer=joystick=null;joyX=joyY=0;$('stick').style.display='none'}
function ui(){
  hidden=!hidden;
  awake();document.body.classList.toggle('hidden',hidden);document.body.classList.toggle('no-ui',hidden);$('ui').inert=hidden;$('wake').tabIndex=hidden?0:-1;
  if(hidden)guide.close();
}
function closeShot(state=!closeup){
  if(!cinema&&state)return;if(state&&movie)toggleMovie(false);awake();
  closeup=state;
  const control=$('focus');
  control.setAttribute('aria-pressed',String(state));
  control.title=state?'回到远景 (C)':'看近景 (C)';
  control.lastElementChild.textContent=state?'远景':'近景';
  if(state)moved();
}
$('focus').onclick=()=>closeShot();
function startFrame(){
  closeShot(false);shot=0;seenAngle=null;handheld=null;
  eye=cinema?1.66:1.58;
  walkHeight=false;follow=false;
  if(cinema){
    const a=1.055,r=W<H?7.45:7.26;
    Object.assign(camera,{x:personX+r*sin(a),y:eye,z:personZ-r*cos(a),yaw:-a-(W<H?.052:.130),pitch:W<H?-.053:-.067});
  }
  else Object.assign(camera,{x:-.42,z:0,y:1.58,yaw:initialYaw(),pitch:.061});
}
function reset(){
  clearInput();toggleWalk(false);toggleMovie(false);guide.close();
  startFrame();
  message('已回到起点');
}
function gust(x=0,z=0,manual=true){
  if(gusts.length>=5)gusts.shift();
  gusts.push({x,z,t:clock});
  if(on)audio.gust();
  if(manual)moved();
}
function touchWind(x,y){
  if(cinema){
    const dx=(x/innerWidth-.5)*W/crop,dy=(y/innerHeight-.5)*H/crop;
    x=innerWidth*(.5+(dx*cos(roll)+dy*sin(roll))/W);
    y=innerHeight*(.5+(dy*cos(roll)-dx*sin(roll))/H);
  }
  const pov=cinema&&handheld?handheld:camera;
  const ground=clamp((pov.y-.85)*F/max(1,H*y/innerHeight-horizon),1.2,9);
  const across=(x/innerWidth-.5)*W/F*ground;
  gust(pov.x+ground*S+across*C,pov.z+ground*C-across*S);
}
function guideOpen(){awake();clearInput();guide.showModal()}
function displayMode(){
  if(!document.fullscreenEnabled){ui();return}
  (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>message('当前窗口无法全屏'));
}
if(!document.fullscreenEnabled)full.hidden=true;
document.addEventListener('fullscreenchange',()=>{
  const isFull=!!document.fullscreenElement;
  full.setAttribute('aria-label',isFull?'退出全屏':'全屏');full.title=isFull?'退出全屏 (F)':'全屏 (F)';
  full.firstElementChild.innerHTML=isFull?'<path d=\x22M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5\x22/>':'<path d=\x22M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5\x22/>';
});
function switchFields(){
  clearInput();toggleWalk(false);toggleMovie(false);
  cinema=!cinema;
  document.body.classList.toggle('film',cinema);
  field.style.transform='';
  $('place').textContent=cinema?'切换到田埂':'切换到青田';
  walk.title=cinema?'在青田中漫步 (空格)':'沿田埂漫步 (空格)';
  guide.close();gusts=[];size();startFrame();message(cinema?'青田':'田埂');
}
$('place').onclick=switchFields;
sound.onclick=toggleAudio;light.onclick=changeTime;walk.onclick=()=>toggleWalk();
$('help').onclick=guideOpen;$('back').onclick=reset;$('hide').onclick=$('wake').onclick=ui;full.onclick=displayMode;
guide.addEventListener('click',e=>{if(e.target===guide)guide.close()});
field.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  awake();if(hidden){ui();return;}
  field.setPointerCapture(e.pointerId);
  const {clientX:x,clientY:y,pointerId:id}=e;
  if(e.pointerType==='touch'&&x<innerWidth*.37&&y>innerHeight*.58&&joystick===null){
    joystick={id,x,y};Object.assign($('stick').style,{display:'flex',left:x+'px',top:y+'px'});
    return;
  }
  if(pointer===null)pointer={id,x,y,ox:x,oy:y,drag:false};
});
field.addEventListener('pointermove',e=>{
  let x=e.clientX,y=e.clientY;if(!hidden)awake();
  if(joystick?.id===e.pointerId){
    let dx=x-joystick.x,dy=y-joystick.y,k=max(38,hypot(dx,dy));
    joyX=dx/k;joyY=-dy/k;
    $('stick').firstChild.style.transform='translate('+joyX*32+'px,'+(-joyY)*32+'px)';
    if(auto)toggleWalk(false);if(movie)toggleMovie(false);moved();return;
  }
  if(pointer?.id!==e.pointerId)return;
  if(!pointer.drag&&hypot(x-pointer.ox,y-pointer.oy)<4)return;
  pointer.drag=true;follow=false;if(movie)toggleMovie(false);if(closeup)closeShot(false);moved();
  camera.yaw-=(x-pointer.x)*2.05/min(1380,max(470,innerWidth));
  camera.pitch=clamp(camera.pitch+(y-pointer.y)*.85/innerHeight,-.31,W<H?.16:.34);
  pointer.x=x;pointer.y=y;
});
function end(e){
  if(pointer?.id===e.pointerId){
    if(!pointer.drag&&e.type==='pointerup')touchWind(e.clientX,e.clientY);pointer=null;
  }
  if(joystick?.id===e.pointerId){
    if(abs(joyX)+abs(joyY)<.1&&e.type==='pointerup')touchWind(e.clientX,e.clientY);
    joyX=joyY=0;joystick=null;$('stick').style.display='none';$('stick').firstChild.style.transform='none';
  }
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(name,end);
const arrows={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||guide.open)return;
  const k=e.key.toLowerCase();
  if(['w','a','s','d','shift',...Object.keys(arrows)].includes(k)){
    e.preventDefault();if(auto)toggleWalk(false);if(movie)toggleMovie(false);keys.add(arrows[k]||k);moved();return;
  }
  if(e.repeat)return;
  if(k===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
  let fn=({' ':()=>toggleWalk(),v:switchFields,p:()=>toggleMovie(),c:()=>closeShot(),t:changeTime,r:reset,m:toggleAudio,h:ui,f:displayMode,'?':guideOpen,escape:()=>{if(hidden)ui()}})[k];
  if(fn){e.preventDefault();fn()}
});
window.addEventListener('keyup',e=>{let k=e.key.toLowerCase();keys.delete(arrows[k]||k)});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
  frameTime=0;clearInput();
  if(actx&&on)(document.hidden?actx.suspend():actx.resume()).catch(()=>{});
});
window.addEventListener('resize',size);
$('ui').addEventListener('pointermove',awake);$('ui').addEventListener('focusin',awake);
window.addEventListener('pointermove',e=>{if(!hidden&&e.pointerType==='mouse')awake()});
function update(dt){
  clock+=dt*(reduce?.48:1);
  const x=Number(keys.has('d'))-Number(keys.has('a'))+joyX,z=Number(keys.has('w'))-Number(keys.has('s'))+joyY;
  let speed=(keys.has('shift')?3.15:1.55)/max(1,hypot(x,z));
  let walking=auto||abs(x)+abs(z)>.01;
  if(walking&&!auto&&closeup)closeShot(false);
  const goalShot=Number(closeup);
  shot=reduce?goalShot:shot+(goalShot-shot)*(1-exp(-dt*5.7));
  if(abs(goalShot-shot)<.001)shot=goalShot;
  if(cinema){
    if(movie){movieFrame(dt)}else if(auto){
      orbitTime+=dt;arc-=dt*.081;
      let goal=3.97+.47*cos(orbitTime*.18+.95)-.62*sin(orbitTime*.33);
      trackRadius+=(goal-trackRadius)*(1-exp(-dt*.48));
      camera.x=personX+trackRadius*sin(arc);camera.z=personZ-trackRadius*cos(arc);
      eye+=(2.01+.57*cos(orbitTime*.23)-eye)*dt*.63;
      if(follow){
        let desired=-arc-(W<H?.059:.145)*cos(orbitTime*.25);
        camera.yaw+=Math.atan2(sin(desired-camera.yaw),cos(desired-camera.yaw))*(1-exp(-dt*2.2));
        const aim=.029-(eye-1.63)*.2-.067*dusk;
        camera.pitch+=(aim-camera.pitch)*(1-exp(-dt*1.35));
      }
    }else if(walking){
      if(!walkHeight){walkHeight=true}
      camera.x+=speed*(x*cos(camera.yaw)+z*sin(camera.yaw))*dt;
      camera.z+=speed*(z*cos(camera.yaw)-x*sin(camera.yaw))*dt;
      camera.x=clamp(camera.x,-25,25);camera.z=clamp(camera.z,-35,35);
      let dx=camera.x-personX,dz=camera.z-personZ,r=hypot(dx,dz);
      if(r<1.44){camera.x=personX+dx*1.44/max(.001,r);camera.z=personZ+dz*1.44/max(.001,r)}
      phase+=dt*8.1;
    }
    if(walkHeight){
      const adjust=(eye-1.67)*(1-exp(-dt*1.72));
      eye-=adjust;camera.pitch=clamp(camera.pitch+adjust*.164,-.32,.27);
    }
    camera.y=eye+(walking&&!reduce?.015*sin(phase):0);
  }else{
  if(auto){
    camera.x*=exp(-dt*1.6);camera.z+=.88*dt*autoDirection;
    if(abs(camera.z)>53){toggleWalk(false);message('走到了田埂尽头')}
  }else{
    camera.x+=speed*(x*cos(camera.yaw)+z*sin(camera.yaw))*dt;
    camera.z+=speed*(z*cos(camera.yaw)-x*sin(camera.yaw))*dt;
  }
  camera.x=clamp(camera.x,-28,28);camera.z=clamp(camera.z,-54,54);
  if(walking)phase+=dt*(auto?6.7:8.8);
  let height=1.58-.11*clamp((abs(camera.x)-.53)*3)+(walking&&!reduce?.024*sin(phase):0);
  camera.y+=(height-camera.y)*min(1,dt*10);
  }
  dusk+=clamp(Number(evening)-dusk,-dt*.82,dt*.82);
  if(on)audio?.update?.(clock,dusk,(walking||movie) ? .72 : 0,camera.yaw);
  $('sunset').style.opacity=$('gold').style.opacity=cinema?0:dusk;
  gusts=gusts.filter(g=>clock-g.t<5);
  if(clock>nextGust){
    gust(camera.x-6,camera.z+3,false);nextGust=clock+10+rand()*8;
  }
}
function frame(ms){
  if(!document.hidden&&(!frameTime||ms-frameTime>=(reduce&&!keys.size&&!auto&&!pointer&&!joystick?60:30))){
    let dt=frameTime?min(.25,(ms-frameTime)/1e3):.016;frameTime=ms;
    update(dt);if(cinema)filmScene();else render();
    document.body.dataset.ready='true';
    document.body.dataset.grade=dusk>.97?'evening':dusk<.03?'day':'transition';
    if(mirroredSky)document.body.dataset.sky='plate';
    document.body.dataset.mode=movie?'cinema':auto?'walk':closeup?'close':'free';
    const stage=movie?(movieTime<2.6?'hold':movieTime<19?'approach':movieTime<36?'side':'release'):'still';
    if(document.body.dataset.stage!==stage)document.body.dataset.stage=stage;
    if(!hidden&&!guide.open&&!keys.size&&!pointer&&!joystick&&ms-idleAt>4700&&!$('ui').querySelector(':focus-visible'))document.body.classList.add('idle');
  }
  requestAnimationFrame(frame);
}
function grain(){
  const c=surface(192,192),g=c.createImageData(192,192);
  for(let i=0;i<g.data.length;i+=4){
    let v=rand()*255;g.data.set([v,v,v,255],i);
  }
  c.putImageData(g,0,0);$('grain').style.backgroundImage='url('+c.canvas.toDataURL()+')';
}
size();startFrame();grain();requestAnimationFrame(frame);
