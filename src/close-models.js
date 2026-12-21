const models = new Map();

// Load each authored asset once and share its immutable geometry and textures.
export function loadCloseModel(name) {
  if (!models.has(name)) {
    const version = typeof __ATLAS_ART_VERSIONS__ === 'undefined' ? null : __ATLAS_ART_VERSIONS__[name];
    const url = '/art/' + name + '.glb' + (version ? '?v=' + version : '');
    models.set(name, Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js')
    ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) =>
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
    ).then(({ scene, animations }) => {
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
    return model;
  }).catch(() => null).then(model => {
    if (fallback) fallback.visible = !model;
    invalidate?.();
    return model;
  });
}
