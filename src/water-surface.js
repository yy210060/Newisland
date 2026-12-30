import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping } from 'three';

// One 16 KiB scalar field shared by deep water, shoals and the mobile map.
// Mip filtering smooths subpixel ripples, even along the horizon. It remains
// resident across day/night changes and is never rewritten during animation.
const side = 128;
export function waveField() {
  const bytes = new Uint8Array(side * side);
  let seed = 392;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const field = new DataTexture(bytes, side, side, RedFormat);
  field.name = 'sea-ripple-field';
  field.wrapS = field.wrapT = RepeatWrapping;
  field.magFilter = LinearFilter;
  field.minFilter = LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.needsUpdate = true;
  return field;
}

// World-anchored, cross-wind swells. The low-frequency shelf stays in place
// as the wind changes. Only the fine ripples run with the current. The same
// time as the tide is used here, including the static and memorial views.
export const ripples = `
  const float tile = ${side}.;
  mat2 basis = mat2(.932, .362, -.362, .932);
  vec2 q = basis * p;
  vec2 travel = basis * wind * time * (.58 + .42 * windForce);
  float eddy = texture2D(waveField,(q*.18 - travel*.024)/tile).r;
  float shelf = texture2D(waveField,(q*.055 + eddy*.31)/tile).r;
  float depthBand = smoothstep(.22,.95,.64*shelf + .36*eddy);
  vec2 r = q + vec2(eddy*1.35, eddy*.86 + waves.z*1.68);
  float crest = texture2D(waveField,(vec2(.49,1.03)*r - travel*.33)/tile).r;
  float chop = texture2D(waveField,(vec2(.76,2.35)*r - travel*.56)/tile).r;
  float capillary = .5, spray = .5;
  if (fineRipples) {
    capillary = texture2D(waveField,(vec2(1.97,6.72)*r + crest*1.5 - travel*.91)/tile).r;
    spray = texture2D(waveField,(vec2(3.91,11.7)*q + capillary*.74 - travel*1.36)/tile).r;
  }
  float surfaceDetail = 1.-smoothstep(.085,.33,footprint);
  float roughness = (.45*(crest-.5) + .72*(chop-.5) +
    (.44*(capillary-.5) + .24*(spray-.5))*surfaceDetail) * (.53+.47*surfaceDetail);
  float shatter = smoothstep(.17,.81,.41*crest+.33*mix(.5,capillary,surfaceDetail)+.26*chop);
`;
