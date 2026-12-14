import { sculpt } from './boy-sculpt.mjs';

/**
 * The listener, re-built for the small path. A fixed sculpt, not a cut-out.
 * +z is the boy's front. All construction coordinates below are millimetres.
 * 'portrait' and 'hands' have baked occlusion; see boy-sculpt.mjs for origins.
 * The outside of each lock, trouser folds, welts and laces are explicit meshes.
 */
export function buildBoy(T) {
  const group = new T.Group();
  group.name='AETHER / 聴くひと';
  const {sin,cos,PI,min,max,pow,exp,abs,sqrt}=Math, TAU=2*PI;
  const v=(...a)=>new T.Vector3(...a), c=n=>new T.Color(n);
  const sat=x=>max(0,min(x,1)), smooth=(x,a=0,b=1)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t)};
  const bump=x=>exp(-x*x), sp=(x,n)=>Math.sign(x)*pow(abs(x),n);
  let seed=3312071;
  const rn=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function send(name,P,C,I,rough=.92) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    g.setAttribute('color',new T.Float32BufferAttribute(C,3));
    g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:rough,side:T.DoubleSide});
    const o=new T.Mesh(g,m);
    o.name='AETHER / '+name;
    o.castShadow=o.receiveShadow=true;group.add(o);
  }
  const unpack=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
  const colors=Array.from({length:256},(_,i)=>c((i<<16)+(i<<8)+i).r);
  for(const [name,points,faces,paint,stride=4] of sculpt){
    const pp=new Int16Array(unpack(points).buffer),q=new Uint16Array(unpack(faces).buffer),rgb=unpack(paint);
    const p=new Float32Array(pp.length),co=new Float32Array(pp.length),ii=[];
    for(let j=0;j<pp.length;++j){p[j]=pp[j]/50000+(j%3===1?1.20:0);co[j]=colors[rgb[j]]}
    if(stride===3) ii.push(...q); else for(let j=0;j<q.length;j+=4) ii.push(q[j],q[j+1],q[j+2],q[j],q[j+2],q[j+3]);
    send(name,p,co,ii,.89);
  }
  const stream=(name,rough=.93)=>({name,rough,p:[],i:[],rgb:[]});
  function emit(s){send(s.name,s.p,s.rgb,s.i,s.rough)}
  function rings(s,cols,rows,fn,flip=false) {
    let n=s.p.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      const [p,co]=fn(TAU*i/cols,j/rows,i,j);
      s.p.push(p.x*.001,p.y*.001,p.z*.001);s.rgb.push(co.r,co.g,co.b);
      if(j){
        const b=n+j*cols+i,d=n+j*cols+(i+1)%cols;
        if(flip)s.i.push(b-cols,b,d,d,d-cols,b-cols);
        else s.i.push(b-cols,d-cols,d,d,b,b-cols);
      }
    }
  }
  const lerp=(rows,x)=>{
    let i=1;while(i<rows.length-1&&x>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],t=sat((x-a[0])/(b[0]-a[0]));
    return a.map((n,k)=>n+(b[k]-n)*t);
  };
  function stroke(s,guide,normal,thick,shade,steps=8,n=4){
    let p,d,along,outward,w,h;
    rings(s,n,steps,(a,t,k)=>{
      if(k===0) {
        p=guide(t);
        d=guide(min(t+.001,1)).sub(guide(max(0,t-.001))).normalize();
        along=v().crossVectors(d,normal(p,t)).normalize();
        outward=v().crossVectors(along,d).normalize();
        [w,h]=thick(t);
      }
      return [p.clone().addScaledVector(outward,h*cos(a)).addScaledVector(along,w*sin(a)),shade(a,t)];
    });
  }

  // Heat-hazed air above the ears. Make one coherent haircut, then let
  // individual clumps break the parting; the wire headband compresses them.
  // Sections are in the anatomical frame, before the listener nods forward.
  const hair=stream('黒髪 / dry locks & loose ends',.74);
  const crown=[
    [0,133,1,1,-7], [.08,131,29,39,-5], [.18,122,48,63,-3],
    [.27,109,63,82,-1], [.41,87,75,101,1], [.55,64,83,112,4],
    [.70,37,86,117,5], [.84,16,84,116,6], [1,-9,80,110,6],
    [1.14,-36,69,97,10]
  ];
  const axis=new T.Euler(.425,-.033,-.020,'ZYX'),pivot=v(0,1560,62);
  const head=q=>q.applyEuler(axis).add(pivot);
  const wind=[];
  function comb(a,t,loft=0) {
    let [,y,w,d,z0]=lerp(crown,t);
    let side=sin(a),front=max(0,cos(a)),back=max(0,-cos(a));
    const shape=smooth(t,0,.48),edge=smooth(t,.53,1.005);
    const wave=shape*(2.88*sin(5*a-5.6*t)+1.94*cos(8*a+4.9*t)
      +1.28*sin(13*a-11*t)+.91*sin(21*a+12.5*t)+1.18*cos(4*a-15.5*t));
    const turn=sin(a*4+2*t)*.45+sin(a*6-4*t)*.35+.24*sin(12*a-5*t);
    y+=edge*(-65*pow(back,.78)+15*front*front+5.6*sin(5*a+2.2)+3.2*cos(9*a+t)+2.6*sin(14*a-3*t))
         +(loft+2.5*turn)*(1-smooth(t,.19,.84))+shape*2.1*cos(a-.3);
    const k=(wave+loft)*smooth(t,0,.32);
    let x=(w+k)*side-9*(1-shape)-2.7*sin(5*t)*shape;
    let z=z0+(d+k)*cos(a)+edge*(1.8*front+34*back*back);
    // Fold the fringe back into the brow. Soften the nape, making a
    // curved fan at the base of the skull instead of an abrupt straight cut.
    z-=front*front*(7.5*edge+6.5*smooth(y,52,12));
    x*=1-.085*edge*back;
    y-=.039*max(0,y)+3.6*back*shape;
    z+=3.8*back*smooth(t,.66,1.03);
    // Indent along a curved headband seam, not a straight line in screen space.
    const pinch=bump((z-3)/11);
    const yStar=smooth(y,70,118);
    y+=(3.9*shape+3.0)*(.7*yStar+.3*front*front)*(1-pinch);
    y-=1.7*pinch*yStar;
    x*=1-.147*bump(z/29)*bump(y/35)*smooth(abs(x),48,79)-.061*pinch;
    x+=2.9*turn*edge;
    return head(v(x,y,z));
  }
  // Per-fibre colour accounts for the nap: light scatters back through the
  // front tips. Tiny detached fibres take the light, the undercut stays cool.
  function nap(p,grain,sheen=0) {
    let x=p.x, y=p.y-pivot.y, z=p.z-pivot.z;
    const crown=smooth(y,42,129);
    const wash=smooth(z*.77+y*.89-x*.14,64,141);
    const rim=smooth(.84*z+.82*y-.11*x,94,122);
    const r=grain*(.80+.24*crown);
    const k=wash*(.18*r+sheen*(.46+.83*rim));
    const light=bump((.69*z+.78*y+.14*x-129)/18)*smooth(y,14,56);
    const streak=light*sheen*(.55+.45*sin(x*.38-y*.11-z*.07));
    return new T.Color(.023*r+.103*k+.39*streak,.021*r+.076*k+.27*streak,.021*r+.054*k+.17*streak);
  }
  function fly(p,weight) {
    const s=.001*weight;
    wind.push(s*(2.7+1.42*sin(.065*p.z)),s*(.69+.53*cos(.066*p.x)),s*(-1.9+1.35*cos(.16*p.x)));
  }
  rings(hair,76,19,(a,t)=>{
    const p=comb(a,(.886+.021*sin(a*10)+.045*max(0,-cos(a)))*t,-1.25);
    fly(p,0);
    return [p,nap(p,.66-.23*t+.048*sin(18*a+9*t))];
  },true);

  // Each curl has its own guide, wavy root, flattened bulk, and a small
  // family of filaments that share its direction rather than crossing at random.
  function curl(a,start,stop,w,lift,phase,loose,layer){
    const front=max(0,cos(a)),back=max(0,-cos(a)),side=sin(a);
    const pitch=.109*sin(2*a+2.7)+rn(-.128,.165)-.031*front;
    const curl=rn(.012,.064),sway=rn(-.157,.121);
    const sg=rn(.79,1.41), crest=rn(.11,.58);
    function track(t,offset=0,float=0,interrupt=0) {
      const f=start+(stop-start)*t;
      const combLine=a+(1-t)*pitch+.052*sin(5.3*t+phase)+curl*sin(7.8*t+phase*1.41)
           +.024*sin(12*t+phase*1.07)+.057*cos(6.4*f+2.3*a)
           +front*front*(.084*sin(3.3*t+1.5*a)-.11*t)+sway*t;
      const arc=combLine+offset*(1-.47*t)+interrupt*(.5*sin(t*8+phase)+t*t);
      const tip=smooth(t,.53,1);
      const fluff=lift-3.7*(1-smooth(t,0,.31))+float+
        (1.46*sin(PI*t)+1.35*sin(6.8*t+phase)+.93*sin(t*14+2*phase))*(.69+.39*layer);
      const p=comb(arc,f,fluff);
      p.y-=(2.3+loose*1.17)*tip;
      p.x+=(2.3+loose+3.1*sin(phase))*tip;
      p.z+=(4.1*cos(phase+6.9*t)+front*(1.6-7*tip)+5.2*back)*tip;
      return p;
    }
    function draw(offset,loft,twist,width,depth,steps,n,dye,shine,free) {
      let p,d,along,outer;
      const shift=rn(-.014,.022);
      rings(hair,n,steps,(k,t,i)=>{
        if(!i) {
          const run=t+shift*t*t;
          p=track(run,offset,loft,twist);
          d=track(run+.008,offset,loft,twist).sub(track(run-.008,offset,loft,twist)).normalize();
          along=v().crossVectors(d,p.clone().sub(pivot)).normalize();
          outer=v().crossVectors(along,d).normalize();
        }
        const bulk=(.51+.50*sin(t*PI))*(1.-.981*smooth(t,.46,1));
        const q=p.clone().addScaledVector(outer,cos(k)*bulk*depth).addScaledVector(along,sin(k)*bulk*width);
        const flank=.56+.44*cos(k),dry=sin(9.76*t+phase)+.61*sin(17*t-2*phase);
        const sheen=shine*(.18+.82*bump((t-crest-.044*sin(phase+k))/.123))*(.49+.54*flank);
        fly(q,free*smooth(t,.40,1)*smooth(abs(q.z-66),12,42));
        return [q,nap(q,dye*(.71+.30*flank+.11*dry),sheen)];
      });
    }
    draw(0,0,0,w,rn(1.25,2.45),11,5,sg,.46,.28);
    const followers=layer===0?2:layer===1?3:4;
    for(let j=0;j<followers;j++) {
      const thin=j===0?rn(.27,.54):rn(.43,1.18);
      const tall=j===0?rn(3.9,7.5):rn(2.3,4.7);
      draw(rn(-.057,.057),tall,rn(-.043,.046),thin,.72*thin,8,3,
         rn(.73,1.92),rn(.76,2.6),j===0?rn(.65,1.6):rn(.5,.91));
    }
  }
  for(const [n,at,span,w,layer] of [[25,.014,.474,11.2,0],[39,.234,.556,8.7,1],[56,.557,.424,6.8,2]]){
    for(let k=0;k<n;k++){
      const a=TAU*(k+rn(-.36,.35))/n;
      curl(a,at+rn(-.045,.049),at+span+rn(-.068,.079),w*rn(.74,1.31),
           rn(.29,2.7),rn(0,TAU),rn(-3,6),layer);
    }
  }
  // Short clippings across the nape are partially tucked under the
  // side locks; they break the clean V-shaped silhouette from behind.
  for(let j=0;j<27;j++){
    const a=1.88+2.59*(j+rn(-.36,.36))/27;
    const w=rn(4.75,7.9),part=rn(0,TAU),wave=rn(-.13,.09);
    const fall=rn(4.5,13.5)+4.5*sin(9*a);
    for(let m=0;m<3;m++){
      const spread=m?rn(-.06,.06):0;
      const width=m?rn(.39,1.05):w;
      const gloss=rn(.76,1.4);
      rings(hair,m?3:4,m?6:9,(k,t)=>{
        const theta=a+wave*t+.034*cos(5.6*t+part)+spread+t*.032*cos(part+.5*m);
        const end=smooth(t,.28,1);
        const thickness=1-.982*smooth(t,.31,1);
        const p=comb(theta,.734+.285*t,m?4.1:1.9);
        p.y-=end*(fall+2.4*m);
        p.z+=end*(8.1+2.5*sin(7.3*t+11*a))+sin(theta)*width*thickness*sin(k);
        p.x-=end*(3*sin(theta)+4.2*cos(part))+cos(theta)*width*thickness*sin(k);
        p.z+=width*.37*thickness*cos(k)*cos(theta);
        p.x+=width*.37*thickness*cos(k)*sin(theta);
        fly(p,.34*end);
        return [p,nap(p,gloss*(.81+.24*cos(k)),.16)];
      });
    }
  }
  emit(hair);
  const haircut=group.children[group.children.length-1];
  haircut.geometry.morphTargetsRelative=true;
  haircut.geometry.morphAttributes.position=[new T.Float32BufferAttribute(wind,3)];
  haircut.updateMorphTargets();
  group.userData.update=time=>{
    haircut.morphTargetInfluences[0]=.25+.49*sin(2.42*time+.38)+.18*sin(4.16*time+.81)+.12*cos(5.69*time);
  };

  // Pelvis settles 5 cm ahead of the shoulders.
  // Faded cotton: a narrow displaced knee and a full break at the instep.
  const trouser=stream('墨 / charcoal trousers',.96),boot=stream('擦れた革 / school derbies',.58),
        trim=stream('sole, piping & woven laces',.9);
  for (const side of [1,-1]){
    const near=side===1;
    const sections=near?[
      [52,78,13,64,80],[86,77,13,67,84],[115,74,14,66,77],[154,70,16,65,76],
      [202,70,20,62,72],[334,70,24,64,73],[433,76,50,67,78],[504,75,48,68,78],
      [613,71,41,76,83],[728,66,39,78,95],[824,60,40,79,99],[917,49,39,79,96],[1008,46,38,74,86]
    ]:[
      [53,-74,-38,61,75],[87,-74,-38,65,76],[115,-78,-39,66,75],[154,-79,-40,62,70],
      [218,-82,-38,63,71],[318,-86,-33,67,73],[428,-89,4,69,75],[500,-92,12,70,78],
      [614,-97,17,73,81],[728,-94,23,78,91],[826,-89,32,82,99],[921,-84,38,79,96],[1008,-78,40,71,85]
    ];
    const foldlist=[ // height, angle, width, relief, front / back
      [107,-28,11,8,1],[122,-25,9,-9,1],[151,38,13,8,1],[169,44,12,-6,1],
      [205,26,11,-4,1],[133,29,18,6,-1],[159,36,11,-7,-1],[186,-54,18,6,-1],
      [397,32,14,7,-1],[417,39,12,-7,-1],[446,-38,16,7,-1],[462,-41,14,-6,-1],
      [449,47,15,2,1],[737,31,21,-5,1],[767,39,26,6,1],[836,-34,19,-6,-1]
    ];
    // Distribute vertical samples where cloth buckles; leave long stretches between.
    const heights=[53,57,63,69,78,87,96,105,114,123,132,141,150,159,168,179,191,204,220,242,273,310,
      350,371,384,397,408,419,430,441,452,463,474,489,504,528,556,591,628,663,697,722,739,755,770,788,
      808,829,852,880,922,966,1008];
    function leg(a,y,bias=0) {
      let [,x,z,w,d]=lerp(sections,y);
      const u=sin(a),q=cos(a),out=side*u,foot=smooth(y,233,57);
      const ang=a+.12*sin(.008*y+side)+.053*sin(3*a+.02*y);
      let f=2.5*sin(ang*5+side*1.18)+2.1*cos(ang*7+side)-1.4*cos(ang*12-.012*y);
      for(const [base,slope,spread,scale,dir] of foldlist){
        const delta=y-base-slope*out-side*(.104*base%18-7)-4.5*sin(2*a+.03*y);
        f+=scale*bump(delta/spread)*smooth(dir*q,-.42,.55);
      }
      f+=3.3*bump((out-.04-.08*sin(.007*y))/.13)*smooth(q,0,.7);
      f-=3.4*bump((out+.254-.09*sin(.008*y))/.14)*smooth(q,0,.7);
      f+=1.68*foot*cos(16*a+.03*y);
      f*=1-.77*smooth(y,801,975);
      const high=smooth(y,699,859);
      const sidewall=1-.28*high*smooth(out,.14,1);
      const pos=v(x+(w+f+bias)*sp(u,.908),y+foot*(23*q+8*sin(2*a+side)-6*cos(3*a+side)),z+sidewall*(d+f+bias)*sp(q,.937));
      const inner=smooth(-out,.41,1)*smooth(y,634,824);
      pos.z+=(q>0?1:-1)*inner*12;
      const shade=(.72+.30*smooth(abs(pos.x+14),8,81))*(.97-.25*smooth(y,703,908))*(1+.021*cos(9*a+.07*y)+.012*sin(4*a+.11*y)+.017*f);
      return [pos,c(0x403d3a).multiplyScalar(shade)];
    }
    rings(trouser,30,heights.length-1,(a,t,i,j)=>leg(a,heights[j],j===0?-3:j<3?1.3:0));
    rings(trouser,30,2,(a,t)=>[leg(a,53+t*8,-3-8*t)[0],c(0x1a191b)],true);
    stroke(trouser,t=>leg(side*PI/2+.035*sin(t*7),55+790*t,1.)[0],()=>v(side,0,0),()=>[1.95,1.1],(a,t)=>c(0x484342),32,4);
    const foot=(x,y,z)=>{
      const theta=near?.115:-.184;
      return v(x*cos(theta)+z*sin(theta)+(near?78:-74),y,z*cos(theta)-x*sin(theta)+(near?13:-38));
    };
    const shoeLast=[[-91,1,80],[-88,19,87],[-78,35,111],[-56,43,126],[-17,42,130],[16,42,117],
      [43,45,98],[64,47,78],[96,51,66],[127,51,61],[152,45,61],[166,34,56],[175,19,49],[178,1,39]];
    function shoe(a,z,sole,off=0){
      let [,w,h]=lerp(shoeLast,z);
      let toe=smooth(z,111,182),x=sp(sin(a),.88)*(w+off)+(3.6-7*smooth(z,60,163))*side;
      const rim=17+toe*10+bump((z-18)/36)*3;
      let y;
      if(sole)y=toe*5+(rim-toe*5)*(.5+.5*sp(cos(a),.34));
      else y=rim+(h-rim)*(.5+.5*sp(cos(a),.79))+1.16*sin(z*.36+x*.056)*bump((z-92)/22);
      return foot(x,y,z);
    }
    rings(boot,18,22,(a,t)=>[shoe(a,-91+t*269,false),c(0x35302e).multiplyScalar(.87+.16*cos(a)+.13*smooth(t,.65,1))],true);
    rings(trim,16,22,(a,t)=>[shoe(a,-91+t*269,true,3),c(0x201f21)],true);
    for(const s of [-1,1]){
      stroke(trim,t=>shoe(s*1.24,-89+t*264,true,3.3),()=>v(s,0,0),()=>[2,2],()=>c(0x272427),20,4);
      stroke(boot,t=>shoe(s*.926,-88+t*262,false,1.1),()=>v(s,0,0),()=>[1.33,1.05],()=>c(0x443c36),20,3);
    }
    for(let j=0;j<4;j++){
      stroke(trim,t=>shoe(1.23*(t-.5),39+j*9+5*t,false,2.6).add(v(0,1.8,0)),()=>v(0,1,0),
        ()=>[1.8,1.63],()=>c(0x201d1c),6,4);
    }
  }
  emit(trouser);emit(boot);emit(trim);
  return group;
}
