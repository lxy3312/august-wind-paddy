/* Early August / irrigated rice. World-space geometry, metres.
   Each rootstock carries a fan of eight tillers and five age classes of leaves.
   Distant rows inherit the same shoot order, tips, lateral turn and wind phase.
   The renderer never rotates a stalk toward the eye or samples a picture. */
const TAU = Math.PI * 2;
const {sin,cos} = Math;
const levels = [
  // range, leaves, stations, width in m, folded, tillers
  [2.41,40,6,.0156,true, 8],
  [6.03,40,4,.0161,false,8],
  [9.36,23,2,.0240,false,0],
  [14.7,16,2,.0365,false,0],
  [31.2,9,1,.0719,false,0],
  [Infinity,6,1,.092,false,0]
];
const varieties=5;
function rand(seed){
  let n=seed;
  return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296; };
}
function knot(T,level,kind) {
  const [,leaves,divisions,width,fold,stems]=levels[level];
  const random=rand(551977+kind*33319), botanics=rand(297767+kind*5507);
  const P=[], A=[], J=[];
  function put(x,y,z,side,t,light,tint){
    P.push(x,y,z); A.push(side,t,light,tint); return P.length/3-1;
  }
  function stalk(a,b,r,tipR,light,tint,n=3) {
    let k=P.length/3;
    for(let i=0;i<n;i++){
      let u=cos(TAU*i/n), v=sin(TAU*i/n);
      put(a[0]+r*u,a[1],a[2]+r*v,u,0,light,tint);
      put(b[0]+tipR*u,b[1],b[2]+tipR*v,u,1,light+.04,tint);
    }
    for(let i=0;i<n;i++){
      const j=k+i*2, next=k+((i+1)%n)*2;
      J.push(j,next,j+1,j+1,next,next+1);
    }
  }
  const shoots=[];
  for(let j=0;j<8;j++){
    const az=TAU*(j+.64*random())/8, r=.009+.028*random(), d=.072+.079*random();
    const a=[r*cos(az),-.031,r*sin(az)], b=[(r+d)*cos(az),.414+.055*random(),(r+d)*sin(az)];
    const pt=(h)=>{
      const f=(h-a[1])/(b[1]-a[1]);
      return [a[0]+(b[0]-a[0])*f,h,a[2]+(b[2]-a[2])*f];
    };
    shoots.push([pt,az]);
    if(fold){
      const ht=.078+.103*botanics(),r=.0042+.0025*botanics();
      const joint=pt(ht),flare=pt(ht+.007+.011*botanics());
      stalk(a,joint,r,r*1.08,.50,-.89,5);
      stalk(joint,flare,r*1.15,r*1.08,.68,-1.014,5);
      stalk(flare,b,r*.98,r*.61,.54,-.75,5);
      // Slender brown-green adventitious roots arch out of the lower node.
      for(let q=0;q<3;q++){
        const x0=pt(.044+.017*botanics()), dir=az+2.4*q+.87*botanics();
        const u=cos(dir),v=sin(dir),reach=.012+.028*botanics();
        const x1=[x0[0]+u*reach,.024+botanics()*.014,x0[2]+v*reach];
        const x2=[x1[0]+.009*u-.005*v,-.011,x1[2]+.009*v+.005*u];
        const v0=put(x0[0]-v*.0017,x0[1],x0[2]+u*.0017,-1,0,.55,-1.72);
        put(x0[0]+v*.0017,x0[1],x0[2]-u*.0017,1,0,.49,-1.72);
        put(x1[0]-v*.0012,x1[1],x1[2]+u*.0012,-1,.5,.47,-1.72);
        put(x1[0]+v*.0012,x1[1],x1[2]-u*.0012,1,.5,.40,-1.72);
        put(x2[0],x2[1],x2[2],0,1,.27,-1.72);
        J.push(v0,v0+1,v0+2,v0+2,v0+1,v0+3,v0+2,v0+3,v0+4);
      }
    } else if(j<stems) {
      const dx=.006*cos(az),dz=.006*sin(az);
      let k=put(a[0]-dx,a[1],a[2]-dz,-1,0,.52,-.66);
      put(a[0]+dx,a[1],a[2]+dz,1,0,.62,-.66);
      put(b[0],b[1]+.05,b[2],0,1,.64,-.66);
      J.push(k,k+1,k+2);
    }
  }
  for(let i=0;i<leaves;i++){
    const [pt,az]=shoots[i%shoots.length];
    const curled=(i*7+kind*3)%19<2;
    const steps=level===3 && i>=7 ? 1 : divisions+(curled ? (level<2 ? 4 : level===2 ? 1 : 0) : 0);
    // Upper leaves are upright; lower, earlier growth turns out and nods.
    // The interleaving retains different heights at every distance.
    const whorl=(i/8)|0;
    const rank=((whorl+3*(i%8)+kind)%5+.77*random())/4.77;
    const sy=.368-.171*rank+.027*(random()-.5);
    const [sx,,sz]=pt(sy);
    const angle=az+(random()-.5)*1.08+(whorl%2===0?0:2.75);
    const u=cos(angle),v=sin(angle);
    const end=1.018+.086*random()-.326*rank*rank-(curled ? .038 : 0);
    const droop=.088+.197*random()+.72*rank**4+(curled ? .43 : 0);
    const reach=.046+.090*random()+.107*rank*rank+(curled ? .056 : 0);
    const twist=(random()-.5)*2.31,turn=(random()-.5)*.19;
    const thickness=width*(.72+.62*random())*(curled ? .79 : 1.), tint=random(), light=.07+.88*random();
    const stride=fold?3:2;
    let start=-1;
    const joint=fold?put(sx,sy,sz,0,0,light,tint):-1;
    for(let j=fold?1:0;j<steps;j++){
      const a0=fold ? (j-.44)/(steps-.44) : j/steps;
      const t=curled && level<2 ? 1-(1-a0)**1.3 : a0;
      const y=sy+(end-sy)*t+droop*t*(1-t);
      const d=reach*t*(curled ? .26+.74*t : .62+.38*t);
      const sweep=turn*t*(1-t)*(curled ? 1.72 : 1.);
      const cx=sx+d*u-sweep*v, cz=sz+d*v+sweep*u;
      const phi=angle+twist*(t-.27)+.21*sin(6.3*t+az);
      const half=thickness*(level===3 && steps===1 ? .78 : .5)*(steps===1?1.05: .87+.29*sin((t+.03)*Math.PI*1.22));
      const dx=-sin(phi)*half, dz=cos(phi)*half;
      const row=put(cx-dx,y,cz-dz,-1,t,light,tint);
      if(fold)put(cx-half*.42*u,y+.0011,cz-half*.42*v,0,t,light+.06,tint);
      put(cx+dx,y,cz+dz,1,t,light+.08,tint);
      if(fold && start<0)J.push(joint,row,row+1,joint,row+1,row+2);
      if(start>=0)for(let c=0;c<stride-1;c++)J.push(start+c,row+c,start+c+1,start+c+1,row+c,row+c+1);
      start=row;
    }
    const tip=put(sx+u*reach,end,sz+v*reach,0,1,light+.04,tint);
    for(let c=0;c<stride-1;c++)J.push(start+c,tip,start+c+1);
  }
  // One young panicle in the third variety. Branches and grains have depth and
  // share the stalk deformation. Lower clusters remain green, not golden wheat.
  if(kind===2 && level<2){
    const rachis=[shoots[0][0](.278),[.039,.874,.028],[.065,.963,.04],[.132,.99,.044],[.184,.977,.054]];
    for(let i=0;i<4;i++)stalk(rachis[i],rachis[i+1],.003,.0025,.74,1.33);
    if(fold){
      for(let j=0;j<9;j++){
        const a=rachis[1+j%3], b=rachis[2+j%3], h=(Math.floor(j/3)+.2)/3;
        const x=a[0]+h*(b[0]-a[0]),y=a[1]+h*(b[1]-a[1]),z=a[2]+h*(b[2]-a[2]);
        const bx=x+.013+.022*random(),by=y+.021-.034*random(),bz=z+.029*sin(j*2.4);
        const lo=put(x,y,z,0,0,.64,1.3),tip=put(bx,by,bz,0,1,.88,1.7);
        for(let q=0;q<3;q++)put(x*.4+bx*.6,(y+by)/2+.004*cos(TAU*q/3),(z+bz)/2+.004*sin(TAU*q/3),q-1,.5,.79,1.55);
        for(let q=0;q<3;q++){const a=lo+2+q,b=lo+2+(q+1)%3;J.push(lo,a,b,a,tip,b);}
      }
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setIndex(J);
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('section',new T.Float32BufferAttribute(A,4));
  return g;
}

const vertexShader=`
attribute vec4 riceBase;
attribute vec4 ricePose;
attribute vec4 section;
uniform vec2 listenerXZ;
uniform float seconds;
uniform vec3 puff;
varying vec3 pigment;
varying vec3 through;
varying vec3 vein;
void main(){
 vec2 base=riceBase.xz;
 vec2 off=base-listenerXZ;
 float x=base.x, z=base.y, t=seconds;
 float phase=1.54*x+.63*z-2.25*t+.47*sin(.67*x+1.57*z-.30*t);
 float wave=.58*sin(phase)+.24*sin(2.31*phase+1.6*z+.93*t)+.18*sin(3.7*x-1.7*z-2.9*t);
 float breeze=.5+.5*sin(.45*x+.14*z-1.15*t+.55*sin(.7*z+.55*t));
 float b3=breeze*breeze*breeze;
 float gust=b3*b3;
 float pushed=0.;
 if(puff.z>0.){
   float r=length(base-puff.xy), age=t-puff.z+1.;
   float q=r-4.25*age;
   pushed=exp(-q*q*.51)*max(0.,1.-r/18.)*smoothstep(0.,.4,age);
 }
 float blade=section.z;
 float h=max(0.,position.y);
 float clampedBlade=mix(blade,.8,step(1.,section.w));
 float jitter=sin(8.*min(section.w,1.)+5.8*x+3.1*z-4.2*t)*smoothstep(.51,.98,h);
 float bend=.029+.076*wave+.043*gust+.019*jitter+.215*pushed+.026*sin(7.*x+.4*z-3.1*t);
 float flex=h*(.68+.32*h);
 mat2 turn=mat2(ricePose.x,ricePose.y,-ricePose.y,ricePose.x);
 vec2 look=base-cameraPosition.xz;
 float depth=length(look);
 float tuft=smoothstep(4.2,12.4,depth);
 // Separate wakes where two moving fronts meet. Each root cluster turns
 // about its anchored culm; adjacent blades cross above the upper node.
 float eddy=sin(2.9*x+1.86*z-1.18*t+2.1*wave);
 float fan=smoothstep(.38,.96,h);
 float phyllotaxy=ricePose.x*1.39+ricePose.y*2.14;
 float curl=sin(phyllotaxy+6.2*min(section.w,1.)+.26*wave);
 vec2 loose=vec2(.039*eddy+.029*curl,.021*jitter+.024*curl);
 loose*=fan*(.41+1.25*tuft);
 vec2 local=turn*position.xz*ricePose.z*(1.+.71*tuft);
 bend*=1.+.35*tuft;
 vec2 displacement=loose+vec2(bend,.23*bend+.011*sin(phase+4.*clampedBlade)*smoothstep(.42,.69,h))*flex;
 // The plants part at shin level as the viewer walks; the root stays put.
 float brush=.13*(1.-smoothstep(.10,.53,depth));
 displacement+=look*(brush/max(.14,depth))*fan;
 vec3 world=vec3(base.x+local.x+displacement.x, riceBase.y+riceBase.w*position.y-.53*(bend*bend+brush*brush)*flex, base.y+local.y+displacement.y);
 float slope=depth/max(.78,cameraPosition.y-.74);
 float skim=smoothstep(1.43,2.70,slope);
 float lifted=smoothstep(1.34,1.72,slope);
 float air=smoothstep(7.,31.,depth);
 float facing=dot(look,vec2(-.344,-.939))/max(.25,depth);
 float backlit=smoothstep(.78,1.,facing)*(.62+.38*smoothstep(.90,1.,facing));
 float scarlet=clamp(section.w,0.,1.);
 float shade=.086*sin(.68*x-.59*z+.21*t)+.076*sin(.48*x+.58*z-.33*t)+.074*sin(3.8*x-6.6*z);
 float sunPatch=.077*sin(.44*x+.30*z-.14*t)+.052*cos(.86*x-.46*z+.25*t);
 float shadow=dot(off,vec2(-.65,.76)),fall=dot(off,vec2(.76,.65));
 float footprint=.24*exp(-4.3*shadow*shadow-1.05*(fall-.47)*(fall-.47));
 float lit=(shade+sunPatch+.038*eddy+.209*wave+.079*gust+.225*pushed+ricePose.w-.5-footprint)*(.78+.22*skim);
 float leaf=(blade-.54)*(.95-.63*air);
 float age=smoothstep(.135,1.01,h);
 vec3 root=vec3(7.,34.,14.)+vec3(11.,19.,4.)*leaf;
 vec3 crown=vec3(27.,76.,3.)+vec3(30.,52.,4.)*lifted+vec3(22.,20.,9.)*skim;
 crown+=vec3(33.,30.,14.)*backlit*(.17+.60*lifted+.23*skim)+vec3(9.,5.,8.)*(scarlet-.5);
 crown+=vec3(83.,88.,25.)*lit+vec3(57.,60.,16.)*leaf;
 vec3 paint=mix(root,crown,age);
 // The upturned point catches light even inside the deep foreground.
 paint+=vec3(15.,14.,8.)*smoothstep(.86,1.11,h);
 paint+=vec3(17.,23.,5.)*smoothstep(.78,1.02,h)*(1.-lifted);
 paint+=vec3(38.,28.,8.)*max(section.w-1.,0.);
 float sheath=clamp(-section.w,0.,1.)*smoothstep(-.01,.08,h)*(1.-smoothstep(.16,.42,h));
 paint+=vec3(68.,66.,25.)*sheath*(.77+.39*section.x+.17*sin(18.3*section.x+3.7*h));
 paint+=vec3(36.,26.,11.)*max(0.,-section.w-1.);
 paint+=(vec3(-17.,-17.,-4.)+vec3(4.,3.,8.)*backlit)*smoothstep(6.5,12.5,depth);
 paint=mix(paint,vec3(92.,149.,22.)+vec3(27.,20.,28.)*backlit,.67*air);
 paint=mix(paint,vec3(132.,177.,45.)+vec3(24.,14.,28.)*backlit,.95*smoothstep(28.,66.,depth));
 // A glancing, partially covered blade transmits the average of its neighbours.
 // This is evaluated on the leaf itself, not as a screen-space blur.
 vec3 ambient=crown-vec3(57.,60.,16.)*leaf;
 through=mix(root,ambient, .84+.12*shade)*(1./255.);
 through=mix(through,paint*(1./255.),max(.87*air,1.-smoothstep(.28,.63,h)));
 pigment=paint*(1./255.);
 vein=vec3(section.xy,(.44+.71*scarlet)*(1.-.83*air)*age);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const fragmentShader=`
varying vec3 pigment;
varying vec3 through;
varying vec3 vein;
void main(){
 float crease=min(1.,abs(vein.x));
 float ridge=1.-smoothstep(.025,.31,crease);
 float roll=.50-crease*crease;
 vec3 rgb=clamp(pigment+vein.z*(ridge+.86*roll)*vec3(.079,.079,.025),0.,1.);
 float fine=smoothstep(.21,1.53,fwidth(vein.x));
 rgb=mix(rgb,through,.34*crease*crease+.42*fine);
 gl_FragColor=sRGBTransferEOTF(vec4(rgb,1.));
 #include <colorspace_fragment>
}
`;
// The position buffer is stationary. Only the small, visible index lists change
// during walks; in a stationary shot the CPU touches one wind uniform per frame.
export function buildRice(T,root,{placements=[],listener={x:1.17,z:1.42},mobile=false}={}){
  const holder=new T.Group();holder.name='AETHER • rice tillers';root.add(holder);
  const material=new T.ShaderMaterial({side:T.DoubleSide,toneMapped:false,
    uniforms:{listenerXZ:{value:new T.Vector2(listener.x,listener.z)},seconds:{value:0},puff:{value:new T.Vector3()}},
    vertexShader,fragmentShader});
  const cells=new Map(), bins=[], stats={planted:placements.length,visible:0,triangles:0,draws:0,ranges:[]};
  for(let i=0;i<placements.length;i++){
    const p=placements[i],x=p.x,z=p.z;
    const seed=p.seed??((i*.618033989)%1);
    const a=TAU*seed, b=(seed*67.79)%1, u=(seed*127.19)%1;
    const size=p.stride||1;
    const contact=Math.max(0,1-((x-listener.x)**2+(z-listener.z)**2)/.58);
    const height=(p.scale??1)*(.998-.118*contact+.104*(b-.5)+.025*sin(2.25*x+2.8*z)+.018*sin(3.16*x-1.57*z));
    const value=[x,p.y??-.2,z,height,cos(a),sin(a),size*(1.00+.21*u),.5+.241*(u-.5)];
    const cx=Math.floor(x/3),cz=Math.floor(z/3), key=cx*65536+cz;
    let cell=cells.get(key);
    if(!cell){cell={x:3*cx+1.5,z:3*cz+1.5,list:[]};cells.set(key,cell);}
    cell.list.push({x,z,y:value[1]+.54,s:size*.52+.34,v:value,kind:Math.floor(((seed*159.31)%1)*varieties),rate:.885+.235*((seed*281.73)%1)});
  }
  for(let l=0;l<levels.length;l++)for(let k=0;k<varieties;k++){
    const g=knot(T,l,k);
    const mesh=new T.Mesh(g,material);
    mesh.name='rice / '+l+' / '+k;
    mesh.frustumCulled=false;mesh.visible=false;holder.add(mesh);
    bins.push({mesh,g,n:0,tris:g.index.count/3,items:[],data:null});
  }
  const tiles=Array.from(cells.values());
  const matrix=new T.Matrix4(),frustum=new T.Frustum(),last=new T.Matrix4();
  let first=true;
  function update(t,camera){
    material.uniforms.seconds.value=t;
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const puff=material.uniforms.puff.value;
    if(puff.z>0&&t-puff.z>3.9)puff.z=0;
    if(!first&&matrix.equals(last))return;
    first=false;last.copy(matrix);
    frustum.setFromProjectionMatrix(matrix);
    const planes=frustum.planes;
    const eye=camera.position;
    const wedge=Math.min(2.15, 2/Math.abs(camera.projectionMatrix.elements[0]));
    const strideBias=(mobile?1.34:1.021)+.212*Math.max(0,wedge-1.55)+.097*Math.min(1,Math.max(0,(2.41-eye.y)*1.22));
    const screenRadius=planes.map(p=>Math.hypot(p.normal.x,p.normal.z));
    const inView=(x,y,z,r,h)=>{
      for(let k=0;k<6;k++){
        const p=planes[k],n=p.normal;
        if(n.x*x+n.y*y+n.z*z+p.constant < -r*screenRadius[k]-h*Math.abs(n.y))return false;
      }
      return true;
    };
    for(let i=0;i<bins.length;i++)bins[i].n=0;
    for(const c of tiles){
      if(!inView(c.x,.4,c.z,4.55,.98))continue;
      for(const p of c.list){
        if(!inView(p.x,p.y,p.z,p.s,.625))continue;
        const dx=p.x-eye.x,dz=p.z-eye.z;
        const distance=Math.sqrt(dx*dx+dz*dz)*p.rate*strideBias;
        let l=0;
        while(l<5&&distance>levels[l][0])l++;
        const bin=bins[l*varieties+p.kind];bin.items[bin.n++]=p.v;
      }
    }
    stats.draws=stats.visible=stats.triangles=0;stats.ranges.length=0;
    for(let i=0;i<bins.length;i++){
      const bin=bins[i],g=bin.g,n=bin.n;
      bin.mesh.visible=!!n;g.instanceCount=n;
      stats.ranges[i/varieties|0]=(stats.ranges[i/varieties|0]||0)+n;
      if(!n)continue;
      stats.draws++;stats.triangles+=n*bin.tris;stats.visible+=n;
      if(!bin.data||bin.data.count<n){
        const cap=2**Math.ceil(Math.log2(n*1.3+32));
        if(bin.data)g.dispose();
        bin.data=new T.InstancedInterleavedBuffer(new Float32Array(cap*8),8);
        bin.data.setUsage(T.DynamicDrawUsage);
        g.setAttribute('riceBase',new T.InterleavedBufferAttribute(bin.data,4,0));
        g.setAttribute('ricePose',new T.InterleavedBufferAttribute(bin.data,4,4));
      }
      const a=bin.data.array;
      for(let j=0;j<n;j++)a.set(bin.items[j],j*8);
      bin.data.clearUpdateRanges();bin.data.addUpdateRange(0,n*8);
      bin.data.needsUpdate=true;
    }
  }
  return {update,stats,group:holder,
   gust(x,z){
     if(Number.isFinite(x)&&Number.isFinite(z)){
       material.uniforms.puff.value.set(x,z,material.uniforms.seconds.value+1);
     }
   },dispose(){
    holder.removeFromParent();for(const b of bins)b.g.dispose();material.dispose();
  }};
}


