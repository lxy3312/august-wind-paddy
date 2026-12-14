// August Wind · an endless paddy measured in metres. Each LOD moves its lattice
// by whole cells, never with the eye, and samples the same world-space wind.
import * as THREE from './vendor/three.module.js';

function generator(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

const shared = `
uniform float time;
uniform float evening;
uniform float footpath;
uniform sampler2D weather;
uniform vec3 fronts[4];
const vec2 flow = vec2(0.79, 0.61);
float pulse(vec2 p) {
  float g = 0.;
  for (int i=0;i<4;++i) {
    float age=time-fronts[i].z;
    if (age>=0. && age<4.8) {
      float d=distance(p,fronts[i].xy);
      float q=(d-4.5*age)*1.08;
      g+=exp(-q*q)*max(0.,1.-d*.047)*smoothstep(0.,.17,age);
    }
  }
  return min(g,1.3);
}
// Broad, one-directional swells interrupted by the gust front and fast ripples.
// The noise texture is periodic; sampling the field at three scales masks repeats.
vec3 wind(vec2 p) {
  vec2 adv = p-flow*(time*1.69);
  vec2 n = texture2D(weather,(p*vec2(.37,.22)-flow*time*.19)/256.).rg-.5;
  vec2 gust = texture2D(weather,(adv*vec2(.71,.46)+n*1.4)/256.).ba-.5;
  float phase = dot(adv,vec2(1.43,.83))+n.x*2.2+gust.x*1.26;
  float wave = .58*sin(phase)+.27*sin(phase*2.09+p.y*.64+time*.26)+.35*gust.y+.2*n.x;
  return vec3(wave,n.y+.74*gust.x,pulse(p));
}
float track(vec2 p){
  return abs(p.x-7.2-.085*sin(p.y*.32)-.045*sin(p.y*.71));
}
vec3 hazeColor() {return mix(vec3(.82,.887,.815),vec3(.978,.774,.591),evening);}
`;

const finish = `
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
  #include <colorspace_fragment>
`;

function noiseMap() {
  const arr=new Uint8Array(256*256*4), random=generator(8054);
  for (let i=0;i<arr.length;i++) arr[i]=random()*256;
  const map=new THREE.DataTexture(arr,256,256,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=map.minFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// A distant plate projects by azimuth, not screen position. Only the sky is
// allowed to drift. Mirrored repeat makes the turnaround seamless at the back.
function backdrop(add, u) {
  const map=new THREE.TextureLoader().load(globalThis.AUGUST_INLINE?.sky || 'assets/sky.webp', () => {
    u.plateReady.value=1;
  });
  map.wrapS=THREE.MirroredRepeatWrapping;
  u.plate={value:map};
  u.plateReady={value:0};
  const material=new THREE.ShaderMaterial({
    depthWrite:false, depthTest:false, side:THREE.BackSide,
    uniforms:u, vertexShader:`
    varying vec3 dir;
    void main() {
      dir=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader:shared+`
    uniform sampler2D plate;
    uniform float plateReady;
    varying vec3 dir;
    void main() {
      vec3 ray=normalize(dir);
      float y=asin(clamp(ray.y,-1.,1.));
      float az=atan(ray.x,-ray.z);
      float h=0.1225+y*1.164;
      float drift=smoothstep(.05,.32,y)*(.018*sin(time*.014)+.005*sin(time*.025));
      vec2 sampleAt=vec2(.405+az/3.14159265-drift,h);
      vec3 c=texture2D(plate,sampleAt).rgb;
      vec3 upper=mix(vec3(.91,.956,.984), vec3(.339,.67,.855),smoothstep(-.19,.85,y));
      float blend=smoothstep(.68,1.05,y);
      c=mix(upper,c,(1.-blend)*plateReady);
      float landscape = 1.-smoothstep(.0,.042,y);
      float luma = dot(c,vec3(.24,.60,.16));
      vec3 sunDir=normalize(vec3(-.54,mix(.46,.116,evening),-.83));
      float r = length(ray-sunDir);
      vec3 tint=mix(vec3(1.,.786,.572),vec3(.353,.437,.626),smoothstep(-.105,.47,y));
      vec3 dusk=tint+(luma-mix(.929,.728,smoothstep(.02,.55,y)))*vec3(.95,.8,.8);
      dusk+=vec3(.115,.019,-.032)*exp(-r*2.5);
      dusk*=1.-landscape*.07;
      c=mix(c,dusk,evening);
      c+=mix(vec3(1.,.97,.79),vec3(1.,.62,.235),evening)*
           (.16*exp(-r*r*4.)+.29*exp(-r*r*57.)+.72*exp(-r*r*1200.));
      c+=vec3(1.,.92,.8)*(1.-smoothstep(.012,.018,r))*.76;
      `+finish+`}`
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,36,18),material);
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  add(sky);
  return map;
}

// A distant wind surface closes sub-pixel gaps under the last rows of blades.
// The narrow path has heterogeneous soil, irregular grass edges and wheel wear.
function ground(add,u) {
  const mat=new THREE.ShaderMaterial({
    uniforms:u, side:THREE.DoubleSide, vertexShader:shared+`
    varying vec2 xz;
    void main(){
      vec3 p=vec3(position.x,0.,position.y);
      xz=p.xz;
      float dist=length(cameraPosition.xz-xz);
      p.y=mix(-.025,.742,smoothstep(1.8,31.,dist))*(1.-footpath*(1.-smoothstep(.6,1.35,track(xz))));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:shared+`
    varying vec2 xz;
    void main(){
      float d=distance(cameraPosition.xz,xz);
      vec3 w=wind(xz);
      float fleck=texture2D(weather,xz*.079).g-.5;
      float plotLight=texture2D(weather,xz*.00068).a-.5;
      float lum=clamp(.61+.185*w.x+.098*w.y+.16*fleck+.24*plotLight+.22*w.z,0.,1.);
      vec3 shadow=mix(vec3(.084,.23,.115),vec3(.154,.189,.131),evening);
      vec3 c=mix(shadow,mix(vec3(.56,.756,.209),vec3(.761,.606,.213),evening),lum);
      c*=.36+.64*smoothstep(1.85,15.,d);
      if (footpath>.001 && abs(xz.x-7.2)<1.55){
        float t=track(xz);
        vec2 n=texture2D(weather,xz*vec2(.056,.032)).rg-.5;
        float grain=texture2D(weather,xz*.741).r-.5;
        float wear=.075*exp(-pow(abs(t-.285)*11.,2.));
        vec3 dirt=mix(vec3(.718,.66,.475),vec3(.687,.497,.318),evening);
        dirt+=grain*.148+n.r*.112+n.g*.07+wear;
        float verge=t+.12*n.x+.051*grain;
        dirt=mix(dirt,vec3(.397,.489,.217)+grain*.1,smoothstep(.43,.651,verge));
        c=mix(c,dirt,(1.-smoothstep(.59,.85,verge))*footpath);
      }
      vec3 base=mix(vec3(.378,.592,.194),vec3(.539,.485,.209),evening);
      vec3 rim=base+vec3(.096,.083,.042)*(w.x+w.y*.38+fleck*.78+plotLight*.71);
      float pathMask=1.-footpath*(1.-smoothstep(.56,.98,track(xz)));
      c=mix(c,rim,.96*smoothstep(7.,23.,d)*pathMask);
      c=mix(c,hazeColor(),.18*smoothstep(5.,24.,d)+.45*smoothstep(24.,136.,d));
      `+finish+`}`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(420,420,210,210),mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=-30;
  add(mesh);
}

// Optical-density cards for the middle distance. Each tile stores unusual,
// drooping leaves, tiny pale panicles, and a tinted midrib in the luminance
// channel. Geometry takes over for individual leaves nearest the observer.
function riceMap() {
  const sheet=document.createElement('canvas'), r=generator(1507);
  const W=256,H=384;
  sheet.width=W*4; sheet.height=H;
  const ctx=sheet.getContext('2d');
  for (let i=0;i<4;i++) {
    ctx.save();ctx.translate(i*W,0);
    ctx.beginPath();ctx.rect(3,0,W-6,H);ctx.clip();
    for(let j=0;j<71;j++){
      const x=127+(r()-.5)*57, side=r()>.5?1:-1, lean=side*(11+r()*88);
      const dy=r()*127, y=11+dy+Math.abs(lean)*.34;
      const cx=x+lean*(.24+.18*r()),cy=y+(r()-.5)*109+62-Math.abs(lean)*.74;
      const tx=x+lean, tw=1.81+r()*2.62;
      const value=Math.round(54+190*r());
      ctx.fillStyle='rgb('+value+','+value+','+value+')';
      ctx.beginPath();ctx.moveTo(x-1,H);ctx.quadraticCurveTo(cx-tw,cy,tx,y);
      ctx.quadraticCurveTo(cx+tw,cy,x+1,H);ctx.fill();
      if(j%3===0){
        ctx.lineWidth=.61;ctx.strokeStyle='rgba(255,255,248,.62)';
        ctx.beginPath();ctx.moveTo(x,H);ctx.quadraticCurveTo(cx,cy,tx,y);ctx.stroke();
      }
    }
    for(let j=0;j<2;j++){
      const x=119+r()*30,top=48+r()*44,sign=r()<.5?-1:1;
      ctx.strokeStyle='rgba(233,233,199,.93)';ctx.lineWidth=1.3;
      ctx.beginPath();ctx.moveTo(x,H);ctx.quadraticCurveTo(x-sign*13,top-25,x+sign*30,top);ctx.stroke();
      for (let k=0;k<24;k++){
        let t=k/24;
        ctx.fillStyle='rgba(250,225,182,.92)';
        ctx.beginPath();ctx.ellipse(x+sign*(30+21*t)+r()*4-2,top+28*t*t+r()*4,1.3,2.9,sign*(-1.15+.65*t),0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();
  }
  const texture=new THREE.CanvasTexture(sheet);
  texture.anisotropy=2;
  return texture;
}

function tuft(stems) {
  const random=generator(86);
  const geometry=new THREE.InstancedBufferGeometry();
  const xyz=[], uv=[],tri=[], vein=[];
  const segments=stems?6:3;
  for(let i=0;i<(stems?10:1);i++){
    const root=i*(segments+1)*2;
    const a=i*2.399+random()*.6,bend=.054+random()*.234;
    const h=.89+random()*.21-bend*.31;
    const w=.0041+random()*.0047, crisp=random();
    const sx=Math.sin(a),sz=Math.cos(a);
    for(let j=0;j<=segments;j++) {
      const t=j/segments;
      for(const edge of [-1,1]){
        if(stems){
          const radius=.024+bend*t*t, width=w*edge*(1.-Math.pow(t,2.85));
          xyz.push(sx*radius+sz*width,
            h*(t+.52*t*(1.-t))-(.058+radius*.22)*Math.pow(t,4.),
            sz*radius-sx*width);
        }else{
          xyz.push(edge*.5,t,0);
        }
        uv.push(.5+.5*edge,t);
        vein.push(crisp);
      }
      if(j<segments){
        const k=root+j*2;
        tri.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('tone',new THREE.Float32BufferAttribute(vein,1));
  geometry.setIndex(tri);
  return geometry;
}

function paddy(add,u,step,inner,outer,stems=false){
  const g=tuft(stems), side=Math.ceil((2*outer+1)/step), span=side*step;
  const seed=generator(441+side), cells=new Float32Array(side*side*4);
  for(let z=0,i=0;z<side;z++)for(let x=0;x<side;x++){
    cells[i++]=(x+.14+.72*seed())*step;
    cells[i++]=(z+.14+.72*seed())*step;
    cells[i++]=seed();
    cells[i++]=seed();
  }
  g.setAttribute('cell',new THREE.InstancedBufferAttribute(cells,4));
  g.instanceCount=side*side;
  const m=new THREE.ShaderMaterial({
    side:THREE.DoubleSide, uniforms:{...u, size:{value:new THREE.Vector4(span,step,inner,outer)}},
    defines:stems?{INDIVIDUAL:1}:{},
    vertexShader:shared+`
    attribute vec4 cell;
    attribute float tone;
    uniform vec4 size;
    varying vec2 vUv;
    varying vec3 vColor;
    varying vec3 vDetail;
    void main(){
      vec2 root = cell.xy + floor((cameraPosition.xz-cell.xy)/size.x+.5)*size.x;
      // Reject a conservative half-space behind the camera before noise sampling.
      vec2 rear=vec2(viewMatrix[0][2],viewMatrix[2][2]);
      if (dot(root-cameraPosition.xz,rear)>2.+2.*size.y) {
        gl_Position=vec4(2.,2.,2.,1.);return;
      }
      float d=distance(cameraPosition.xz,root);
      float visibility=1.-smoothstep(size.w*.76,size.w,d);
      if (size.z>0.) visibility*=smoothstep(size.z,size.z*1.31,d);
      float edge=track(root)+.07*(cell.z-.5);
      float path=1.-footpath*(1.-smoothstep(.513,.897,edge));
      if(visibility<.04 || path<.062) {gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 w=wind(root);
      float az=cell.z*6.28318;
      vec2 tilt = flow*(.108+.125*w.x+.315*w.z)+vec2(.045,-.059)*w.y;
      float flutter=sin(time*5.64+az*37.+w.x)*.016;
      float hue=cell.w-.5;
      float height=.94+hue*.177+.055*w.y-.41*dot(tilt,tilt);
      float mask=smoothstep(.095,.82,length(root));
      height*=.76+.24*mask;
      height*=path*(.63+.37*visibility);
      vec3 p;
      float v=uv.y;
      #ifdef INDIVIDUAL
        vec2 lateral=mat2(cos(az),-sin(az),sin(az),cos(az))*position.xz;
        lateral*=.87+.34*cell.w;
        p=vec3(root.x+lateral.x,position.y*height*1.125,root.y+lateral.y);
        p.xz+=vec2(.62,-.44)*v*v*v*.021*sin(time*6.29+az*18.+tone*17.);
        vUv=uv;
      #else
        vec2 facing=normalize(cameraPosition.xz-root+vec2(1.e-4));
        vec2 across=vec2(facing.y,-facing.x);
        float width=size.y*2.42*(.85+.45*cell.z);
        width*=mix(1.,min(1.,max(.26,edge-.18)/width*1.81),footpath);
        vec2 offset=across*position.x*width;
        p=vec3(root.x+offset.x,position.y*height,root.y+offset.y);
        vUv=vec2((floor(cell.z*4.)+uv.x)*.25,v);
      #endif
      p.xz+=tilt*v*v+vec2(flutter,-flutter*.25)*v*v*v;
      float rayDist=dot(root,vec2(.545,.838));
      float away=dot(root,vec2(.838,-.545));
      float shadow=(1.-smoothstep(.11,.42,abs(away)))*(1.-smoothstep(.57,1.53+evening*1.3,rayDist))*smoothstep(-.38,.07,rayDist);
      float band=.35*w.x+.15*w.y+.14*hue+.39*w.z;
      float glimmer=.5+.5*dot(normalize(cameraPosition.xz-root+vec2(.0001)),vec2(.545,.838));
      float sun=clamp(.48+band+.073*glimmer-.22*shadow-.13*(1.-mask),0.,1.);
      float high=smoothstep(.22,.99,v);
      vec3 shade=mix(vec3(.047,.189,.131),vec3(.087,.159,.139),evening);
      vec3 mid=mix(vec3(.138,.398,.164),vec3(.223,.307,.171),evening);
      vec3 tip=mix(vec3(.631,.841,.249),vec3(.837,.686,.257),evening);
      vec3 c=mix(shade,mix(mid,tip,sun),high);
      // A soft veil catches side light as the wind lays down the canopy.
      c+=vec3(.034,.027,.021)*glimmer*(.35+.65*high)*(.5+.5*w.x);
      c+=vec3(.094,.073,.04)*smoothstep(.68,1.,v)*glimmer;
      c+=vec3(.067,.039,-.026)*sin(az*5.);
      // Reduce the contrast of subpixel foliage before the ground takes over.
      float veil=smoothstep(5.5,24.,d);
      vec3 canopy=mix(vec3(.391,.618,.219),vec3(.554,.512,.244),evening);
      c=mix(c,canopy+vec3(.09,.087,.042)*w.x,.77*veil);
      float haze=.21*smoothstep(4.,25.,d)+.25*smoothstep(20.,66.,d);
      vColor=mix(c,hazeColor(),haze);
      vDetail=vec3(tone,(.084+.245*high)*(1.-haze),d);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    uniform sampler2D rice;
    varying vec2 vUv;
    varying vec3 vColor;
    varying vec3 vDetail;
    void main(){
      float tint;
      #ifdef INDIVIDUAL
        float ridge=1.-smoothstep(.028,.12,abs(vUv.x-.5));
        tint=vDetail.x-.55+.21*ridge+.18*(vUv.x-.5);
      #else
        vec4 tuft=texture2D(rice,vUv);
        if(tuft.a<.333-.067*smoothstep(7.,27.,vDetail.z)) discard;
        tint=tuft.r-.57;
      #endif
      vec3 c=vColor+vec3(1.12,.86,.39)*tint*vDetail.y;
      `+finish+`}`
  });
  const mesh=new THREE.Mesh(g,m);
  mesh.frustumCulled=false;
  mesh.renderOrder=stems?-8:Math.min(-1,Math.round(-7+inner*.2));
  add(mesh);
}

// Galvanised lattice masts, separate ceramic insulators and suspended lines.
// Every strand is in 3D so the horizon is stable during a handheld turn.
function wires(add,u) {
  const points=[], colors=[];
  function wire(a,b,amount=1) {
    points.push(...a,...b);colors.push(amount,amount);
  }
  function cable(p,q,droop,tint) {
    let last=p;
    for(let j=1;j<=32;j++){
      const t=j/32,next=p.map((v,k)=>v+(q[k]-v)*t);
      next[1]-=4*droop*t*(1-t);
      wire(last,next,tint);last=next;
    }
  }
  let prev;
  for(let i=-3;i<=2;i++){
    const x=136+i*155,z=-193+i*79,h=24.65;
    const mast=(x0,y,w=0)=>[x+.471*x0+.882*w,y*h,z-.882*x0+.471*w];
    let section,ends=[];
    for(const [frac,r] of [[0,3],[.14,2.1],[.27,1.61],[.38,1.23],[.49,.9],[.575,.72],[.67,.61],[.76,.57],[.85,.47],[.915,.36],[1,.19]]){
      const corners=[mast(-r,frac,r),mast(r,frac,r),mast(r,frac,-r),mast(-r,frac,-r)];
      if(section)for(let j=0;j<4;j++){
        const k=(j+1)%4;
        wire(section[j],corners[j],.82);
        wire(section[j],corners[k],.54);wire(section[k],corners[j],.54);
        wire(corners[j],corners[k],.65);
      }
      section=corners;
    }
    for(const [ratio,len] of [[.575,3.95],[.745,3.47],[.89,3.28],[.982,1.24]]){
      for(const side of [-1,1]){
        const tip=mast(side*len,ratio);
        wire(tip,mast(0,ratio),.97);
        wire(tip,mast(0,ratio+.055),.87);
        for(let j=1;j<5;j++)wire(mast(side*len*j/5,ratio),mast(side*len*(j-1)/5,ratio+.047*(6-j)/5),.57);
        const pin=mast(side*len,ratio-(ratio>.94?0:.039));
        if(ratio<.94)wire(tip,pin,.95);
        ends.push(pin);
      }
    }
    if(prev)ends.forEach((a,k)=>cable(a,prev[k],k>=6?2.22:2.88,.375));
    prev=ends;
  }
  prev=null;
  for(let i=-5;i<=5;i++){
    const x=i*28,z=79-i*3;
    wire([x,0,z],[x,8.5,z],.86);
    wire([x,7.9,z-1.18],[x,7.9,z+1.18],.88);
    const pins=[-1,0,1].map(j=>[x,8.06,z+j]);
    if(prev)pins.forEach((p,k)=>cable(p,prev[k],.92,.57));
    prev=pins;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('tint',new THREE.Float32BufferAttribute(colors,1));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`
      attribute float tint;
      varying float fade;
      void main(){
        fade=tint*(1.-smoothstep(70.,440.,distance(cameraPosition,position)));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float fade;
      uniform float evening;
      void main(){
        vec3 c=mix(vec3(.31,.413,.43),vec3(.217,.245,.266),evening);
        gl_FragColor=sRGBTransferEOTF(vec4(c,(.465+evening*.115)*fade));
        #include <colorspace_fragment>
      }`
  });
  const grid=new THREE.LineSegments(geometry,material);
  add(grid);
}

// Strips of ragged black cloth. The top and bottom edge travel through
// different phases; the carrier remains pinned firmly to the stake.
function kites(add,u) {
  const placements=[
    [-4.36,-3.96,1.93,.92], [10.68,-6.76,1.82,.78],[-11.78,-11.38,2.08,1.08],
    [1.71,-14.54,1.86,.93], [10.84,-18.7,1.97,.89],[14.57,-2.89,1.81,1.0],
    [-11.75,-.9,2,.84],[-5.79,11.2,2.16,.86],[3.91,12.63,1.87,1.04],
    [11.5,4.8,2,.76],[19.9,18.71,2.08,1.05],[-14.37,23.7,1.89,.95]
  ];
  const rand=generator(153);
  for(let i=0;i<28;i++) {
    const theta=rand()*Math.PI*2,d=26+rand()*32;
    placements.push([Math.sin(theta)*d,Math.cos(theta)*d,1.74+rand()*.42,.72+rand()*.33]);
  }
  const cloth=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1,21,5));
  cloth.setAttribute('stake',new THREE.InstancedBufferAttribute(new Float32Array(placements.flat()),4));
  cloth.instanceCount=placements.length;
  const fabric=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:u,
    vertexShader:shared+`
      attribute vec4 stake;
      varying float brightness;
      varying float distanceFog;
      void main(){
        float u=uv.x,v=1.-uv.y;
        vec3 w=wind(stake.xy);
        float breeze=.18*w.x+.13*w.y+.4*w.z;
        float p=stake.x*2.741+stake.y;
        float phase=10.3*u-6.7*time+p+sin(2.06*time+p)*.58+v*.7;
        float fold=sin(phase);
        float hang=clamp(.37-breeze+.103*sin(1.7*time+p),.087,.62);
        float tear=1.-smoothstep(.011,.071,abs(u-.724));
        float hem=v*(.297-.108*u-.061*tear+.029*sin(35.2*u+p)*u);
        float outY=u*(.033*fold+.026*sin(2.4*phase+p)*u+.014*cos(3.8*phase)+.053*sin(time*2.89+p));
        vec3 pt=vec3(stake.x,stake.z,stake.y);
        pt.x+=stake.w*u*(.736-.40*hang+.026*sin(phase*.62));
        pt.y+=stake.w*(outY-hang*u-hem);
        pt.z+=stake.w*u*(.255+.161*fold+.066*sin(1.8*phase));
        brightness=.032+.088*pow(.5+.5*cos(phase),5.)+.043*pow(.5+.5*sin(1.82*phase),7.)+.036*(1.-v);
        distanceFog=smoothstep(0.,72.,distance(cameraPosition,pt));
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:shared+`
      varying float brightness;
      varying float distanceFog;
      void main(){
        vec3 c=mix(vec3(.027,.037,.039)+brightness*vec3(.85,.88,.86),hazeColor(),.825*distanceFog);
        `+finish+`}`
  });
  const flags=new THREE.Mesh(cloth,fabric);
  flags.frustumCulled=false;
  add(flags);
  const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.009,.013,1,5),new THREE.MeshBasicMaterial({color:0x4b492f}),placements.length);
  const matrix=new THREE.Matrix4();
  placements.forEach(([x,z,h],i)=>poles.setMatrixAt(i,matrix.makeScale(1,h,1).setPosition(x,h/2,z)));
  poles.instanceMatrix.needsUpdate=true;
  poles.frustumCulled=false;
  add(poles);
}

export function createWorld(scene,quality=1) {
  const weather=noiseMap(), rice=riceMap(), group=new THREE.Group();
  const add=mesh=>group.add(mesh);
  const u={
    time:{value:0},evening:{value:0},footpath:{value:0},
    weather:{value:weather},rice:{value:rice},
    fronts:{value:Array.from({length:4},()=>new THREE.Vector3(0,0,-100))}
  };
  const skyTexture=backdrop(add,u);
  const low=quality<.85;
  ground(add,u);wires(add,u);kites(add,u);
  paddy(add,u,low?.33:.271,0,low?3.91:4.88,true);
  paddy(add,u,low?.313:.25,0,low?8.43:10.2);
  paddy(add,u,low?.54:.421,low?6.32:7.75,low?20.:23.);
  paddy(add,u,low?1.27:1.07,low?15.:17.3,51.);
  scene.add(group);
  let next=0;
  return {
    update(time,camera,evening=0,path=0) {
      u.time.value=time;
      u.evening.value=evening;
      u.footpath.value=path;
    },
    gust(x,z,time=u.time.value) {
      u.fronts.value[next].set(x,z,time);
      next=(next+1)%u.fronts.value.length;
    },
    dispose(){
      scene.remove(group);
      group.traverse(node=>{
        node.geometry?.dispose();
        node.material?.dispose();
        if(node.isInstancedMesh)node.dispose();
      });
      weather.dispose();rice.dispose();skyTexture.dispose();
    }
  };
}
