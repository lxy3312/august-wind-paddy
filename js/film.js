'use strict';
// A second continuous scene, with a shorter lens, a soft horizon and unripe rice.
let cinema=true,roll=0,crop=1,drift=0,eye=2.75,personX=1.09,personZ=4.45,focusX=0;
const screenMix=(a,b,t=dusk)=>a+(b-a)*t;
function tone(a,b,t=dusk,alpha=1){return rgb(screenMix(a[0],b[0],t),screenMix(a[1],b[1],t),screenMix(a[2],b[2],t),alpha)}
const aza=()=>Math.atan2(sin(camera.yaw),cos(camera.yaw));
function border(){
  const c=surface(8192,201);
  for(let j=0;j<3;j++){
    for(let x=0;x<8192;x++){
      let a=x/8192*TAU,u=cos(a),v=sin(a);
      let hi=noise(u*8+j*79,v*8)*22+noise(u*31,v*31)*7+noise(u*90+j,v*90)*4+rand()*1.8;
      if(j===0)hi*=1.5;
      if(j===2)hi*=.4;
      c.fillStyle=['#9ab8b88a','#7d998fa0','#4c6846b0'][j];
      c.fillRect(x,198-hi,1,hi+2);
    }
  }
  for(let i=0;i<520;i++){
    let x=rand()*8192,y=197,w=rand()*21+4,h=rand()*8+2;
    c.fillStyle=rand()<.35?'#f4f5db':'#6e8175';
    c.fillRect(x,y-h,w,h);
    c.fillStyle='#576968b3';c.fillRect(x-1,y-h-1,w+2,1.75);
    if(i%6===0)for(let j=2;j<w-1;j+=3)c.fillRect(x+j,y-h+2,2,h*.35);
    if(i%4===0){
      c.fillStyle='#6a8276';
      c.fillRect(x+w,166+rand()*9,1.4,30);c.fillRect(x+w-3,182,8,1);
    }
    if(i%8===0){
      for(let j=0;j<15;j++){
        c.beginPath();c.fillStyle=rgb(43,89+rand()*24,60,.47);c.arc(x-j*2,195-rand()*9,4+rand()*7,0,TAU);c.fill();
      }
    }
  }
  c.fillStyle='#63796e';c.fillRect(4650,182,146,15);c.fillStyle='#d4dfd9';c.fillRect(4650,184,146,10);
  c.fillStyle='#657c71';for(let n=0;n<23;n++)c.fillRect(4654+n*6,186,4,5);
  c.fillRect(4752,144,3.1,44);
  return c.canvas;
}
const edgeOfTown=border();
function atmosphere(){
  const u=1-clamp((abs(aza())-.28)*.72);
  let skycol=grad(ctx,horizon-H*.68,horizon,[
    [0,tone([98,180,223],[65,85,124])],
    [.66,tone([182+u*8,224+u*7,253],[157,171,194])],
    [.93,tone([235,248,249],[243,209,165])],
    [1,tone([222,237,213],[255,224,155])]]);
  ctx.fillStyle=skycol;ctx.fillRect(0,0,W,H);
  if(skyDay.width){
    ctx.globalAlpha=(.233+.41*(1-u))*(1-dusk);
    panorama(skyDay,-.125-clock*.001,0,.84);
    if(dusk&&skyDusk.width){ctx.globalAlpha=dusk*(.08+.38*(1-u));panorama(skyDusk,-.125-clock*.001,0,.84)}
    ctx.globalAlpha=1;
  }
  const sunx=W*.5+F*Math.tan(-.395-aza()),suny=horizon-F*(.248-.159*dusk);
  if(cos(-.395-aza())>0){
    let radius=F*.93;
    let g=ctx.createRadialGradient(sunx,suny,1,sunx,suny,radius);
    g.addColorStop(0,tone([255,255,255],[255,252,233],dusk,.98+.02*dusk));
    g.addColorStop(.23,tone([255,255,251],[255,242,205],dusk,.56+.33*dusk));
    g.addColorStop(1,'rgba(255,243,208,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  }
  ctx.save();
  ctx.globalAlpha=.30+.39*dusk+.16*(1-u);
  panorama(edgeOfTown,0,1,.84);
  ctx.restore();
  // The transmission line is behind the paddies and nearly lost in the humid air.
  let last;
  for(let k=0;k<8;k++){
    const xx=330-k*134, zz=456+k*111, y=30;
    let p=project(xx,y,zz);
    if(p[2]<34)continue;
    let c=ctx;c.save();c.translate(p[0],p[1]);c.scale(p[3],p[3]);
    c.strokeStyle=tone([112,147,148],[50,63,74],dusk,.31+.18*dusk);
    c.lineWidth=.42;c.beginPath();
    c.moveTo(-3.2,31);c.lineTo(0,0);c.lineTo(3.2,31);
    for(let n=0;n<6;n++){let r=5+n*4,w=r*.105;c.moveTo(-w,r);c.lineTo(w+.42,r+4);c.moveTo(w,r);c.lineTo(-w-.42,r+4)}
    for(let n=1;n<4;n++){c.moveTo(-4.25,n*4);c.lineTo(4.25,n*4)}
    c.stroke();c.restore();
    if(last&&p[2]>70)for(let n=1;n<4;n++){
      let h=n*4;
      c.beginPath();c.moveTo(p[0],p[1]+h*p[3]);c.quadraticCurveTo((p[0]+last[0])*.5,(p[1]+last[1])*.5+(h+12)*p[3],last[0],last[1]+h*last[3]);
      c.lineWidth=.45;c.strokeStyle='rgba(69,98,100,.2)';c.stroke();
    }
    last=p;
  }
  const y=horizon;
  ctx.fillStyle=grad(ctx,y,H,[[0,tone([142,185,58],[166,148,61])],[.047,tone([111,157,22],[130,111,42])],[.19,tone([93,144,12],[106,92,31])],[.5,tone([62,113,8],[75,68,24])],[1,tone([27,63,2],[44,40,22])]]);
  ctx.fillRect(0,y,W,H);
  for(let j=0;j<6;j++){
    let x0=0,x1=W,p0=y+F*[.008,.018,.038,.045,.067,.097][j],slope=.019*sin(j*34.124+camera.yaw*3.7)-.022;
    let dy=slope*W*.5;
    const thickness=F*(.001+.0015*(j%3));
    ctx.fillStyle=tone([50,93,17],[63,49,24],dusk,.24+(.5*j%2)*.09);
    ctx.beginPath();ctx.moveTo(0,p0-dy);ctx.lineTo(x1,p0+dy);ctx.lineTo(x1,p0+dy+thickness);ctx.lineTo(0,p0-dy+thickness);ctx.fill();
  }
}
function drawFlag(c,x,y,h,t,seed,gust=0,haze=0){
  if(h<1)return;
  const p=seed*TAU;
  const w=min(1,.47+.20*sin(t*1.75+p)+.11*sin(t*3.7+p*.4)+gust*.61);
  const n=h<24?9:23,up=[],down=[],shade=[];
  c.save();c.translate(x,y);c.scale(h,h);c.globalAlpha*=1-.74*haze;
  c.beginPath();c.moveTo(-.019,1.17);c.lineTo(0,0);
  c.strokeStyle='#221f13';c.lineWidth=max(.014,.84/h);c.stroke();
  c.beginPath();c.moveTo(-.017,1);c.lineTo(.002,.02);
  c.strokeStyle='#b8af795e';c.lineWidth=.004;c.stroke();
  c.scale(clamp(cos(camera.yaw+p*.012)*1.45,-1,1)+.06*sin(p+1.1*t),1);
  let a=0,b=.017;
  for(let i=0;i<=n;i++){
    const u=i/n,v=9.4*u-5.9*t+p,r=sin(v+1.2*sin(2.2*t+p));
    const bend=1.16-.95*w+.21*u+.25*r*u+.17*sin(2*v)*u*u;
    if(i){a+=.66*cos(bend)/n;b+=.66*sin(bend)/n}
    const fold=.5+.5*cos(v+.8*sin(v*1.6));
    const notch=max(0,1-abs(u-.71)*19);
    const len=(.325-.146*u)*(.79+.21*fold)-.083*notch;
    const flutter=.032*u*sin(2.73*v+t)+.021*u*u*sin(5*v);
    up.push([a,b+flutter]);down.push([a-.012-.052*u*r,b+len+.034*u*sin(v+1.8)]);
    shade.push(.016+.13*pow(fold,5)+.045*pow(.5+.5*sin(2*v),6));
  }
  poly(c,'#101109f5',[...up,...down.slice().reverse()]);
  for(let i=1;i<=n;i++)poly(c,rgb(174,173,146,shade[i]),[up[i-1],up[i],down[i],down[i-1]]);
  line(c,'#b5b09660',.005,up);c.restore();
}
function surge(x,z){
  let b=0;
  for(const g of gusts){
    let r=hypot(x-g.x,z-g.z),q=r-4.25*(clock-g.t);
    b+=exp(-q*q*.51)*clamp(1-r/18);
  }
  return min(1,b);
}
const flags=[[-1.75,9.05,1.06],[4.25,17,.94],[-9,24,.9],[13,21,1.08],[-11,2,1],[-9,-10,.99],[6,-14,1.08]];
for(let r=0;r<3;r++)for(let j=-12;j<15;j++)if(j>0||r===2&&j%3===0)flags.push([j*7.6+rand()*2,38+r*17-j*(1.8+r*.7),.83+rand()*.3]);
// The original transparent four-view photograph is loaded as one lossless asset.
// The rectangle for each view is centred on the waist, not the bounding box.
const listenerSheet=new Image();
listenerSheet.decoding='async';
listenerSheet.fetchPriority='high';
listenerSheet.src='assets/headphones.png';
$('savePhoto').href=listenerSheet.src;
let shot=0,closeup=false,selectedView=1,handheld=null,seenAngle=null;
const photoCenters=[224,679,1104,1542];
function listener(x,y,k){
  if(!listenerSheet.complete||!listenerSheet.naturalWidth)return;
  const angle=Math.atan2(camera.x-personX,personZ-camera.z);
  if(seenAngle===null||abs(Math.atan2(sin(angle-seenAngle),cos(angle-seenAngle)))>PI*.268){
    const turn=round(angle/(PI*.5));
    seenAngle=turn*PI*.5;
    selectedView=(5-turn)%4;
  }
  const scale=1.775*k/861;
  const left=x-166*scale,top=y-874*scale,w=332*scale,h=887*scale;
  if(left>W||left+w<0||top>H)return;
  ctx.save();
  ctx.imageSmoothingQuality='high';
  // Short daylight bloom on the sunlit hair and shoulder. No mesh deformations.
  const light=clamp(.64+.35*cos(camera.yaw+.22));
  ctx.shadowColor=rgb(255,249,202,.35*light+.26*dusk);
  ctx.shadowBlur=clamp(k*.021,1,12);
  ctx.shadowOffsetX=-k*.004;
  ctx.shadowOffsetY=-k*.006;
  if(dusk>0)ctx.filter='brightness('+(1-.355*dusk)+') sepia('+(.19*dusk)+')';
  ctx.drawImage(listenerSheet,photoCenters[selectedView]-166,0,332,887,left,top,w,h);
  ctx.restore();
}
function sunlight(){
  // Airborne seeds only glint as they pass the light. They share the field camera.
  if(reduce)return;
  ctx.save();ctx.globalCompositeOperation='screen';
  for(let j=0;j<59;j++){
    const q=hash(18,j),x0=hash(j,8)*18-9,z=hash(j,23)*13-3;
    const t=clock*(.42+q*.21)+q*97;
    const x=((x0+clock*(.31+q*.32)+18)%18)-9;
    let y=.82+hash(401,j)*1.63+.17*sin(t*1.6)+.03*cos(t*4.7);
    const p=project(x,y,z);
    if(p[2]<.38||p[0]<0||p[0]>W||p[1]>H||p[1]<horizon+6)continue;
    let v=pow(.5+.5*cos(t*3+q*18),2);
    if(v<.22)continue;
    let r=clamp(.0033*p[3],.44,4.7);
    ctx.fillStyle=rgb(255,249,178,v*(r>2?.38:.73));
    ctx.beginPath();ctx.ellipse(p[0],p[1],r*1.31,r,-.6+sin(t),0,TAU);ctx.fill();
  }
  ctx.restore();
}
// Each patch is built from pointed, unripe blades of varying widths and height.
// Light crosses the canopy in broad bands. The variation within each patch never repeats in unison.
const ripe=[];
function bladeAtlas(variety,L){
  const oldSeed=seed;seed=997168+variety*287;
  const c=surface(132,236);
  for(let j=0;j<36;j++){
    let x=35+rand()*62, tip=x+(rand()-.5)*63;
    let y=5+rand()*108+abs(tip-67)*.22,dx=tip-x,w=1.63+rand()*2.55,curve=(rand()-.5)*15+6;
    let lum=(.5+.63*rand())*(.37+.80*L);
    let k=rand(),cc=grad(c,232,y,[
      [0,'#041f0d'],
      [.33,rgb(4+lum*14,28+lum*44,14)],
      [.68,rgb(1+lum*(49+k*12),34+lum*111,7+13*k)],
      [.92,rgb(10+lum*(100+k*25),42+lum*149,8+19*k)],
      [1,rgb(30+lum*137,63+lum*151,17+31*k)]]);
    c.beginPath();c.moveTo(x-w*.5,236);c.quadraticCurveTo(x+dx*.35+curve-w,95+y*.62,tip,y);
    c.quadraticCurveTo(x+dx*.35+curve+w,95+y*.62,x+w*.5,236);
    c.fillStyle=cc;c.fill();
    c.beginPath();c.moveTo(x,208);c.quadraticCurveTo(x+dx*.35+curve,93+y*.56,tip,y);
    c.strokeStyle=rgb(205,242,52,(.05+.44*L)*k);c.lineWidth=.92;c.stroke();
  }
  seed=oldSeed;return c.canvas;
}
for(let l=0;l<9;l++)for(let n=0;n<8;n++)ripe.push(bladeAtlas(n,l/8));
const fields=Array.from({length:960},()=>[]);
function canopy(){
  for(const b of fields)b.length=0;
  const span=W/(2*F);
  for(let [pitch,lo,hi,sz] of [[.216,0,8.3,1],[.41,7.3,15.5,1.8],[.83,13.8,29,3.5],[1.66,25.9,56,6.5]]){
    const ext=Math.ceil(hi/pitch)+1,j0=round(camera.z/pitch),i0=round(camera.x/pitch);
    for(let j=j0-ext;j<=j0+ext;j++){
      let z0=j*pitch-camera.z;
      for(let i=i0-ext;i<=i0+ext;i++){
        let x0=i*pitch-camera.x,depth=x0*S+z0*C;
        if(depth<-.3*pitch||depth>hi+pitch||abs(x0*C-z0*S)>span*depth+.72*sz)continue;
        let rad=x0*x0+z0*z0;
        if(rad>(hi+pitch)**2||rad<(lo-pitch)**2)continue;
        let a=hash(i+114,j+74),b=hash(j-312,i+81),xx=x0+(a-.5)*pitch*.93,zz=z0+(b-.5)*pitch*.93,d=xx*S+zz*C;
        if(d<.24)continue;
        let dist=sqrt(xx*xx+zz*zz);
        if(dist>hi||dist<lo)continue;
        let k=F/d,px=W*.5+k*(xx*C-zz*S),h=.73+.193*b,ht=k*h;
        if(horizon+(camera.y-h)*k>H)continue;
        let alpha=clamp((hi-dist)/max(1,.11*hi))*(lo?clamp((dist-lo)/(.11*lo)):1);
        fields[floor(d*16)].push(xx+camera.x,zz+camera.z,px,k,a,b,alpha,sz);
      }
    }
  }
  const actors=[];
  let p=project(personX,0,personZ);
  if(p[2]>.2)actors.push([p[2],()=>listener(p[0],p[1],p[3])]);
  for(let j=0;j<flags.length;j++){
    const [x,z,height]=flags[j],top=project(x,.73+height,z);
    if(top[2]<.48||top[0]<-top[3]||top[0]>W+top[3])continue;
    actors.push([top[2],()=>drawFlag(ctx,top[0],top[1],top[3]*height,clock,j*.76,surge(x,z),clamp(top[2]/126))]);
  }
  actors.sort((a,b)=>a[0]-b[0]);
  ctx.save();
  const start=ctx.getTransform();
  let phase=clock*2.25,wx=.94*C+.14*S;
  for(let row=959;row>=0;row--){
    while(actors.length&&actors.at(-1)[0]>(row+.5)/16){
      ctx.setTransform(start);ctx.globalAlpha=1;actors.pop()[1]();
    }
    const b=fields[row];if(!b.length)continue;
    for(let i=0;i<b.length;i+=8){
      let x=b[i],z=b[i+1],px=b[i+2],k=b[i+3],a=b[i+4],v=b[i+5],alpha=b[i+6],sz=b[i+7];
      let across=1.54*x+.63*z,an=across-phase+.47*sin(x*.67+z*1.57-clock*.3);
      let waves=.58*sin(an)+.24*sin(2.31*an+z*1.6+clock*.93)+.18*sin(x*3.7-z*1.7-clock*2.9);
      let shade=.082*sin(x*.71-z*.57+clock*.21)+.078*sin(.58*z+.48*x-clock*.33)+.06*sin(x*4+z*7);
      let gust=surge(x,z);
      let tilt=.088+.104*waves+.036*sin(x*7+.4*z-clock*3.1)+gust*.29;
      let backlit=.07*sin(x*11.4-z*2.14)+.085*sin(z*.29+x*.37-.15*clock);
      const near=clamp(row/95);
      const dx=x-personX,dz=z-personZ;
      const footprint=clamp(1-3.25*(dx*dx+dz*dz));
      const cast=clamp(1-3.6*(dz+.62*dx)**2)*clamp(1-1.15*(dx-.35)**2);
      const sunlightPatch=.082*sin(.48*x+.31*z-clock*.14)+.055*cos(.82*x-.4*z+clock*.25);
      const light=clamp(.446+.13*near+.195*waves+shade+backlit+.3*gust+.145*a-.18*footprint-.23*cast+sunlightPatch);
      let h=(.79+.165*v+.055*meanWave(x,z)-.097*footprint)*(1-tilt*tilt*.78);
      let width=k*(.47+.09*a)*sz,height=h*k*(1+(sz-1)*.095);
      const y=horizon+k*(camera.y-h);
      const l=round(light*8),id=floor(a*8)+8*l;
      ctx.globalAlpha=alpha*clamp(1.22-row/1020);
      const shear=-tilt*wx-.084*gust;
      ctx.setTransform(1,0,shear,1,px-shear*height,y);
      ctx.drawImage(ripe[id],0,0,132,163,-width*.5,0,width,height*163/236);
    }
  }
  ctx.restore();
}
function meanWave(x,z){return .44*sin(x*2.25+z*2.8)+.42*sin(3.16*x-1.57*z)}
function lens(){
  let pos=clamp(.36-sin(camera.yaw)*.57,-.2,1.2);
  let haze=ctx.createLinearGradient(0,horizon-F*.072,0,horizon+F*.31);
  haze.addColorStop(0,'#ecffdf00');
  haze.addColorStop(.18,tone([216,237,210],[252,213,141],dusk,.29));
  haze.addColorStop(.285,tone([152,206,63],[252,208,94],dusk,.105));
  haze.addColorStop(1,'#c3d34800');
  ctx.fillStyle=haze;ctx.fillRect(0,0,W,H);
  const X=W*(pos-.157-.053*dusk),Y=horizon-F*(.168-.075*dusk);
  let flare=ctx.createRadialGradient(X,Y,0,X,Y,F*.88);
  flare.addColorStop(0,tone([255,254,224],[255,243,181],dusk,.48+.37*dusk));flare.addColorStop(.35,tone([255,250,176],[254,186,93],dusk,.13+.01*dusk));flare.addColorStop(1,'#e9db8200');
  ctx.fillStyle=flare;ctx.fillRect(0,0,W,H);
  if(dusk>0){
    // Golden-hour ambient light and a sun lost in the veil of the horizon.
    ctx.fillStyle=grad(ctx,horizon-F*.038,H,[[0,'#d7ab4c00'],[.075,'#d7ab4c'],[.45,'#c58d38'],[1,'#6a4c2b']]);
    ctx.globalCompositeOperation='color';ctx.globalAlpha=.51*dusk;
    ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    ctx.fillStyle=grad(ctx,horizon,H,[[0,'#a44b1000'],[.5,'#3f202045'],[1,'#1c0b17a3']]);
    ctx.globalAlpha=dusk;ctx.fillRect(0,horizon,W,H);
    ctx.globalAlpha=1;
  }
}
function filmScene(){
  const base={...camera};
  if(shot>.0001){
    const az=Math.atan2(personX-base.x,personZ-base.z);
    const r=(W<H?1.9:1.82)+.042*sin(clock*.38);
    const heading=az-(W<H?.028:.142);
    camera.yaw+=Math.atan2(sin(heading-base.yaw),cos(heading-base.yaw))*shot;
    camera.x+=(personX-r*sin(az)-camera.x)*shot;
    camera.z+=(personZ-r*cos(az)-camera.z)*shot;
    camera.y+=(1.94-camera.y)*shot;
    camera.pitch+=(-.26+.017*sin(clock*.29)-camera.pitch)*shot;
  }
  const bob=reduce?0:.0031*sin(clock*.7)+.0016*sin(clock*1.8);
  S=sin(camera.yaw+bob);C=cos(camera.yaw+bob);
  const ratio=W/H,portrait=ratio<.86;
  roll=clamp((.079+.46*bob)*(1-.58*shot)*cos(camera.yaw)*(.55+.45*clamp((eye-1.54)/1.17))*(1-1.31*dusk),-.12,.12);
  const limit=.182/max(ratio,1/ratio);roll=clamp(roll,-limit,limit);
  crop=cos(roll)+abs(sin(roll))*max(ratio,1/ratio)+.004;
  field.style.transform='rotate('+roll+'rad) scale('+crop+')';
  horizon=H*clamp(.5+camera.pitch+.111*dusk+.026*portrait+bob,.089,.83);
  F=min(1.20*H,max(.562*W,.923*H))/crop;
  camera.y-=(clamp(eye-1.55,0,1.17)*(1-shot)+.275*shot)*dusk;
  handheld={...camera};
  atmosphere();canopy();sunlight();lens();
  Object.assign(camera,base);
}
