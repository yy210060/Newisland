import * as THREE from 'three';

// Both cameras share a single city pass. Keep depth in camera-space units:
// perspective depth buffers are nonlinear, and an off-axis orbit point must
// focus the plane through it, not a sphere centered on the camera.
export function photoLens(renderer) {
  const size = new THREE.Vector2(), viewPoint = new THREE.Vector3();
  const depthTexture = new THREE.DepthTexture(1,1);
  const target = new THREE.WebGLRenderTarget(1,1,{
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture
  });
  const uniforms = {
    beauty:{value:target.texture}, depthMap:{value:depthTexture},
    distanceRange:{value:new THREE.Vector2()}, focus:{value:0}, focusY:{value:.5},
    perspective:{value:false}, tilt:{value:false}, amount:{value:0}, pixel:{value:new THREE.Vector2()}
  };
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false,
    vertexShader:`varying vec2 sampleUv;
      void main(){ sampleUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 sampleUv;
      uniform sampler2D beauty, depthMap;
      uniform vec2 distanceRange, pixel;
      uniform float focus, focusY, amount;
      uniform bool perspective, tilt;
      float deltaAt(vec2 uv) {
        float z = texture2D(depthMap,uv).r;
        float d = perspective ? distanceRange.x * distanceRange.y / mix(distanceRange.y,distanceRange.x,z)
                              : mix(distanceRange.x,distanceRange.y,z);
        return d - focus;
      }
      vec3 sampleLight(vec2 uv) {
        vec3 c = texture2D(beauty,uv).rgb;
        // Retain the hue of bright signs but roll off isolated hot pixels
        // before the aperture spreads them onto a dark roof or the sea.
        float excess=max(0.,max(max(c.r,c.g),c.b)-1.75);
        return c / (1. + .22*excess);
      }
      void main(){
        float delta = deltaAt(sampleUv);
        float miss = abs(delta);
        if(perspective) miss *= clamp(focus / max(.1,focus+delta),.62,2.3);
        float blur = smoothstep(.85,15.,miss);
        if(tilt) blur = max(.52*blur, smoothstep(.065,.38,abs(sampleUv.y-focusY)));
        float radius = amount * blur;
        vec3 color=sampleLight(sampleUv);
        if(radius>.32) {
          vec2 offset=vec2(.0,1.);
          float weight=1.;
          for(int i=0;i<16;i++) {
            offset=mat2(-.737369,.67549,-.67549,-.737369)*offset;
            vec2 pos=sampleUv+offset*pixel*radius*sqrt((float(i)+.5)/16.);
            float v=deltaAt(pos);
            // Reject foreground occluders and keep the focused band clean.
            float w = (tilt ? 1. : smoothstep(.1,.92,abs(v))) * (1.-smoothstep(1.,4.,delta-v));
            color+=sampleLight(pos)*w;
            weight+=w;
          }
          color/=weight;
        } else {
          vec3 around=.25*(sampleLight(sampleUv+vec2(pixel.x,0.))+sampleLight(sampleUv-vec2(pixel.x,0.))
                         +sampleLight(sampleUv+vec2(0.,pixel.y))+sampleLight(sampleUv-vec2(0.,pixel.y)));
          vec3 diff=color-around;
          float edge=smoothstep(.04,.20,abs(dot(diff,vec3(.213,.715,.072))));
          // Microcontrast at low contrast, softer transitions across thin rails.
          color=max(vec3(0.),color+diff*mix(.14,-.30,edge));
        }
        gl_FragColor=vec4(color,1.);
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
      camera.updateWorldMatrix(true,false);
      viewPoint.copy(point).applyMatrix4(camera.matrixWorldInverse);
      uniforms.distanceRange.value.set(camera.near,camera.far);
      uniforms.pixel.value.set(1/size.x,1/size.y);
      uniforms.perspective.value=!!camera.isPerspectiveCamera;
      uniforms.focus.value=THREE.MathUtils.clamp(-viewPoint.z,camera.near,camera.far);
      uniforms.focusY.value=THREE.MathUtils.clamp(.5+.5*viewPoint.applyMatrix4(camera.projectionMatrix).y,0,1);
      uniforms.tilt.value=strength===7;
      uniforms.amount.value=Math.min(11,strength*renderer.getPixelRatio());
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try { renderer.render(scene,camera); }
      finally { renderer.setRenderTarget(previous); }
      renderer.render(pass,screenCamera);
    },
    dispose(){target.dispose();pass.material.dispose();pass.geometry.dispose();}
  };
}
