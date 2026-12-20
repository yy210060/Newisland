import { ACESFilmicToneMapping, Box3, DirectionalLight, Group, HemisphereLight,
  OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { animals, residents } from '../src/citizens.js';
import { loadCloseModel } from '../src/close-models.js';
import { makeCozyPeople } from '../src/cozy-people.js';
import { makeCozyPets } from '../src/cozy-pets.js';
import { residentAppearance } from '../src/resident-appearance.js';

async function character(item) {
  const group = new Group(), origin = new Vector3();
  const appearance = residentAppearance(item);
  const human = item.kind === 'resident';
  const rig = human ? makeCozyPeople(group, [item], [appearance]) : makeCozyPets(group, [item]);
  const positions = new Map([[item.id, origin]]);
  const gait = { angle: 0, phase: .7, motion: .66, chairDistance: 0 };
  await rig.ready;
  for (let i = 0; i < 60; i++) {
    rig.show(origin, true, positions);
    const ready = human ? rig.pose(0, origin, gait, 1, appearance.shirt, item.usesWheelchair ? 'chair' : 'walk')
      : rig.pose(item, origin, gait, 1, .5);
    if (ready) {
      if (human) rig.setVisible(0, true);
      return group;
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Rig failed to load: ' + item.id);
}

window.renderModels = async () => {
  document.body.innerHTML = `<style>
    body{margin:0;padding:42px 48px;background:#faf8f0;color:#163e40;font:18px "Noto Sans CJK TC", sans-serif}
    header{display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #23595a;padding-bottom:18px}
    h1{margin:0;font:700 34px "Noto Serif CJK TC",serif}small{color:#516e70;font-size:16px}
    main{display:grid;grid-template-columns:1fr 1fr;gap:20px 32px}h2{margin:18px 0 10px;font-size:22px}
    section{display:grid;grid-template-columns:1fr 1fr}h2{grid-column:1/-1}
    span{position:relative;background:radial-gradient(ellipse at 50% 87%,#b7c8ba,#e4ede6 54%)}
    span:last-child{background:radial-gradient(ellipse at 50% 87%,#274355,#102838 54%);color:white}
    img{display:block;width:100%}b{position:absolute;top:12px;left:14px;font:500 15px "Noto Sans CJK TC"}
    footer{margin-top:30px;border-top:1px solid #9bada9;padding-top:15px}
  </style><header><h1>東吳人權島　模型日夜對照</h1><small>美術調整前　／　角色與交通工具</small></header><main></main>
    <footer>各模型獨立取景，使用地圖日夜主光與環境光。未加入街燈、車燈、環境反射及場景陰影。</footer>`;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(616, 520, false);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new Scene();
  const key = new DirectionalLight('#ffdeb2');
  key.position.set(-76, 83, 55);
  const sky = new HemisphereLight('#fff4d7', '#749e9c');
  scene.add(key, sky);
  for (const [label, source] of [
    ['居民　小滿', residents[0]], ['居民　夏木', residents[6]],
    ['貓咪　海鹽', animals[0]], ['狗狗　橘子', animals[1]],
    ['沖繩　AE86', 'atlas-trueno'], ['潮港公車', 'atlas-nagoya-bus'],
    ['海岸線列車　VAL 256', 'atlas-matra-val-256'], ['貨輪', 'atlas-cargo-ship']
  ]) {
    const vehicle = typeof source === 'string';
    const model = vehicle ? await loadCloseModel(source) : await character(source);
    if (!model) throw new Error('Missing model: ' + label);
    scene.add(model);
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model, true);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const half = Math.max(size.y * .62, size.x * .53, size.z * .53);
    const camera = new OrthographicCamera(-half * 616 / 520, half * 616 / 520, half, -half, .001, half * 20);
    camera.position.copy(center).addScaledVector(new Vector3(vehicle ? -1.8 : -.58, vehicle ? .78 : .32, 1), half * 5);
    camera.lookAt(center);
    const section = document.createElement('section');
    section.innerHTML = `<h2>${label}</h2>`;
    for (const night of [false, true]) {
      key.intensity = night ? .8 : 2.85;
      sky.intensity = night ? 1.27 : 1.55;
      sky.color.set(night ? '#c3d4ff' : '#fff4d7');
      renderer.render(scene, camera);
      if (!renderer.info.render.triangles) throw new Error("Empty render: " + label);
      const pane = document.createElement('span');
      pane.innerHTML = `<b>${night ? '夜' : '日'}</b><img alt="" src="${renderer.domElement.toDataURL()}">`;
      section.append(pane);
    }
    document.querySelector('main').append(section);
    scene.remove(model);
  }
  await Promise.all([...document.images].map(img => img.decode()));
  await document.fonts.ready;
  renderer.dispose();
};
