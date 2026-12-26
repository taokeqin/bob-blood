import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('stage');
const loaderEl = document.getElementById('loader');
const barEl = document.getElementById('bar');
const errorEl = document.getElementById('error');
const orbitBtn = document.getElementById('orbit');
const resetBtn = document.getElementById('reset');

const fail = (message) => {
  errorEl.hidden = false;
  errorEl.textContent = message;
  loaderEl.classList.add('done');
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (err) {
  fail('WebGL 2 is required to view this scene. ' + (err && err.message ? err.message : ''));
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060f);
scene.fog = new THREE.FogExp2(0x070914, 0.026);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.02, 120);
const HOME_POS = new THREE.Vector3(4.25, 3.22, 6.15);
const HOME_TARGET = new THREE.Vector3(0, 1.18, 0);
camera.position.copy(HOME_POS);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 3.4;
controls.maxDistance = 14;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.515;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.8;
controls.autoRotateSpeed = 0.7;
controls.update();

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.16;
room.dispose?.();
pmrem.dispose();

// Dark, slightly reflective plinth floor under the reactor.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 96),
  new THREE.MeshPhysicalMaterial({
    color: 0x05070e,
    roughness: 0.30,
    metalness: 0.55,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.28,
  }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.004;
floor.receiveShadow = true;
scene.add(floor);

// Sparse floating dust to give the dark stage depth.
{
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) / 0xffffffff);
  };
  const COUNT = 160;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const palette = [
    new THREE.Color(0x57e7ff),
    new THREE.Color(0xff3d9e),
    new THREE.Color(0xffc36b),
    new THREE.Color(0x9db7ff),
  ];
  for (let i = 0; i < COUNT; i++) {
    const r = 2.4 + rnd() * 5.2;
    const a = rnd() * Math.PI * 2;
    const y = 0.25 + rnd() * 4.2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * r;
    const c = palette[Math.floor(rnd() * palette.length)];
    const k = 0.45 + rnd() * 0.55;
    colors[i * 3] = c.r * k;
    colors[i * 3 + 1] = c.g * k;
    colors[i * 3 + 2] = c.b * k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dust = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.035,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  scene.add(dust);
}

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26,
  0.55,
  0.85,
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let mixer = null;
let model = null;
const clock = new THREE.Clock();

const loader = new GLTFLoader();

function onProgress(evt) {
  if (evt.total) {
    const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
    barEl.style.width = pct + '%';
  }
}

function onError(err) {
  console.error(err);
  fail('Could not load armillary_loop.glb.');
}

function setupModel(gltf) {
  model = gltf.scene;
  scene.add(model);

  let strongest = null;
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.envMapIntensity = 0.65;
        if (typeof mat.emissiveIntensity === 'number' && mat.emissiveIntensity > 5) {
          mat.emissiveIntensity *= 0.55;
        }
        if (mat.transmission > 0) {
          mat.thickness = Math.max(mat.thickness || 0, 0.35);
          mat.ior = mat.ior || 1.45;
        }
      }
    }
    if (obj.isLight) {
      if (obj.isSpotLight && (!strongest || obj.intensity > strongest.intensity)) strongest = obj;
      obj.frustumCulled = false;
    }
  });

  if (strongest) {
    strongest.castShadow = true;
    strongest.shadow.mapSize.set(1024, 1024);
    strongest.shadow.bias = -0.0004;
    strongest.shadow.normalBias = 0.02;
    strongest.shadow.camera.near = 0.3;
    strongest.shadow.camera.far = 16;
    strongest.shadow.camera.updateProjectionMatrix();
  }

  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    const clip = gltf.animations[0];
    const action = mixer.clipAction(clip);
    action.play();
  }

  barEl.style.width = '100%';
  window.setTimeout(() => loaderEl.classList.add('done'), 240);
}

const embedded = document.getElementById('glb-data');
if (embedded && embedded.textContent.trim()) {
  const raw = embedded.textContent.trim();
  const bin = atob(raw);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  barEl.style.width = '100%';
  loader.parse(bytes.buffer, '', setupModel, onError);
} else {
  loader.load(
    './demos/armillary_reactor/armillary_loop.glb',
    setupModel,
    onProgress,
    (err) => {
      console.error(err);
      fail('Could not load armillary_loop.glb. Serve this folder with a local HTTP server (file:// blocks GLB loading).');
    },
  );
}

orbitBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  orbitBtn.setAttribute('aria-pressed', String(controls.autoRotate));
});

resetBtn.addEventListener('click', () => {
  camera.position.copy(HOME_POS);
  controls.target.copy(HOME_TARGET);
  controls.autoRotate = false;
  orbitBtn.setAttribute('aria-pressed', 'false');
  controls.update();
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
});

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mixer) mixer.update(dt);
  controls.update();
  composer.render();
}

animate();
