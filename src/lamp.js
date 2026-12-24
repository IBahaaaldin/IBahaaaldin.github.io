// A desk lamp in 3D. Built into vendor/lamp.js with: npm i --no-save three@0.170 esbuild && npx esbuild src/lamp.js --bundle --minify --format=esm --outfile=vendor/lamp.js
import { ACESFilmicToneMapping, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, SphereGeometry, SpotLight, TubeGeometry, Vector2, Vector3, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const FINISHES = [['#c8492c', '#e3a68e'], ['#e4d3b2', '#cdbd9f'], ['#56653a', '#b4bd98'], ['#1c1c20', '#b9b9bb']];

export function lamp(canvas, onframe) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new PerspectiveCamera(26, 1, 0.1, 60);

  // The room: a floor that curves up into the wall, so there is no hard edge.
  const wall = new MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.25 });
  const room = new PlaneGeometry(40, 36, 1, 160);
  const p = room.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) + 18, near = 18, bend = 3, flat = 21, arc = bend * Math.PI / 2;
    let z, y;
    if (v < flat) { z = near - v; y = 0; } else if (v < flat + arc) { const a = (v - flat) / bend; z = near - flat - Math.sin(a) * bend; y = bend - Math.cos(a) * bend; } else { z = near - flat - bend; y = bend + v - flat - arc; }
    p.setXYZ(i, p.getX(i), y, z);
  }
  room.computeVertexNormals();
  const back = new Mesh(room, wall);
  back.receiveShadow = true;
  scene.add(back);

  const paint = new MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25, side: DoubleSide });
  const brass = new MeshStandardMaterial({ color: '#c89b56', metalness: 1, roughness: 0.24 });
  const inside = new MeshStandardMaterial({ color: '#fff6e6', roughness: 0.6, side: DoubleSide, emissive: '#ffb765', emissiveIntensity: 0 });
  const glass = new MeshStandardMaterial({ color: '#fffaf0', roughness: 0.35, emissive: '#ffd9a0', emissiveIntensity: 0 });
  const cloth = new MeshStandardMaterial({ color: '#2b2622', roughness: 0.9 });
  const body = new Group();
  const add = (g, m, to = body) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const lathe = (pts) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 96);

  // Base
  const rim = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; rim.push([0.62 + Math.sin(a) * 0.07, 0.17 - (1 - Math.cos(a)) * 0.07]); }
  add(lathe([[0, 0.17], [0.3, 0.17], ...rim, [0.69, 0.02], [0.66, 0], [0, 0]]), paint).position.x = -0.35;
  const dial = add(new CylinderGeometry(0.085, 0.085, 0.07, 48), brass);
  dial.position.set(-0.05, 0.2, 0.3);

  // Neck: rises from the base and leans over
  const neck = new CatmullRomCurve3([[-0.55, 0.12, 0], [-0.56, 0.9, 0], [-0.52, 1.75, 0], [-0.3, 2.35, 0], [0.12, 2.6, 0], [0.5, 2.47, 0], [0.68, 2.22, 0]].map((a) => new Vector3(...a)));
  add(new TubeGeometry(neck, 120, 0.042, 24), brass);
  add(lathe([[0, 0.1], [0.075, 0.1], [0.09, 0.08], [0.09, 0], [0, 0]]), brass).position.set(-0.55, 0.16, 0);

  // Head
  const head = new Group();
  head.position.set(0.7, 2.2, 0);
  head.rotation.z = 0.3;
  body.add(head);
  const dome = (r, h) => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI / 2; return [Math.max(0.0001, Math.sin(a) ** 0.92 * r), Math.cos(a) * h]; });
  const shade = add(lathe([...dome(0.78, 0.66), [0.79, -0.03], [0.765, -0.03]]), paint, head);
  shade.position.y = -0.62;
  shade.receiveShadow = false;
  const lining = new Mesh(lathe(dome(0.755, 0.62)), inside);
  lining.position.y = -0.63;
  head.add(lining);
  add(lathe([[0, 0.14], [0.05, 0.14], [0.085, 0.09], [0.1, 0], [0, 0]]), brass, head);
  const bulb = new Mesh(new SphereGeometry(0.2, 48, 32), glass);
  bulb.position.y = -0.5;
  head.add(bulb);
  const glow = new PointLight('#ffb35c', 0, 14, 1.7);
  glow.position.y = -0.62;
  head.add(glow);
  const beam = new SpotLight('#ffbf73', 0, 14, 1.02, 0.75, 1.6);
  beam.position.y = -0.42;
  beam.castShadow = true;
  beam.shadow.mapSize.set(1024, 1024);
  beam.shadow.radius = 6;
  beam.shadow.bias = -0.002;
  beam.target.position.set(0, -4, 0);
  head.add(beam, beam.target);

  // Cable: stays still while the lamp turns
  const cable = new Group();
  add(new TubeGeometry(new CatmullRomCurve3([[0, 0.06, -0.3], [0.55, 0.04, -0.75], [1.3, 0.025, -1.05], [2.3, 0.025, -0.8], [4, 0.025, -1.3], [9, 0.025, -1]].map((a) => new Vector3(...a))), 140, 0.022, 12), cloth, cable);
  cable.position.x = -0.35;
  scene.add(cable);
  scene.add(body);

  const sun = new DirectionalLight('#fff1dc', 2.6);
  sun.position.set(-3.6, 6.4, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3, far: 20 });
  const sky = new HemisphereLight('#ffffff', '#d8c3a8', 0.9);
  scene.add(sun, sky);

  const now = { turn: -2.2, on: 0, paint: new Color(FINISHES[0][0]), wall: new Color(FINISHES[0][1]) };
  const goal = { turn: -0.5, on: 0, paint: now.paint.clone(), wall: now.wall.clone() };
  const night = new Color('#3a2c26');
  let running = false, still = false;

  function draw() {
    body.rotation.y = now.turn;
    body.position.set(0.35 * Math.cos(now.turn) - 0.35, 0, -0.35 * Math.sin(now.turn));
    paint.color.copy(now.paint);
    wall.color.copy(now.wall).lerp(night, now.on * 0.55);
    const day = 1 - now.on;
    sun.intensity = 0.05 + day * 2.55;
    sky.intensity = 0.05 + day * 0.85;
    scene.environmentIntensity = 0.06 + day * 0.6;
    glow.intensity = now.on * 5;
    beam.intensity = now.on * 90;
    inside.emissiveIntensity = now.on * 1.1;
    glass.emissiveIntensity = now.on * 5;
    renderer.toneMappingExposure = 0.92 + now.on * 0.1;
    renderer.render(scene, camera);
    onframe?.(now.on);
  }
  function frame() {
    const k = still ? 1 : 0.11;
    now.turn += (goal.turn - now.turn) * k;
    now.on += (goal.on - now.on) * k;
    now.paint.lerp(goal.paint, k);
    now.wall.lerp(goal.wall, k);
    draw();
    const left = Math.abs(goal.turn - now.turn) + Math.abs(goal.on - now.on) + Math.abs(goal.paint.r - now.paint.r) + Math.abs(goal.paint.g - now.paint.g) + Math.abs(goal.wall.b - now.wall.b);
    if (left > 0.002) requestAnimationFrame(frame); else running = false;
  }
  const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  return {
    // Places the lamp beside the text on a wide page and above it on a narrow one.
    size(w, h, flip) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      const narrow = w / h < 1.05;
      cable.scale.x = flip ? -1 : 1;
      camera.aspect = w / h;
      camera.position.set(0, 2.1, narrow ? 14 : 8.6);
      camera.lookAt(0, narrow ? -0.45 : 1.42, 0);
      const shift = narrow ? 0 : (flip ? 1 : -1) * w * 0.2;
      camera.setViewOffset(w, h, shift, 0, w, h);
      camera.updateProjectionMatrix();
      draw();
    },
    turn(by) { goal.turn += by; run(); },
    light(on) { goal.on = on ? 1 : 0; run(); },
    finish(i) { goal.paint.set(FINISHES[i][0]); goal.wall.set(FINISHES[i][1]); run(); },
    still(v) { still = v; },
  };
}
