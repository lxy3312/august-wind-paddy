import * as T from './vendor/three.module.js';
import {opening,lens,cameraMark,between,releaseWeight,fit} from './rig-reference.mjs';
import {setupAtmosphere,lightVector} from './atmosphere.mjs';
import {buildGround} from './assets/ground.mjs';
import {buildRice} from './assets/rice.mjs';
import {buildBoy} from './assets/boy.mjs';
import {shadeListener} from './assets/contact.mjs';
import {buildWardrobe} from './assets/wardrobe.mjs';
import {buildHorizon} from './assets/horizon.mjs';
import {buildFieldObjects} from './assets/fieldobjects.mjs';
export {opening,lens,T,cameraMark,between,releaseWeight,fit};
export const PERSON = Object.freeze({x:1.17,y:0,z:1.42});
export function assemble({mobile=false}={}){
 const scene=new T.Scene();
 const world=new T.Group();world.name='Gunma summer geometry';scene.add(world);
 const atmosphere=setupAtmosphere(T,scene);
 const terrain=buildGround(T,world);
 const feet = new T.Vector3(PERSON.x,terrain.heightAt(PERSON.x,PERSON.z),PERSON.z);
 const rigMesh=new T.Group();rigMesh.name='Listener, meters';rigMesh.position.copy(feet);
 const body=buildBoy(T);const wardrobe=buildWardrobe(T);
 rigMesh.add(body,wardrobe);
 shadeListener(rigMesh);
 // Fix the body in the field. Resizing the camera does not spin the listener.
 const restingYaw=opening(1.58,feet,0,1.72).profileYaw;
 rigMesh.rotation.y=restingYaw;
 world.add(rigMesh);
 const rice=buildRice(T,world,{placements:terrain.placements,plots:terrain.plots,listener:feet,mobile,lightDirection:lightVector});
 const horizon=buildHorizon(T,world);
 const objects=buildFieldObjects(T,world,terrain);
 return {
  scene, terrain, feet, rigMesh, rice, body, wardrobe, horizon, objects,
  update(t,camera,mode){
    atmosphere.update(t,camera);
    rice?.update?.(t,camera);
    terrain?.update?.(t,camera);
    horizon?.update?.(t,camera);
    objects?.update?.(t,camera);
    body.userData?.update?.(t,camera);
    wardrobe.userData?.update?.(t,camera);
    // A small transfer of weight rather than a whole-body turn on a spindle.
    // The pose is identical at all entry points and in QA.
    rigMesh.rotation.y=restingYaw+.0038*Math.sin(.79*t+.28);
    rigMesh.rotation.z=.0025*Math.sin(1.19*t)+.0011*Math.sin(2.3*t+.91);
  }
 };
}
