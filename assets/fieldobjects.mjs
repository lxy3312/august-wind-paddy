// August wind — field ties and damp verge, in metres. No images or billboards.
// Rice phase is sampled at each root. The cloth integrates its own travelling
// curvature along the warp so a gust lifts the tail rather than scaling it.
const {sin, cos, PI, max, abs} = Math;
const TAU = 2*PI;
function wind(x,z,t) {
  const p = 1.54*x+.63*z-2.25*t+.47*sin(.67*x+1.57*z-.30*t);
  const wave=.58*sin(p)+.24*sin(2.31*p+1.6*z+.93*t)+.18*sin(3.7*x-1.7*z-2.9*t);
  const gust=(.5+.5*sin(.45*x+.14*z-1.15*t+.55*sin(.7*z+.55*t)))**6;
  return .08+.14*wave+.21*gust;
}
export function buildFieldObjects(T,root,ground) {
  const group=new T.Group(); group.name='Field ties and wet shoulders';root.add(group);
  let seed=0x66258d;
  const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tone=h=>new T.Color(h);
  // Thin old cloth against a hot sky transmits a little straw-coloured light.
  // The same haze acts on the sticks, so a marker in the next field reads
  // as a short brown stroke rather than four identical black silhouettes.
  function markerMaterial(map){
    return new T.ShaderMaterial({
      vertexColors:true,side:T.DoubleSide,toneMapped:false,
      uniforms:{warp:{value:map},hasWarp:{value:!!map}},
      vertexShader:`
        varying vec3 dye;
        varying vec2 thread;
        varying float distanceXZ;
        void main(){
          vec3 n = normalize(mat3(modelMatrix)*normal);
          float light = dot(n,normalize(vec3(-.56,.71,-.43)));
          float grain = pow(abs(light),4.);
          vec4 world = modelMatrix*vec4(position,1.);
          distanceXZ = length(world.xz-cameraPosition.xz);
          thread = uv;
          dye = color*(.83+.20*light+.35*grain);
          gl_Position = projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform sampler2D warp;
        uniform bool hasWarp;
        varying vec3 dye;
        varying vec2 thread;
        varying float distanceXZ;
        void main(){
          vec3 tone=dye;
          if(hasWarp) tone*=.47+.82*texture2D(warp,thread).r;
          float fade=.48*smoothstep(9.,66.,distanceXZ)+.011*smoothstep(2.,12.,distanceXZ);
          vec3 air=sRGBTransferEOTF(vec4(.57,.69,.255,1.)).rgb;
          gl_FragColor=vec4(mix(tone,air,fade),1.);
          #include <colorspace_fragment>
        }`
    });
  }
  function batch() {
    const pos=[],color=[],index=[],uv=[];
    function vertex(x,y,z,c,k=1) {
      pos.push(x,y,z); color.push(c.r*k,c.g*k,c.b*k);
      return pos.length/3-1;
    }
    function quad(a,b,c,d){index.push(a,b,c,a,c,d);}
    // Tapered sections about an arbitrary centerline. Ends are closed.
    function stem(a,b,r,s,c,n=5,shade=.9) {
      const axis=b.clone().sub(a).normalize();
      const e=new T.Vector3(abs(axis.y)<.8?0:1,abs(axis.y)<.8?1:0,0).cross(axis).normalize();
      const f=axis.clone().cross(e), start=pos.length/3;
      for(let j=0;j<n;j++) {
        const angle=TAU*j/n;
        const d=e.clone().multiplyScalar(cos(angle)).addScaledVector(f,sin(angle));
        vertex(a.x+r*d.x,a.y+r*d.y,a.z+r*d.z,c,shade);
        vertex(b.x+s*d.x,b.y+s*d.y,b.z+s*d.z,c);
        const k=start+2*j,l=start+2*((j+1)%n);
        quad(k,l,l+1,k+1);
        if(j>1)index.push(start,k,k-2,start+1,k-1,k+1);
      }
    }
    function finish(name,moving=false,map=null,marker=false) {
      const g=new T.BufferGeometry();
      const attr=new T.Float32BufferAttribute(pos,3);
      if(moving)attr.setUsage(T.DynamicDrawUsage);
      g.setAttribute('position',attr);
      g.setAttribute('color',new T.Float32BufferAttribute(color,3));
      if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
      if(moving)g.boundingSphere.radius+=.86;
      const mat=marker?markerMaterial(map):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
      const obj=new T.Mesh(g,mat);obj.name=name;group.add(obj);
      return g;
    }
    return {pos,color,index,uv,vertex,quad,stem,finish};
  }
  const V=(...args)=>new T.Vector3(...args);
  const bamboo=batch(), fabric=batch(), sedge=batch();
  // One full-weight cloth, a few lighter scraps, two interrupted lines at
  // the windward edges. Small pieces can snag and furl about their strings.
  // Columns: x,z,cane tip, unfurled length, width, phase, bias about the knot.
  const flags=[
    [-1.54,-3.65,1.69,.671,.314,.06,.07],
    [ 4.54,-11.38,1.54,.595,.259,2.23,-.42],
    [-8.31,-17.65,1.57,.581,.238,4.61,.12],
    [12.51,-14.86,1.69,.672,.326,3.17,.73],
    [11.29,-18.87,1.71,.502,.233,6.42,.93],
    [17.63,-18.84,1.75,.536,.221,1.53,-.13],
    [ 6.28,-23.75,1.64,.623,.292,5.92,.25],
    [ 10.16,-26.53,1.79,.431,.203,8.53,1.13],
    [16.12,-25.58,1.76,.527,.273,2.72,2.03],
    [ 4.39,-33.81,1.75,.554,.241,2.44,2.27],
    [ 6.21,-32.94,1.66,.531,.213,5.13,.85],
    [15.76,-36.61,1.79,.539,.265,5.77,-1.27],
    [31.52,-40.83,1.64,.659,.267,2.19,-1.26],
    [ 1.51,-43.77,1.59,.563,.269,6.53,2.74],
    [-14.13,-49.61,1.74,.631,.293,3.81,-1.31],
    [-30.62,-56.82,1.78,.689,.312,2.55,2.93],
    [-40.57,-55.84,1.69,.576,.252,1.22,.12],
    [-17.14, 7.01,1.63,.616,.251,3.93,.85],
    [-37.38,24.67,1.52,.577,.232,2.45,-.61],
    [ 7.12,18.66,1.79,.617,.23,3.45,.79],
    [ 19.65,30.25,1.71,.512,.25,1.37,.93],
    [ 26.3,40.87,1.69,.52,.22,5.33,2.21],
    [ 23.93,-4.33,1.65,.575,.28,7.24,-.44],
  ];
  const ties=[];
  const rope=tone(0x796a49), char=tone(0x312b22);
  for(const [x,z,top,len,depth,seed,bias] of flags) {
    const base=ground.heightAt(x,z)-.082, dx=.039+.032*sin(seed), dz=.024*cos(seed*3);
    const center=y=> {
      const u=(y-base)/(top-base);
      return V(x+dx*u+.009*sin(3.1*u),y,z+dz*u-.007*sin(4.9*u));
    };
    // Longitudinal striations run through every raised node of this cane.
    const range=Math.hypot(x,z-4), distant=range>21;
    const poles=seed<1?11:distant?4:7;
    const ribs=Array.from({length:poles},()=>tone(0x584a2d).multiplyScalar(.69+.5*R()));
    const rings=[[base,1,.34]];
    if(!distant)for(let y=base+.158+R()*.074;y<top-.05;y+=.178+.076*R())
      rings.push([y-.008,1,.91],[y-.002,1.14,1.31],[y+.004,1.12,.70],[y+.014,1,1]);
    rings.push([top+.026,1,.94],[top+.030,.89,1.4]);
    const start=bamboo.pos.length/3;
    rings.forEach(([y,r,light],i)=>{
      const p=center(y), radius=(.0120-.0045*(y-base)/(top-base)+.00044*max(0,range-12))*r;
      for(let j=0;j<poles;j++){
        const a=TAU*j/poles;
        const k=bamboo.vertex(p.x+radius*cos(a),y,p.z+radius*sin(a),ribs[j],light);
        const l=start+i*poles+(j+1)%poles;
        if(i)bamboo.quad(k-poles,k,l,l-poles);
      }
    });
    const last=bamboo.pos.length/3-poles;
    for(let j=2;j<poles;j++)bamboo.index.push(last,last+j,last+j-1);
    if(!distant)for(const v of [.048,.918]) {
      const y=top-v*depth,p=center(y);
      bamboo.stem(center(y-.009),center(y+.009),.0128,.0122,char,10);
      bamboo.stem(center(y-.006),center(y-.0025),.0135,.0133,rope,10);
      const knot=V(p.x+.016,y-.008,p.z+.006);
      bamboo.stem(p,knot,.0056,.0034,rope,6);
      bamboo.stem(knot,V(knot.x+.012,y-.037,knot.z+.004),.0016,.0009,rope,4);
    }
    const n=seed<1?44:distant?10:22, m=seed<1?16:distant?3:8, offset=fabric.pos.length/3;
    const shade=tone(seed<1?0x454b29:0x36391d), fade=tone(0x514b32);
    const cols=[], rows=[];
    for(let j=0;j<=m;j++){
      const v=j/m, p=center(top-v*depth);
      rows.push([p.x+.0078,p.y,p.z+.002]);
    }
    for(let i=0;i<=n;i++){
      const u=i/n;
      const nick=max(0,1-abs(u-.70+.025*sin(seed))*18);
      const wear=.024*u*(R()-.55);
      cols.push({u,cut:.075*nick+wear});
      for(let j=0;j<=m;j++) {
        const v=j/m,k=fabric.vertex(x,top-v*depth,z,
          (j===0||j===m||i===n)?fade:shade,(.89+.2*R())*(.91+.1*sin(13*u+5*v)));
        fabric.uv.push(u*5.75,v*2.72);
        if(i&&j)fabric.quad(k-m-2,k-m-1,k,k-1);
      }
    }
    ties.push({x,z,len,depth,seed,n,m,offset,cols,rows,bias});
  }
  // Interlaced warp/weft. Mipmaps collapse the weave to its average at a distance.
  const weave=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const a=((x>>2)+(y>>2))&1;
    const l=174+Math.round((a?sin((x+.5)*PI/4):sin((y+.5)*PI/4))*61+R()*14);
    weave.set([l,l,l,255],4*(y*64+x));
  }
  const map=new T.DataTexture(weave,64,64,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  bamboo.finish('Weathered bamboo • collars and bindings',false,null,true);
  const cloth=fabric.finish('Indigo-black rags • woven and notched',true,map,true);
  const clothPos=cloth.getAttribute('position');
  function flap(t) {
    for(const {x,z,len,depth,seed,n,m,offset,cols,rows,bias:fold} of ties) {
      const w=wind(x,z,t);
      const droop=.73-1.39*w+.139*sin(t*1.68+seed)+.12*sin(3.75*t+seed*.7);
      let sx=0,sy=0,sz=0;
      for(let i=0;i<=n;i++) {
        const {u,cut}=cols[i];
        const a=10.7*u-6.32*t+seed+.62*sin(2.1*t+seed);
        const flap=sin(a);
        const twist=(.3*sin(a+.85)+.14*sin(a*1.9+.2*t))*u;
        if(i) {
          const pitch=droop+.23*u+.25*flap+.25*u*sin(a*2.12+t*.71);
          const yaw=fold+.32*sin(a+1.36)+.31*u*sin(a*2.73-1.24)+.12*sin(t+seed);
          const step=len/n;
          sx+=step*cos(pitch)*cos(yaw);
          sy-=step*sin(pitch);
          sz+=step*cos(pitch)*sin(yaw);
        }
        for(let j=0;j<=m;j++){
          const [px,py,pz]=rows[j];
          const v=j/m, bias=(v-.42)*u;
          const crease=.016*u*sin(12*v+a*.45+seed)+.009*u*sin(19*v-.7*a);
          const hem=cut*v**4;
          const fray=i===n ? .005*sin(35*v+seed)+.007*sin(17*v)
                    -.021*max(0,1-abs(v-.62)*11)-.009*v : 0;
          const shear=.043*bias*flap;
          clothPos.setXYZ(offset+i*(m+1)+j,
            px+sx+shear+fray-.13*crease,
            py+sy+depth*v*(.41*u+.045*twist)+hem+.018*u*sin(a*2.72+v)+.011*u*u*sin(a*4.7+.21*t),
            pz+sz+depth*(v-.42)*twist+crease);
        }
      }
    }
    clothPos.needsUpdate=true; cloth.computeVertexNormals();
  }

  // A few nut-sedges at the wet toe, not a second lawn on the road.
  const clumps=[];
  const fresh=tone(0x7e9f36),old=tone(0x9f963d),stemColor=tone(0x889849);
  const seedHead=tone(0x968044), yellow=tone(0xc9ad62);
  function leaf(root,a,h,reach,width,dip,c) {
    const ax=cos(a),az=sin(a),twist=R()*.74-.37;
    const n=8;
    for(let i=0;i<=n;i++){
      const u=i/n;
      const drift=reach*u*u, bend=twist*reach*u*u*u;
      const x=root.x+drift*ax-bend*az,z=root.z+drift*az+bend*ax;
      const y=root.y+h*u-dip*u*u*u;
      const d=width*(.46+.67*sin(PI*(.09+.88*u)))*(1-.96*u**4);
      for(let s=-1;s<=1;s++) {
        const k=sedge.vertex(x-s*d*az,y+abs(s)*d*.45+s*d*twist*u,z+s*d*ax,
           c,(.43+.66*u)*(s===0?.77:1+.15*s));
        if(i&&s>-1)sedge.quad(k-4,k-3,k,k-1);
      }
    }
  }
  function seedStalk(p,h){
    const a=R()*TAU;
    const m=p.clone().add(V(.012*cos(a),h*.64,.012*sin(a)));
    const b=p.clone().add(V(.062*cos(a),h,.062*sin(a)));
    sedge.stem(p,m,.0026,.0016,stemColor);
    sedge.stem(m,b,.00163,.0012,stemColor);
    for(let i=0;i<3;i++){
      const r=a+i*2.399;
      leaf(b,r,.05+.05*R(),.049+.03*R(),.0026,.093,stemColor);
      const end=b.clone().add(V(.026*cos(r),.019+.019*R(),.026*sin(r)));
      sedge.stem(b,end,.0012,.0007,old,4);
      for(let j=-1;j<=1;j++){
        const theta=r+j*1.25;
        const tip=end.clone().add(V(.01*cos(theta),.008+.008*R(),.01*sin(theta)));
        const mid=end.clone().lerp(tip,.47);
        sedge.stem(end,mid,.0008,.00295,seedHead,4);
        sedge.stem(mid,tip,.00295,.00027,j?seedHead:yellow,4);
      }
    }
  }
  const verge=[[-13.63,-1],[-8.02,1],[-6.89,1],[-6.15,1],[-5.92,1],[-5.02,-1],[-3.96,-1],[-11.52,-1],[-11.87,-1],[-10.12,1],[-4.95,-1],[-3.53,1],[-1.31,-1],
               [-1.04,-1],[1.77,1],[2.83,-1],[4.59,-1],[7.61,1],[12.54,-1]];
  for(const [x,sign] of verge){
    const track=ground.trackAt?.(x)??9.7;
    const z=track+sign*(1.342+.088*R());
    const from=sedge.pos.length/3, size=.66+.66*R();
    const y=ground.heightAt(x,z);
    for(let j=0;j<3;j++){
      const xx=x+(R()-.5)*.18,zz=z+(R()-.5)*.064;
      const p=V(xx,ground.heightAt(xx,zz)-.027,zz);
      for(let i=0;i<8;i++){
        const a=i*2.399+j+.23*R(),h=(.24+.23*R())*size;
        const lean=.04+.12*R();
        leaf(p,a,h,lean,.0036+.0023*R(),lean*(.84+.29*R()),i===0?old:fresh);
      }
      if(j===0||R()<.35)seedStalk(p,(.32+.18*R())*size);
    }
    clumps.push({from,to:sedge.pos.length/3,x,y,z});
  }
  const reeds=sedge.finish('Wet shoulders • nut-sedge blades and spikelets',true);
  const reedMesh=group.children.find(o=>o.geometry===reeds);
  const reedPos=reeds.getAttribute('position'), rest=reedPos.array.slice();
  // Exact root pinning, with a smooth strain profile, shared by leaves,
  // stems and the seeds on each branch. Do not spend time on distant reeds.
  function bend(t,camera) {
    const p=camera?.position;
    let changed=false;
    for(const {from,to,x,y,z} of clumps){
      if(p&&(p.x-x)**2+(p.z-z)**2>24**2)continue;
      const pulse=.94*wind(x,z,t), a=reedPos.array;
      for(let i=from*3;i<to*3;i+=3){
        const h=max(0,rest[i+1]-y),d=h*h*pulse;
        a[i]=rest[i]+d;a[i+1]=rest[i+1]-.56*d*h*pulse;a[i+2]=rest[i+2]+.26*d;
      }
      changed=true;
    }
    if(changed)reedPos.needsUpdate=true;
  }
  function update(t,camera){
    flap(t);
    reedMesh.visible=ground.verge?.visible!==false;
    if(reedMesh.visible)bend(t,camera);
  }
  update(0);
  return {group,update};
}
