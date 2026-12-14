// AETHER / waterline. World metres; no external textures, models or dependencies.
// x east, y up. The wet field is continuous through the opening. Only a turn
// toward +z reveals the small, worn farm track and the next flooded plot.
const { sin, cos, abs, hypot, min, max, floor, PI } = Math;
const waterLevel = -.16, halfField = 80;
const px = 1.17, pz = 1.42;
const xs = [-80, -51, -23, 19, 50, 80];
const zs = [-80, -54, -26, 9.74, 34, 56, 80];
const plots = [];
for(let j=0;j<zs.length-1;j++) for(let i=0;i<xs.length-1;i++) {
  plots.push({id:plots.length,x0:xs[i],x1:xs[i+1],z0:zs[j],z1:zs[j+1]});
}
const clamp = x => min(1,max(0,x));
const lerp = (a,b,t) => a+(b-a)*t;
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a)); return t*t*(3-2*t);
}
function hash(i,j,k=0) {
  let h=Math.imul(i|0,0x965d255b)^Math.imul(j|0,0x2951ae6d)^Math.imul(k|0,0x854bfa66);
  h=Math.imul(h^(h>>>16),0x7feb352d); h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(x,z,seed) {
  const i=floor(x), j=floor(z), u=smooth(0,1,x-i), v=smooth(0,1,z-j);
  return lerp(lerp(hash(i,j,seed),hash(i+1,j,seed),u),lerp(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v);
}
export function trackAt(x) {
  return 9.74 + .109*sin(.187*x-.5) + .041*sin(.34*x+.48);
}
function rail(x,d) {
  // Compressed soil in two ruts; a narrower, less trodden middle.
  return abs(abs(d+.044*sin(x*.44)+.018*cos(x*1.3))-.533-.025*cos(.64*x));
}
function earth(x,z,subtle=false) {
  const d=z-trackAt(x), m=abs(d);
  if(m<1.57) {
    const wheel=rail(x,d), bank=1-smooth(.99,1.52,m);
    const top=.059+.014*sin(x*.84)+.008*cos(x*.41)-m*m*.021
      -.028*(1-smooth(.055,.24,wheel));
    const grit=subtle ? 0 : .021*(noise(x*3.4,d*6,10)-.5)
      +.015*(noise(x*12,d*15,8)-.5);
    return lerp(-.209,top+grit,bank);
  }
  const swell=.005*sin(1.41*x-z*.87)+.004*cos(x*.86+1.2*z);
  // Thin transplanted rows, not a flat meadow. Silt waves are low enough
  // that even the ridges remain submerged except at the raised field edges.
  let soil=-.207+swell;
  if(!subtle && abs(x)<23 && abs(z)<23) {
    soil+=.009*(noise(x*2.21,z*3.2,71)-.5)+.005*sin(21.66*(x-.062*z));
  }
  const edge=min(abs(x+51),abs(x+23),abs(x-19),abs(x-50),
    abs(z+54),abs(z+26),abs(z-34),abs(z-56));
  if(edge<.38) soil+=.206*(1-smooth(.055,.37,edge));
  // A lump of earth just wide enough for both soles. No wide cutout in the rice.
  if(abs(x-px)<.55 && abs(z-pz)<.55) {
    const r=hypot(x-px,z-pz);
    soil*=smooth(.31,.51+.018*sin(18*x+7*z),r);
  }
  return soil;
}
export function heightAt(x,z) { return earth(x,z); }
export function walkHeightAt(x,z) {
  return abs(z-trackAt(x))<1.65 ? .207+earth(x,z,true) : 0;
}
export function walkable(x,z) {
  return abs(x)<10.5 && z>-9 && z<13 && (x-px)**2+(z-pz)**2>.49**2;
}
function zone(edges,x) {
  for(let i=1;i<edges.length;i++) if(x<edges[i])return i-1;
  return edges.length-2;
}
export function makePlacements(){
  const plants=[];
  // Entire 4×4 patches change sampling density together. Dither the transition
  // over several metres so no moving or stationary ring is visible.
  for(let iz=-336;iz<336;iz+=4) for(let ix=-296;ix<296;ix+=4) {
    const bx=(ix+2)*.29, bz=(iz+2)*.24;
    const r=max(abs(bx+bz*.062),abs(bz)*.935);
    const stride=r<14+3.5*(hash(ix,iz,8)-.5)?1:r<35+7*(hash(ix,iz,2)-.5)?2:4;
    for(let j=0;j<4;j+=stride) for(let i=0;i<4;i+=stride){
      const a=ix+i,b=iz+j,seed=hash(a,b,87);
      const z=(b+stride*(.5+(stride===1?.49:.32)*(hash(a,b,17)-.5)))*.24 + .044*sin(bx*.57+bz*.05);
      const x=(a+stride*(.5+(stride===1?.45:.26)*(hash(a,b,21)-.5)))*.29
        + .062*z+.037*sin(.46*z+.36*bx)+.025*sin(.22*z-1.02*bx);
      if(abs(x)>=halfField || abs(z)>=halfField || abs(z-trackAt(x))<(z>trackAt(x)?1.80:1.472)) continue;
      const r2=(x-px)**2+(z-pz)**2;
      if(r2<.26**2) continue;
      const y=heightAt(x,z);
      if(y>-.155 && r2>.55**2) continue;
      const plot=zone(xs,x)+(xs.length-1)*zone(zs,z);
      const size=.955+.058*noise(.28*x,.23*z,19)+.037*hash(plot,4,56);
      // Shorten just the plants rooting higher on the small footrest.
      const scale=size*(.905+.095*smooth(.078,.32,r2))-max(0,y+.188)*.92;
      plants.push({x,y:y-.007,z,plot,seed,scale,stride});
    }
  }
  return plants;
}

// Shared indexed geometry writer. Everything, including each small bent verge
// leaf and stone, is solid or a modelled ribbon. No billboard or photo planes.
class Surface {
  constructor(){ this.position=[];this.color=[];this.index=[];this.uv=[]; }
  point(x,y,z,c,shade=1){
    this.position.push(x,y,z);
    this.color.push(c.r*shade,c.g*shade,c.b*shade);
    return this.position.length/3-1;
  }
  cell(i,n,flip=false){
    if(flip) this.index.push(i,i+n,i+n+1,i,i+n+1,i+1);
    else this.index.push(i,i+n,i+1,i+1,i+n,i+n+1);
  }
  mesh(T,group,name,material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
    if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();
    const o=new T.Mesh(g,material);
    o.name=name;group.add(o);return o;
  }
}
function axis(keys){
  const out=[keys[0]];
  for(let i=1;i<keys.length;i+=2){
    const lo=keys[i-1], hi=keys[i+1], steps=Math.ceil((hi-lo)/keys[i]);
    for(let j=1;j<=steps;j++)out.push(lerp(lo,hi,j/steps));
  }
  return out;
}
function addEdges(values,edges) {
  const cuts = edges.flatMap(e=>[-.39,-.19,-.05,.05,.19,.39].map(q=>q+e));
  return values.filter(v=>!edges.some(e=>abs(e-v)<.43)).concat(cuts).sort((a,b)=>a-b);
}
function grit(T){
  // Repeating microstructure in linear light. The tracks, dark patches,
  // boot-scale pooling and plant distribution do not repeat with this tile.
  const n=256, a=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const raw=hash(i,j,177);
    let s=0;
    for(let k=1;k<5;k++){
      const u=i/(1<<k),v=j/(1<<k), m=(n>>k)-1;
      const x=floor(u),z=floor(v),p=u-x,q=v-z;
      s+=lerp(lerp(hash(x,z,k),hash((x+1)&m,z,k),p),
        lerp(hash(x,(z+1)&m,k),hash((x+1)&m,(z+1)&m,k),p),q)-.5;
    }
    const l=255*clamp(.81+(raw-.5)*.32+s*.23-(raw<.062?.24:0));
    const off=(j*n+i)*4;
    a[off]=l;a[off+1]=l;a[off+2]=l;a[off+3]=255;
  }
  const map=new T.DataTexture(a,n,n,T.RGBAFormat,T.UnsignedByteType);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}
function makeBed(T,group) {
  const b=new Surface(), c=new T.Color();
  const [subsoil,silt,shadow,turf,turf2,worn,chalk,field]=
    [0x273311,0x53472c,0x374419,0x657e20,0x9bb242,0x948568,0xd2c5a4,0x63842b].map(v=>new T.Color(v));
  const gx=addEdges(axis([-80,4.6,-18,.71,-13,.208,.6,.055,1.76,.208,13,.71,18,4.6,80]),[-51,-23,19,50]);
  const gz=addEdges(axis([-80,4.6,-13,.43,.84,.054,2,.4,8.11,.055,11.37,.41,14,4.6,80]),[-54,-26,34,56]);
  for(let j=0;j<gz.length;j++)for(let i=0;i<gx.length;i++){
    const x=gx[i],z=gz[j]+(trackAt(x)-9.74)*(1-smooth(1.6,2.6,abs(gz[j]-9.74)));
    const d=z-trackAt(x),m=abs(d),r=max(abs(x),abs(z));
    const y=heightAt(x,z);
    const patch=noise(x*1.5,z*1.72,15);
    const fleck=hash(i,j,38);
    c.copy(subsoil).lerp(silt,.11+patch*.46);
    if(m<1.55){
      const wheel=rail(x,d), irregular=.13*(noise(x*2,d*3.1,45)-.5)+.057*(fleck-.5);
      const clear=1-smooth(.066,.34,wheel+irregular);
      const tufts=noise(.61*x+6,d*2.8,39);
      const away=smooth(12,48,abs(x));
      const apron=smooth(.62,1.14,m+irregular+.27*(tufts-.5));
      const middle=1-smooth(.078,.408,m+irregular+.09*sin(x*1.45)+.047*sin(x*2.98));
      // Some runs have worn down to hardpan across both tracks. Others
      // have a damp, grassy crown and a pale, nearly bare wheel mark.
      const centre=.55+.53*noise(.84*x,d*1.9,99);
      const walked=clamp((.63+.39*clear-.60*middle*centre+.48*(patch-.5)
                        +.19*(tufts-.5))*(1-apron))*(1-.84*away);
      c.copy(turf).lerp(turf2,noise(x*.97,d*3.6,63)*.71);
      c.lerp(worn,walked).lerp(chalk,walked*(.17+.64*patch+.14*fleck));
      c.lerp(silt,(1-tufts)*(.08+.16*clear));
      c.lerp(shadow,.51*smooth(.65,1.22,m)*(.43+.47*tufts));
      c.lerp(shadow,.94*smooth(1.07,1.47,m+irregular*.4));
      c.multiplyScalar(1-.14*clear+.075*sin(x*1.2+d*3));
    }else if(y>-.16) {
      c.copy(shadow).lerp(turf,.5+.25*patch);
    }
    c.lerp(field,.85*smooth(11,51,r));
    if(m<1.9)c.lerp(turf2,.24*smooth(18,55,abs(x)));
    b.point(x,y,z,c,.93+.27*fleck+.17*patch);
    b.uv.push((x+.18*z)/1.88,(z-.18*x)/1.88);
    if(i+1<gx.length&&j+1<gz.length)b.cell(j*gx.length+i,gx.length,(i+j)%2===1);
  }
  return b.mesh(T,group,'01 · flooded bed, low banks & hollow wheel prints',
    new T.MeshBasicMaterial({vertexColors:true,map:grit(T)}));
}
function makeBeyond(T,group) {
  // Beyond individual tillers, keep a broken crop surface right up to the
  // first windbreaks. The colour here already contains aerial perspective:
  // fogging it again would put a milky stripe between field and village.
  const b=new Surface(),c=new T.Color();
  const q=axis([-386,22,-181,8,-83,4,-54,8,54,4,83,8,181,22,386]);
  function green(x,z,r,dye=1) {
    const block=hash(floor((x+z*.078)/26),floor((z-x*.093)/17),52);
    const strip=noise((x+.17*z)/31,(z-.075*x)/4.7,42);
    const patch=(block-.5)*11+(strip-.5)*9;
    const backlight=Math.exp(11*((-.395*x-.918*z)/max(.01,hypot(x,z))-1));
    const tint=smooth(58,198,r),veil=smooth(190,384,r);
    // Cool opposite the sun, yellow-green on the sun-facing plots.
    c.setRGB((127+20*tint+13*veil+26*backlight+patch)/255,
             (174+16*tint+8*veil+15*backlight+patch*.71)/255,
             (44+29*tint+7*veil+23*backlight+patch*.6)/255,T.SRGBColorSpace);
    return c.multiplyScalar(dye);
  }
  for(let j=0;j<q.length;j++)for(let i=0;i<q.length;i++){
    const x=q[i],z=q[j], r=max(abs(x),abs(z));
    const strip=noise((x+.17*z)/31,(z-.075*x)/4.7,42);
    const y=lerp(-.36,.63+.12*strip,smooth(57,78,r));
    b.point(x,y,z,green(x,z,r));
    if(i+1<q.length&&j+1<q.length&&r>48)b.cell(j*q.length+i,q.length);
  }
  // Wet green berms with high narrow crowns and ravelled shoulders divide
  // the more distant fields. None crosses the walking area. Cross sections
  // are natural height and one to three pixels high from the opening eye.
  function berm(edge,lo,hi,k,around,height,shade,seed){
    const n=Math.ceil((hi-lo)/(abs(edge)>70?2.1:.46));
    for(let j=0;j<=n;j++){
      const t=j/n,a=lerp(lo,hi,t);
      const ripple=.07*(hash(j,seed,3)-.5)+.13*sin(a*.25+seed);
      const z0=edge+k*a+ripple;
      const h=height+.051*(hash(j,seed,5)-.5)+.021*sin(a*.61+seed)
            -.155*(1-smooth(0,2.9,min(a-lo,hi-a)));
      for(let i=0;i<4;i++){
        const v=z0+[-.52,-.23,.15,.51][i], x=around?v:a,z=around?a:v;
        const high=i===1||i===2;
        const r=max(abs(x),abs(z));
        const m=b.point(x,high?h-.026*(i-1):.32,z,green(x,z,r,shade*(high?(i===1?1.08:1):1.30)));
        if(i&&j)b.cell(m-5,4);
      }
    }
  }
  for(const spec of [
    [-52.9,-51,19,.083,false,.824,.82,1],[-53.5,20,54,-.04,false,.817,.85,2],
    [34.3,-43,17,-.025,false,.808,.78,17],[56,-41,59,.027,false,.862,.74,3],
    [-51,-59,48,-.018,true,.874,.79,9],[50,-58,60,.039,true,.865,.78,10],
    [-87,-120,65,.039,false,.788,.87,5],[-115,-113,129,.015,false,.796,.93,10],
    [94,-101,72,-.027,false,.796,.89,7],[-96,-92,87,.026,true,.813,.88,12]
  ])berm(...spec);
  return b.mesh(T,group,'02 · far patchwork and narrow field divisions',
    new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,toneMapped:false}));
}
// At the edge one can look down into a few centimetres of partly clear
// water. Bake the actual locations of the nearby roots into a transmittance
// field for that surface. It is not a replacement for the planted geometry.
function occlusion(T,placements) {
  const n=768, pixelsPerMetre=n/32, alpha=new Uint8Array(n*n);
  for(const p of placements) {
    if(abs(p.x)>=15.83||abs(p.z)>=15.83)continue;
    const u=(p.x+16)*pixelsPerMetre, v=(p.z+16)*pixelsPerMetre;
    const left=floor(u)-3, bottom=floor(v)-3;
    for(let j=bottom;j<=bottom+7;j++)for(let i=left;i<=left+7;i++){
      const dx=i+.5-u, dz=j+.5-v;
      const r=dx*dx+dz*dz, b=dx*.77+dz*.64-1.5, a=dz*.77-dx*.64;
      const soft=clamp(1-r/8.8), shadow=clamp(1-b*b/8.9-a*a/3.5);
      const index=i+j*n;
      alpha[index]=max(alpha[index],min(255,222*soft*soft+93*shadow));
    }
  }
  const data=new T.DataTexture(alpha,n,n,T.RedFormat,T.UnsignedByteType);
  data.magFilter=T.LinearFilter; data.minFilter=T.LinearMipmapLinearFilter;
  data.generateMipmaps=true;data.needsUpdate=true;
  return data;
}
function makePools(T,group,clock,placements) {
  // Still, shallow water under the leaves. Its reflected sky is attenuated
  // by the surrounding stalks. Only the strip just beyond the bank is open.
  const b=new Surface(),c=new T.Color();
  const gx=axis([-80,9,-17,1.14,17,9,80]);
  const gz=axis([-80,9,-16,1.3,7.12,.22,12.56,1.3,16,9,80]);
  for(let j=0;j<gz.length;j++)for(let i=0;i<gx.length;i++){
    const x=gx[i],z=gz[j],m=abs(z-trackAt(x)), r=max(abs(x),abs(z));
    c.setRGB((1-smooth(1.45,2.10,m))*(z>trackAt(x)?1:.62),
      1-smooth(11,35,r), .42+.45*noise(x*1.81,z*2.25,57));
    b.point(x,waterLevel,z,c);
    if(i+1<gx.length&&j+1<gz.length)b.cell(j*gx.length+i,gx.length);
  }
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,
    uniforms:{seconds:clock,rootShade:{value:occlusion(T,placements)}},
    vertexShader:`
      uniform float seconds;
      varying vec3 p;
      varying vec3 wet;
      varying float bank;
      void main(){
        p=position;
        wet=color;
        bank=p.z-(9.74+.109*sin(.187*p.x-.5)+.041*sin(.34*p.x+.48));
        p.y+=.00125*sin(p.x*3.17+p.z*5.8-seconds*2.02);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float seconds;
      uniform sampler2D rootShade;
      varying vec3 p;
      varying vec3 wet;
      varying float bank;
      void main(){
        vec3 v=cameraPosition-p;
        float range=length(v);
        vec3 look=v/range;
        float slow=sin(3.2*p.x+4.7*p.z-.6*seconds);
        float eddy=sin(4.1*p.x-1.9*p.z-.51*seconds+slow);
        float q=sin(17.8*p.x+16.3*p.z-seconds*2.62+2.4*slow+2.7*eddy);
        float k=sin(33.2*p.z+8.1*p.x-seconds*2.53+1.1*q+2.1*slow);
        float slope=(.044*q+.04*k)*(1.-smoothstep(4.,14.,range));
        float rim=pow(clamp(1.-look.y+slope,0.,1.),3.);
        float ripple=.55+.16*eddy+(.14*q+.11*k)*(1.-smoothstep(3.,9.,range));
        float d=abs(bank);
        float shade=texture2D(rootShade,(p.xz+.0045*vec2(q,k))/32.+.5).r;
        float cut=smoothstep(1.19,1.40,d)*(1.-smoothstep(1.51,bank>0.?1.86:1.67,d));
        float surface=clamp(.32+.28*eddy+.21*q+.16*k,.0,1.);
        // A narrow sky reflection between overhanging stalks and the bank.
        // Break it into little sections: the sun is not reflected underneath
        // the canopy, and individual blue highlights die out at a distance.
        float sky=(.025+.23*wet.x)*(.12+.88*rim)*ripple;
        float fine=sin(137.*p.x+29.*p.z-seconds*3.85+q+2.1*k);
        float flicker=smoothstep(.5,.99,fine)*(1.-smoothstep(2.8,5.1,range));
        sky+=cut*(.118+.30*rim)*(.47+.61*surface);
        float glint=cut*pow(surface,3.)*(.18+.82*flicker)*(1.-smoothstep(2.,6.,range));
        float bankShadow=1.-smoothstep(1.22,1.47,d);
        vec3 moss=vec3(.035,.069,.031)*(.65+.57*wet.z+.115*slow);
        vec3 light=vec3(.51,.68,.76);
        vec3 reflection=mix(moss,light,sky)+vec3(.47,.55,.56)*.73*glint;
        reflection*=1.-.79*shade*(1.-.66*cut);
        reflection*=1.-.43*bankShadow;
        gl_FragColor=vec4(reflection,(.51+.21*wet.x+.12*shade)*wet.y);
        #include <colorspace_fragment>
      }`
  });
  return b.mesh(T,group,'03 · shallow water between exposed stems',material);
}
function makeVerge(T,group) {
  const leaves=new Surface(),c=new T.Color();
  const moss=new T.Color(0x6c9226),lemon=new T.Color(0xa6b940);
  const ochre=new T.Color(0xb49d52);
  let id=0;
  for(let plant=0;plant<3300;plant++) {
    const x=(hash(plant,1,114)-.5)*37;
    const central=plant%4===0, side=hash(plant,2,114)<.5?-1:1;
    const d=central?(hash(plant,3,114)-.5)*.59:
      side*(.79+.565*hash(plant,3,114));
    const z=trackAt(x)+d;
    const colony=noise(x*2.36,z*3.03,3);
    if(colony<.17 || rail(x,d)<.25)continue;
    const h=(central?.026:.061)*(.57+colony)*(1+hash(plant,5,114))*
      (.62+.67*noise(x*2.45+.3,d,76));
    const blades=3+floor(4*hash(plant,6,114));
    for(let b=0;b<blades;b++,id++){
      const a=id*2.399963+plant, dx=cos(a), dz=sin(a);
      const len=h*(.55+hash(id,1,191));
      const width=.002+.0046*hash(id,2,57);
      const x0=x+dx*.03,z0=z+dz*.03,y=heightAt(x0,z0)-.009;
      const lean=.33+.6*hash(id,3,4);
      const t=.66*len;
      const nx=dz*width, nz=-dx*width;
      const midX=x0+t*dx*lean*.65,midZ=z0+t*dz*lean*.65;
      c.copy(moss).lerp(lemon,.22*colony+.65*hash(id,4,115));
      if(plant%11===0)c.lerp(ochre,.76);
      const off=leaves.point(x0-nx,y,z0-nz,c,.25);
      leaves.point(x0+nx,y,z0+nz,c,.29);
      leaves.point(midX-.73*nx,y+t,midZ-.73*nz,c,.76);
      leaves.point(midX+.73*nx,y+t,midZ+.73*nz,c,.83);
      leaves.point(x0+len*(dx*lean+.12),y+len*(1.12-.33*lean),
        z0+len*dz*lean,c,1.11);
      leaves.index.push(off,off+2,off+1,off+1,off+2,off+3,off+2,off+4,off+3);
    }
  }
  // Low rosettes creep into one wheel print in a few places. Separate
  // curved leaves catch the light on the midrib and shade each other at
  // the crown. Ground cover stops before the flooded part of the cut.
  const bottle=new T.Color(0x47651d),lime=new T.Color(0x8da939);
  for(let k=0;k<80;k++){
    const X=hash(k,1,771)*23-12.4;
    const side=hash(k,4,771)<.55?1:-1;
    const D=side*(.89+.32*hash(k,2,771));
    const scale=.68+.75*hash(k,5,771);
    const count=1+floor(4*hash(k,3,771));
    for(let p=0;p<count;p++){
      const x=X+.24*(hash(k,p,72)-.5),z=trackAt(x)+D+.11*(hash(k,p,88)-.5);
      const y=heightAt(x,z)-.009;
      for(let j=0;j<7;j++){
        const a=j*2.3999+4*hash(k,p,71);
        const e=cos(a),f=sin(a);
        const m=hash(k*11+p,j,17);
        const len=scale*(.055+.124*m);
        const w=scale*(.006+.015*hash(k*7+p,j,35));
        c.copy(bottle).lerp(lime,.14+.79*hash(k*11+p,j,57));
        if((k+j)%31===0)c.lerp(ochre,.65);
        for(let q=0;q<=4;q++){
          const t=.25*q,r=len*t,dx=w*(.04+.96*sin(PI*t));
          const u=x+r*e,v=z+r*f;
          const h=max(y+t*len*(.56+.57*(1-m))-.55*r*t*t,heightAt(u,v)-.008+.026*t);
          const off=leaves.point(u+f*dx,h-.2*dx,v-e*dx,c,.25+t*.59);
          leaves.point(u,h+.07*dx,v,c,.44+t*.87);
          leaves.point(u-f*dx,h-.34*dx,v+e*dx,c,.33+t*.72);
          if(q){leaves.cell(off-3,3);leaves.cell(off-2,3);}
        }
      }
    }
  }
  // Loose colonies of summer grass on the damp bank. Their panicles are
  // slimmer than the leaves, a little tawny, with a light-catching edge.
  // At the far crossing they break up the opening between the last ruts.
  const straw=new T.Color(0xb8a45c), strawSun=new T.Color(0xe2cb87);
  for(const [cx,d0,spread,size,count] of [
      [-4.98,-1.19,.28,.71,9],[-5.22,-1.25,.18,.89,6],
      [-5.89,1.15,.28,.84,10],[-6.81,1.24,.25,.96,14],[-6.10,1.63,.07,1.04,8],
      [-7.92,-1.11,.44,.59,11],[-8.65,1.26,.53,1.12,14],
      [-11.4,-1.13,.71,1.25,19],[-13.47,1.23,.44,.68,15],[-18.5,-1.29,.95,.81,24],
      [-24.04,1.25,.7,.93,18],[-25.1,1.15,.7,.8,19],[-31.8,-1.34,.64,1.15,10],
      [-37.59,-1.11,.56,1.58,19],[-38.73,1.18,.84,1.32,18],
      [-43.76,1.22,1.32,1.58,24],[-46.53,-1.11,1.52,1.38,19],
      [-47.41,.85,.89,1.23,17],[-49.2,.18,1.47,1.45,16],
      [1.68,1.15,.27,.65,7],[1.13,1.26,.19,.93,5],[3.34,-1.22,.29,.89,10],
      [8.51,-1.28,.39,1.03,13],[6.61,1.03,.27,.76,7],[10.3,-1.26,.51,1.09,8]
  ]){
    for(let j=0;j<count;j++){
      const k=++id,x=cx+spread*(2*hash(k,j,311)-1),d=d0+.29*(hash(k,j,414)-.5);
      const z=trackAt(x)+d,y=heightAt(x,z)-.017;
      const h=size*(.19+.38*hash(k,j,194));
      for(let i=0;i<6;i++){
        const a=i*2.3999+4*hash(k,5,12),u=cos(a),v=sin(a);
        const run=h*(.12+.47*hash(k,i,511));
        const span=h*(.43+.49*hash(k,i,512));
        const w=.0032+hash(k,i,347)*.0047;
        c.copy(bottle).lerp(lime,.18+.78*hash(k,i,24));
        if((j+i)%11===0)c.lerp(ochre,.58);
        const o=leaves.point(x-v*w,y,z+u*w,c,.26);
        leaves.point(x+v*w,y,z-u*w,c,.38);
        leaves.point(x+.36*u*run-v*w,y+span*.69,z+.36*v*run+u*w,c,.91);
        leaves.point(x+.36*u*run+v*w,y+span*.72,z+.36*v*run-u*w,c,1.12);
        leaves.point(x+u*run+.08*span,y+span-.71*run,z+v*run,c,1.25);
        leaves.index.push(o,o+2,o+1,o+1,o+2,o+3,o+2,o+4,o+3);
      }
      if(k%3===1){
        const lean=hash(k,j,511)*.54-.24;
        const wind=h*(.17+.24*hash(k,j,61));
        const w=.0022;
        const pts=[[0,0,0,w],[.29,.57,.32,w*.79],[.8,.92,.74,.0015],
                   [.95,.97,.94,.0052],[1.15,1.09,1.2,.0011]];
        for(let i=0;i<pts.length;i++){
          const [dx,dy,dz,width]=pts[i];
          const o=leaves.point(x+dx*wind,y+h*dy,z+h*dz*lean-width,i<2?lime:straw,.43+.17*i);
          leaves.point(x+dx*wind+width*.55,y+h*dy,z+h*dz*lean+width,i>2?strawSun:lime,.49+.21*i);
          if(i)leaves.cell(o-2,2);
        }
      }
    }
  }
  // Minute rafts of duckweed in sheltered eddies along the back bank.
  // Each frond has its own root, camber and tip rather than an alpha decal.
  for(let i=0;i<137;i++){
    const x=(hash(i,4,198)-.5)*32, z=trackAt(x)+1.49+.22*hash(i,7,68);
    const tone=.31+.45*hash(i,2,53);
    const n=3+floor(hash(i,2,99)*14);
    for(let j=0;j<n;j++){
      const cx=x+(hash(i,j,67)-.5)*.23, cz=z+(hash(i,j,43)-.5)*.13;
      const y=waterLevel+.0017+.0005*hash(i,j,22);
      const a=hash(i,j,77)*PI*2,r=.0021+.0044*hash(i,j,16);
      const dx=r*cos(a),dz=r*sin(a);
      c.copy(moss).lerp(lemon,tone);
      const m=leaves.point(cx-dx,y,cz-dz,c,.39);
      leaves.point(cx-dz*.73,y+.0007,cz+dx*.73,c,.95);
      leaves.point(cx+dz*.73,y+.0005,cz-dx*.73,c,.82);
      leaves.point(cx+dx,y+.001,cz+dz,c,1.12);
      leaves.index.push(m,m+1,m+2,m+2,m+1,m+3);
    }
  }
  const mesh=leaves.mesh(T,group,'04 · cut fescue on the shoulders of the track',
    new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  return mesh;
}
function makeStones(T,group) {
  const stones=new Surface();
  const hues=[0xbfaf88,0x90866c,0x948971,0x736b54,0xd5c7a7,0xb5aa88].map(v=>new T.Color(v));
  for(let i=0;i<1380;i++) {
    const x=(hash(i,0,67)-.5)*27, d=(hash(i,1,86)-.5)*1.96, z=trackAt(x)+d;
    const r=.004+.024*hash(i,2,46)**3;
    const y=heightAt(x,z), a=hash(i,3,93)*PI*2;
    const c=hues[floor(hash(i,4,70)*hues.length)];
    const top=stones.point(x+.11*r,y+r*.51+.003,z-.18*r,c,1);
    for(let j=0;j<5;j++){
      const theta=a+j*PI*.4;
      const ex=x+r*cos(theta)*(1+.24*hash(i,j,66)),ez=z+r*.78*sin(theta);
      const k=stones.point(ex,y-.008,ez,c,.51-.17*cos(theta+.62));
      stones.index.push(top,j===4?top+1:k+1,k);
    }
  }
  // Low stop-log slot on the outer shoulder. Two old concrete cheeks
  // straddle the trickle. Each cap is chipped and the submerged section
  // of the stone and the board has a darker tide mark.
  let X=-6.55, Z=trackAt(X);
  function cheek(cx,d,a,b,h,tone,seed){
    const n=16, base=stones.position.length/3;
    const mineral=new T.Color(tone),wet=new T.Color(0x41442b);
    const c=new T.Color();
    for(let j=0;j<6;j++)for(let k=0;k<n;k++){
      const face=floor(k/4),p=k/4-face,t=2*p-1;
      const u=face===0?t:face===1?1:face===2?-t:-1, v=face===0?-1:face===1?t:face===2?1:-t;
      const swell=hash(k,seed,115), pit=hash(k+27*j,seed,44);
      const edge=j===5?.84+.06*swell:1-.048*pit;
      const y=[-.23,-.162,-.125,-.065,h-.019,h][j]+.009*(swell-.5)+.007*(pit-.5)-v*.006;
      c.copy(mineral).lerp(wet,[.91,.86,.69,.28,.055,.01][j]+.087*pit);
      const o=stones.point(X+cx+u*a*edge+.009*v,y,Z+d+v*b*edge-.012*u,
        c,(.71+.29*swell+.15*pit)*[.72,.83,.69,.57,1.02,1.18][j]*[.67,.77,.91,.68][face]);
      if(j){
        const r=base+n*j+(k+1)%n;
        stones.index.push(o-n,o,r,o-n,r,r-n);
      }
    }
    const top=stones.point(X+cx,h+.0007,Z+d,mineral,1.23);
    for(let k=0;k<n;k++)stones.index.push(top,base+n*5+(k+1)%n,base+n*5+k);
  }
  cheek(0,1.291,.251,.079,.113,0x9a9579,3);
  cheek(.003,1.727,.224,.069,.092,0x928e77,7);
  cheek(-.04,1.504,.031,.171,.043,0x594735,81);
  // Pitted metal retainers on the outer face of the stop board.
  cheek(.016,1.379,.026,.023,.072,0x775039,91);
  cheek(.016,1.632,.026,.023,.061,0x7b5543,94);
  // Far down the track a small concrete farm crossing spans the drain.
  // It sits below knee height, between weeds rather than cutting the fields.
  X=-39.7;Z=trackAt(X);
  cheek(0,0,.93,1.80,.103,0xa59e89,5);
  cheek(-.11,-1.33,1.02,.112,.32,0x969684,37);
  cheek(.03,1.32,.95,.12,.335,0x969483,73);
  cheek(.72,-1.29,.127,.16,.53,0x837e62,41);
  cheek(.76,1.32,.111,.158,.56,0x817962,67);
  // Project the same fine grit used on the ruts onto three oblique axes.
  for(let i=0;i<stones.position.length;i+=3){
    const [x,y,z]=[stones.position[i],stones.position[i+1],stones.position[i+2]];
    stones.uv.push(1.32*x-.61*z+.39*y,1.29*y+1.34*z-.33*x);
  }
  return stones.mesh(T,group,'05 · grit and the weathered stop-log slot',
    new T.MeshBasicMaterial({vertexColors:true,map:grit(T)}));
}
export function buildGround(THREE,root) {
  const group=new THREE.Group();group.name='Irrigated plots · waterline −16 cm';
  root.add(group);
  const clock={value:0};
  const bed=makeBed(THREE,group),beyond=makeBeyond(THREE,group);
  const placements=makePlacements();
  const pools=makePools(THREE,group,clock,placements);
  const verge=makeVerge(THREE,group),pebbles=makeStones(THREE,group);
  // Do not submit all the shoulder detail behind the opening camera.
  const near=[verge,pebbles], box=new THREE.Frustum(), m=new THREE.Matrix4(), previous=new THREE.Matrix4();
  for (const model of near) model.geometry.computeBoundingBox();
  return {group,bed,beyond,pools,verge,pebbles,waterLevel,plots,placements,
    heightAt,walkable,walkHeightAt,trackAt,
    update(t,camera){
      clock.value=t;
      if(!camera?.projectionMatrix)return;
      camera.updateMatrixWorld();
      m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(previous.equals(m))return;
      previous.copy(m);box.setFromProjectionMatrix(m);
      for(const model of near)model.visible=box.intersectsBox(model.geometry.boundingBox);
    }
  };
}
