// AETHER • afternoon in the basin. SI distances, azimuth 0 toward -Z.
// Unlike a panorama on the screen, the dome is sampled on world rays. Raising
// the eye or turning round reveals its zenith and the blue, upwind bank.
// The same deterministic noise spectrum as 332d35a (world.js summerHorizon)
// is built once in JS, not a mediump hash evaluated per fragment.
export const lightVector = [-.56,.71,-.43];

function summerVapour(T) {
  const w=1792,h=352, tau=Math.PI*2;
  const {min,max,abs,floor,imul,sin,cos}=Math;
  const sat=t=>min(1,max(0,t));
  const smooth=t=>t*t*(3-2*t);
  function hash(i,j) {
    let n=imul(i,198491317)^imul(j,6542989);
    n=imul(n^(n>>>16),0x7feb352d);
    n=imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function noise(x,y) {
    const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j);
    return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)
      +(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
  }
  // Looking away from the sun, the azimuth and altitude axes of the reference
  // bank become nearly parallel, making long rips. Cross-fade that part into
  // a periodic second noise basis so clouds break up instead of duplicating.
  function cross(x,y,period) {
    const i=floor(x),j=floor(y),k=i&(period-1),l=(i+1)&(period-1);
    const u=smooth(x-i),v=smooth(y-j);
    return (hash(k,j)*(1-u)+hash(l,j)*u)*(1-v)
      +(hash(k,j+1)*(1-u)+hash(l,j+1)*u)*v;
  }
  // R: body, G: sunward face, B: thinner high strands. Duplicate the first
  // meridian at the far edge, so even a clamped sampler has a periodic join.
  const data=new Uint8Array(w*h*4);
  for(let col=0;col<w;col++){
    const a=col/(w-1)*tau,x=cos(a),z=sin(a);
    const windward=noise(x*4+2,z*4)*.24;
    const tail=smooth(sat((x-.20)*1.5));
    const field=(m,t)=>noise(x*m+t*.29+30,z*m+t*1.6+30);
    for(let row=0;row<h;row++){
      const t=row/(h-1),q=(t-.72)*6,i=4*(row*w+col);
      let shape=field(8,q)*.52+field(16,q*2)*.27+field(38,q*4)*.125
        +field(86,q*9)*.06+field(172,q*18)*.025;
      if(tail>0) {
        const wx=col/(w-1)*32+1.47*q+.61*shape;
        const wy=49+q*1.83+.9*shape;
        const mixed=.53*cross(wx,wy,32)+.28*cross(wx*2,wy*2,64)
          +.13*cross(wx*4,wy*4,128)+.06*cross(wx*8,wy*8,256);
        shape+=tail*.96*(mixed-shape);
      }
      const face=sat((shape+windward-.58)*3+.4);
      const mass=sat((shape+windward-.56-1.67*(t-.76)*(t-.76))*
        (5+3*sat((.929-t)*9)))*sat((t-.17)*2)*sat((.977-t)*13);
      const fibre=sat(1-abs(.58-t)*3.4)*sat((field(16,q*5)-.42)*3);
      data[i]=Math.round(255*mass);
      data[i+1]=Math.round(255*sat(.42+face*.48+(t-.6)*.52));
      data[i+2]=Math.round(255*fibre);
      data[i+3]=255;
    }
  }
  const tx=new T.DataTexture(data,w,h,T.RGBAFormat);
  tx.name='August • cloud optical depths, low cloud and cirrus';
  tx.wrapS=tx.wrapT=T.ClampToEdgeWrapping;
  tx.magFilter=tx.minFilter=T.LinearFilter;tx.generateMipmaps=false;
  tx.needsUpdate=true;return tx;
}

const raySky=`
  varying vec3 vDir;
  uniform vec3 sunRay;
  uniform float seconds;
  uniform sampler2D vapour;

  vec3 air(vec3 d){
    float horizLen=max(.0001,length(d.xz));
    float altitude=max(0.,d.y)/horizLen;
    float hour=dot(d,sunRay);
    float forward=clamp((dot(d.xz/horizLen,sunRay.xz)+.48)*.97,0.,1.);
    float az=atan(d.x,-d.z);
    // The reference's 2048 x 367 strip at 0.84 focal scale, extended to
    // the zenith by the clear-air term instead of stretching the last row.
    float v=clamp(1.-altitude/.946,0.,1.);
    float u=(az-.125)/6.283185307+.5;
    // Wind is +X across the opening. Different shear in the upper deck.
    float du=seconds*.000138;
    vec2 scale=vec2(1791./1792.,351./352.);
    vec2 inset=.5*(1.-scale);
    vec2 low=texture2D(vapour,inset+scale*vec2(fract(u-du),v)).rg;
    float strand=texture2D(vapour,inset+scale*vec2(fract(u-1.64*du),v)).b;
    float cloud=min(1.,low.r+.185*strand);
    float v2=v*v;
    vec3 deep=vec3(26.+68.*v+142.*v2*v2,129.+44.*v+76.*v2,192.+36.*v+25.*v2);
    vec3 body=vec3(205.,231.,242.)+low.g*vec3(50.,24.,13.);
    vec3 deck=mix(deep,body,cloud);

    float a=1.-clamp(altitude/.813,0.,1.);
    vec3 outTone=mix(vec3(98.,180.,223.),vec3(182.+8.*forward,224.+7.*forward,253.),min(1.,a/.66));
    outTone=mix(outTone,vec3(235.,248.,249.),clamp((a-.66)/.27,0.,1.));
    outTone=mix(outTone,vec3(222.,237.,213.),clamp((a-.93)/.07,0.,1.));
    vec3 c=mix(outTone,deck,.265+.35*(1.-forward));
    float windward=smoothstep(.38,.88,forward);
    float clearBand=smoothstep(.092,.31,altitude)*(1.-smoothstep(.4,.76,altitude));
    c+=vec3(-12.,-4.,0.)*clearBand*(1.-windward);
    c=mix(c,vec3(62.,155.,211.),smoothstep(.64,.985,d.y));

    // Forward scattering: a broad patch of straw-coloured humid air and
    // the smaller white-hot centre. No halos added over the foreground.
    float r=sqrt(max(0.,2.-2.*hour));
    float lobe=clamp(1.-r/1.00,0.,1.);
    float glow=.61*lobe+.37*max(0.,1.-r/.215);
    c=mix(c,vec3(255.,255.,251.),glow);
    float veil=exp(-4.35*r*r);
    c=mix(c,vec3(255.,255.,224.),veil*.41);
    float humidity=(1.-smoothstep(-.02,.075,d.y))*.48;
    c=mix(c,mix(vec3(214.,234.,207.),vec3(242.,252.,218.),veil),humidity);
    c+=vec3(2.,2.8,-1.)*veil;
    return min(c/255.,vec3(1.));
  }
  void main(){
    gl_FragColor=sRGBTransferEOTF(vec4(air(normalize(vDir)),1.));
    #include <colorspace_fragment>
  }
`;

export function setupAtmosphere(T,scene){
  // The white veil sits lower in the valley than the high, warm summer key.
  // Sky/ground irradiance is in linear space with Lambert's 1/pi in Three.
  const sun=new T.DirectionalLight(0xffedd5,1.84);
  const ambient=new T.HemisphereLight(0xf1f5ff,0xc1b2a8,1.97);
  const rim=new T.DirectionalLight(0xf8ebe4,.19);
  sun.position.set(...lightVector).multiplyScalar(35);
  rim.position.set(12,11,14);
  scene.add(sun,ambient,rim);
  scene.fog=new T.FogExp2(0xd9e8d0,.0047);
  const uniforms={
    vapour:{value:summerVapour(T)},seconds:{value:0},
    sunRay:{value:new T.Vector3(-.395,.201,-.918).normalize()}
  };
  const mat=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec3 vDir;
      void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:raySky
  });
  const sky=new T.Mesh(new T.SphereGeometry(1240,48,28),mat);
  sky.name='AETHER • two wind levels over the basin';
  sky.frustumCulled=false;sky.renderOrder=-10000;scene.add(sky);
  return {sun,ambient,update(t,camera){sky.position.copy(camera.position);uniforms.seconds.value=t;}};
}
