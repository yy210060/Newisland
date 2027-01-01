import {rememberPrimitives,watchProp} from './model-levels.js';
const models = new Map();
let loader;
function artUrl(name) {
  const version = typeof __ATLAS_ART_VERSIONS__ === 'undefined' ? null : __ATLAS_ART_VERSIONS__[name];
  return '/art/' + name + '.glb' + (version ? '?v=' + version : '');
}

function modelLoader() {
  return loader ??= Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js')
  ]).then(([{GLTFLoader},{MeshoptDecoder}]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
}

// Only the 3D route calls this. Let the network work on these shared assets
// while the CPU is preparing the island meshes. The loader uses the same URLs
// and credentials mode as these hints, so each file is transferred once.
export function primeMapArt(){
  if (typeof document==='undefined' || navigator.connection?.saveData) return;
  for(const name of ['cozy-wardrobe','atlas-coastal-platform','atlas-matra-val-256','atlas-ferris-wheel']){
    if(document.getElementById('preload-'+name))continue;
    const hint=document.createElement('link');
    hint.id='preload-'+name;
    hint.rel='preload';
    hint.as='fetch';
    hint.crossOrigin='anonymous';
    hint.fetchPriority='low';
    hint.href=artUrl(name);
    document.head.append(hint);
  }
  void modelLoader().catch(()=>{loader=null;});
}

// Load each authored asset once and share its immutable geometry and textures.
export function loadCloseModel(name) {
  if (!models.has(name)) {
    const url=artUrl(name);
    models.set(name, modelLoader().then(client=>client.loadAsync(url)).then(({ scene, animations, parser }) => {
      rememberPrimitives(name,scene,parser);
      scene.animations = animations;
      return scene;
    }).catch(() => null));
  }
  return models.get(name);
}

export function mountSceneModel(name, parent, fallback, invalidate, prepare) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  if (fallback) fallback.visible = false;
  return loadCloseModel(name).then(template => {
    if (!template) return null;
    const model = template.clone(true);
    model.name = name;
    if (prepare?.(model) === false) return null;
    parent.add(model);
    watchProp(name,model,invalidate);
    return model;
  }).catch(() => null).then(model => {
    if (fallback) fallback.visible = !model;
    invalidate?.();
    return model;
  });
}
