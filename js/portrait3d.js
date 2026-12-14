import * as THREE from './vendor/three.module.js';

// All four exposures remain on the original lossless atlas. Coordinates are
// measured on the photo, not quarter widths (the waist axes aren't equidistant).
const AXES = [224, 679, 1104, 1542]; // rear, looking left, front, looking right
const METRES = 1.72 / (874 - 13);
const QUARTER = Math.PI / 2;
const TURN_TIME = 0.205;

// Top-down scanline, then centre offset and half-width for each view. These
// registration landmarks only act DURING a turn. At rest every pixel is sampled
// exactly at its source UV. Aligning the silhouette avoids a double-head dissolve.
const SECTIONS = [
  [  0, -8, 30, -21, 22, -1, 28,   6, 22],
  [ 33, -8, 40, -28, 44, -2, 40,  12, 44],
  [ 66, -7, 52, -30, 58,  0, 50,  16, 59],
  [ 95, -4, 46, -30, 58,  0, 46,  16, 57],
  [115, -3, 31, -16, 46, -1, 29,   2, 46],
  [130,  8, 34,  -2, 50, -2, 41, -12, 48],
  [148,  6, 60,  16, 38,  0, 80, -29, 37],
  [170,  6, 92,  20, 46, -1,104, -33, 43],
  [210,  4,106,  16, 54, -2,118, -30, 50],
  [255,  4,119,  12, 62, -2,132, -24, 58],
  [279,  6,124,   8, 69, -4,130, -24, 60],
  [299,  9,101,   8, 72, -2,109, -22, 64],
  [320,  2,102,   6, 75, -4,110,  -6, 82],
  [346, -4,107,  -5, 87, -8,106,   4, 96],
  [371,-10,110, -16, 97,-12,101,   3, 97],
  [391, -2,100, -18, 94,-16, 96, -17, 79],
  [416, -1, 95,   2, 82, -8,104, -17, 81],
  [433, -4, 97,   4, 88,-10,100, -16, 84],
  [456,  6, 88,  -6, 72,-18, 94, -18, 76],
  [477,  5, 88, -14, 58,-17, 94,  -2, 54],
  [501, -2, 80, -14, 56,-10, 86,  -2, 53],
  [544, -2, 76, -16, 50, -6, 80,   0, 48],
  [676,  5, 73,  -2, 52, -8, 76, -14, 52],
  [786,  8, 68,  10, 46, -8, 70, -24, 46],
  [822, 10, 66,   1, 52, -8, 62, -22, 49],
  [850,  3, 70, -17, 70,-10, 66,  -2, 68],
  [887,  7, 53, -12, 62,-10, 68,  -2, 64],
];

function registeredCard() {
  const geometry = new THREE.PlaneGeometry(332 * METRES, 887 * METRES, 1, SECTIONS.length - 1);
  const {position, uv} = geometry.attributes;
  const centres = [], widths = [];
  SECTIONS.forEach(([row, ...sections], i) => {
    for (let edge = 0; edge < 2; edge++) {
      position.setY(i * 2 + edge, (874 - row) * METRES);
      uv.setY(i * 2 + edge, 1 - row / 887);
      centres.push(sections[0], sections[2], sections[4], sections[6]);
      widths.push(sections[1], sections[3], sections[5], sections[7]);
    }
  });
  geometry.setAttribute('centres', new THREE.Float32BufferAttribute(centres, 4));
  geometry.setAttribute('widths', new THREE.Float32BufferAttribute(widths, 4));
  return geometry;
}

const vertex = /* glsl */`
  attribute vec4 centres, widths;
  uniform vec4 sourceView, targetView;
  varying vec4 bounds;
  varying float vX, vY;
  void main() {
    bounds = vec4(dot(centres,sourceView), dot(centres,targetView),
                  dot(widths,sourceView), dot(widths,targetView));
    vX = (uv.x - .5) * 332.;
    vY = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;

const fragment = /* glsl */`
  uniform sampler2D photo;
  uniform vec2 axes;
  uniform float phase, dusk, air, sunAcross, backlight;
  varying vec4 bounds;
  varying float vX, vY;
  uniform float arc;

  vec4 exposureAt(vec2 x, float y) {
    vec2 u = (axes + clamp(x, vec2(-165.5), vec2(165.5))) / 1774.;
    vec4 target = texture2D(photo, vec2(u.y,y));
    if (phase >= 1.) return target;
    // A short registered optical dissolve. A stopped camera never leaves the
    // face halfway between photographs, even right on a sector boundary.
    vec4 source = texture2D(photo, vec2(u.x,y));
    // A short travelling blend through the shirt prevents two blue players
    // appearing at once when crossing a profile/front threshold.
    float torso = 1. - smoothstep(.07,.20,abs(vY-.59));
    float split = phase - arc*clamp(vX/100.,-1.,1.)*.25*torso;
    return mix(source,target,smoothstep(.38,.62,split));
  }
  void main() {
    vec2 vPhotoX = vec2(vX);
    if (phase < 1.) {
      // Interpolate the landmarks *before* dividing; doing the warp at the
      // triangle vertices alone bends the narrow neck into a zigzag.
      float cx = mix(bounds.x,bounds.y,phase);
      float rx = mix(bounds.z,bounds.w,phase);
      vPhotoX = bounds.xy + bounds.zw * ((vX-cx)/rx);
    }
    vec4 image = exposureAt(vPhotoX,vY);
    if (image.a < .032) discard; // ignore trace matte noise in the transparent gutter
    // The GPU filters *premultiplied* source values, including all mip levels.
    // Dividing before the transfer function prevents dark matte fringes.
    vec3 srgb = clamp(image.rgb / image.a, 0., 1.);
    vec3 col = mix(srgb/12.92, pow((srgb+.055)/1.055,vec3(2.4)), step(vec3(.04045),srgb));
    vec3 key = mix(vec3(1.09,1.105,1.09),vec3(1.02,.84,.72),dusk);
    col *= key;
    float canopy = 1. - smoothstep(.24,.61,vY);
    col *= mix(vec3(1.),vec3(.53,.66,.56),canopy);
    col += vec3(.0018,.0034,.0027) + vec3(.003,.009,.001)*canopy;
    // Only the interior edge facing the sun catches light. The direction of
    // that highlight reverses as the viewer orbits the subject.
    if (vY > .47) {
      float a1 = exposureAt(vPhotoX + 3.6 * sunAcross, vY + mix(2.7,1.2,dusk)/887.).a;
      float a2 = exposureAt(vPhotoX + 9.0 * sunAcross, vY + mix(7.5,3.2,dusk)/887.).a;
      float edge = max(0., image.a - .65*a1 - .35*a2);
      vec3 rim = mix(vec3(.30,.245,.13), vec3(.47,.218,.064),dusk);
      col += rim * edge * (.21 + .79*backlight) * smoothstep(.47,.86,vY);
    }
    vec3 humidity = mix(vec3(.76,.89,.85),vec3(.98,.66,.39),dusk);
    col = mix(col, humidity, air);
    gl_FragColor = vec4(col, smoothstep(.032,.97,image.a));
    #include <colorspace_fragment>
  }`;

function groundShadow(dusk) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6,6),
    new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false, toneMapped: false,
      uniforms: {dusk},
      vertexShader: `varying vec2 ground;
        void main(){
          ground = vec2(position.x,-position.y);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying vec2 ground;
        uniform float dusk;
        void main(){
          vec2 along = normalize(vec2(.54,.83));
          float x = dot(ground,vec2(along.y,-along.x));
          float z = dot(ground,along);
          float len = mix(1.25,2.55,dusk);
          float foot = exp(-dot(ground,ground)*15.);
          float penumbra = exp(-x*x*13.) * smoothstep(-.25,.11,z) * (1.-smoothstep(.34*len,len,z));
          float opacity = .39*foot + .26*penumbra;
          if(opacity < .003) discard;
          gl_FragColor = vec4(.009,.018,.013,opacity);
          #include <colorspace_fragment>
        }`
    })
  );
  shadow.name = 'Listener · soft ground contact';
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = .012;
  return shadow;
}

export function createPortrait(scene, imageSource = 'assets/headphones.png') {
  const uniforms = {
    photo: {value:null}, phase:{value:1}, dusk:{value:0}, air:{value:0}, arc:{value:0},
    sunAcross:{value:-.54}, backlight:{value:.83},
    sourceView:{value:new THREE.Vector4(0,1,0,0)},
    targetView:{value:new THREE.Vector4(0,1,0,0)},
    axes:{value:new THREE.Vector2(AXES[1],AXES[1])},
  };
  const mesh = new THREE.Mesh(registeredCard(), new THREE.ShaderMaterial({
    uniforms, vertexShader:vertex, fragmentShader:fragment,
    depthWrite:true, depthTest:true, transparent:true, toneMapped:false,
  }));
  mesh.name = 'Listener · headphones.png';
  const shadow = groundShadow(uniforms.dusk);
  mesh.visible = shadow.visible = false;
  scene.add(shadow,mesh);

  let disposed = false;
  const ready = new THREE.TextureLoader().loadAsync(imageSource).then(tex => {
    if (disposed) { tex.dispose(); return; }
    if (tex.image.width !== 1774 || tex.image.height !== 887) {
      tex.dispose();
      throw new Error('The original 1774 × 887 headphones.png atlas is required.');
    }
    tex.colorSpace = THREE.NoColorSpace;
    tex.premultiplyAlpha = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    uniforms.photo.value = tex;
    mesh.visible = shadow.visible = true;
  });

  let locked = null, from = 1, to = 1, turnStart = -Infinity;
  function select(a,b) {
    from = a; to = b;
    uniforms.sourceView.value.set(0,0,0,0).setComponent(from,1);
    uniforms.targetView.value.set(0,0,0,0).setComponent(to,1);
    uniforms.axes.value.set(AXES[from],AXES[to]);
    const playerX = [-108,-96,42,80];
    uniforms.arc.value = Math.sign(playerX[to] - playerX[from]);
  }
  function update(time,camera,blend = 0) {
    const {x,z} = camera.position;
    const angle = Math.atan2(x,z);
    mesh.rotation.y = angle;
    // atan2(sin,cos) crosses +/- pi without a spurious switch. An extra 4°
    // on either side of the 45° boundary absorbs handheld jitter.
    const delta = angle - locked;
    const change = Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
    if (locked === null || change > QUARTER*.5 + .07) {
      const sector = Math.round(angle / QUARTER);
      const next = (5-sector)%4;
      const snap = locked === null || change > QUARTER*1.49;
      const prior = uniforms.phase.value < .5 ? from : to;
      select(snap ? next : prior, next);
      turnStart = from === to ? -Infinity : time;
      locked = sector * QUARTER;
    }
    uniforms.phase.value = THREE.MathUtils.smoothstep(time-turnStart,0,TURN_TIME);
    uniforms.dusk.value = blend;
    uniforms.air.value = .002 + .19*THREE.MathUtils.smoothstep(Math.hypot(x,z),2,32);
    uniforms.sunAcross.value = -.54*Math.cos(angle)+.83*Math.sin(angle);
    uniforms.backlight.value = THREE.MathUtils.smoothstep(.54*Math.sin(angle)+.83*Math.cos(angle),-.55,.94);
  }
  function dispose() {
    disposed = true;
    scene.remove(mesh,shadow);
    uniforms.photo.value?.dispose();
    mesh.geometry.dispose(); mesh.material.dispose();
    shadow.geometry.dispose(); shadow.material.dispose();
  }
  return { update, ready, dispose, mesh, shadow };
}
