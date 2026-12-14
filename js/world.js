'use strict';
// A small perspective renderer. World distances are in metres, with +Z down the path.
const $=s=>document.getElementById(s), field=$('field'), ctx=field.getContext('2d',{alpha:false});
const {sin,cos,atan,abs,sqrt,exp,PI,min,max,pow,floor,round,hypot}=Math, TAU=2*PI;
const camera={x:-.42,z:0,y:1.58,yaw:.079,pitch:.061};
let W,H,F,horizon,S,C,clock=0,dusk=0,gusts=[];
const clamp=(t,lo=0,hi=1)=>max(lo,min(hi,t));
let seed=4589112;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function hash(i,j){
  let n=Math.imul(i,198491317)^Math.imul(j,6542989);
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y){
  let a=floor(x),b=floor(y),u=x-a,v=y-b;
  u*=u*(3-2*u);v*=v*(3-2*v);
  return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;
}
function surface(w,h){
  let p=document.createElement('canvas');p.width=w;p.height=h;return p.getContext('2d');
}
function rgb(r,g,b,a=1){return 'rgba('+round(r)+','+round(g)+','+round(b)+','+a+')'}
function poly(c,fill,points){
  c.fillStyle=fill;c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);c.closePath();c.fill();
}
function line(c,color,w,points){
  c.beginPath();c.strokeStyle=color;c.lineWidth=w;for(let p of points)c.lineTo(p[0],p[1]);c.stroke();
}
function grad(c,y1,y2,colors){
  let g=c.createLinearGradient(0,y1,0,y2);
  colors.forEach(([stop,col])=>g.addColorStop(stop,col));return g;
}
function project(x,y,z) {
  x-=camera.x;z-=camera.z;
  const d=x*S+z*C,k=F/d;
  return [W*.5+(x*C-z*S)*k,horizon+(camera.y-y)*k,d,k];
}
function summerHorizon(){
  const w=2048,h=367;
  const day=surface(w,h),late=surface(w,h);
  const canvas1=day.createImageData(w,h),canvas2=late.createImageData(w,h);
  const a=canvas1.data,b=canvas2.data;
  for(let x=0;x<w;x++){
    const az=x/w*TAU, ux=cos(az), uz=sin(az),mass=noise(ux*4+2,uz*4)*.24;
    const field=(m,y)=>noise(ux*m+y*.29+30,uz*m+y*1.6+30);
    for(let y=0;y<h;y++){
      const i=(x+y*w)*4,t=y/h,l=t*t,g=clamp((t-.17)*2),u=(t-.72)*6;
      const shape=field(8,u)*.52+field(16,u*2)*.27+field(38,u*4)*.125+field(86,u*9)*.06+field(172,u*18)*.025;
      const fall=clamp((.977-t)*13),front=clamp((.929-t)*9);
      const cloud=clamp((shape+mass-.56-1.67*(t-.76)*(t-.76))*(5+3*front))*g*fall;
      const spec=clamp((shape+mass-.58)*3+.4);
      const mist=.18*clamp(1-abs(.58-t)*3.4)*clamp((field(16,u*5)-.42)*3);
      const density=clamp(cloud+mist),v=1-density;
      const shine=clamp(.42+spec*.48+(t-.6)*.52), even=clamp((t-.49)*2.1);
      a[i]=(26+68*t+142*l*l)*v+density*(205+50*shine);
      a[i+1]=(129+44*t+76*l)*v+density*(231+24*shine);
      a[i+2]=(192+36*t+25*l)*v+density*(242+13*shine);
      a[i+3]=b[i+3]=255;
      b[i]=(62+56*t+140*even)*v+density*(119+121*shine);
      b[i+1]=(82+55*t+82*even)*v+density*(122+73*shine);
      b[i+2]=(128+54*t-31*even*even)*v+density*(145+36*shine);
    }
  }
  day.putImageData(canvas1,0,0);late.putImageData(canvas2,0,0);
  return [day.canvas,late.canvas];
}
const [skyDay,skyDusk]=summerHorizon();
// Each slice of the panoramic dome is projected at the actual azimuth of the ray.
function panorama(image,offset,bottom,scale){
  if(!image.width)return;
  const rad=image.width/TAU;
  const size=max(3,round(W/380));
  let start=(camera.yaw+offset+PI+atan(-.5*W/F))/TAU*image.width;
  for(let x=0;x<W;x+=size){
    let end=(camera.yaw+offset+PI+atan((x+size-.5*W)/F))/TAU*image.width;
    let k=hypot(F,x+size*.5-W*.5)/rad*scale,base=horizon+bottom*k;
    let xpos=start-image.width*floor(start/image.width),sw=end-start;
    let ht=image.height*k;
    if(xpos+sw<=image.width){
      ctx.drawImage(image,xpos,0,sw,image.height,x,base-ht,size+.42,ht+1.2);
    }else{
      let cut=image.width-xpos,f=size*cut/sw;
      ctx.drawImage(image,xpos,0,cut,image.height,x,base-ht,f+.6,ht+1.2);
      ctx.drawImage(image,0,0,sw-cut,image.height,x+f,base-ht,size-f+.6,ht+1.2);
    }
    start=end;
  }
}
function hills(){
  const c=surface(8192,262),b=251;
  for(const [j,col,base,range] of [[1,'#a1c8d0',55,114],[2,'#80afb8',30,90],[3,'#649499',16,58],[4,'#578580',3,45]]){
    for(let x=0;x<8192;x++){
      let t=x*TAU/8192,a=sin(t),v=cos(t);
      let h=0,weight=.48;
      for(let f=4;f<800;f*=2.1){
        h+=weight*noise(f*a+31*j,f*v+18*j);weight*=.58;
      }
      h=base+pow(h,1.48)*range + rand()*j*.6;
      if(cos(t)>.3)h*=1.05-.27*pow(max(0,cos(t*2.25)),4);
      c.fillStyle=col;c.fillRect(x,b-h,1,h+12);
      if(j>2){
        c.fillStyle=rgb(21,60,57,rand()*.08);
        c.fillRect(x,b-h+rand()*9,1,h);
      }
    }
  }
  c.globalCompositeOperation='source-atop';
  c.fillStyle=grad(c,b-127,b,[[0,'rgba(247,255,234,0)'],[.75,'rgba(233,255,230,.18)'],[1,'rgba(228,250,220,.36)']]);
  c.fillRect(0,b-142,8192,155);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=grad(c,b-150,b-123,[[0,'#0000'],[1,'#000']]);c.fillRect(0,0,8192,262);
  return c.canvas;
}
const ridges=hills();
function tree(i){
  const t=surface(200,240);
  let shade=rand()*14,conifer=i%4===0;
  let clusters=[];
  t.fillStyle='#3a5143';t.fillRect(95,133,10,107);
  if(conifer){
    for(let q=0;q<85;q++){
      let f=rand();
      clusters.push([100+(rand()-.5)*f*58,20+183*f,5+19*f]);
    }
  }else{
    for(let q=0;q<72;q++){
      let a=TAU*rand(),r=sqrt(rand()),x=98+sin(a)*r*67,y=102+cos(a)*r*67;
      line(t,'#425442',2,[[100,220],[x,y]]);
      clusters.push([x,y,14+rand()*15]);
    }
  }
  clusters.sort((a,b)=>b[0]-a[0]+b[1]-a[1]);
  for(let [x,y,r] of clusters){
    for(let q=0;q<135;q++){
      let a=rand()*TAU,rad=r*sqrt(rand()),dx=sin(a)*rad,dy=cos(a)*rad;
      let light=(2-(x+y)/180)*.22+rand()*.34+max(0,-(dx+dy)/r)*.48;
      if(conifer)light*=.64;
      t.fillStyle=rgb(11+shade+light*71,52+light*75+shade,50+light*21);
      t.fillRect(x+dx,y+dy,2+rand()*6,2+rand()*6);
    }
  }
  return t.canvas;
}
const trees=Array.from({length:10},(_,i)=>tree(i));
function cottage(i){
  const c=surface(168,108),wall=i%2?'#eeebd8':'#b9c6ba',roof=i===3?'#8d6652':'#405663';
  c.fillStyle=wall;c.fillRect(14,39,139,69);
  c.fillStyle='#839a9b';c.fillRect(107,34,46,74);
  poly(c,roof,[[4,39],[29,14],[125,14],[164,39]]);
  poly(c,'#506170',[[4,39],[29,14],[125,14],[101,39]]);
  c.fillStyle='#445560';c.fillRect(29,11,99,4);
  for(let y of [46,82]){
    for(let x of [21,49,77,118,132]){
      c.fillStyle='#475f62';c.fillRect(x,y,x<108?18:11,17);
      c.fillStyle='#8baea4';c.fillRect(x+5,y,2,17);
    }
    c.fillStyle='#374952';c.fillRect(6,y-8,155,6);
  }
  c.fillStyle='#6b796378'; c.fillRect(10,99,151,9);
  return c.canvas;
}
const cottages=Array.from({length:5},(_,i)=>cottage(i));
const scenery=[];
function object(x,z,h,img,aspect){scenery.push([x,z,h,img,aspect])}
for(let i=0;i<590;i++){
  let a=rand()*TAU,r=172+rand()*142;
  object(sin(a)*r,cos(a)*r,3.8+rand()*10.9,trees[floor(rand()*10)],.63+rand()*.67);
}
for(let i=0;i<46;i++){
  let a=rand()*TAU,r=126+rand()*124,x=sin(a)*r,z=cos(a)*r;
  if(i%3===0)object(x,z,4.8+rand()*1.4,cottages[i%5],1.7);
  for(let j=0;j<7;j++){
    let id=floor(rand()*10);
    object(x+(rand()-.5)*27,z+rand()*9,3.4+rand()*9,trees[id],id%4===0?.54:.62+rand()*.33);
  }
}
for(let i=0;i<7;i++)object(-38-i*4,140+rand()*4,6+rand()*5,trees[i%10],.63);
object(-21,151,5.5,cottages[2],1.72);
object(-14,158,4.8,cottages[3],1.7);
object(28,152,5,cottages[1],1.88);
object(31,145,8,trees[6],.84);
object(62,95,9,trees[7],1.1);
object(69,96,7,trees[1],1.1);
object(-43,-63,14,trees[4],.62);
object(-38,-64,11,trees[9],.97);
object(-36,-71,6,cottages[1],1.7);
function village(){
  let items=[];
  for(const [x,z,h,img,ratio] of scenery){
    let p=project(x,0,z),size=h*p[3];
    if(p[2]<5||p[0]<-size*ratio||p[0]>W+size*ratio)continue;
    items.push([p[2],p[0],p[1],size,img,ratio]);
  }
  items.sort((a,b)=>b[0]-a[0]);
  for(let [d,x,y,h,img,ratio] of items){
    ctx.globalAlpha=clamp(1.04-d*.0024,.46,1);
    ctx.drawImage(img,x-h*ratio*.5,y-h,h*ratio,h);
  }
  ctx.globalAlpha=1;
}
// Metalwork and catenary curves are projected independently, so the wires remain attached.
function strand(a,b,col,width){
  const aa=project(...a),bb=project(...b);
  if(aa[2]<.12||bb[2]<.12||max(aa[0],bb[0])<0||min(aa[0],bb[0])>W)return;
  const px=width*(aa[3]+bb[3])*.5;
  ctx.globalAlpha=clamp(px/.89,.15,1);
  line(ctx,col,max(.84,px),[aa,bb]);
}
function cables(a,b,sag,col,width){
  let last=a;
  for(let i=1;i<=54;i++){
    const t=i/54;
    let p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
    strand(last,p,col,width);last=p;
  }
}
function pylon(x,z,h,ux,uz){
  let dist=hypot(x-camera.x,z-camera.z);
  const metal=dist>180?'#58727f':'#364e56',edge=dist>180?'#728d98':'#60737a';
  let pt=(u,y,w=0)=>[x+u*uz+w*ux,y,z-u*ux+w*uz];
  let joints=[];
  const stages=[[0,4.6],[.135,3.33],[.27,2.45],[.38,1.82],[.46,1.52],[.54,1.3],[.63,1.08],[.70,.9],[.78,.77],[.84,.65],[.91,.53],[.96,.45],[1,.21]];
  for(let [y,r] of stages){
    const ring=[pt(-r,y*h,r),pt(r,y*h,r),pt(r,y*h,-r),pt(-r,y*h,-r)];
    if(joints.length){
      for(let k=0;k<4;k++){
        let n=(k+1)%4;
        strand(ring[k],joints[k],k===1?edge:metal,.17-y*.065);
        strand(ring[n],joints[k],metal,.068);
        strand(ring[k],joints[n],metal,.062);
        strand(ring[k],ring[n],metal,.074);
      }
    }
    joints=ring;
  }
  const pins=[];
  for(let [f,width] of [[.62,6.3],[.77,5.65],[.9,4.47],[.986,2.26]]){
    for(let side of [-1,1]){
      let a=pt(width*side,f*h),b=pt(.38*side,(f-.011)*h),c=pt(.32*side,(f+.048)*h);
      strand(a,b,metal,.162);strand(a,c,metal,.125);
      for(let j=1;j<6;j++){
        let u=width*j/6*side;strand(pt(u,f*h),pt(u-width/6*side,(f+.047*(1-j/6))*h),metal,.054);
      }
      let e=pt(width*side,f*h-(f>.94?0:1.65));
      if(f<.94){
        strand(a,e,'#304957',.20);
        for(let k=1;k<=6;k++)strand(pt(width*side-.2,f*h-.22*k),pt(width*side+.2,f*h-.22*k),'#354f5b',.105);
      }
      pins.push(e);
    }
  }
  return pins;
}
function electrical(){
  let pts;
  for(let i=4;i>=-2;i--){
    let set=pylon(42-84*i,96+101*i,40,.639,-.769);
    if(pts)for(let n=0;n<set.length;n++)cables(set[n],pts[n],n>=6?5.8:8,'#263e50',.059);
    pts=set;
  }
  let wires;
  for(let i=-8;i<=8;i++){
    const x=-74,z=29*i+6,y=8.3;
    strand([x,0,z],[x,y,z],'#525d52',.26);
    strand([x-1.1,y-.55,z],[x+1.1,y-.55,z],'#505c59',.18);
    let ends=[-1,0,1].map(a=>[x+a,y-.42,z]);
    if(wires)ends.forEach((e,j)=>cables(e,wires[j],1.15,'#273b45',.045));
    wires=ends;
  }
  ctx.globalAlpha=1;
}
function sky(){
  ctx.fillStyle=dusk>.5?'#8690ab':'#1c81b8';ctx.fillRect(0,0,W,H);
  let a=-clock*.00105;
  if(dusk<1||!skyDusk.width)panorama(skyDay,a,0,1);
  if(dusk>0&&skyDusk.width){ctx.globalAlpha=dusk;panorama(skyDusk,a,0,1);ctx.globalAlpha=1}
  if(dusk>0){
    let p=project(-433,155,1000);
    if(p[2]>0){
      let r=F*.19,glow=ctx.createRadialGradient(p[0],p[1],1,p[0],p[1],r);
      glow.addColorStop(0,'#fffed3');glow.addColorStop(.1,'#fff7b8bd');glow.addColorStop(1,'#ffc36500');
      ctx.globalAlpha=dusk;ctx.fillStyle=glow;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);
      ctx.fillStyle='#ffffe7';ctx.beginPath();ctx.arc(p[0],p[1],F*.018,0,TAU);ctx.fill();ctx.globalAlpha=1;
    }
  }
  panorama(ridges,0,11,1);
  ctx.fillStyle=grad(ctx,horizon,horizon+H*.27,[[0,'#86ab48'],[.046,'#89af39'],[.24,'#64961f'],[.62,'#428124'],[1,'#234d1e']]);
  ctx.fillRect(0,horizon,W,H);
  village();
  ctx.fillStyle=grad(ctx,horizon-F*.078,horizon+F*.013,[[0,'#fffacd00'],[.73,'#c2ead32b'],[.85,'#c0d99d52'],[1,'#cce29918']]);
  ctx.fillRect(0,horizon-F*.078,W,F*.094);electrical();
}
// Each blade has a tapered cross-section and a drooping tip. The atlas stores
// different varieties under several levels of direct light.
const kinds=10,levels=6;
function rice(i,light,weed=false){
  const t=surface(180,218);
  const oldSeed=seed; seed=10354+i*843+weed*9832;
  const n=weed?37:35;
  for(let q=0;q<n;q++){
    const side=rand()<.5?-1:1,spread=rand(),bend=side*(4+spread*64);
    const size=89+rand()*107-(spread**2)*30;
    const root=90+(rand()-.5)*17;
    const top=215-size+spread*spread*42;
    const mid=215-size*(.92+rand()*.43);
    const wide=(weed?1.4:1.33)+rand()*2.1;
    let R=15+light*92+rand()*18,G=86+rand()*45+light*73,B=25+rand()*19+light*9;
    if(weed){R+=24;G-=11}
    let glint=rand()<.21?1.38:1;
    if(q%17===0&&!weed){
      let a=root+side*rand()*11,y=49+rand()*44;
      let end=a+side*23;
      line(t,rgb(R+31,G+22,B),1.3,[[root,216],[a,y+18],[a+side*6,y-1]]);
      for(let s=0;s<18;s++){
        let h=s/18;
        t.fillStyle=rgb(R+59+rand()*21,G+34,B+22);
        t.beginPath();t.ellipse(a+(end-a)*h+rand()*4-2,y-6+24*(h-.3)**2+rand()*4,1.25,2.7,-side*(1.2-h),0,TAU);t.fill();
      }
      continue;
    }
    const col=grad(t,221,min(top,mid),[[0,'#0b341e'],[.28,rgb(R*.28,G*.43,B*.79)],[.66,rgb(R*.82,G*.89,B)],[1,rgb(R*glint+28*light,G*glint+27*light,B*glint+12*light)]]);
    t.fillStyle=col;
    let u=root+bend*(rand()*.18+.14),v=root+bend;
    t.beginPath();t.moveTo(root-wide*.5,217);
    t.quadraticCurveTo(u-wide,mid,v,top);
    t.quadraticCurveTo(u+wide,mid+side*wide,root+wide*.5,217);
    t.fill();
    if(q%3===0){
      t.strokeStyle=rgb(R*1.53,G*1.45,B*1.55,.55);t.lineWidth=.58;
      t.beginPath();t.moveTo(root,215);t.quadraticCurveTo(u,mid,v,top);t.stroke();
    }
  }
  seed=oldSeed;
  return t.canvas;
}
const plants=[],weeds=[];
for(let l=0;l<levels;l++){
  for(let i=0;i<kinds;i++)plants.push(rice(i,l/(levels-1)));
  weeds.push(rice(l,.5,true));
}
const dirt=surface(384,1536);
function makeRoad(){
  const p=dirt.createImageData(384,1536);
  for(let j=0;j<1536;j++)for(let i=0;i<384;i++){
    const x=i/384,y=j/384;
    let w=0;
    for(let f=6;f<175;f*=2)w+=(noise(x*f,y*f)-.5)/sqrt(f);
    let r=rand()-.5;
    let v=clamp((abs(x-.5+.023*sin(TAU*y/4))-.254+w*.67+r*.12)*13);
    const a=53*w+38*r+2.5*sin(x*87+y*.18)+29*(noise(x*44,y*47)-.5);
    let idx=(j*384+i)*4;
    p.data[idx++]=180+a-100*v;p.data[idx++]=157+a-40*v;p.data[idx++]=101+a-73*v;p.data[idx]=255;
  }
  dirt.putImageData(p,0,0);
  for(let i=0;i<6600;i++){
    let x=rand()*384,y=rand()*1536,r=pow(rand(),4)*2+.35;
    dirt.fillStyle=rand()<.5?'#503e2052':'#fff2c96b';
    dirt.beginPath();dirt.ellipse(x,y,1.24*r,r*.8,rand(),0,TAU);dirt.fill();
  }
  return dirt.getImageData(0,0,384,1536).data;
}
const pathTexture=makeRoad();
let roadLayer=surface(1,1),roadData;
function track(){
  let y0=max(0,floor(horizon+camera.y*F/122)),h=H-y0;
  if(h<=0)return;
  const ratio=min(1,1024/W),w=round(W*ratio),height=max(1,round(h*ratio));
  if(roadLayer.canvas.width!==w||roadLayer.canvas.height!==height){
    roadLayer.canvas.width=w;roadLayer.canvas.height=height;roadData=roadLayer.createImageData(w,height);
  }
  const data=roadData.data;data.fill(0);
  for(let j=0;j<height;j++){
    let d=F*camera.y/(y0+(j+.5)/ratio-horizon);if(d<0)continue;
    let x=camera.x+d*S,z=camera.z+d*C,dx=d*C/F/ratio,dz=-d*S/F/ratio;
    let start=(-.85-x)/dx+w*.5,end=(.85-x)/dx+w*.5;
    if(start>end){let t=start;start=end;end=t}
    start=max(0,floor(start));end=min(w,Math.ceil(end));
    for(let i=start;i<end;i++){
      let u=(x+dx*(i-w/2))/.85,v=z+dz*(i-w/2);
      let a=clamp((1-abs(u))*6);
      if(!a)continue;
      let off=(floor((u+1)*191.9)+(floor(v*226)+1536*50)%1536*384)*4;
      let idx=(j*w+i)*4;
      data[idx]=pathTexture[off];data[idx+1]=pathTexture[off+1];data[idx+2]=pathTexture[off+2];data[idx+3]=255*a;
    }
  }
  roadLayer.putImageData(roadData,0,0);
  ctx.drawImage(roadLayer.canvas,0,y0,W,h);
}
const stack=Array.from({length:810},()=>[]);
function paddy(){
  // Multi-resolution patches retain their positions in the field as the viewer walks.
  for(const b of stack)b.length=0;
  const add=(x,z,r,kind,base,h,d,mix)=>{
    let k=F/d,px=W*.5+k*((x-camera.x)*C-(z-camera.z)*S);
    if(px< -k*r||px>W+k*r)return;
    let py=horizon+(camera.y-base)*k;
    if(py-k*h>H||py<horizon)return;
    stack[min(809,floor(d*12))].push(x,z,k,px,py,r,kind,h,mix);
  };
  for(let [m,inner,outer,sz] of [[.249,0,8.8,1],[.503,8,17,1.55],[1.03,15,32,2.81],[2.14,28,65,5.25]]){
    let limit=Math.ceil(outer/m);
    for(let j=floor(camera.z/m)-limit;j<=floor(camera.z/m)+limit;j++){
      const z0=j*m-camera.z;
      for(let i=floor(camera.x/m)-limit;i<=floor(camera.x/m)+limit;i++){
        let x0=i*m-camera.x,d=x0*S+z0*C;
        if(d<-.3*m||abs(x0*C-z0*S)>d*W*.5/F+sz*.96)continue;
        let rad=x0*x0+z0*z0;
        if(rad>(outer+m)**2||rad<(inner-m)**2)continue;
        let n=hash(i,j),u=hash(j+234,i+98),x=i*m+(n-.5)*m*.7,z=j*m+(u-.5)*m*.7;
        if(abs(x)<.77)continue;
        d=(x-camera.x)*S+(z-camera.z)*C;
        let range=sqrt((x-camera.x)**2+(z-camera.z)**2);
        if(d<.22||range>outer||range<inner)continue;
        let fade=clamp((outer-range)/max(1,outer*.12))*clamp((range-inner)/max(1,inner*.125));
        if(!inner)fade=clamp((outer-range)/1.1);
        let height=(.87+u*.25)*(1.05+(sz-1)*.063);
        let width=(.78+.12*n)*sz;
        if(sz>1)width=min(width,abs(x)*2-.85);
        add(x,z,width,floor(n*10),-.03-(sz-1)*.07,height,d,fade);
      }
    }
  }
  for(let j=floor(camera.z*9)-133;j<floor(camera.z*9)+134;j++){
    for(let i of [-1,1]){
      let n=hash(i,j),u=hash(j,i+1),x=i*(.49+.146*u+.047*sin(j*.045)),z=(j+n*.6)/9,d=(x-camera.x)*S+(z-camera.z)*C;
      if(d>.27&&d<16)add(x,z,.19+n*.29,-1-floor(n*6),0,.09+.36*u,d,clamp((16-d)/2));
    }
  }
  let wind=clock*2.24,lean=C*.93-S*.35;
  for(let row=stack.length-1;row>=0;row--){
    const b=stack[row];
    for(let i=0;i<b.length;i+=9){
      let x=b[i],z=b[i+1],k=b[i+2],px=b[i+3],py=b[i+4],width=k*b[i+5],kind=b[i+6],height=b[i+7]*k;
      let a=sin(1.45*x+.65*z-wind+.68*sin(.81*z+.29*x-.59*clock));
      let wave=sin(.51*x+.92*z-wind*.61)+.5*sin(2.1*x-1.6*z-1.72*wind);
      let tilt=.114+.082*a+.070*wave+.017*sin(5*x+2*z-clock*4.3);
      let flash=0;
      for(let g of gusts){
        let r=hypot(x-g.x,z-g.z),delta=r-5.2*(clock-g.t);
        let force=exp(-delta*delta*.38)*clamp(1-r/24);
        flash+=force;
        tilt+=force*.32;
      }
      let shadow=.11*sin(x*.34+z*.39-clock*.35)+.10*sin(z*.64-x*.45+clock*.72);
      let l=clamp(.51+.205*wave+.164*a+shadow+.063*sin(3*x+.63*z)+.5*flash);
      let id=kind+round(l*(levels-1))*kinds;
      let image=kind>=0?plants[id]:weeds[-kind-1];
      height*=1-tilt*tilt*.59;
      const sway=-tilt*lean-.18*flash;
      // Keep foreground roots below the bottom clip. Mid-field plants are
      // cropped below the dense canopy where no soil can be seen.
      ctx.globalAlpha=b[i+8];
      ctx.setTransform(1,0,sway,1,px,py);
      if(kind>=0 && abs(x)>1.38 && row>45 && row<320 && b[i+8]>.985){
        ctx.drawImage(image,0,0,180,136,-.5*width,-height,width,height*136/218);
      }else ctx.drawImage(image,-.5*width,-height,width,height);
    }
  }
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;
}
function flights(){
  // Swallows circle on the updraft.
  for(let i=0;i<7;i++){
    let angle=clock*.085+.31*i,xx=-12+sin(angle)*23+i*2.4,zz=73+cos(angle)*17+i*5;
    let yy=18+sin(1.7*angle+1.1*i)*3.85+2*cos(.48*clock+i)+i*.76;
    const [x,y,d,k]=project(xx,yy,zz);
    if(d<1||x<-30||x>W+30)continue;
    let flap=sin(clock*17.8+i)*max(0,sin(.83*clock+i*2.4));
    ctx.save();ctx.translate(x,y);ctx.scale(k*.54,k*.54);ctx.rotate(.46*sin(angle*4+i));
    ctx.beginPath();ctx.moveTo(-1.06,-.54-flap*.45);
    ctx.quadraticCurveTo(-.55,-.66-flap*.36,0,-.08);
    ctx.quadraticCurveTo(.55,-.66-flap*.36,1.06,-.54-flap*.45);
    ctx.quadraticCurveTo(.41,-.43-flap*.32,.067,.095);
    ctx.lineTo(.03,.32);ctx.lineTo(-.065,.095);
    ctx.quadraticCurveTo(-.41,-.43-flap*.32,-1.06,-.54-flap*.45);
    ctx.fillStyle='#28434ecf';ctx.fill();ctx.restore();
  }
  for(let i=0;i<60;i++){
    let t=clock*.42+hash(i,22)*81;
    let p=project(8*sin(t*.25+i),1.29+.46*sin(t*2.1)+.36*cos(i*2),12*cos(i*.732)+sin(t*.56)*2);
    if(p[2]<1||p[0]<0||p[0]>W)continue;
    let r=min(2,p[3]*.005);ctx.fillStyle=rgb(255,255,198,.23+.42*max(0,sin(3*t+i)));
    ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.fill();
  }
}
function render(){
  S=sin(camera.yaw);C=cos(camera.yaw);horizon=H*(.5+camera.pitch);
  sky();track();paddy();flights();
}
