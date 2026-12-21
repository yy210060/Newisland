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
  vec3 finishTile(vec2 p, int kind, vec3 paint, float px, float grit, out vec2 slope) {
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
    float gap = kind == 8 ? .031 : .014;
    float seam = 1.-smoothstep(gap-aa,gap+aa,edge);
    float lip = 1.-smoothstep(.018,.046+aa,edge);

    float visible = 1.-smoothstep(.09,.38,px/min(size.x,size.y));
    // Rotate bevel normals back into the original pavement frame. Illumination
    // follows the real sun direction, including on alternating basket courses.
    slope = sign(q)*(1.-smoothstep(vec2(.012),vec2(.064+aa),d));
    slope *= visible * (1.-.77*seam) * (kind==1 || kind==5 ? .22 : .72);
    if (turned) slope = slope.yx;
    if (kind==10) slope = mat2(.7071,.7071,-.7071,.7071)*slope;
    vec3 tone = paint * (1. + .29*(seed-.5)*visible + grit*.31);
    if (kind == 1) {
      vec2 chip = p*7.;
      float fleck = tileSeed(floor(chip));
      float shape = length((fract(chip)-.5)*vec2(1.,1.45));
      float piece = 1.-smoothstep(.08,.32+px*2.,shape);
      tone = mix(tone, fleck>.56 ? inlay : paint*.36, fine*piece*.39*step(.48,fleck));
    } else if (kind == 5) {
      float dots = 1.-smoothstep(.27-aa,.27+aa,length(q));
      tone = mix(tone,seed>.48 ? inlay : vec3(.99,.84,.45),dots*.65*visible*step(.35,seed));
    } else if (kind == 4 || kind == 10) {
      float insert = 1.-smoothstep(.105-aa,.105+aa,d.x+d.y);
      tone = mix(tone,inlay,insert*visible*.69);
    } else if (kind == 9) {
      float fibre = sin(92.*p.y + sin(4.*p.x + seed*10.)*1.5);
      tone *= 1.+fibre*.081*(1.-smoothstep(.018,.048,px));
    } else if (kind == 8) {
      float slot = 1.-smoothstep(.047-aa,.047+aa,length(q*size));
      tone = mix(tone,vec3(.035,.103,.036),slot*visible);
    }
    tone = mix(tone,inlay,step(.89,seed)*.105*visible);
    return tone*(1. + visible*(.13*lip*(1.-seam) - seam*.63));
  }
`;
