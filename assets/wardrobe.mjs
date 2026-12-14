/*
 * AETHER | summer uniform. A ruled, cut-and-sewn mesh in actor coordinates,
 * not a textured substitute for the figure. Local +Z is the front, +Y is up.
 * Dimensions in metres. All patterns, accessories, stitch shading and fabric
 * are generated here; no imports, downloads, image references, or scene setup.
 */
export function buildWardrobe(T) {
  const outfit = new T.Group();
  outfit.name = "夏服 / August";
  const { sin,cos,abs,PI,exp,pow,max,min,sqrt }=Math, tau=2*PI;
  const mix=(x,y,t)=>x+(y-x)*t, sat=x=>min(1,max(0,x));
  function ramp(lo,hi,x){const t=sat((x-lo)/(hi-lo));return t*t*(3-2*t)}
  const bell=(x,w)=>exp(-x*x/(w*w));
  const point=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
  const p3=x=>x.slice(0,3);
  function ber(a,b,c,d,u){
    const v=1-u;
    return a.map((x,k)=>v*v*v*x+3*u*v*v*b[k]+3*u*u*v*c[k]+u*u*u*d[k]);
  }
  function spline(a,u){
    let i=min(a.length-2,max(0,Math.floor(u))), t=sat(u-i);
    let b=a[i],c=a[i+1],l=a[max(i-1,0)],r=a[min(i+2,a.length-1)];
    return b.map((p,j)=>p+.5*t*((c[j]-l[j])+t*((2*l[j]-5*p+4*c[j]-r[j])+t*(3*(p-c[j])+r[j]-l[j]))));
  }
  const cache=new Map();
  const color=x=>{if(!cache.has(x)) cache.set(x,new T.Color(x));return cache.get(x)};
  function batch(){return {p:[],uv:[],c:[],i:[]}}
  const linen=batch(), rubber=batch(), metal=batch();
  // Surfaces sharing a material share a single vertex buffer and draw call.
  function grid(buf,n,m,fn,col=0xffffff,loop=false) {
    const beg=buf.p.length/3, w=loop?n:n+1;
    for(let j=0;j<=m;j++)for(let i=0;i<w;i++) {
      const p=fn(i/n,j/m,j,i), k=p[3]??1, c=color(p[4]??col);
      buf.p.push(p[0],p[1],p[2]);
      buf.c.push(k*c.r,k*c.g,k*c.b);
      buf.uv.push((p[0]+.81*p[2])*5.8,(p[1]+.08*p[2])*5.8);
      if(j<m&&i<n) {
        let a=beg+j*w+i,b=beg+j*w+(i+1)%w;
        buf.i.push(a,b,a+w,b,b+w,a+w);
      }
    }
  }
  // Elliptical surfaces of revolution in oriented bases. Profiles contain
  // signed axial depth, radius and value, and optionally a material paint.
  const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  function local(center,u,v,w,x=0,y=0,z=0){
    return center.map((p,k)=>p+x*u[k]+y*v[k]+z*w[k]);
  }
  function revolve(buf,n,c,u,v,w,profile,col,axisRatio=1){
    grid(buf,n,profile.length-1,(t,_,j)=>{
      let [z,r,k=1,paint=col]=profile[j];
      return [...local(c,u,v,w,r*cos(tau*t),axisRatio*r*sin(tau*t),z),k,paint];
    },col,true);
  }
  function box(buf,c,u,v,w,a,b,d,col) {
    for (const [s,f,g,l,hw,hh,hd] of [[1,u,v,w,a,b,d],[-1,u,v,w,a,b,d],[1,v,w,u,b,d,a],[-1,v,w,u,b,d,a],[1,w,u,v,d,a,b],[-1,w,u,v,d,a,b]]) {
      grid(buf,1,1,(x,y)=>[...local(c,f,g,l,(x-.5)*hw,(y-.5)*hh,s*hd/2), l===w?1:.79],col);
    }
  }
  function pipe(buf,points,r,col,n=30,m=6) {
    const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const g=new T.TubeGeometry(line,n,r,m,false);
    const off=buf.p.length/3,attr=g.attributes.position,c=color(col);
    for(let i=0;i<attr.count;i++){
      buf.p.push(attr.getX(i),attr.getY(i),attr.getZ(i));
      buf.c.push(c.r,c.g,c.b);buf.uv.push(i/(m+1)*r*4,0)
    }
    for (let i of g.index.array)buf.i.push(off+i);
    g.dispose();
  }

  // Shirt block. Each course is [height, half width, depth, centre z, x].
  // The top drops at the throat. Armholes cut into both sides and share
  // their edge coordinates verbatim with the inset sleeves.
  const neck=[
    [1.454,.063,.065,.005,0], [1.444,.086,.073,.003,0],
    [1.429,.129,.083,.002,.0006],[1.405,.171,.098,.001,.001],
    [1.383,.193,.106,.000,.0015]
  ];
  const trunk=[
    neck[4],[1.337,.195,.113,.002,.002],
    [1.282,.187,.116,.005,.002],[1.222,.177,.116,.013,.001],
    [1.164,.169,.117,.021,-.001],[1.103,.172,.121,.029,-.007],
    [1.044,.175,.122,.038,-.014],[.985,.184,.128,.041,-.019],
    [.926,.191,.135,.039,-.021],[.868,.199,.144,.036,-.021],
    [.832,.202,.151,.027,-.016]
  ];
  const pattern=r=>r<=4?spline(neck,r):spline(trunk,(r-4)*.25);
  const spread=r=>Math.asin(.032*pow(max(0,1-r/8.6),1.18)/pattern(r)[1]);
  const cut=r=>(r>4&&r<20)?.753*pow(max(0,1-((r-12)/8)**2),.86):0;
  const armAngle=(q,r)=>PI*.5-q*cut(r);
  const fold=(x,w)=>bell(x,w)-.78*bell(x-1.42*w,.7*w);
  function shell(s,a,r,extra=0,ao=1){
    const [y0,rx,rz,cz,cx]=pattern(r), sn=sin(a),cs=cos(a);
    const front=max(0,cs),back=max(0,-cs);
    const lower=ramp(20,44,r), free=ramp(3,23,r), side=ramp(.008,.34,sn);
    const raised=ramp(31,44,r), shoulder=ramp(11,3,r);
    const y=y0-.038*front**2*max(0,1-r/9)**1.26
        +sn*(.0035*s+.0032*sin(3*a+s*.7)*free-.006*shoulder)
        +raised*(.054*sn**5+.009*sin(a*5+s*.6)*sn-.009*back+.001*s*sn
                   +.004*bell(a-2.39,.47)*sn+.0025*sn*sin(6*a+2.2*s));
    // Dart paths travel from the armpit toward the opposite hip, breaking
    // where fabric catches at the waist, then floating free beyond the hip.
    const h=1.42-y, phase=s>0?.9:-.45;
    const seam1=a-(.76+.09*s+.12*sin(6.9*h+phase)-.23*h);
    const seam2=a-(2.47-.11*s+.12*sin(8*h+phase));
    const seam3=PI-a-.10-.18*h-.065*sin(9*h+phase);
    const draw=.65*bell(a-.95,.65)+.94*bell(a-2.28,.60);
    const pinch=y-.952-.093*sn-.045*s*sin(1.7*a)-.022*sin(3.3*a);
    const waves= .0035*sin(8*a+s*4.2*h+phase)
         +.0024*cos(14*a-7.2*h+.4*sin(9*h+phase))
         +.0016*sin(19*a+9*h+2.5*phase);
    const small=.0015*sin(30*a+19*h+sin(15*h+phase))*sin(17*h+4*a)
         +.0011*sin(23*a-33*h)*cos(16*a-21*h)
         +.0006*sin(39*a+6*phase+2*cos(13*h))*sin(77*h-8*a);
    const m=ramp(0,5,r)*(.48+.52*free);
    const stress=fold(y-1.192+.157*sin(a*1.88-.22*s)+.012*cos(7*a),.018)*bell(a-.43,.44);
    const tail=fold(y-.888-.095*sn-.035*sin(4*a+.2*s),.016)*bell(a-2.13,.73);
    const gather=.006*stress+.009*tail
      +.006*fold(y-1.296+.115*sn+.032*s*sin(3*a),.022)*bell(a-2.56,.44)
      +.0058*fold(y-1.265+.077*sn+.012*sin(5*a+s),.019)*bell(a-.72,.43)
      +.0075*fold(y-.925-.083*sn+.015*sin(5*a+s),.013)*bell(a-.62,.55)
      +.0042*fold(y-.981+.037*sn-.022*sin(3*a+2*s),.013)*bell(a-.42,.39)
      +.0085*fold(a-.49+.25*h+.065*sin(10*h+s),.083)*bell(y-1.214,.19)
      +.0038*fold(a-.845-.061*sin(h*22+1.5*s),.071)*bell(y-1.343,.068);
    const tuckBack=PI-a-.071-.044*sin(h*4.5)-s*.14*sin(h*4.4);
    let d=extra + m*(side*(waves+small+gather
        +.011*fold(seam1,.135)+.012*fold(seam2,.15)
        +.006*fold(seam3,.12)+.009*sn*fold(a-1.48-.11*s+.063*sin(11*h),.131)
        +draw*(.007*fold(pinch,.022)+.006*fold(pinch+.063,.026))
        +.005*draw*fold(y-1.145+.071*cos(a*2.6+s*.54),.034)
        +raised*(.005*sin(9*a+16*h+phase)*sn+.002*sin(13*a-1.1*s)))
        +.0075*fold(tuckBack,.096)*ramp(7,10,r)*ramp(42,19,r)*side
        +.003*front*fold(((r+1)%5.15)-1.6,.73)*bell(a,.17)
        +.005*sin(17*h)*front*front
       )+.004*lower*back-.0021*bell(r-8,.65)*back;
    let shade=1-.038*sn**2-.18*bell(a-1.57,.4)*bell(r-20,7)
      -.121*bell(r-1.2,1.9)-.08*bell(r-8,.6)*back
      -.075*bell(seam1-.15,.09)*m-.068*bell(seam2-.15,.10)*m
      -.08*bell(seam3-.13,.09)*m-.076*bell(pinch-.020,.024)*draw
      -.08*bell(a,.08)*ramp(5,12,r)-.127*bell(a-1.23,.37)*ramp(17,30,r)
      -.16*bell(a-.58,.38)*bell(r-4,3.2)
      +.042*stress+.054*tail+.045*front**3*free+.075*bell(a-.6,.26)*free-.085*front*front;
    let x=cx+s*(rx+d)*sn*(1+.055*cs*cs)+.006*lower*back;
    let z=cz+(rz+d)*cs*(1+.155*sn*sn)-.013*lower*back+.006*free*sin(5*h+.4);
    // At the lower corner, a breeze lifts one loose point away from the seat.
    z-=raised*back*(.012*bell(a-2.41,.52)*sn+.0025*sn*s);
    x+=.011*raised*back*sn+.003*s*raised*sn;
    // Keep the shirt behind the relaxed arm and bent right forearm.
    const tuck=bell(a-PI*.51,.47)*ramp(16,25,r);
    x-=s*tuck*(s<0?.025*ramp(.936,1.013,y):.009+.007*raised);
    x-=s*.020*bell(y-1.158,.061)*bell(a-1.525,.32);
    if(s<0)z-=.045*bell(a-.858,.528)*bell(y-.965,.081)*side;
    return [x,y,z,shade*ao];
  }
  const shirt=0xf9f8f7;
  for(const s of [-1,1]) for(const q of [-1,1]) {
    const panel=(u,r,d=0,k=1)=>shell(s,mix(q>0?spread(r):PI,armAngle(q,r),u),r,d,k);
    grid(linen,36,88,(u,v)=>panel(u,44*v),shirt);
    grid(linen,36,4,(u,v,j)=>panel(u,[43,43.15,43.5,44,43.98][j],[.0001,.0011,.0014,.0015,-.0019][j],[.9,1.025,1.04,1.09,.67][j]),shirt);
    if(q<0) {
      // Seamed back yoke with a centre pleat, evaporating above the hem.
      grid(linen,36,3,(u,v,j)=>panel(u,7.7+.45*v,.0007+.001*sin(v*PI),[1.02,1.055,1,.89][j]),shirt);
      grid(linen,7,52,(u,v)=>{
        let r=8+v*35.95;
        return shell(s,PI-u*(.10+.045*sin(PI*v)),r,.001+.004*bell(u-.6,.37)*pow(1-v,.61),.98+.04*sin(PI*u));
      },shirt);
    }
  }
  // Centre fronts, grown from the same pattern block and flaring into the V.
  function facing(s,u,r,d=0,k=1) {
    let a=spread(r)+u*(.0145/pattern(r)[1]);
    let p=shell(s,a,r,.0023+d+.0008*sin(u*PI),k);
    p[0]-=s*.001*(1-ramp(0,.18,u));
    return p;
  }
  for(const s of [-1,1]){
    grid(linen,6,88,(u,v)=>facing(s,u,v*44,.0004,.99+.045*sin(PI*u)-.073*bell(1-u,.10)),0xfffdf8);
    grid(linen,1,88,(u,v)=>facing(s,1,v*44,u*.001-.0003,.89),shirt);
  }
  for(let r of [9.4,14.55,19.7,24.85,30,35.15,40.3]){
    const p=p3(facing(1,.02,r,0));
    p[2]+=.0015;
    revolve(rubber,10,p,X,Y,Z,
      [[-.002,.005,.70],[0,.0052,.87],[.0015,.0046,1.08],[.0014,.0036,1],[.0008,.0031,.88],[.0008,.00001,.93]],0xfff5d7);
    for(let h of [-1,1]) box(rubber,[p[0]+.0011*h,p[1],p[2]+.00099],X,Y,Z,.001,.0016,.00035,0xb5ac9e);
  }
  // An asymmetric, dropped sleeve. The cloth hangs from the long outer
  // shoulder seam. The cuff catches on the elbow and turns under behind it.
  function sleeve(s,t,v,extra=0,ao=1){
    // The first course of this tube shares all 64 points of the opening.
    // Ease to an evenly draped section over its first 5 cm.
    const q=t<=.5?1:-1,r=4+32*min(t,1-t);
    const a=mix((q<0?tau:0)+q*Math.acos(1-(r-4)/8),tau*t,ramp(0,.54,v)),b=cos(a),f=sin(a);
    const base=shell(s,armAngle(q,r),r), shoulder=pow((1+b)/2,3);
    const outer=ramp(-.45,.95,b), front=ramp(-.25,.9,f);
    const c=[s*((s>0?.210:.209)+.056*b+.005*sin(3*a+.65*s)-.004*front),
      (s>0?1.164:1.154)+.018*b+.021*f-.026*bell(f+.70,.27)*outer+.004*sin(3*a+.55*s),
      (s>0?.014:.008)+.066*f+.003*sin(3*a+s)+.002*b];
    const l=[base[0]+s*(.016+.017*shoulder-.019*max(0,-b)),base[1]-.026-.015*abs(f),base[2]+.003*f+.006];
    const n=[c[0]-s*(.011*b+.008),c[1]+(.043+.049*((1+b)/2)),c[2]-.004-.004*f];
    const p=ber(p3(base),l,n,c,v);
    const cr=sin(5*a-1.9*v+s)+.59*cos(8*a+2.1*v-.34*s)+.40*sin(12*a+5*v);
    const foldLine=.0055*fold(f+.43+.19*sin(3.55*v+s),.26)*outer
      +.0055*fold(f-.52-.105*cos(5*v-1.4),.15)*outer
      +.0033*fold(v-.37+.165*f+.045*s,.087)*bell(b-.63,.43)
      +.0023*fold(v-.57+.2*f+.063*cos(2*a+s),.052)*bell(b-.47,.42)
      -.0052*bell(b-.46,.21)*bell(v-.5,.26)*front;
    const flutter=.0013*fold(v-.71+.19*f+.035*sin(5*a+s),.046)*outer
      +.0027*fold(f+.13+.16*cos(4*v-1.1*s),.151)*outer*bell(v-.58,.38)
      +.00075*sin(12*a+14*v+2*s)*sin(4*a+20*v);
    const d=extra+ramp(0,.22,v)*(.00315*cr+flutter+.003*sin(3*a+4.1*v)*bell(v-.62,.34)
      -.006*bell(b+.55,.134)*bell(v-.46,.34)+.0024*sin(22*v+a*4.5)*abs(f)*bell(v-.38,.35)+foldLine);
    p[0]+=s*b*d; p[2]+=f*d; p[1]+=.0038*sin(5*a+v)*v;
    const lift=ramp(0,.18,v)*bell(p[1]-1.311,.068)*outer;
    p[0]+=s*.0125*lift;
    p[2]+=f*.005*lift;
    return [...p,ao*mix(base[3],.915+.082*b+.024*cr-.11*bell(b+.57,.2)+.102*front+.052*ramp(.89,1,v),ramp(0,.3,v))];
  }
  for(let s of [-1,1]){
    grid(linen,64,27,(t,v)=>sleeve(s,t,v),shirt,true);
    grid(linen,64,3,(t,v,j)=>sleeve(s,t,[.001,.011,.02,.031][j],[.00005,.0012,.0013,.0001][j],[.92,1.01,1,.91][j]),shirt,true);
    grid(linen,64,6,(t,v,j)=>sleeve(s,t,[.894,.903,.946,.982,1,.999,.964][j],[.0001,.0014,.0013,.0013,.0016,-.0017,-.0028][j],[.91,.96,.965,.965,1.01,.77,.64][j]),0xf9f8f6,true);
  }
  // The collar is rolled into the shirt below the neck, rather than a
  // separate ring. Offset the two points a hair, as if only lightly pressed.
  function collar(s,t,v,ao=1){
    const a=mix(.45,PI,t),sn=sin(a),cs=cos(a),flap=bell(t,.135);
    const edge=[s*.063*sn,1.467-.049*max(cs,0)**2+.002*s*sn,.008+.065*cs];
    const fall=[s*(.085*sn+.043*flap),1.441-.067*max(cs,0)**2-.012*bell(t,.058)+s*.004*sn-.003*sn,
                 .008+(.082+.025*flap)*cs+.005*flap];
    const p=point(edge,fall,v);
    p[0]+=s*.0022*sin(v*PI)*sn;p[2]+=.003*sin(v*PI)*cs;
    p[1]+=.003*sin(v*PI)+.005*sin(PI*min(1,t*6))*bell(t,.1)*v;
    return [...p,ao*(.96+.06*v-.04*sn+.08*max(cs,0))];
  }
  for(let s of [-1,1]) {
    grid(linen,32,4,(u,v)=>{
      let p=collar(s,u,0),q=shell(s,mix(spread(0),PI,u),0);
      return [...p3(point(p,q,v)),.82-.13*v]
    },shirt);
    grid(linen,32,6,(u,v)=>collar(s,u,v),0xfffef7);
    grid(linen,32,1,(u,v)=>{
      let p=collar(s,u,1,.87); p[1]-=.0016*v;return p;
    },shirt)
    pipe(linen,Array.from({length:23},(_,i)=>p3(collar(s,i/22,.94))),.00045,0xe9e6dd,30,4);
  }
  // Patch pocket follows the actual breast, with a separate turned welt,
  // an angled bottom and two pressed seams.
  function pocket(u,v,d=0,ao=1){
    let r=11.84+.37*u+v*(7.47-.53*abs(2*u-1)**5);
    let a=.196+u*.546+.033*v;
    let p=shell(1,a,r,.0029+d+.0041*sin(PI*u)*(1-v*.72),ao);
    p[1]+=.002*sin(u*PI*1.1)*v;
    return p;
  }
  grid(linen,20,18,(u,v)=>pocket(u,v,0,.992),0xfffef7);
  grid(linen,20,3,(u,v,j)=>pocket(u,.14*v,.0017,[1.03,1,1,.87][j]),0xfffefa);
  grid(linen,20,1,(u,v)=>pocket(u,.005,-.002*v,.64),shirt);
  for(let u of [0,1]) grid(linen,1,18,(t,v)=>pocket(u,v,-.0029*t,.89),shirt);
  grid(linen,20,1,(u,v)=>pocket(u,1,-.003*v,.89),shirt);

  // A light, narrow steel headband in the lowered head's coordinate frame.
  const tx=.425, cp=cos(tx),sp=sin(tx),hp=[0,1.56,.062];
  const hy=[0,cp,sp], hz=[0,-sp,cp];
  const head=(x,y,z)=>local(hp,X,hy,hz,x,y,z);
  for(const s of [-1,1]){
    const hub=head(s*.078,0,0),ax=[s,0,0];
    // soft ear pad, dark baffle, brushed outer cap
    revolve(rubber,25,hub,hy,hz,ax,[
      [-.007,.016,.72],[-.006,.022,.92],[-.002,.025,1],[.006,.025,1],[.010,.023,.89],[.011,.019,.90],[.011,.0001,.8]
    ],0x191b20);
    revolve(metal,28,hub,hy,hz,ax,[
      [.0085,.021,.74],[.010,.022,.91],[.0117,.022,1.05],[.0122,.0214,.72],
      [.0127,.0214,.9],[.0147,.0205,1.12],[.0167,.0174,1],[.0181,.008,1.07],[.0181,.0036,.94],[.0178,.0034,.80],[.0178,.0001,.84]
    ],0xf3f0e6);
    revolve(metal,14,hub,hy,hz,ax,[[.0179,.0028,.84],[.0185,.0025,1],[.0186,.0001,.9]],0x878784);
    const bandpath=[[.096,.002,.000],[.096,.025,.000],[.093,.050,.000],[.088,.074,.000],[.079,.097,.001],[.066,.115,.002],[.046,.130,.003],[.024,.137,.004],[0,.139,.005]];
    function band(t,u,j){
      const r=t*8, [x,y,z]=spline(bandpath,r);
      const a=spline(bandpath,max(0,r-.02)),b=spline(bandpath,min(8,r+.02));
      const th=Math.atan2(a[0]-b[0],b[1]-a[1]);
      const tape=sat((r-1.85)*3), radial=(.0013+.00055*tape)*cos(u*tau), fore=(.004+.0023*tape)*sin(u*tau);
      return [...head(s*(x+cos(th)*radial), y+sin(th)*radial,z+fore),.93+.14*cos(u*tau)+.08*bell(r-3.2,.5),r<3.22?0xf2f2e9:0x505050];
    }
    grid(metal,8,28,(u,t)=>band(t,u),0x252528,true);
    box(rubber,head(s*.094,.048,0),hy,hz,ax,.013,.012,.005,0x39383a);
    box(metal,head(s*.0968,.045,0),hy,hz,ax,.002,.010,.0008,0xc4c4b8);
    box(metal,head(s*.096,.008,0),hy,hz,ax,.010,.010,.002,0xaaa89e);
  }

  // Slim portable CD player. Body diameter 136 mm, soft black lower shell,
  // metallic iris lid, perimeter controls, hinge, screen and release latch.
  // Model locally, then rigidly pitch and roll the complete assembly into
  // the deep part of the hand. Do not shear the separate controls or jack.
  const cd=[-.182,.954,.202],disc=(x,y,z)=>[cd[0]+x,cd[1]+y,cd[2]+z];
  const pitch=.34, roll=-.18;
  function player(x,y,z){
    const ty=y*cos(pitch)-z*sin(pitch);
    return disc(x*cos(roll)-ty*sin(roll),x*sin(roll)+ty*cos(roll),y*sin(pitch)+z*cos(pitch));
  }
  const offsets=[rubber.p.length,metal.p.length];
  revolve(rubber,48,cd,X,Z,Y,[
    [-.013,.0001,.65],[-.013,.058,.77],[-.012,.063,.89],[-.009,.066,.97],[-.005,.068,1],[.004,.068,1],[.005,.065,.91],[.005,.0001,.85]
  ],0x242735);
  revolve(metal,48,cd,X,Z,Y,[
    [.002,.0675,.80],[.0032,.0687,1],[.0049,.0687,1.10],[.005,.067,.8]
  ],0x8c90a1);
  // Satin blue lid: a shallow roll catches the bright sky; the centre
  // is sunk below the surrounding hinge ring, with no screen-sized logo.
  grid(metal,64,12,(u,v,j)=>{
    const [h,r,k]=[[.005,.0668,.72],[.006,.068,.96],[.008,.0673,1.12],[.010,.065,1.21],
      [.011,.062,1.02],[.0114,.0604,.72],[.0117,.0596,1],[.0134,.049,1.02],
      [.0142,.039,1.008],[.0143,.026,.97],[.0139,.024,.79],[.0137,.0235,.92],[.013,.0001,.92]][j];
    const a=u*tau;
    const shimmer=.49*bell(sin(a-.92),.47)*ramp(.006,.05,r)+.32*sin(a-.1)*r/.067;
    return [...disc(r*cos(a),h,r*sin(a)),k*(1+shimmer),0x394e98]
  },0x394e98,true);
  revolve(metal,24,cd,X,Z,Y,[[.0128,.006,.79],[.0132,.005,.91],[.0133,.0001,.94]],0x384583);
  box(rubber,disc(0,-.001,-.066),X,Y,Z,.034,.015,.005,0x262935);
  for(let i=0;i<4;i++){
    let a=.33+.163*i, cs=cos(a), sn=sin(a),ax=[sn,0,cs],h=[cs,0,-sn];
    revolve(metal,10,disc(.067*sn,-.001,.067*cs),h,Y,ax,[[0,.004],[.002,.004],[.0024,.0035],[.0024,.0001]],0xb6bbc2,.63);
  }
  box(metal,disc(.000,-.002,.0676),X,Y,Z,.019,.005,.0023,0x999fa7);
  box(rubber,disc(.000,.0135,.045),X,Z,Y,.025,.009,.0012,0x272d48);
  box(metal,disc(.000,.0142,.045),X,Z,Y,.020,.0065,.0004,0x8b9ba3);
  for(let i=0;i<4;i++) box(rubber,disc(-.006+.004*i,.01455,.045),X,Z,Y,.0024,.0038,.00035,0x646c74);
  // Cable outlet on the inward-facing rim rather than the underside.
  box(rubber,disc(.066,0,0),X,Y,Z,.009,.008,.011,0x1b1e2c);
  revolve(rubber,12,disc(.068,0,0),Y,Z,X,[[0,.0035],[.009,.0035],[.014,.0024],[.016,.0016]],0x1a1c24);
  for(const [buf,j] of [[rubber,0],[metal,1]]){
    const p=buf.p;
    for(let i=offsets[j];i<p.length;i+=3){
      const pos=player(p[i]-cd[0],p[i+1]-cd[1],p[i+2]-cd[2]);
      p[i]=pos[0];p[i+1]=pos[1];p[i+2]=pos[2];
    }
  }
  // One soft arc down the neck, over the chest, then back into the player.
  const plug=player(.084,0,0);
  pipe(rubber,[head(.089,-.020,.006),[.091,1.502,.067],[.090,1.456,.076],[.085,1.407,.109],
      [.071,1.331,.132],[.052,1.26,.141],[.036,1.183,.155],[.021,1.112,.171],
      [.007,1.031,.183],[-.014,.956,.197],[-.036,.917,.199],[-.058,.909,.201],
      [-.076,.918,.202],[-.086,.935,.202],plug],.00101,0x24212a,85,6);
  pipe(rubber,[head(.089,-.019,.006),head(.089,-.024,.007),head(.09,-.030,.008)],.0018,0x1b1a21,6,6);

  // Patterned lightweight cloth: sub-millimetre slubs, coarse warp variation
  // and the occasional low-contrast weave check. Mipmaps keep it quiet in motion.
  function weave(){
    const n=256,a=new Uint8Array(n*n*4);
    let seed=137142;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
    const f=Array.from({length:n},()=>rand()-.5),g=Array.from({length:n},()=>rand()-.5);
    const threads=Array.from({length:n*n},()=>rand()-.5);
    // Looped irregular slubs and fine channels, with a few doubled yarns.
    // The coarse nap stays visible after the weave has reached its mip limit.
    function noise(x,y,sx,sy){
      x*=sx;y*=sy;
      const ix=Math.floor(x),iy=Math.floor(y);
      const a=ramp(0,1,x-ix),b=ramp(0,1,y-iy);
      const at=(dx,dy)=>threads[((ix+dx+sx)%sx)+n*((iy+dy+sy)%sy)];
      return mix(mix(at(0,0),at(1,0),a),mix(at(0,1),at(1,1),a),b);
    }
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){
      const i=4*(y*n+x),u=x/n,v=y/n;
      const m=noise(u,v,5,6),s=u+.058*m,h=v+.035*noise(u,v,7,4);
      const slub=24*noise(s,h,39,8)+18*noise(s,h,13,31)
        +15*noise(s,h,16,15)+12*noise(s,h,6,5);
      const cross=3.3*cos(tau*(9*s+2*h))+.9*cos(tau*(11*s-3*h));
      const k=min(255,Math.round(239+slub+cross+17*f[x]+15*g[y]+(rand()-.5)*10));
      a[i]=k;a[i+1]=k;a[i+2]=min(255,Math.round(k-2.6*m));a[i+3]=255;
    }
    const m=new T.DataTexture(a,n,n,T.RGBAFormat);
    m.wrapS=m.wrapT=T.RepeatWrapping; m.magFilter=T.LinearFilter;
    m.minFilter=T.LinearMipmapLinearFilter; m.generateMipmaps=true;m.needsUpdate=true;
    return m;
  }
  function finish(buf,name,opt){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(buf.p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(buf.c,3));
    if(opt.map)g.setAttribute("uv",new T.Float32BufferAttribute(buf.uv,2));
    g.setIndex(buf.i);g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...opt});
    const object=new T.Mesh(g,mat);
    object.name=name;object.castShadow=object.receiveShadow=true;
    outfit.add(object);return object;
  }
  const fabric=finish(linen,"Linen / open summer collar",{roughness:.94,map:weave()});
  finish(rubber,"Fastenings / headphone lead",{roughness:.69});
  finish(metal,"Brushed steel / portable CD",{roughness:.42,metalness:.17});
  const cloth=fabric.geometry, drape=new Float32Array(linen.p.length);
  for(let k=0;k<drape.length;k+=3){
    const x=linen.p[k],y=linen.p[k+1],z=linen.p[k+2], h=ramp(1.029,.817,y);
    const w=h*(.33+.67*ramp(.113,-.081,z)),b=ramp(1.35,1.11,y)*ramp(.181,.251,abs(x));
    drape[k]=w*(.007+.004*sin(x*21-z*12))+.0035*b;
    drape[k+1]=w*.0028*cos(29*x+19*z);
    drape[k+2]=w*(.005*sin(29*x+z*17)-.003)+b*.0016*cos(z*21);
  }
  cloth.morphTargetsRelative=true;
  cloth.morphAttributes.position=[new T.Float32BufferAttribute(drape,3)];
  fabric.updateMorphTargets();
  outfit.userData.update=(time)=>{
    fabric.morphTargetInfluences[0]=.45+.31*sin(time*2.41+.2)+.12*sin(time*4.15+.9)+.11*cos(time*5.72);
  };
  return outfit;
}

