// Work inside the parapet. Rooftop structures share the building's instanced
// geometry and lighting, so hiding the exterior also hides its roof.
export function roofscape(k, id, x, y, z, w, d) {
  const box = (dx, up, dz, width, height, depth, color, finish = 'metal') =>
    k.part('box', x + dx, y + up, z + dz, width, height, depth, color, 0, 0, finish);
  const brass = '#c29758', slate = '#39535b', ivory = '#e7d6b1';
  const skylight = (cx, cz, width, depth, count) => {
    box(cx, .085, cz, width + .14, .17, depth + .14, slate);
    box(cx, .22, cz, width, .12, depth, '#5895a3', 'glass');
    for (const side of [-1,1]) box(cx, .215, cz + side * (depth / 2 + .025), width + .11, .11, .064, brass);
    for (let i = 0; i <= count; i++) box(cx + width * (i / count - .5), .29, cz, .047, .055, depth + .07, ivory);
    for (const t of [-1,0,1]) box(cx, .292, cz + t * depth / 2, width + .07, .052, .042, ivory);
    for (let i = 0; i < count; i++) k.lamp(x + cx + width * ((i + .5) / count - .5), y + .285, z + cz - depth * .25,
      width / count - .07, .009, depth * .45, '#ffdd98');
  };
  const planter = (cx, cz, length) => {
    box(cx, .13, cz, length, .26, .42, '#ae7050', 'timber');
    box(cx, .27, cz, length - .06, .045, .36, '#66503a', 'paint');
    for (const side of [-1,1]) box(cx, .242, cz + side * .213, length + .06, .065, .054, '#e1a46d', 'timber');
    const n = Math.ceil(length / .32);
    for (let i = 0; i < n; i++) {
      const px = x + cx + (i + .5 - n / 2) * length / n;
      k.part('canopy', px, y + .34, z + cz, .42, .28 + (i % 3) * .08, .42, ['#609567','#809c42','#436f52'][i % 3]);
      if (i % 2) k.part('sphere', px, y + .49, z + cz + .08, .13, .14, .14, '#f0aa69');
    }
  };
  const pergola = (cx, cz, width, depth) => {
    box(cx, .038, cz, width + .24, .076, depth + .24, '#ac7d56', 'timber');
    for (const s of [-1,1]) {
      for (const t of [-1,1]) box(cx + s * width / 2, .452, cz + t * depth / 2, .072, .88, .072, '#705040', 'timber');
      box(cx, .89, cz + s * depth / 2, width + .20, .10, .071, '#705040', 'timber');
      box(cx + s * width / 2, .858, cz, .067, .087, depth, '#946848', 'timber');
    }
    for (let i = 0; i <= 8; i++) box(cx + width * (i / 8 - .5), .97, cz, width / 15, .071, depth + .32, '#cb9458', 'timber');
    // Removable canvas shade over half of the pergola and a timber seat.
    box(cx - width * .223, .918, cz, width * .428, .039, depth * .995, '#e6d7a7', 'paint');
    box(cx, .304, cz - depth * .296, width * .81, .061, depth * .232, '#9e633c', 'timber');
    for (const s of [-1,1]) box(cx + s * width * .319, .176, cz - depth * .296, .074, .211, depth * .19, '#66452f', 'timber');
  };
  if (id === 'soochow') {
    skylight(0, -.58, w * .43, d * .34, 7);
    for (const s of [-1,1]) {
      planter(s * w * .34, d * .32, w * .23);
      box(s * w * .36, .16, -.66, w * .15, .32, d * .39, '#a86045', 'brick');
      box(s * w * .36, .35, -.66, w * .16, .088, d * .41, ivory, 'stone');
      for (let i=-2;i<=2;i++) box(s*w*.36,.43,-.66+i*.35,w*.135,.08,.18,slate);
    }
    // Stepped brick crown, campus clock and inset brass hour marks.
    const face = d / 2 + .22;
    box(0, .035, face - .16, 2.9, .65, .35, '#a3543b', 'brick');
    box(0, .347, face - .15, 2.99, .102, .43, ivory, 'stone');
    box(0, .16, face, 1.37, 1.15, .26, '#8b4837', 'brick');
    box(0, .745, face, 1.49, .111, .36, ivory, 'stone');
    for (const [diameter, dz, color] of [[1,.15,slate],[.91,.2,brass],[.81,.25,'#fff1cc']])
      k.part('cylinder',x,y+.16,z+face+dz,diameter,.066,diameter,color,0,Math.PI/2);
    for(let i=0;i<12;i++) box(.33*Math.sin(i*Math.PI/6),.16+.33*Math.cos(i*Math.PI/6),face+.29,.044,.045,.027,slate);
    box(0,.27,face+.31,.042,.25,.035,slate);
    box(.093,.16,face+.312,.21,.048,.036,slate);
  } else if (['housing','villa','villa-east','gender','children'].includes(id)) {
    pergola(-w*.18,-d*.13,w*.41,d*.38);
    planter(w*.26,d*.28,w*.35);
    planter(w*.27,-d*.29,w*.31);
    if (id === 'villa' || id === 'villa-east') {
      const cx = w*.26;
      for (const dx of [-.21,.21]) box(cx+dx,.138,0,.057,.276,.4,slate);
      for (const [up,diameter,h,color] of [[.558,.62,.603,'#96aeb2'],[.298,.65,.045,slate],[.791,.65,.045,slate],[.887,.241,.056,ivory]]) {
        k.part('cylinder',x+cx,y+up,z,diameter,h,diameter,color,0,0,'metal');
      }
      box(cx + .371, .446, 0, .048, .892, .048, slate);
      box(cx + .311, .843, 0, .146, .055, .052, slate);
      box(cx-.38,.185,0,.046,.37,.046,brass);
      box(cx-.332,.357,0,.141,.047,.046,brass);
    }
  } else if (['labor','office','school','fire','police'].includes(id)) {
    for (const sign of [-1,1]) {
      const cz = sign * d * .186;
      for (const edge of [-1,1]) {
        box(w * edge * .268, .072, cz, w * .05, .144, d * .291, '#65777b');
        box(0, .214, cz + edge * d * .138, w * .744, .079, .044, '#b4c7c4');
      }
      box(0,.152,cz,w*.74,.087,d*.285,slate);
      for (let i=0;i<6;i++) {
        const cx = w * (i - 2.5) * .12;
        box(cx,.211,cz,w*.111,.041,d*.265,'#355978','glass');
        box(cx,.238,cz,w*.11,.014,.021,'#99c1c4');
        box(cx,.236,cz,.014,.013,d*.263,'#7ea3b7');
      }
    }
    // Ventilated inverter cabinets on the two service strips beside the
    // solar array. Louvres are pitched away from the roof, not painted on.
    for (const side of [-1,1]) {
      const cx = side*w*.438, cz = -d*.22, span = w*.095;
      box(cx,.063,cz,span+.046,.126,.84,slate);
      box(cx,.309,cz,span,.38,.736,'#80968d');
      box(cx,.516,cz,span+.067,.055,.806,'#e4d9be');
      box(cx,.304,cz+.377,span*.87,.301,.026,slate);
      for (let i=0;i<4;i++) {
        k.part('box',x+cx,y+.201+i*.069,z+cz+.403,span*.81,.028,.085,'#c5cbb7',0,.4,'metal');
      }
      // Carry the cabling into the base of the nearest array.
      box(cx-side*w*.056,.087,cz,w*.073,.054,.069,brass);
    }
  } else if (id === 'air' || id === 'airport' || id === 'disability') {
    skylight(0,0,w*.74,d*.45,5);
  } else if (id === 'expression' || id === 'migration') {
    skylight(0,-.2,w*.62,d*.37,3);
  } else {
    box(0,.061,-d*.12,w*.58,.12,d*.46,'#aaa691','concrete');
    for(const side of [-1,1]) box(0,.139,-d*.12+side*d*.17,w*.51,.043,.049,'#827e70');
  }
}
