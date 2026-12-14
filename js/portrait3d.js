import * as THREE from './vendor/three.module.js';

// All four exposures remain on the original lossless atlas. Coordinates are
// measured on the photo, not quarter widths (the waist axes aren't equidistant).
const AXES = [224, 679, 1104, 1542]; // rear, looking left, front, looking right
const METRES = 1.68 / (874 - 13);
const QUARTER = Math.PI / 2;
const TURN_TIME = 0.185;
const COLUMN_COUNT = 48;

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

function registeredRelief() {
  // Subdivide in both directions so that the atlas changes canvas-registration
  // into actual WebGL depth. Dense in the head/torso areas, sparse near the feet.
  const rows = [];
  for (let i = 0; i < SECTIONS.length - 1; i++) {
    const [row, ...section] = SECTIONS[i];
    const [end, ...next] = SECTIONS[i + 1];
    const steps = Math.max(1, Math.ceil((end - row) / (row < 500 ? 10 : 23)));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      rows.push([THREE.MathUtils.lerp(row, end, t),
        ...section.map((n,k) => THREE.MathUtils.lerp(n, next[k], t))]);
    }
  }
  rows.push(SECTIONS.at(-1));
  const geometry = new THREE.PlaneGeometry(332 * METRES, 887 * METRES, COLUMN_COUNT, rows.length - 1);
  const {position, uv} = geometry.attributes;
  const centres = [], widths = [];
  rows.forEach(([row, ...sections], i) => {
    for (let edge = 0; edge <= COLUMN_COUNT; edge++) {
      const j = i * (COLUMN_COUNT + 1) + edge;
      position.setY(j, (874 - row) * METRES);
      uv.setY(j, 1 - row / 887);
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
  uniform float phase;
  uniform vec2 deviceX, cupX;
  uniform vec4 sourceView, targetView;
  varying vec4 bounds;
  varying float vX, vY;
  varying vec3 vWorld;
  float band(float y, vec4 k) {
    return smoothstep(k.x,k.y,y)*(1.-smoothstep(k.z,k.w,y));
  }
  float gaussian(vec2 p) { return exp(-dot(p,p)); }
  void main() {
    bounds = vec4(dot(centres,sourceView), dot(centres,targetView),
                  dot(widths,sourceView), dot(widths,targetView));
    vX = (uv.x - .5) * 332.;
    vY = uv.y;
    float row = (1.-vY)*887.;
    float cx = mix(bounds.x,bounds.y,phase);
    float rx = mix(bounds.z,bounds.w,phase);
    float q = (vX-cx)/rx;
    float lens = pow(clamp(1.-q*q,0.,1.),.76);
    float side = mix(dot(sourceView,vec4(.85,1.,.85,1.)),
                     dot(targetView,vec4(.85,1.,.85,1.)),phase);
    // A registered photographic shell. These gentle volumes change overlap and
    // lighting; the photograph (including hair/fabric) remains the only color.
    float head = band(row,vec4(4.,27.,97.,138.));
    float neck = band(row,vec4(96.,116.,141.,164.));
    float shoulders = band(row,vec4(125.,171.,239.,320.));
    float shirt = band(row,vec4(140.,189.,422.,493.));
    float thighs = band(row,vec4(428.,518.,657.,838.));
    float shins = band(row,vec4(610.,758.,836.,892.));
    float body = max(shirt,.6*neck);
    float legs = band(row,vec4(461.,522.,850.,892.));
    float crease = exp(-q*q*38.) * (1.-smoothstep(.89,.99,side));
    float z = head*(.133*lens-.059) + neck*(.041*lens-.021);
    z += .025 * shoulders * (lens - .38);
    z += body*(.138*side*lens-.049);
    z += (thighs*.08 + shins*.040) * (lens-.36) - crease*legs*.049;
    float cup = mix(cupX.x,cupX.y,phase);
    float cd = mix(deviceX.x,deviceX.y,phase);
    float cupLift = gaussian(vec2((vX-cup)/17.,(row-85.)/21.))*.034;
    float playerLift = gaussian(vec2((vX-cd)/29.,(row-359.)/23.))
      * mix(dot(sourceView,vec4(.018,.095,.112,.095)),
            dot(targetView,vec4(.018,.095,.112,.095)),phase);
    z += (cupLift + playerLift)*smoothstep(-.026,.016,lens);
    // No displacement at the ground contact. Avoid stretching faint matte
    // specks well beyond the body during a turn.
    z *= (1.-smoothstep(849.,874.,row)) * (1.-smoothstep(1.03,1.32,abs(q)));
    vec4 relief = vec4(position.xy,z,1.);
    vWorld = (modelMatrix * relief).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * relief;
  }`;

const fragment = /* glsl */`
  uniform sampler2D photo;
  uniform vec2 axes;
  uniform float phase, dusk, air, sunAcross, backlight, windTime;
  uniform vec3 lightDirection;
  uniform vec2 deviceX;
  varying vec4 bounds;
  varying float vX, vY;
  varying vec3 vWorld;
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
    float head = smoothstep(.82,.9,vY);
    float split = phase - arc*clamp(vX/106.,-1.,1.) * (.075 + .105*torso - .04*head);
    vec3 delta = abs(source.rgb-target.rgb);
    float sameSurface = 1. - smoothstep(.08,.31,max(delta.r,max(delta.g,delta.b)));
    float taper = (.055 + .09*sameSurface) * (1.-.45*head);
    float f = smoothstep(.5-taper,.5+taper,split);
    // The single blue player is a useful depth cue. At the midpoint use the
    // photo selected by the turn, not two equally exposed blue ovals.
    if (abs(vY-.584) < .078) {
      vec2 px = (x-deviceX)/47.;
      float py = (vY-.584)/.078;
      float footprint = min(px.x*px.x,px.y*px.y)+py*py;
      float overlap = 1.-smoothstep(.65,1.,footprint);
      f = mix(f,step(.5,phase),overlap);
    }
    return mix(source,target,f);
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
    vec3 n = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    if (image.a < .032) discard; // ignore trace matte noise in the transparent gutter
    // The GPU filters *premultiplied* source values, including all mip levels.
    // Dividing before the transfer function prevents dark matte fringes.
    vec3 srgb = clamp(image.rgb / image.a, 0., 1.);
    vec3 col = mix(srgb/12.92, pow((srgb+.055)/1.055,vec3(2.4)), step(vec3(.04045),srgb));
    vec3 toEye = normalize(cameraPosition - vWorld);
    if(dot(n,toEye)<0.) n = -n;
    vec3 sky = mix(vec3(.125,.166,.211),vec3(.102,.116,.159),dusk);
    vec3 sun = mix(vec3(.57,.515,.395),vec3(.57,.338,.194),dusk);
    vec3 field = mix(vec3(.054,.144,.055),vec3(.083,.103,.036),dusk);
    float incidence = max(0.,dot(n,lightDirection));
    float overhead = .5+.5*n.y;
    float low = 1.-smoothstep(.35,1.41,vWorld.y);
    // Keep the source's strong photographic light and color. Environmental
    // light is a low-strength correction: warm key, cool sky, bouncing green.
    vec3 balance = mix(vec3(.88,.896,.91),vec3(.81,.71,.65),dusk)
      + sky*overhead*.77 + sun*incidence*.39 + low*field*(1.-overhead)*.52;
    col *= balance;
    float flicker = .55*sin(vWorld.x*49.+vWorld.z*35.+windTime*.83)
                  + .45*sin(vWorld.x*31.-vWorld.z*23.-windTime*1.24);
    float canopy = 1.-smoothstep(.23,.80,vWorld.y);
    float edgeOfCanopy = smoothstep(.27,.46,vWorld.y)*(1.-smoothstep(.71,.91,vWorld.y));
    col *= mix(vec3(1.),vec3(.53,.64,.55),canopy);
    col *= 1. - edgeOfCanopy * .10 * smoothstep(.15,.8,flicker);
    col += field*(.014+.024*low) + sky*.010;
    // Only the interior edge facing the sun catches light. The direction of
    // that highlight reverses as the viewer orbits the subject.
    if (vY > .47) {
      float a1 = exposureAt(vPhotoX + 3.6 * sunAcross, vY + mix(2.7,1.2,dusk)/887.).a;
      float a2 = exposureAt(vPhotoX + 9.0 * sunAcross, vY + mix(7.5,3.2,dusk)/887.).a;
      float edge = max(0., image.a - .65*a1 - .35*a2);
      vec3 rim = mix(vec3(.30,.245,.13), vec3(.47,.218,.064),dusk);
      col += rim * edge * (.14 + .62*backlight) * smoothstep(.47,.86,vY);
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
    photo:{value:null}, phase:{value:1}, dusk:{value:0}, air:{value:0}, arc:{value:0},
    windTime:{value:0}, lightDirection:{value:new THREE.Vector3(-.54,.46,-.83).normalize()},
    sunAcross:{value:-.54}, backlight:{value:.83},
    deviceX:{value:new THREE.Vector2(-94,-94)}, cupX:{value:new THREE.Vector2(-10,-10)},
    sourceView:{value:new THREE.Vector4(0,1,0,0)},
    targetView:{value:new THREE.Vector4(0,1,0,0)},
    axes:{value:new THREE.Vector2(AXES[1],AXES[1])},
  };
  const mesh = new THREE.Mesh(registeredRelief(), new THREE.ShaderMaterial({
    uniforms, vertexShader:vertex, fragmentShader:fragment,
    depthWrite:true, depthTest:true, transparent:true, toneMapped:false,
  }));
  mesh.name = 'Listener · four-view photographic relief';
  mesh.frustumCulled = false;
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

  let locked = null, previousAxis = 0, from = 1, to = 1, turnStart = -Infinity;
  function select(a,b) {
    from = a; to = b;
    uniforms.sourceView.value.set(0,0,0,0).setComponent(from,1);
    uniforms.targetView.value.set(0,0,0,0).setComponent(to,1);
    uniforms.axes.value.set(AXES[from],AXES[to]);
    const playerX = [-108,-94,41,81], cupX = [-45,-10,39,5];
    uniforms.deviceX.value.set(playerX[from],playerX[to]);
    uniforms.cupX.value.set(cupX[from],cupX[to]);
    uniforms.arc.value = Math.sign(Math.sin((from-to)*QUARTER));
  }
  function update(time,camera,blend = 0) {
    const {x,z} = camera.position;
    const angle = Math.atan2(x,z);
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
      previousAxis = !snap && locked !== null ? locked : sector * QUARTER;
      locked = sector * QUARTER;
    }
    uniforms.phase.value = THREE.MathUtils.smoothstep(time-turnStart,0,TURN_TIME);
    // Stay close to the capture azimuth without freezing the plane on it:
    // yaw offsets produce actual shoulder/hand parallax for nearby viewers.
    const axis = previousAxis + Math.atan2(Math.sin(locked-previousAxis),Math.cos(locked-previousAxis))*uniforms.phase.value;
    const yaw = angle - .24*Math.sin(angle-axis);
    mesh.rotation.y = yaw;
    uniforms.dusk.value = blend;
    uniforms.windTime.value = time;
    uniforms.lightDirection.value.set(-.54,THREE.MathUtils.lerp(.46,.116,blend),-.83).normalize();
    uniforms.air.value = .002 + .15*THREE.MathUtils.smoothstep(Math.hypot(x,z),2,34);
    uniforms.sunAcross.value = -.54*Math.cos(yaw)+.83*Math.sin(yaw);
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
