"""Author original, articulated near-view cats and dogs.

blender -b --python scripts/author-animals.py -- /tmp/atlas-animals
Pack each GLB with gltfpack -c -kn -km -ke -vpf for the browser.
"""
from dataclasses import dataclass
from math import atan2, cos, exp, pi, sin, sqrt, tau
from pathlib import Path
import sys

import bpy
from mathutils import Vector

OUTPUT = Path(sys.argv[sys.argv.index("--") + 1])
OUTPUT.mkdir(parents=True, exist_ok=True)


@dataclass(frozen=True)
class Coat:
    name: str
    main: str
    underside: str
    marking: str
    iris: str
    ear: str
    nose: str
    breadth: float = 1
    length: float = 1
    height: float = 1
    cheeks: float = 1
    bridge: float = 1
    ears: float = 1
    plume: float = 1


COATS = [
    Coat('cat-seasalt', '87715b', 'f4ede0', '49372e', 'a99851', 'a07b70', '86625d'),
    Coat('cat-riceball', '757d88', '9da2a8', '626a76', 'bf8940', '8f838a', '655d68',
         1.18, .96, .94, 1.19, .86, .72, 1.22),
    Coat('cat-jujube', 'ca854b', 'eed2a8', 'a6532d', 'aa9a57', 'b98a79', 'a87471',
         .98, 1.045, 1.02, .96, 1.07, 1.08),
    Coat('cat-nori', '363436', 'f1eee7', '282729', 'a1a25a', '725f62', '6f5358',
         .89, 1.04, 1.05, .93, 1.04, 1.12, .88),
    Coat('cat-southwind', 'c9b393', 'e4ceb1', '595053', '74a8c1', '775c60', '6d5559',
         .83, 1.055, 1.15, .88, 1.14, 1.20, .89),
    Coat('cat-frost', 'ece9dd', 'faf5ee', 'bcb6ac', '8fa477', 'c7a3a4', 'a17c80',
         1.13, 1, 1.02, 1.08, 1, .88, 1.72),
    Coat('dog-natural', 'c6a778', 'ecdbbc', '8b7051', '72513c', '8d7060', '423a37',
         1.24, 1.18, 1.13, 1.08, 1.34, .94, 1.24),
]


def xyz(point):
    x, y, z = point
    return Vector((x, -z, y))


def rgb(hex_color):
    return tuple(int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4))


def linear(color):
    return (*(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in color), 1)


def smooth(low, high, value):
    t = min(1, max(0, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def blend(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def material(name, roughness, glossy=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Pigment'
    shader = nodes.get('Principled BSDF')
    mat.node_tree.links.new(color.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = roughness
    if glossy:
        shader.inputs['Specular IOR Level'].default_value = .34
    return mat


def mesh(name, points, faces, mat, pigment=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for f in data.polygons:
        f.use_smooth = True
    if pigment:
        layer = data.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT')
        for i, color in enumerate(pigment):
            layer.data[i].color = linear(color)
    return obj


def sphere(center, radii):
    # The joined surfaces are remeshed together before binding the fur.
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1, location=xyz(center))
    obj = bpy.context.object
    obj.scale = xyz((radii[0], radii[1], -radii[2]))
    return obj


def tube(name, stations, mat, pigment=None, samples=10):
    points, faces = [], []
    for i, (at, radius) in enumerate(stations):
        before = Vector(stations[max(0, i - 1)][0])
        after = Vector(stations[min(len(stations) - 1, i + 1)][0])
        direction = (after - before).normalized()
        cross = direction.cross(Vector((1, 0, 0)))
        if cross.length < .2:
            cross = direction.cross(Vector((0, 1, 0)))
        cross.normalize()
        binormal = direction.cross(cross)
        for j in range(samples):
            angle = j * tau / samples
            points.append(Vector(at) + (cross * cos(angle) + binormal * sin(angle)) * radius)
        if i:
            for j in range(samples):
                a = (i - 1) * samples + j
                b = (i - 1) * samples + (j + 1) % samples
                faces.append((a, b, b + samples, a + samples))
    faces.extend((tuple(range(samples - 1, -1, -1)), tuple(range(len(points) - samples, len(points)))))
    return mesh(name, points, faces, mat, [pigment] * len(points) if pigment else None)


def pigment_at(coat, p):
    x, y, z = p
    base, light, shadow = map(rgb, (coat.main, coat.underside, coat.marking))
    chin = .39 - y + .26 * (z - .25)
    belly = 1 - smooth(.11, .255, y)
    bib = smooth(.127, .26, z) * smooth(.022, .071, chin) * (1 - smooth(.050, .095, abs(x)))
    paws = 1 - smooth(.046, .080 + .016 * sin(x * 45 + z * 15), y)
    if coat.name in ('cat-seasalt', 'cat-jujube'):
        angle = atan2(x, (y - .23) * .92)
        bands = cos(z * 59 + 1.4 * cos(angle * 2.9) + sin(z * 12 + angle * 3) * .77)
        mark = abs(abs(x) - (.058 - (y - .402) * .64))
        notch = abs(abs(x) - ((y - .403) * .47))
        forehead = max(1 - smooth(.004, .012, mark), 1 - smooth(.003, .010, notch))
        bands = blend((bands,), (forehead,), smooth(.27, .307, z) * smooth(.402, .426, y))[0]
        stripe = smooth(.28, .84, bands) * (.72 - .45 * belly)
        if z < -.29:
            stripe = smooth(.04, .78, cos(z * 52 - y * 24)) * .76
        if y < .19:
            stripe = max(stripe, smooth(.26, .88, cos(y * 106 + z * 12)) * .48 * (1 - belly * .43))
        base = blend(base, shadow, stripe)
        light_mix = max(bib * .91, paws * .96, .21 * belly) if coat.name == 'cat-seasalt' else max(bib * .61, belly * .38)
    elif coat.name == 'cat-nori':
        stripe = (1 - smooth(.010, .021, abs(x - .003))) * smooth(.29, .34, z) * (1 - smooth(.389, .426, y))
        light_mix = max(stripe, bib, paws, belly * (1 - smooth(.047, .081, abs(x))))
    elif coat.name == 'cat-southwind':
        face = smooth(.277, .357, z) * (1 - smooth(.048, .112, abs(x)))
        base = blend(base, shadow, max(face, 1 - smooth(.082, .215, y), (1 - smooth(-.37, -.245, z)) * .94))
        light_mix = .13 * belly * (1 - paws)
    elif coat.name == 'dog-natural':
        bib = smooth(.08, .25, z) * (1 - smooth(.048, .092, abs(x)))
        mask = smooth(.34, .45, z) * smooth(.39, .48, y)
        base = blend(base, shadow, mask)
        light_mix = max(.66 * bib, .55 * belly)
    else:
        light_mix = max(.31 * belly, .54 * bib)
    base = blend(base, light, light_mix * .96)
    hairs = .016 * sin(x * 506 + sin(z * 87) * 1.7) * sin(y * 181 - z * 283)
    cloud = .015 * sin(x * 35 + z * 29) * cos(y * 39 + z * 12)
    return tuple(min(1, max(0, c + hairs + cloud)) for c in base)


class Animal:
    def __init__(self, coat):
        self.coat = coat
        self.dog = coat.name == 'dog-natural'
        self.fur = material('pigmented-coat', .89)
        self.eye = material('cornea', .38, True)
        self.muzzle = material('nose-and-whiskers', .72)
        self.bones = {}
        self.sculpt = []
        self.details = []
        self.ear_centers = []
        self.legs = []
        self.tail = []
        self.head = self.p(0, .346, .194)

    def p(self, x, y, z):
        c = self.coat
        return (x * c.breadth, y * c.height, z * c.length)

    def oval(self, center, radii):
        self.sculpt.append(sphere(self.p(*center), self.p(*radii)))

    def bone(self, name, point, parent=None):
        self.bones[name] = (point, parent)

    def detail(self, obj, bone):
        self.details.append((obj, bone))

    def anatomy(self):
        c = self.coat
        self.bone('body', self.p(0, .245, -.031))
        self.bone('head', self.head, 'body')
        self.oval((0, .253, -.039), (.110, .095, .228))
        self.oval((0, .25, -.173), (.112, .113, .127))
        self.oval((0, .257, .113), (.112, .109, .114))
        self.oval((0, .258, .151), (.091, .109, .095))
        self.oval((0, .328, .179), (.079 * c.cheeks, .102, .090))
        if c.plume > 1.5:
            self.oval((0, .285, .175), (.106, .112, .105))
            self.oval((0, .234, .194), (.072, .085, .070))
            self.oval((0, .248, .016), (.110, .096, .167))

        cheek = c.cheeks
        bridge = c.bridge
        self.oval((0, .385, .235), (.102 * cheek, .085, .089 * bridge))
        self.oval((0, .347, .272), (.087 * cheek, .044, .056 * bridge))
        snout = (.069, .044, .079) if self.dog else (.051, .031, .045)
        self.oval((0, .348 if self.dog else .353, .301 if self.dog else .294), snout)
        for side in [-1, 1]:
            self.oval((side * .033 * cheek, .353, .310 * bridge ** .14), (.043 if self.dog else .037, .028, .036))
        if c.plume > 1.5:
            for side in [-1, 1]:
                self.oval((side * .078, .350, .221), (.041, .041, .066))

        for i in range(4):
            front = i < 2
            side = -1 if i % 2 == 0 else 1
            x = side * (.079 if front else .084)
            z = .129 if front else -.181
            hip = self.p(x, .26 if front else .247, z)
            knee = self.p(x, .135 if front else .128, z + (-.022 if front else .035))
            paw = self.p(x, .035, z + (.006 if front else -.017))
            upper, shin, foot = (base + str(i) for base in ('leg_', 'knee_', 'paw_'))
            self.bone(upper, hip, 'body')
            self.bone(shin, knee, upper)
            self.bone(foot, paw, shin)
            self.legs.append((hip, knee, paw))
            self.oval((x, .203, z), (.044 if front else .062, .078, .047 if front else .066))
            self.oval((x * 1.035, .133, z + (-.016 if front else .023)), (.030, .065, .033))
            self.oval((x * 1.035, .079, z + (-.008 if front else .006)), (.022, .052, .026))
            self.oval((x * 1.03, .027, z + (.022 if front else .000)), (.033, .027, .047))

        tail = [(0, .293, -.251), (.009, .312, -.316), (.023, .346, -.391),
                (.036, .398, -.463), (.036, .453, -.516), (.015, .491, -.541), (-.017, .508, -.541)]
        if self.dog:
            tail = [(0, .295, -.251), (.016, .344, -.317), (.028, .420, -.345),
                    (.030, .475, -.302), (.019, .488, -.257), (.005, .461, -.226), (.021, .427, -.221)]
        self.tail = [self.p(*point) for point in tail]
        for i, n in enumerate([0, 2, 4]):
            self.bone('tail_' + str(i), self.tail[n], 'tail_' + str(i - 1) if i else 'body')
        profile = [.028, .029, .026, .023, .019, .013, .005]
        self.sculpt.append(tube('tail-sculpt', [(p, r * c.plume) for p, r in zip(self.tail, profile, strict=True)], self.fur))

    def ears(self):
        c = self.coat
        rings = [
            # Ring centre, horizontal span, and front-to-back depth.
            (.073, .434, .209, .042, .041),
            (.078, .452, .215, .038, .037),
            (.086, .475, .219, .031, .032),
            (.094, .495, .213, .024, .023),
            (.100, .512, .207, .017, .014),
            (.104, .525, .201, .009, .007),
            (.105, .530, .199, .003, .003),
        ]
        if self.dog:
            rings = [(.074, .435, .214, .039, .031), (.090, .456, .214, .036, .028),
                     (.108, .460, .219, .032, .023), (.119, .451, .226, .028, .020),
                     (.126, .436, .233, .022, .016), (.130, .419, .242, .016, .012),
                     (.130, .405, .248, .009, .007), (.128, .398, .252, .003, .003)]
        for side, label in [(-1, 'l'), (1, 'r')]:
            anchor = self.p(side * rings[0][0], rings[0][1], rings[0][2])
            self.ear_centers.extend(
                (self.p(side * x, .43 + (y - .43) * c.ears, z), w * c.breadth, depth * c.length)
                for x, y, z, w, depth in rings
            )
            self.bone('ear_' + label, anchor, 'head')
            points, faces = [], []
            ridge = 20
            for j, (x, y, z, w, depth) in enumerate(rings):
                for i in range(ridge):
                    t = i * tau / ridge
                    y_actual = .43 + (y - .43) * c.ears
                    # The rim rolls out, and the front surface curls back into the ear bowl.
                    depth_profile = sin(t)
                    bowl = smooth(.10, .9, depth_profile) * max(0, 1 - abs(j - 2.5) / 3.5) * .78
                    point = self.p(side * (x + cos(t) * w), y_actual, z + depth * (depth_profile - bowl))
                    points.append(point)
                if j:
                    for i in range(ridge):
                        a = (j - 1) * ridge + i
                        b = (j - 1) * ridge + (i + 1) % ridge
                        f = (a, b, b + ridge, a + ridge)
                        faces.append(f[::-1] if side == 1 else f)
            for f in [tuple(range(ridge - 1, -1, -1)), tuple(range(len(points) - ridge, len(points)))]:
                faces.append(f[::-1] if side == 1 else f)
            self.sculpt.append(mesh('cupped-ear-' + label, points, faces, self.fur))

    def ear_field(self, p):
        x, y, z = p
        c = self.coat
        if z < .155 * c.length or z > .272 * c.length:
            return 0, 0
        if self.dog:
            amount = smooth(.104 * c.breadth, .131 * c.breadth, abs(x)) * smooth(.390 * c.height, .422 * c.height, y)
        else:
            amount = smooth(.438 * c.height, (.43 + .047 * c.ears) * c.height, y) * smooth(.048 * c.breadth, .076 * c.breadth, abs(x))
        if amount < .001:
            return 0, 0
        (cx, cy, cz), width, depth = min(self.ear_centers, key=lambda ring:
            (ring[0][1] - y) ** 2 + (ring[0][0] - x) ** 2 + (ring[0][2] - z) ** 2 * .25)
        inset = smooth(-.002, depth * .61, z - cz) * (1 - smooth(width * .51, width * .88, abs(x - cx)))
        return amount, inset

    def eyes(self):
        c = self.coat
        for side, label in [(-1, 'l'), (1, 'r')]:
            x = (.055 if self.dog else .051) * c.cheeks
            y = .407 if self.dog else .409
            z = .235 + .071 * c.bridge
            center = self.p(side * x, y, z)
            self.bone('blink_' + label, center, 'head')
            width = .021 if self.dog else .028
            height = .018 if c.name == 'cat-riceball' else .0145
            points, colors, faces = [], [], []
            samples = 32
            for j, r in enumerate([.025, .29, .53, .74, .85, .91, 1.0]):
                for i in range(samples):
                    t = tau * i / samples
                    h = cos(t) * r
                    v = sin(t) * r * (1 - .24 * abs(cos(t)))
                    at_x = x + h * width
                    at_y = y + v * height + h * .003
                    unit = (at_x / (.102 * c.cheeks)) ** 2 + ((at_y - .385) / .085) ** 2
                    front = .235 + .089 * c.bridge * sqrt(max(.05, 1 - unit))
                    p = self.p(side * at_x, at_y, front + .0065 * (1 - r * r) - .002 * r ** 3)
                    # The iris is circular on the cornea even though lids occlude its top and bottom.
                    distance = sqrt((h / .67) ** 2 + (v / 1.06) ** 2)
                    pupil = 1 - smooth(.43, .53, distance) if self.dog else (
                        (1 - smooth(.18, .29, abs(h) + abs(v) ** 4 * .20)) * (1 - smooth(.70, .89, abs(v))))
                    streak = .13 * sin(t * 27 + r * 4) + .07 * cos(t * 19)
                    iris = blend(rgb(c.iris), rgb('51453d'), max(0, .16 + streak + .21 * smooth(.88, 1.02, distance)))
                    shade = blend(rgb('4f413b'), iris, 1 - smooth(.95, 1.22, distance))
                    color = blend(shade, rgb('242126'), pupil)
                    if j >= 4:
                        color = blend(color, rgb('534841'), smooth(.78, .94, r) * .82)
                    if j == 6:
                        color = blend(pigment_at(c, p), rgb('4d4039'), .13)
                    points.append(p)
                    colors.append(color)
                if j > 0:
                    for i in range(samples):
                        a, b = (j - 1) * samples + i, (j - 1) * samples + (i + 1) % samples
                        f = (a, a + samples, b + samples, b)
                        faces.append(f if side == 1 else f[::-1])
            faces.append(tuple(range(samples)) if side == 1 else tuple(range(samples - 1, -1, -1)))
            self.detail(mesh('eyelids-and-iris-' + label, points, faces, self.eye, colors), 'blink_' + label)

    def face(self):
        c = self.coat
        nose_z = (.380 if self.dog else .346) + (c.bridge - 1) * .014
        nose_y = .366 if self.dog else .368
        width = .027 if self.dog else .019
        verts = [(0, nose_y + .001, nose_z + .008)]
        rim = [(-1, .26), (-.74, .65), (0, .72), (.74, .65), (1, .26),
               (.84, -.25), (.32, -.85), (0, -.92), (-.32, -.85), (-.84, -.25)]
        verts.extend((x * width, nose_y + y * .015, nose_z - abs(x) * .007) for x, y in rim)
        colors = [rgb(c.nose)] + [blend(rgb(c.nose), rgb('423034'), .42)] * len(rim)
        faces = [(0, (i + 1) % len(rim) + 1, i + 1) for i in range(len(rim))]
        self.detail(mesh('rounded-nose-leather', [self.p(*p) for p in verts], faces, self.muzzle, colors), 'head')
        for side in [-1, 1]:
            seam = [(0, nose_y - .013, nose_z - .001), (side * .006, .347, nose_z - .002),
                    (side * .024, .340, nose_z - .007), (side * .040, .344, nose_z - .014)]
            self.detail(tube('mouth-line', [(self.p(*p), r) for p, r in zip(seam, [.0016, .0019, .0018, .0008])],
                             self.muzzle, rgb('644a43'), 5), 'head')
            if not self.dog:
                for j in range(4):
                    whisker = [
                        (side * .043, .360 - j * .007, .333),
                        (side * .071, .365 - j * .009, .341),
                        (side * .114, .370 - j * .015, .337),
                        (side * (.145 - j * .004), .369 - j * .021, .333 - j * .003),
                    ]
                    self.detail(tube('tapered-whisker', [(self.p(*p), r) for p, r in zip(whisker, [.0011, .00093, .00057, .00016])],
                                     self.muzzle, rgb('d6cfbd'), 5), 'head')

    def skin(self):
        bpy.ops.object.select_all(action='DESELECT')
        for obj in self.sculpt:
            obj.select_set(True)
        skin = self.sculpt[0]
        bpy.context.view_layer.objects.active = skin
        bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        skin.name = 'continuous-fur'
        skin.data.materials.clear()
        skin.data.materials.append(self.fur)
        skin.data.remesh_voxel_size = .0049
        bpy.ops.object.voxel_remesh()
        smooth_mesh = skin.modifiers.new('Soft transitions', 'SMOOTH')
        smooth_mesh.factor = .78
        smooth_mesh.iterations = 9
        bpy.ops.object.modifier_apply(modifier=smooth_mesh.name)
        simp = skin.modifiers.new('Browser triangle budget', 'DECIMATE')
        simp.ratio = min(1, 4300 / len(skin.data.polygons))
        bpy.ops.object.modifier_apply(modifier=simp.name)
        for face in skin.data.polygons:
            face.use_smooth = True
        coat = skin.data.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT')
        for vertex in skin.data.vertices:
            p = (vertex.co.x, vertex.co.z, -vertex.co.y)
            amount, inset = self.ear_field(p)
            color = pigment_at(self.coat, p)
            if amount:
                pigment = self.coat.marking if self.coat.name == 'cat-southwind' or self.dog else self.coat.main
                color = blend(color, blend(rgb(pigment), rgb(self.coat.ear), inset * .88), amount)
            coat.data[vertex.index].color = linear(color)
        return skin

    def weights(self, p):
        x, y, z = p
        c = self.coat
        ear, _ = self.ear_field(p)
        if ear > .001:
            return {'ear_l' if x < 0 else 'ear_r': ear, 'head': 1 - ear}

        tail_force = 1 - smooth(-.318 * c.length, -.243 * c.length, z)
        if self.dog and y > .35:
            tail_force = max(tail_force, (1 - smooth(-.208, -.166, z)) * smooth(.352, .396, y))
        if tail_force > 0 and y > .218 * c.height:
            t = Vector(p)
            n = min(range(len(self.tail)), key=lambda j: (Vector(self.tail[j]) - t).length_squared)
            if (Vector(self.tail[n]) - t).length < .064:
                names = [('tail_0', 1), ('tail_0', .78), ('tail_1', .44), ('tail_1', 1),
                         ('tail_2', .52), ('tail_2', 1), ('tail_2', 1)]
                name, fraction = names[n]
                previous = 'body' if name == 'tail_0' else 'tail_' + str(int(name[-1]) - 1)
                if n == 1:
                    previous = 'tail_1'
                return {name: tail_force * fraction, previous: tail_force * (1 - fraction), 'body': 1 - tail_force} if previous != 'body' else {name: tail_force * fraction, 'body': 1 - tail_force * fraction}

        head = smooth(.121 * c.length, .232 * c.length, z) * smooth(.258 * c.height, .342 * c.height, y)
        if head > .002:
            return {'head': head, 'body': 1 - head}

        i = (0 if z > -.025 else 2) + int(x >= 0)
        hip, knee, paw = self.legs[i]
        influence = (1 - smooth(hip[1] - .052, hip[1] + .025, y)) * smooth(.026, .057, abs(x))
        if influence < .002:
            return {'body': 1}
        shin = 1 - smooth(knee[1] - .029, knee[1] + .036, y)
        foot = 1 - smooth(paw[1] + .010, paw[1] + .026, y)
        return {f'leg_{i}': influence * (1 - shin), f'knee_{i}': influence * shin * (1 - foot),
                f'paw_{i}': influence * shin * foot, 'body': 1 - influence}

    def export(self):
        self.anatomy()
        self.ears()
        skin = self.skin()
        self.eyes()
        self.face()
        bpy.ops.object.select_all(action='DESELECT')
        data = bpy.data.armatures.new('animal-skeleton')
        rig = bpy.data.objects.new('skeleton', data)
        bpy.context.collection.objects.link(rig)
        rig.select_set(True)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for name, (point, parent) in self.bones.items():
            bone = data.edit_bones.new(name)
            bone.head = xyz(point)
            bone.tail = bone.head + Vector((0, 0, .064))
            if parent:
                bone.parent = data.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')

        def bind(obj, weight_for):
            groups = {name: obj.vertex_groups.new(name=name) for name in self.bones}
            for vertex in obj.data.vertices:
                p = vertex.co
                for name, weight in weight_for((p.x, p.z, -p.y)).items():
                    if weight > .0001:
                        groups[name].add([vertex.index], weight, 'REPLACE')
            obj.parent = rig
            bind_modifier = obj.modifiers.new('Rigged anatomy', 'ARMATURE')
            bind_modifier.object = rig

        bind(skin, self.weights)
        # Merge non-fur components by material to keep the close-view pass small.
        batches = {}
        for obj, bone in self.details:
            batches.setdefault(obj.data.materials[0], []).append((obj, bone))
        for mat, parts in batches.items():
            bpy.ops.object.select_all(action='DESELECT')
            for obj, bone in parts:
                bind(obj, lambda p: {bone: 1})
                obj.select_set(True)
            bpy.context.view_layer.objects.active = parts[0][0]
            bpy.ops.object.join()
            parts[0][0].name = mat.name

        print(self.coat.name, 'continuous surface:', len(skin.data.vertices), 'vertices', flush=True)
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (self.coat.name + '.glb')), export_format='GLB',
                                  export_animations=False, export_yup=True, export_apply=True)


filter_names = set(sys.argv[sys.argv.index("--") + 2:])
for profile in COATS:
    if filter_names and profile.name not in filter_names:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    Animal(profile).export()
