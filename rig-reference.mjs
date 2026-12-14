// All cuts share one physical scene.  The close shot is a small dolly move,
// not a longer lens, screenshot, billboard or alternate character model.
const {min,max,sin,cos,hypot,atan2,PI}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
export function ease(x){
  const t=clamp(x,0,1);return t*t*(3-2*t);
}
export function opening(aspect,feet={x:0,y:0,z:0},yaw=0,height=1.775) {
  const scale=height/1.775, depth=3.84*scale;
  const offset=clamp(.688*aspect,.29,1.17)*scale;
  const ratio=max(aspect,1/aspect);
  const roll=min(.079*(.55+.45/1.17),.182/ratio);
  const crop=cos(roll)+sin(roll)*ratio+.004;
  const f=clamp(.562*aspect,.923,1.20);
  const x=feet.x+depth*sin(yaw)-offset*cos(yaw);
  const y=feet.y+2.54*scale;
  const z=feet.z+depth*cos(yaw)+offset*sin(yaw);
  return {x,y,z,yaw,pitch:0,roll,aspect,fov:360/PI*Math.atan(.5/f),
    shift:(-.197+(aspect<.86?.026:0))*crop,scale,
    profileYaw:yaw-PI/2-atan2(offset,depth)};
}
export function cameraMark(name,aspect,world){
  const feet=world.feet, home=opening(aspect,feet,0,1.72);
  if(name==='opening')return home;
  const shot={...home,roll:0,shift:0};
  if(name==='close'){
    const az=atan2(home.x-feet.x,home.z-feet.z);
    const radius=(aspect<.86?1.96:1.82)*home.scale;
    shot.x=feet.x+sin(az)*radius;shot.z=feet.z+cos(az)*radius;
    shot.y=feet.y+1.94*home.scale;
    shot.yaw=az+(aspect<.86?.028:.142);
    shot.roll=.42*home.roll;
    shot.shift=(-.26+(aspect<.86?.026:0))*(cos(shot.roll)+sin(shot.roll)*max(aspect,1/aspect)+.004);
    return shot;
  }
  if(name==='path'){
    // Look down the wheel marks.  W follows the bend for several paces.
    const x=-2,z=world.terrain.trackAt(x)-.055;
    return {...shot,x,y:1.67+world.terrain.walkHeightAt(x,z),z,yaw:1.472,pitch:-.173};
  }
  if(name==='stems')return {...shot,x:-2,y:.36,z:8.64,yaw:0,pitch:-.27};
  const faces={front:0,side:PI/2,back:PI};
  if(Object.hasOwn(faces,name)){
    const az=faces[name]+world.rigMesh.rotation.y;
    return {...shot,x:feet.x+2.23*sin(az),y:feet.y+1.36,z:feet.z+2.23*cos(az),
      yaw:az,pitch:atan2(-.42,2.23)};
  }
  return home;
}
export function between(a,b,t){
  const w=ease(t), s={...b};
  for(const k of ['x','y','z','roll','pitch','shift'])s[k]=lerp(a[k],b[k],w);
  const d=b.yaw-a.yaw;
  s.yaw=a.yaw+w*atan2(sin(d),cos(d));
  return s;
}
// Tie the descent to actual traversal, not the first key press. One short
// pace keeps the light above the listener; a held W completes the descent.
export function releaseWeight(distance,entryHeight){
  const progress=distance/clamp(1.18+1.87*(entryHeight-1.67),1.12,2.72);
  return 1-ease(progress);
}
export function lens(camera,rig,openWeight=1){
  camera.updateProjectionMatrix();
  const r=camera.rotation.z, d=rig.shift*openWeight;
  if(d===0)return;
  const p=camera.projectionMatrix;
  p.elements[8]+=2*d*sin(r)/camera.aspect;
  p.elements[9]+=2*d*cos(r);
  camera.projectionMatrixInverse.copy(p).invert();
}
export function fit(camera,mark){
  camera.position.set(mark.x,mark.y,mark.z);
  camera.rotation.set(mark.pitch,mark.yaw,mark.roll,'YXZ');
  camera.aspect=mark.aspect;camera.zoom=1;camera.fov=mark.fov;
  lens(camera,mark);camera.updateMatrixWorld(true);
}
