// The last fields at the edge of a flat valley. Metres, Y up; the opening looks
// down -Z. All geometry below is in world space. No horizon card follows the eye.
//
// At under 20px high the far bank needs to remain quiet. The distance colour is
// baked per vertex, including the white veil to the left of the opening. Use the
// optional skyRGB(azimuthRadians, elevationRadians) -> [sRGB0..255,...] to
// harmonise with a different daylight sky. Keep the camera far plane >= 1600 m.
export function buildHorizon(THREE, root, {skyRGB = null} = {}) {
  const out = new THREE.Group();
  out.name = 'Beyond the last channel';
  const {cos, sin, exp, hypot, PI, floor, min, max} = Math;
  const tau = 2*PI;
  let seed = 0x43ef2911;
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const rand = (a,b) => a+(b-a)*random();
  const mix = (a,b,u) => a+(b-a)*u;
  const sat = a => min(1,max(0,a));
  const fade = v => v*v*(3-2*v);
  function hash(i,j) {
    let x = Math.imul(i,1257911) ^ Math.imul(j,1597334677);
    x = Math.imul(x^(x>>>16),0x7feb352d);
    x = Math.imul(x^(x>>>15),0x846ca68b);
    return ((x ^ x>>>16) >>> 0) / 4294967296;
  }
  function field(x,z) {
    const i=floor(x), j=floor(z), u=fade(x-i), v=fade(z-j);
    return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
  }
  const linear = new Float32Array(256);
  for (let i=0;i<256;i++) {
    const a=i/255;
    linear[i]=a<.04045 ? a/12.92 : ((a+.055)/1.055)**2.4;
  }
  const srgb = a => linear[min(255,max(0,(a+.5)|0))];
  // A patch of sky lit through very humid air; no second layer of scene fog.
  function sky(x,z,y=0) {
    const d=hypot(x,z);
    const light=exp(5.4*((-.395*x-.918*z)/d-1));
    const u=sat((y-1.94)/(d*.021));
    const rgb=skyRGB ? skyRGB(Math.atan2(x,-z),Math.atan2(y-1.94,d))
      : [216+20*light+9*u,236+9*light+6*u,212+6*light+(18-8*light)*u];
    return [rgb[0],rgb[1],rgb[2],.96-.30*light];
  }
  // Local aerial perspective approximated in perceptual space, then decoded
  // to linear for Three. No opacity-sorting or transparent overdraw on wires.
  function paint(air, rgb, w) {
    w *= air[3];
    return [srgb(mix(air[0],rgb[0],w)),srgb(mix(air[1],rgb[1],w)),srgb(mix(air[2],rgb[2],w))];
  }
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, side:THREE.DoubleSide, fog:false, toneMapped:false
  });
  material.name = 'Wet afternoon air / baked';
  let pos=[], col=[], ix=[];
  function vertex(x,y,z,c) {
    const i=pos.length/3;
    pos.push(x,y,z); col.push(c[0],c[1],c[2]);
    return i;
  }
  const pt=(v,c)=>vertex(v[0],v[1],v[2],c);
  const tri=(a,b,c)=>ix.push(a,b,c);
  const quad=(a,b,c,d)=>ix.push(a,b,d,b,c,d);
  function flush(name) {
    if (!ix.length) return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    g.name=name;
    const m=new THREE.Mesh(g,material);
    m.name=name;
    out.add(m);
    pos=[]; col=[]; ix=[];
  }

  // One connected landform, not a stack of skydome profiles. The first rings
  // lie underneath the last plots. Two worn, offset divides fold into the flat.
  // Sampling coherent noise on world XZ keeps the 360-degree join continuous.
  const n=640, bands=[238, 278, 321, 416, 520, 602, 711, 801, 870, 947, 1042, 1147, 1215, 1309, 1390, 1460];
  for (let k=0;k<bands.length;k++) {
    for (let j=0;j<n;j++) {
      const a=tau*j/n, u=sin(a), v=-cos(a);
      const r=bands[k]+(k===0||k===bands.length-1 ? 0 : 24*(field(u*18+k,v*18)-.5));
      const x=u*r, z=v*r;
      const b=field(x*.0043+19,z*.0043), s=field(x*.013,z*.013);
      const detail=field(x*.037+11,z*.037);
      const foothill=812+130*(field(u*5+1,v*5)-.5);
      const ridge=1210+217*(field(u*6,v*6+7)-.5);
      const near=exp(-(((r-foothill)/107)**2));
      const far=exp(-(((r-ridge)/155)**2));
      const shoulder=field(u*5+6,v*5-5);
      const flats = -.62+.80*fade(sat((r-238)/96))+.21*(s-.5);
      const ripple=3.1*b+1.8*s+1.4*detail-2.4;
      const y = flats + near*(3.4+6.9*shoulder+ripple)
        + far*(9.8+8.9*shoulder+2.65*ripple)
        + (near+far)*1.1*(field(x*.061,z*.061)-.5) - (k===bands.length-1?6:0);
      const terrace=sat((r-238)/228);
      const green=[126+26*b,162+17*b,55+26*s];
      const blue=[83+25*s,115+28*b,118+22*b];
      const rgb=green.map((c,i)=>mix(c,blue[i],terrace));
      const strength = (.11+.23*(1-terrace)**2)*(.97+.10*s)
        * (1-.54*fade(sat((r-525)/600)));
      vertex(x,y,z,paint(sky(x,z,y),rgb,strength));
      if (k) {
        const h=k*n+j, right=k*n+(j+1)%n;
        quad(h-n,right-n,right,h);
      }
    }
  }
  flush('Alluvial plain and two folded watersheds');

  // Closed, tapered triangular-section beams. Tangent-to-world frame is
  // stable at both vertical uprights and nearly horizontal crosspieces.
  function beam(a,b,w,c,endWidth=w) {
    let x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
    const len=hypot(x,y,z);
    x/=len; y/=len; z/=len;
    const h=hypot(x,z), nx=h>1e-5 ? -z/h:1, nz=h>1e-5 ? x/h:0;
    const mx=y*nz, my=z*nx-x*nz, mz=-y*nx;
    const first=pos.length/3;
    for(let j=0;j<3;j++) {
      const co=j===0?1:-.5, si=j===0?0:j===1?.8660254:-.8660254;
      const i=co*nx+si*mx, k=co*nz+si*mz, m=si*my;
      vertex(a[0]+w*i,a[1]+w*m,a[2]+w*k,c);
      vertex(b[0]+endWidth*i,b[1]+endWidth*m,b[2]+endWidth*k,c);
    }
    for(let j=0;j<3;j++) {
      const f=first+2*j, g=first+2*((j+1)%3);
      quad(f,g,g+1,f+1);
    }
    tri(first,first+4,first+2); tri(first+1,first+3,first+5);
  }

  // Broadleaf windbreaks, orchard rows and occasional narrow cedars. Each
  // crown has skewed lower and upper rings, a separate foot and a broken top.
  // Neighbouring crowns overlap at uneven heights, not one mesh per clump.
  let trees=0;
  function tree(x,z,height,aspect,cedar=false) {
    const air=sky(x,z,height*.55), d=hypot(x,z);
    const strength=.175*exp((400-d)/537)*rand(.87,1.10);
    height*=.77+.13*field(x*.19,z*.23);
    const radius=height*aspect, lean=rand(-.25,.25)*radius;
    const tint=rand(-9,17);
    const dark=paint(air,[52+tint,82+tint,41+tint*.55],strength);
    const warm=paint(air,[103+tint,134+tint,65+tint],strength*.91);
    const cool=paint(air,[66+tint,100+tint,67+tint*.55],strength*.98);
    const h0=height*(cedar?.10:rand(.12,.27));
    const phase=rand(0,tau), elliptic=rand(.69,1.03);
    const ring=cedar ? 5 : 7;
    const base=vertex(x,h0,z,dark);
    const tip=vertex(x+lean,height,z+radius*.16,warm);
    for (let j=0;j<ring;j++) {
      const a=j*tau/ring+phase, u=cos(a), v=sin(a);
      const l=rand(.80,1.12)*radius, t=rand(.50,.92)*radius;
      const glint=(-.385*u-.923*v)>.1;
      vertex(x+l*u, h0+height*rand(.12,.28), z+l*v*elliptic,dark);
      vertex(x+u*t*(cedar?.47:1)+lean*.53,height*rand(.64,.91),z+v*t*elliptic*(cedar?.47:1),glint?warm:cool);
      const lo=base+2+2*j, next=base+2+2*((j+1)%ring);
      tri(base,lo,next);
      quad(lo,lo+1,next+1,next);
      tri(lo+1,tip,next+1);
    }
    beam([x,-.39,z],[x+.28*lean,.54*height,z],.052*height,dark,.029*height);
    trees++;
  }
  function grove(x,z,width,angle,h,n,skinny=false) {
    for (let i=0;i<n;i++) {
      const a=width*((i+rand(.03,.97))/n-.5), b=h*rand(-.63,.63);
      const v=sin(angle), u=cos(angle);
      const cedar=skinny && random()<.41;
      const y=h*(.88+.16*sin(a*.14+z*.045))*rand(.72,1.17)*(cedar?1.21:1);
      tree(x+a*u-b*v,z+a*v+b*u,y,cedar?rand(.14,.23):rand(.39,.71),cedar);
    }
  }
  function orchard(x,z,a,n,rows) {
    const u=cos(a), v=sin(a);
    for(let j=0;j<rows;j++) for(let i=0;i<n;i++) {
      if(random()<.08) continue;
      const p=i*4.9+rand(-.25,.25), q=j*6.1+rand(-.27,.27);
      tree(x+p*u-q*v,z+p*v+q*u,rand(2.95,4.25),rand(.51,.77));
    }
  }
  // A deliberate gap just above the listener. The groves follow straight
  // plot edges; distances vary independently of bearing.
  [
    [-413,-512,141,.10,8.9,30],[-330,-580,54,-.07,12.1,11,true],
    [-234,-423,52,-.17,5.1,15],[-178,-486,87,.31,7.2,20],
    [-99,-568,47,.10,7.8,11,true],[-29,-493,46,-.09,4.3,13],
    [57,-414,38,.08,6.9,10],[108,-549,37,.18,5.1,11],
    [145,-423,42,.11,7.7,13],[181,-491,42,.16,9.4,10,true],
    [309,-518,48,-.03,6.3,12],[333,-473,87,-.12,8.1,17],
    [469,-375,85,1.45,9.8,16,true],[492,-312,73,1.66,6.3,15],
    [364,-173,42,1.37,5.9,11],[432,-82,115,1.67,7.6,22],
    [519,71,45,1.47,8.9,10,true],[439,140,92,1.83,5.1,21],
    [362,246,66,.37,7.2,16],[410,399,123,.07,9.2,24],
    [279,447,52,.12,7.1,11,true],[199,368,44,-.17,5.3,10],
    [76,549,109,-.26,11.7,23,true],[-37,563,83,-.18,6.1,17],
    [-175,451,105,.21,7.1,22],[-284,422,97,.06,8.4,19],
    [-325,351,56,.17,9.1,14,true],[-406,244,106,1.40,7.4,27],
    [-475,157,71,1.65,10.1,19],[-403,51,43,1.61,6.1,10],
    [-520,-103,120,1.45,10.4,22,true],[-398,-228,98,1.31,7.1,20],
    [-502,-366,63,.28,7.6,15]
  ].forEach(args=>grove(...args));
  orchard(-208,-359,-.055,10,3);
  orchard(238,-435,.15,7,2);
  orchard(352,30,1.54,14,3);
  orchard(-141,318,.21,12,2);
  orchard(-367,-83,1.36,11,3);
  // The small hedges hide portions of eaves and roots, not all of them.
  // They are closed solid mounds, following the property boundaries in plan.
  function hedge(x,z,a,len,height) {
    const co=cos(a), si=sin(a), air=sky(x,z,1.3);
    const vis=.145*exp((370-hypot(x,z))/620);
    const shade=paint(air,[51,88,52],vis);
    const sun=paint(air,[98,131,64],vis*.81);
    const n=Math.ceil(len/2.35), start=pos.length/3;
    for(let j=0;j<=n;j++){
      const t=j/n, p=len*t;
      const high=height*(.72+.29*sin(p*.15)+.21*sin(p*.57)+rand(-.19,.19))*(.53+.47*min(1,j*.6,(n-j)*.6));
      const w=1.33+rand(-.36,.53), shift=rand(-.18,.18);
      vertex(x+co*p-si*w,-.36,z+si*p+co*w,shade);
      vertex(x+co*p-si*(.62*w+shift),high*.83,z+si*p+co*(.62*w+shift),shade);
      vertex(x+co*p+si*(.37*w-shift),high,z+si*p-co*(.37*w-shift),sun);
      vertex(x+co*p+si*w,-.36,z+si*p-co*w,shade);
      if(j)for(let i=0;i<4;i++){
        const base=start+4*j, f=base+i, b=base+((i+1)%4);
        quad(f-4,b-4,b,f);
      }
    }
    const end=start+4*n;
    quad(start,start+3,start+2,start+1);
    quad(end,end+1,end+2,end+3);
  }
  [[-350,-433,.15,76,3.2],[-205,-385,.11,63,2.4],[-91,-399,.09,121,2.8],
   [51,-398,-.1,52,2.2],[172,-415,.10,65,3.3],[293,-419,.08,59,1.6],
   [383,-282,1.63,133,3.1],[413,-51,1.72,107,2.9],[456,111,1.62,169,3.5],
   [89,393,-.1,191,3.2],[-181,436,.13,179,2.5],[-382,255,1.53,115,2.1],
   [-421,31,1.65,118,3],[-384,-288,1.63,103,3.3]].forEach(args=>hedge(...args));
  flush('Orchard rows, broadleaf windbreaks and cedar clumps');

  // Hipped farmhouses, garden sheds, and the long pale sorting shed. Windows
  // are infill faces within the wall grid rather than decals on distant coplanar
  // walls. Eaves and the roof ridge have their own silhouettes in side view.
  let buildings=0;
  function house(x,z,a,w,d,h,workshop=false) {
    const detail=field(.441*x,.63*z);
    if (!workshop) {
      h*=.75+.21*detail;
      if(detail<.43) a+=1.5708;
    }
    const co=cos(a), si=sin(a), air=sky(x,z,h*.62);
    const vis=(workshop?.247:.166)*exp((460-hypot(x,z))/560);
    const paintLime=random()>.76||workshop;
    const plaster=paint(air,paintLime?[252,254,238]:[150,160,145],paintLime?(workshop?.50:.24):vis);
    const end=paint(air,[136,145,127],vis);
    const tiled=paint(air,[69,86,87],vis);
    const sunlit=paint(air,[135,146,141],vis);
    const shadow=paint(air,[36,64,60],vis*1.13);
    const local=(p,y,q)=>[x+p*co-q*si,y,z+p*si+q*co];
    function plane(pts,c){quad(...pts.map(p=>pt(local(...p),c)));}
    const X=w*.5, Z=d*.5;
    for (const s of [-1,1]) {
      const side=(i,j,y,Y,c)=>plane([[i,y,s*Z],[j,y,s*Z],[j,Y,s*Z],[i,Y,s*Z]],c);
      if((workshop || detail>.63) && s===1) {
        const count=Math.round(w/3.3);
        side(-X,X,-.53,h*.32,plaster);
        side(-X,X,h*.76,h,plaster);
        for(let i=0;i<count;i++) {
          const left=w*i/count-X, right=w*(i+1)/count-X, mid=mix(left,right,.41);
          side(left,mid,h*.32,h*.76,plaster);
          side(mid,right,h*.32,h*.76,shadow);
        }
      } else side(-X,X,-.53,h,plaster);
      plane([[s*X,-.53,-Z],[s*X,-.53,Z],[s*X,h,Z],[s*X,h,-Z]],end);
    }
    const e=X+.56, f=Z+.59;
    const ridge=h+min(3.3,d*(workshop?.12:.30));
    const inset=workshop?.32:min(.67*X,(.18+1.22*detail)*Z);
    for(const s of [-1,1]) {
      plane([[-e,h,s*f],[e,h,s*f],[e-inset,ridge,0],[-e+inset,ridge,0]],s>0?tiled:sunlit);
      plane([[-e,h-.24,s*f],[e,h-.24,s*f],[e,h,s*f],[-e,h,s*f]],shadow);
      tri(pt(local(s*e,h,-f),tiled),pt(local(s*e,h,f),tiled),pt(local(s*(e-inset),ridge,0),tiled));
      plane([[s*e,h-.24,-f],[s*e,h-.24,f],[s*e,h,f],[s*e,h,-f]],shadow);
    }
    beam(local(-e+inset-.29,ridge,0),local(e-inset+.29,ridge,0),.17,tiled);
    buildings++;
  }
  function hamlet(x,z,a,n) {
    const u=cos(a), v=sin(a);
    let along=0;
    for(let j=0;j<n;j++) {
      const back=rand(-11,13), width=rand(8.1,14.5);
      const p=x+along*u-back*v, q=z+along*v+back*u;
      house(p,q,a+rand(-.071,.071),width,rand(6.5,9.1),rand(3.1,5.7));
      if(random()<.47) house(p-12*v,q+12*u,a+1.571,rand(6,9),5.1,2.9);
      along+=width+rand(5.9,19);
    }
  }
  [
    [-337,-468,.12,3],[-218,-548,.07,3],[-125,-468,-.13,2],
    [-49,-512,.21,3],[71,-467,.13,2],[163,-562,.04,3],
    [356,-401,1.43,3],[450,-237,1.69,4],[433,-36,1.36,3],
    [518,184,1.62,4],[357,303,.16,2],[141,476,-.25,4],
    [-137,479,.11,3],[-327,438,-.14,2],[-414,310,1.44,3],
    [-506,17,1.59,4],[-473,-306,1.31,3],[-536,-427,.13,3]
  ].forEach(args=>hamlet(...args));
  house(264,-497,.032,68,13.4,4.9,true);
  house(-253,-411,-.093,11,7,3.5,false);
  house(25,427,.33,42,9.8,5,true);
  house(-502,182,1.53,45,12.4,5.2,true);
  // Thin, isolated concrete poles interrupt the even eave height.
  for (const [x,z,h] of [[-315,-442,10],[-258,-418,9],[-197,-390,8.5],[-59,-512,9.8],[38,-500,7.2],
    [117,-442,9.1],[209,-485,10.2],[281,-502,12.6],[376,-315,9.5],[459,-52,10.3],
    [377,142,9.6],[311,320,8.8],[72,461,10.2],[-162,398,9.7],[-407,85,10.5],[-383,-148,9.8]]) {
    const c=paint(sky(x,z,h),[45,68,66],.23);
    beam([x,-.36,z],[x,h,z],.27,c,.19);
    beam([x-1.27,h-.8,z],[x+1.27,h-.8,z],.16,c);
  }
  // The narrow flue peeking out behind the long shed is the high point
  // of this part of the village. Narrow roofline, cap and two dark bands.
  {
    const x=289,z=-512,air=sky(x,z,13.6);
    const pale=paint(air,[110,132,122],.265);
    const faded=paint(air,[95,110,98],.286);
    const edge=paint(air,[70,94,101],.269);
    beam([x,0,z],[x,20.25,z],1.18,pale,.70);
    beam([x,20.25,z],[x,23.14,z],.70,faded,.64);
    for(const h of [10.82,19.25,23.14])beam([x,h,z],[x,h+.38,z],.90,edge);
  }
  // Shorter lines linking houses to the minor agricultural roads. Leave
  // conspicuous gaps in the wire so the far valley is not crosshatched.
  for(const [x,z,sx,sz,count] of [[-328,-434,33,3,6],[-148,-431,37,-1.8,4],
    [164,-419,31,2.7,4],[389,-121,1.6,37,5],[-366,114,-1.3,41,5],
    [-152,411,46,-4,6],[281,393,38,-2,4]]){
    const span=hypot(sx,sz),nx=-sz/span,nz=sx/span;
    let anchors;
    for(let j=0;j<count;j++){
      const X=x+j*sx,Z=z+j*sz;
      const h=8.6+1.35*field(X*.7,Z*.3),air=sky(X,Z,h);
      const gray=paint(air,[56,88,76],.235),thin=paint(air,[57,84,87],.158);
      beam([X,0,Z],[X,h,Z],.202,gray,.139);
      beam([X-nx*1.7,h-.41,Z-nz*1.7],[X+nx*1.7,h-.41,Z+nz*1.7],.14,gray);
      const pack=[];
      for(let k=-1;k<=1;k+=2){
        const thisEnd=[X+k*nx*1.2,h-.61+.46*k,Z+k*nz*1.2];
        if(anchors){
          const start=anchors[pack.length];let p=start;
          for(let q=1;q<=6;q++){
            const t=q/6;
            const b=[mix(start[0],thisEnd[0],t),mix(start[1],thisEnd[1],t)-4.7*t*(1-t),mix(start[2],thisEnd[2],t)];
            beam(p,b,.059,thin);p=b;
          }
        }
        pack.push(thisEnd);
      }
      anchors=pack;
    }
  }
  flush('Windbreak hamlets and the long sorting shed');

  // Three steps of crossarms. The route recedes diagonally, not parallel to
  // the image plane. Cables have a fixed world-space cross section and sag.
  const towers = [[-618,-1237],[-481,-1122],[-346,-1008],[-211,-898],[-74,-785],[65,-671],[199,-565],[328,-449],[456,-345]];
  const ux=.7682, uz=.6402;
  function cable(p,q,c) {
    const sections=18;
    const length=hypot(q[0]-p[0],q[2]-p[2]);
    const sag=length*.050, w=.153;
    const start=pos.length/3;
    for(let i=0;i<=sections;i++) {
      const t=i/sections;
      const x=mix(p[0],q[0],t), z=mix(p[2],q[2],t);
      const y=mix(p[1],q[1],t)-4*sag*t*(1-t);
      vertex(x,y+w,z,c);
      vertex(x-uz*w,y-.55*w,z+ux*w,c);
      vertex(x+uz*w,y-.55*w,z-ux*w,c);
      if(i) for(let j=0;j<3;j++) {
        const f=start+3*i+j, g=start+3*i+(j+1)%3;
        quad(f-3,g-3,g,f);
      }
    }
    const last=start+3*sections;
    tri(start,start+1,start+2); tri(last,last+2,last+1);
  }
  let prev=null;
  for(let i=0;i<towers.length;i++) {
    const [x,z]=towers[i], air=sky(x,z,19);
    const ink=paint(air,[55,87,81],.166), wire=paint(air,[71,94,89],.128);
    const h=26.9+1.34*sin(i*2.4);
    const L=(a,y,b)=>[x+a*ux-b*uz,y,z+a*uz+b*ux];
    const baseWidth=2.67;
    const corner=(j,v) => {
      const r=baseWidth*(1-v)*.88+.23;
      return L((j<2?1:-1)*r,v*h-.15,(j===0||j===3?1:-1)*r);
    };
    for(let j=0;j<4;j++) {
      beam(corner(j,0),corner(j,1),.22,ink,.144);
      for(let m=0;m<6;m++) {
        const a=m%2 ? j : (j+1)%4, b=m%2 ? (j+1)%4 : j;
        beam(corner(a,m*.144),corner(b,(m+1)*.144),.125,ink);
      }
    }
    const tips=[];
    for(let j=0;j<3;j++) {
      const y=h*(.58+.142*j), w=4.56-j*.27;
      beam(L(0,y,-w),L(0,y,w),.165,ink);
      for(const s of [-1,1]) {
        beam(L(0,y-1.41,0),L(0,y,s*w),.105,ink);
        const head=L(0,y-.63,w*s);
        beam(L(0,y,w*s),head,.17,ink);
        if(prev) cable(prev[tips.length],head,wire);
        tips.push(head);
      }
    }
    prev=tips;
  }
  flush('Receding lattice line and suspended cables');
  out.userData = {
    buildings, trees, towers:towers.length,
    triangles: out.children.reduce((n,o)=>n+o.geometry.index.count/3,0)
  };
  if(root) root.add(out);
  return out;
}
