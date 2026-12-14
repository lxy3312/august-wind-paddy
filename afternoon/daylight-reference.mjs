// AETHER / light study. Daylight only, measured from main 332d35a.
// Display-referred sRGB samples: columns shadow/median/sun (luma P10/P50/P90),
// rows nearest, middle, intermediate, horizon. Not a full-screen color grade.
export const canopy = [
  [[46,103,10],[66,127,16],[88,151,24]],
  [[75,135,16],[96,157,26],[117,180,34]],
  [[87,141,24],[109,164,35],[130,188,46]],
  [[133,176,42],[146,186,61],[162,198,84]]
];
// Per-plant light = local occlusion + leaf transmission + the same wave/gust
// that bends the stems. Use plant-root distance, never screen-space y.
// Knots in metres are defaults, not photogrammetry. Adjust to camera height.
export const distances = [1.25,2.1,4.75,28];
function clamp(x) {return Math.min(1,Math.max(0,x))}
function smooth(t){t=clamp(t);return t*t*(3-2*t)}
function mix(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t)}
export function sampleSRGB8(metres,light){
  const t=(clamp(light)-.5)*2.5;
  const p=canopy.map(([lo,mid,hi])=>mix(mid,t<0?lo:hi,Math.abs(t)));
  return p.reduce((c,r,i)=>i===0?r:mix(c,r,smooth((metres-distances[i-1])/(distances[i]-distances[i-1]))),null);
}
const v=a=>'vec3('+a.map(n=>n.toFixed(1)).join(',')+')';
const row=([lo,mid,hi])=>'('+v(mid)+' + max(t,0.)*('+v(hi)+'-'+v(mid)+') + max(-t,0.)*('+v(lo)+'-'+v(mid)+'))';
// GLSL helpers return linear RGB. Encode to sRGB once at output; no second
// filmic curve. Keep this material exclusive to rice, not cloth, water or sky.
export const daylightGLSL = `
vec3 augToLinear(vec3 s){
  s=clamp(s/255.,0.,1.);
  return mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(vec3(.04045),s));
}
vec3 augRice(float metres, float localLight, float wave, float gust){
  float t=2.5*(clamp(localLight+.195*wave+.30*gust,0.,1.)-.5);
  vec3 c=${row(canopy[0])};
  ${canopy.slice(1).map((a,i)=>'c=mix(c,'+row(a)+',smoothstep('+distances[i].toFixed(2)+','+distances[i+1].toFixed(2)+',metres));').join('\n  ')}
  return augToLinear(c);
}
// eyeRay and sunRay are world-space unit vectors. Set the sun to camera-left
// at opening and keep it fixed in the world when the viewer turns.
// skyHeight = tangent elevation at top of the original sky plate.
vec3 augSky(vec3 eyeRay, vec3 sunRay, float skyHeight){
  float a=clamp(1.-max(eyeRay.y,0.)/(max(.01,skyHeight)*max(.01,length(eyeRay.xz))),0.,1.);
  float s=clamp(dot(eyeRay,sunRay),-1.,1.);
  float facing=smoothstep(-.42,.86,s);
  vec3 pale=vec3(182.+8.*facing,224.+7.*facing,253.);
  vec3 c=mix(vec3(98.,180.,223.),pale,min(a/.66,1.));
  c=mix(c,vec3(235.,248.,249.),clamp((a-.66)/.27,0.,1.));
  c=mix(c,vec3(222.,237.,213.),clamp((a-.93)/.07,0.,1.));
  float r=clamp(sqrt(max(0.,2.-2.*s))/.93,0.,1.);
  float q=min(r/.23,1.);
  float alpha=mix(.98,.56,q)*(1.-max(0.,r-.23)/.77);
  return augToLinear(mix(c,vec3(255.,255.,255.-4.*q),alpha));
}`;
