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
// A loose front rolls across the crop. Its envelope comes from a second,
// slower field: the paddy breathes and rests instead of doing a constant wave.
vec3 wind(vec2 p) {
  vec2 adv=p-flow*(time*1.31);
  vec2 n=texture2D(weather,(p*vec2(.263,.188)-flow*time*.128)/256.).rg-.5;
  vec2 gust=texture2D(weather,(adv*vec2(.518,.467)+n*1.03)/256.).ba-.5;
  float front=.32+.86*smoothstep(-.315,.293,n.y);
  float phase=dot(adv,vec2(.928,.711))+n.x*2.42+gust.x*.87;
  float swell=.68*sin(phase)+.11*sin(phase*2.38+p.y*.59+time*.22)+.25*gust.y+.21*n.x;
  return vec3(swell*front,n.y+.67*gust.x,pulse(p));
}
float track(vec2 p){
  return abs(p.x-7.2-.085*sin(p.y*.32)-.045*sin(p.y*.71));
}
vec3 hazeColor() {return mix(vec3(.871,.942,.894),vec3(.818,.787,.711),evening);}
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
      float h=.070+y*1.435;
      float drift=smoothstep(.05,.32,y)*(.018*sin(time*.014)+.005*sin(time*.025));
      vec2 sampleAt=vec2(.542+az/3.14159265-drift,h);
      vec3 c=texture2D(plate,sampleAt).rgb;
      vec3 upper=mix(vec3(.91,.956,.984), vec3(.339,.67,.855),smoothstep(-.19,.85,y));
      float blend=smoothstep(.68,1.05,y);
      c=mix(upper,c,(1.-blend)*plateReady);
      float landscape=1.-smoothstep(.0,.049,y);
      vec3 sunDir=normalize(vec3(-.54,mix(.45,.095,evening),-.83));
      float r=length(ray-sunDir);
      float luma=dot(c,vec3(.24,.60,.16));
      float m=exp(-abs(y+.008)*7.9);
      // Low cloud is just texture in the exposure; no hard-edged sun in daytime.
      vec3 lightDay=c+vec3(-.012,.009,.018)*smoothstep(.02,.32,y);
      lightDay=mix(lightDay,vec3(.985,.996,.965),m*.311+.168*exp(-r*r*3.04));
      float west=exp(-r*r*2.12);
      vec3 atHorizon=mix(vec3(.807,.812,.838),vec3(1.,.864,.699),west);
      vec3 dusk=mix(atHorizon,vec3(.422,.543,.653),smoothstep(-.012,.53,y));
      dusk=dusk+(luma-mix(.946,.798,smoothstep(.01,.59,y)))*vec3(.78,.75,.66);
      dusk*=1.-landscape*.067;
      c=mix(lightDay,dusk,evening);
      float glare=.086*exp(-r*r*9.2)+.115*exp(-r*r*48.)+.22*exp(-r*r*256.);
      c+=mix(vec3(1.,.97,.85),vec3(1.,.68,.427),evening)*glare;
      c+=vec3(1.,.91,.75)*exp(-r*r*3350.)*.205*evening;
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
      float lum=clamp(.605+.114*w.x+.064*w.y+.102*fleck+.24*plotLight+.22*w.z,0.,1.);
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
      vec3 base=mix(vec3(.333,.587,.225),vec3(.391,.484,.254),evening);
      vec3 rim=base+vec3(.062,.054,.038)*(w.x+w.y*.38+fleck*.59+plotLight*.7);
      float pathMask=1.-footpath*(1.-smoothstep(.56,.98,track(xz)));
      c=mix(c,rim,.96*smoothstep(7.,23.,d)*pathMask);
      float aerial=.22*smoothstep(5.,22.,d)+.66*(1.-exp(-max(0.,d-19.)*.0106));
      c=mix(c,hazeColor(),aerial);
      `+finish+`}`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(420,420,128,128),mat);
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
      const x=127+(r()-.5)*59, side=r()>(i%2?.39:.57)?1:-1;
      const lean=side*(9+Math.pow(r(),1.49)*(i%2?102:87));
      const dy=Math.pow(r(),1.37)*141;
      const y=6+dy+Math.abs(lean)*(.25+.17*r());
      const ax=x+lean*.06,cx=x+lean*(.33+.27*r());
      const cy=y+(r()-.5)*104+43-Math.abs(lean)*.61;
      const tx=x+lean, tw=1.12+r()*3.39;
      const light=(r()*.65+.35);
      const body=ctx.createLinearGradient(tx,y,x,H);
      body.addColorStop(0,'rgb('+Math.floor(190+65*light)+','+Math.floor(204+49*light)+',224)');
      body.addColorStop(.19,'rgb('+Math.floor(96+123*light)+','+Math.floor(117+112*light)+',203)');
      body.addColorStop(1,'rgb('+Math.floor(26+66*light)+','+Math.floor(49+100*light)+',154)');
      ctx.fillStyle=body;
      ctx.beginPath();ctx.moveTo(x-1,H);ctx.bezierCurveTo(ax-tw,H*.621,cx-tw,cy,tx,y);
      ctx.bezierCurveTo(cx+tw,cy,ax+tw,H*.621,x+1,H);ctx.fill();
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
  const slices=stems?10:3, cols=stems?3:2;
  for(let i=0;i<(stems?8:1);i++){
    const root=i*(slices+1)*cols;
    const a=i*2.399+random()*.83;
    const bend=.044+Math.pow(random(),1.47)*.233;
    const h=.68+random()*.368-bend*.21;
    const w=.0045+random()*.0074, crisp=random(), turn=(random()-.49)*1.42;
    const sx=Math.sin(a),sz=Math.cos(a);
    for(let j=0;j<=slices;j++) {
      const t=j/slices;
      for(let q=0;q<cols;q++){
        const edge=2*q/(cols-1)-1;
        if(stems){
          const twist=a+turn*t*t+(crisp-.5)*.34*Math.sin(3.6*t);
          const bow=.016+bend*Math.pow(t,1.59);
          const width=w*edge*Math.pow(Math.sin(t*2.83+.31),.77)*(1.-Math.pow(t,2.4));
          const rib=(1.-Math.abs(edge))*.0039*Math.sin(3.14*t);
          const fold=.41*width*Math.sin(twist-a)+rib;
          xyz.push(sx*bow+Math.cos(twist)*width+sx*fold,
            h*(t+.61*t*(1.-t))-(.053+bow*.48)*Math.pow(t,4.19)+fold,
            sz*bow-Math.sin(twist)*width+sz*fold);
        }else xyz.push(edge*.5,t,0);
        uv.push(.5+.5*edge,t);
        vein.push(crisp);
      }
      if(j<slices)for(let q=0;q<cols-1;q++){
        const k=root+j*cols+q;
        tri.push(k,k+1,k+cols,k+cols,k+1,k+cols+1);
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
      vec2 tilt=flow*(.087+.144*w.x+.315*w.z)+vec2(.059,-.084)*w.y;
      float flutter=sin(time*4.41+az*37.+w.x)*.013;
      float hue=cell.w-.5;
      float localStand=.085*sin(root.x*.79+root.y*.63)+.063*sin(root.y*1.91-root.x*1.37);
      float height=.939+hue*.241+.075*w.y+localStand-.42*dot(tilt,tilt);
      float mask=smoothstep(.095,.82,length(root));
      height*=.76+.24*mask;
      height*=path*(.63+.37*visibility);
      vec3 p;
      float v=uv.y;
      #ifdef INDIVIDUAL
        vec2 lateral=mat2(cos(az),-sin(az),sin(az),cos(az))*position.xz;
        lateral*=.84+.36*cell.w;
        p=vec3(root.x+lateral.x,position.y*height*1.225,root.y+lateral.y);
        p.xz+=vec2(.62,-.44)*v*v*v*.021*sin(time*6.29+az*18.+tone*17.);
        vUv=uv;
      #else
        vec2 facing=normalize(cameraPosition.xz-root+vec2(1.e-4));
        vec2 across=vec2(facing.y,-facing.x);
        float width=size.y*2.37*(.76+.49*cell.z);
        width*=mix(1.,min(1.,max(.26,edge-.18)/width*1.81),footpath);
        vec2 offset=across*position.x*width;
        p=vec3(root.x+offset.x,position.y*height,root.y+offset.y);
        vUv=vec2((floor(cell.z*4.)+uv.x)*.25,v);
      #endif
      p.xz+=tilt*v*v+vec2(flutter,-flutter*.25)*v*v*v;
      float rayDist=dot(root,vec2(.545,.838));
      float away=dot(root,vec2(.838,-.545));
      float shadow=(1.-smoothstep(.11,.42,abs(away)))*(1.-smoothstep(.57,1.53+evening*1.3,rayDist))*smoothstep(-.38,.07,rayDist);
      float band=.21*w.x+.144*w.y+.185*hue+.23*w.z;
      float glimmer=.5+.5*dot(normalize(cameraPosition.xz-root+vec2(.0001)),vec2(.545,.838));
      float sun=clamp(.442+band+.069*glimmer-.18*shadow-.088*(1.-mask),0.,1.);
      float high=smoothstep(.13,1.,v);
      vec3 shade=mix(vec3(.115,.319,.223),vec3(.103,.222,.171),evening);
      vec3 mid=mix(vec3(.188,.461,.238),vec3(.235,.375,.206),evening);
      vec3 tip=mix(vec3(.637,.839,.376),vec3(.736,.691,.331),evening);
      vec3 c=mix(shade,mix(mid,tip,sun),high);
      // Pale transmitted light rather than a dark, extruded blade silhouette.
      float softKey=glimmer*(.46+.54*high)*(.71+.29*w.x);
      c+=vec3(.081,.077,.044)*softKey;
      c+=vec3(.085,.072,.059)*smoothstep(.70,1.,v)*glimmer;
      c+=vec3(.032,.032,-.016)*sin(az*5.+root.y*.37);
      float veil=smoothstep(4.5,24.,d);
      vec3 canopy=mix(vec3(.354,.614,.279),vec3(.435,.509,.271),evening);
      c=mix(c,canopy+vec3(.055,.052,.032)*w.x,.73*veil);
      float haze=.245*smoothstep(3.2,22.,d)+.32*(1.-exp(-max(0.,d-14.)*.031));
      vColor=mix(c,hazeColor(),haze);
      vDetail=vec3(tone,(.085+.258*high)*(1.-haze),d);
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
        float edge=abs(vUv.x-.5);
        float ridge=1.-smoothstep(.014,.082,edge);
        float fold=.09*sin(vUv.y*7.+vDetail.x*9.)*(vUv.x-.5);
        float glint=.12*smoothstep(.80,1.,vUv.y)*smoothstep(.54,1.,vDetail.x);
        tint=(vDetail.x-.46)*.72+.109*ridge+fold+.080*(vUv.x-.5)+glint;
      #else
        vec4 tuft=texture2D(rice,vUv);
        // MSAA keeps the translucent fringes fine without stippled edges.
        if(tuft.a<.267-.049*smoothstep(7.,27.,vDetail.z)) discard;
        tint=(tuft.r*.71+tuft.g*.29)*.83-.461;
      #endif
      vec3 c=vColor+vec3(.89,.84,.49)*tint*vDetail.y;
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
    const x=149+i*183,z=-239+i*88,h=24.26+(i%2)*1.4;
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
    for(const [ratio,len] of [[.63,3.4],[.765,3.1],[.899,2.6]]){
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
    if(prev)ends.forEach((a,k)=>cable(a,prev[k],k>=4?2.09:2.91,.286));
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
  // The north-west plots have a modest wooden supply run, not another steel mast.
  prev=null;
  for (const [x,z,y] of [[-71,15,7.4],[-97,-7,7.7],[-127,-25,7.35],[-143,-52,7.45]]) {
    wire([x,0,z],[x+.27,y,z],.86);
    wire([x-.71,y-.58,z+.41],[x+1.14,y-.58,z-.39],.72);
    const pins=[-.68,0,.68].map(dx=>[x+dx,y-.48,z-dx*.43]);
    if(prev)pins.forEach((pin,k)=>cable(pin,prev[k],1.61,.32));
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
        gl_FragColor=sRGBTransferEOTF(vec4(c,(.415+evening*.125)*fade));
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
    // One nearby fold against the vacant sky, then only irregular field marks.
    [-5.71,-7.17,1.68,.79], [10.39,-24.4,1.73,.72], [-17.4,-30.9,1.81,.78],
    [-21,-3.44,1.65,.96], [-8,10.8,1.57,.76], [4.77,22.4,1.74,.91],
    [20.4,16.1,1.64,.68], [25.4,-8.5,1.79,.75], [40.21,-33.1,1.77,.87],
    [-11.6,44.5,1.59,.68], [30.8,30.1,1.63,.81], [-34.4,11.7,1.53,.79]
  ];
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
        float breeze=.25*w.x+.15*w.y+.39*w.z;
        float p=stake.x*2.741+stake.y;
        float phase=8.7*u-(3.83+.85*w.x)*time+p+sin(1.67*time+p)*.72+v*.86;
        float fold=sin(phase);
        float hang=clamp(.61-breeze+.124*sin(1.1*time+p),.089,.89);
        float tear=1.-smoothstep(.012,.078,abs(u-.696));
        float hem=v*(.282-.111*u-.058*tear+.018*sin(34.1*u+p)*u);
        float outY=u*(.036*fold+.024*sin(2.38*phase+p)*u+.016*cos(3.81*phase)+.038*sin(time*1.91+p));
        vec3 pt=vec3(stake.x+.006*v,stake.z,stake.y);
        pt.x+=stake.w*u*(.697-.475*hang+.064*sin(phase*.65));
        pt.y+=stake.w*(outY-hang*u-hem-.07*u*u);
        pt.z+=stake.w*u*(.209+.117*fold+.042*sin(1.69*phase));
        brightness=.048+.129*pow(.5+.5*cos(phase),3.9)+.034*pow(.5+.5*sin(1.82*phase),6.2)+.044*(1.-v);
        distanceFog=smoothstep(2.,55.,distance(cameraPosition,pt));
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:shared+`
      varying float brightness;
      varying float distanceFog;
      void main(){
        vec3 c=mix(vec3(.049,.056,.057)+brightness*vec3(.85,.89,.87),hazeColor(),.825*distanceFog);
        `+finish+`}`
  });
  const flags=new THREE.Mesh(cloth,fabric);
  flags.frustumCulled=false;
  add(flags);
  const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.006,.011,1,5),new THREE.MeshBasicMaterial({color:0x746b50}),placements.length);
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
  // More dimensional leaves, but a shorter near shell preserves the GPU budget.
  paddy(add,u,low?.371:.326,0,low?3.15:4.02,true);
  paddy(add,u,low?.323:.272,0,low?8.1:10.1);
  paddy(add,u,low?.549:.474,low?6.72:8.11,low?19.:23.);
  paddy(add,u,low?1.418:1.209,low?15.:17.7,47.);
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
