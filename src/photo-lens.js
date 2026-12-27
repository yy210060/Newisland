import * as THREE from 'three';

// The atlas uses an orthographic camera. A linear depth comparison keeps the
// focal plane on the orbit target regardless of zoom, without a second city pass.
export function photoLens(renderer) {
  const size = new THREE.Vector2();
  const depthTexture = new THREE.DepthTexture(1,1);
  const target = new THREE.WebGLRenderTarget(1,1,{
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture
  });
  const uniforms = {
    beauty:{value:target.texture}, depthMap:{value:depthTexture},
    distanceRange:{value:new THREE.Vector2()}, focus:{value:0},
    amount:{value:0}, pixel:{value:new THREE.Vector2()}
  };
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false,
    vertexShader:`varying vec2 sampleUv;
      void main(){ sampleUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 sampleUv;
      uniform sampler2D beauty, depthMap;
      uniform vec2 distanceRange, pixel;
      uniform float focus, amount;
      float deltaAt(vec2 uv) {
        return mix(distanceRange.x, distanceRange.y, texture2D(depthMap,uv).r) - focus;
      }
      void main(){
        float delta = deltaAt(sampleUv);
        float radius = amount * smoothstep(1.0,15.,abs(delta));
        vec4 color=texture2D(beauty,sampleUv);
        float weight=1.;
        if(radius>.15) {
          vec2 offset=vec2(.0,1.);
          for(int i=0;i<16;i++) {
            offset=mat2(-.737369,.67549,-.67549,-.737369)*offset;
            vec2 pos=sampleUv+offset*pixel*radius*sqrt((float(i)+.5)/16.);
            float v=deltaAt(pos);
            float w = smoothstep(.1, .92,abs(v))*(1.-smoothstep(1.,4.,delta-v));
            color+=texture2D(beauty,pos)*w;
            weight+=w;
          }
        }
        gl_FragColor=color/weight;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  pass.frustumCulled=false;
  const screenCamera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  return {
    render(scene,camera,point,strength) {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);
      uniforms.distanceRange.value.set(camera.near,camera.far);
      uniforms.pixel.value.set(1/size.x,1/size.y);
      uniforms.focus.value=camera.position.distanceTo(point);
      uniforms.amount.value=strength*renderer.getPixelRatio();
      renderer.setRenderTarget(target);
      try { renderer.render(scene,camera); }
      finally { renderer.setRenderTarget(null); }
      renderer.render(pass,screenCamera);
    },
    dispose(){target.dispose();pass.material.dispose();pass.geometry.dispose();}
  };
}
