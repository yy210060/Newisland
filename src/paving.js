const finishes = ['weave','confetti','slate','panel','tile','dots','brick','earth','grass','deck','diamond','sand','ashlar'];
export function pavingParameters([field, walk, accent, size, degrees]) {
  const radians = degrees * Math.PI / 180;
  return { field: finishes.indexOf(field), walk: finishes.indexOf(walk), accent,
    axis: [Math.cos(radians) / size, Math.sin(radians) / size] };
}

// Filter both joints and colour variation by their projected size. Use the
// original screen-space footprint even inside branches at material boundaries.
export const pavingShader = `
  uniform int walkFinish;
  uniform vec2 pavingAxis;
  uniform vec3 inlay;
  float tileSeed(vec2 id) {
    vec3 v = fract(id.xyx * vec3(.1031,.1030,.0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.x + v.y) * v.z);
  }
  vec3 finishTile(vec2 p, int kind, vec3 paint, vec3 accent, float px, float grit, out vec2 slope) {
    slope = vec2(0.);
    bool turned = false;
    float fine = 1. - smoothstep(.025,.092,px);
    if (kind == 7 || kind == 11) {
      float streak = sin(3.2*p.y + 1.2*sin(2.*p.x) + 2.*grit);
      return paint * (1. + .52*grit + .044*streak);
    }
    vec2 size = vec2(.69);
    float offset = 0.;
    if (kind == 0) {
      // Pairs of alternating stretchers, sharing the same square module.
      turned = mod(dot(floor(p/.88),vec2(1.)),2.) > .5;
      if (turned) p = p.yx;
      size = vec2(.88,.44);
    } else if (kind == 1) size = vec2(1.48);
    else if (kind == 2) { size = vec2(1.2+.56*tileSeed(vec2(floor(p.y/.54),1.)),.54); offset = .5; }
    else if (kind == 3) size = vec2(1.24,.92);
    else if (kind == 5) size = vec2(1.48);
    else if (kind == 6) { size = vec2(.74,.36); offset = .5; }
    else if (kind == 8) { size = vec2(.57,.43); offset = .5; }
    else if (kind == 9) { size = vec2(2.46,.35); offset = .33; }
    else if (kind == 10) p = mat2(.7071,-.7071,.7071,.7071)*p;
    else if (kind == 12) {
      size = vec2(.82+.56*tileSeed(vec2(8.,floor(p.y/.62))),.62);
      offset = .5;
    }
    vec2 grid = p/size;
    grid.x += floor(grid.y)*offset;
    vec2 id = floor(grid), q = fract(grid)-.5;
    vec2 d = (.5 - abs(q))*size;
    float edge = min(d.x,d.y);
    float seed = tileSeed(id + vec2(2.3,5.7));
    float aa = max(.004,px*.51);
    // At eye level the lip is only a few millimetres. Blend to the wider
    // edge at map scale, where a hairline would shimmer between pixels.
    float closePaver = kind == 8 || kind == 9 ? 0. : 1. - smoothstep(.007,.027,px);
    float gap = kind == 8 ? .022 : kind == 9 ? .009 : mix(.012,.006,closePaver);
    float seam = 1.-smoothstep(gap-aa,gap+aa,edge);
    float lip = 1.-smoothstep(.018,.046+aa-.016*closePaver,edge);

    float visible = 1.-smoothstep(.09,.38,px/min(size.x,size.y));
    // Rotate bevel normals back into the original pavement frame. Illumination
    // follows the real sun direction, including on alternating basket courses.
    slope = sign(q)*(1.-smoothstep(vec2(.012),vec2(.064+aa-.031*closePaver),d));
    slope *= visible * (1.-.39*closePaver) * (1.-.77*seam) * (kind==1 || kind==5 ? .22 : .72);
    if (turned) slope = slope.yx;
    if (kind==10) slope = mat2(.7071,.7071,-.7071,.7071)*slope;
    // Select complete units of masonry rather than colouring areas under
    // objects. Filter out the tile-by-tile variation at overview scale.
    float tint = smoothstep(.48,.98,tileSeed(id + vec2(13.,31.)));
    vec3 tone = mix(paint,accent,.22 + (tint-.22)*visible);
    tone *= 1. + .21*(seed-.5)*visible + grit*(.38+.30*closePaver);
    if (kind == 1) {
      vec2 chip = p*7.;
      float fleck = tileSeed(floor(chip));
      float shape = length((fract(chip)-.5)*vec2(1.,1.45));
      float piece = 1.-smoothstep(.08,.32+px*2.,shape);
      tone = mix(tone, fleck>.56 ? inlay : paint*.36, fine*piece*.39*step(.48,fleck));
    } else if (kind == 5) {
      // Fine, irregular rubber granules in the play space.
      vec2 crumb = p*9.;
      float fleck = tileSeed(floor(crumb));
      float dotSize = length(fract(crumb) - vec2(.3+.4*fleck,.5));
      float flecks = 1. - smoothstep(.095,.25+aa,dotSize);
      tone = mix(tone, fleck > .6 ? inlay : paint*.47, flecks*fine*.46);
    } else if (kind == 4 || kind == 10) {
      float insert = 1.-smoothstep(.105-aa,.105+aa,d.x+d.y);
      tone = mix(tone,inlay,insert*visible*.69);
    } else if (kind == 9) {
      float bend = sin(p.x*3.5 + seed*9.) + sin(p.x*6.2 + seed)*.36;
      float fibre = sin(92.*p.y + bend*1.5);
      float growth = sin(37.*p.y + bend + seed*15.);
      tone *= 1.+(fibre*.065 + growth*.054)*(1.-smoothstep(.018,.063,px));
    } else if (kind == 8) {
      float slot = 1.-smoothstep(.047-aa,.047+aa,length(q*size));
      tone = mix(tone,vec3(.035,.103,.036),slot*.63*visible);
    }
    float joint = kind == 9 ? .52 : kind == 5 || kind == 1 ? .28 : .43;
    return tone*(1. + visible*(.105*lip*(1.-seam) - seam*joint));
  }
`;
