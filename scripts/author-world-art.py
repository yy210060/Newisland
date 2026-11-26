"""Export the original near-view models with Blender in background.

Run: blender -b --python scripts/author-world-art.py -- /tmp/atlas-models
Pack each export with gltfpack -c -kn -km -ke before copying it into public/art.
"""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

OUTPUT = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else Path("artifacts/art-models")
OUTPUT.mkdir(parents=True, exist_ok=True)


def position(x, y, z):
    # The web scene uses Y-up and the models face +Z.
    return (x, -z, y)


def material(name, hex_color, roughness, metalness=0, coat=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    pbr = mat.node_tree.nodes.get("Principled BSDF")
    rgb = [int(hex_color[i:i+2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    pbr.inputs["Base Color"].default_value = (*linear, 1)
    pbr.inputs["Roughness"].default_value = roughness
    pbr.inputs["Metallic"].default_value = metalness
    pbr.inputs["Coat Weight"].default_value = coat
    return mat


def node(name, location=(0, 0, 0), parent=None):
    group = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(group)
    group.parent = parent
    group.location = position(*location)
    return group


def finish(obj, name, mat, parent, location, smooth=False):
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = parent
    obj.location = position(*location)
    if smooth:
        for face in obj.data.polygons:
            face.use_smooth = True
    return obj


def box(name, location, size, mat, parent, bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = finish(bpy.context.object, name, mat, parent, location)
    obj.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("edge radius", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        normal = obj.modifiers.new("weighted normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True
    return obj


def surface(name, coords, faces, mat, group, smooth=False):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata([position(*p) for p in coords], [], faces)
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    return finish(obj, name, mat, group, (0, 0, 0), smooth)


def loft(name, stations, mat, group, corners=8):
    """Each station specifies Z, center Y, half width, half height and superellipse power."""
    verts = []
    for z, y, width, height, shape in stations:
        for k in range(corners):
            theta = math.tau * (k + .5) / corners
            x, dy = math.cos(theta), math.sin(theta)
            verts.append((math.copysign(abs(x)**shape * width, x),
                          y + math.copysign(abs(dy)**shape * height, dy), z))
    faces = [tuple(reversed(range(corners)))]
    for n in range(len(stations) - 1):
        for j in range(corners):
            a, b = n * corners + j, n * corners + (j + 1) % corners
            faces.append((a, b, b + corners, a + corners))
    faces.append(tuple(range(len(verts) - corners, len(verts))))
    return surface(name, verts, faces, mat, group, True)


def oval(name, location, size, mat, group):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=.5)
    obj = finish(bpy.context.object, name, mat, group, location, True)
    obj.scale = (size[0], size[2], size[1])
    return obj


def taper(name, start, end, first, last, mat, group, sides=10):
    a, b = Vector(position(*start)), Vector(position(*end))
    delta = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=first, radius2=last, depth=delta.length)
    middle = (a + b) / 2
    obj = finish(bpy.context.object, name, mat, group, (middle.x, middle.z, -middle.y), True)
    obj.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    return obj


def combine_materials(root):
    """Merge meshes sharing a material and pivot, while retaining named animation pivots."""
    groups = [root] + [o for o in root.children_recursive if o.type == "EMPTY"]
    for group in groups:
        batches = {}
        for child in group.children:
            if child.type == "MESH":
                batches.setdefault(child.data.materials[0], []).append(child)
        for mat, parts in batches.items():
            for part in parts:
                bpy.context.view_layer.objects.active = part
                for mod in list(part.modifiers):
                    bpy.ops.object.modifier_apply(modifier=mod.name)
            bpy.ops.object.select_all(action='DESELECT')
            for part in parts:
                part.select_set(True)
            first = parts[0]
            bpy.context.view_layer.objects.active = first
            if len(parts) > 1:
                bpy.ops.object.join()
            first.name = group.name + "_" + mat.name


def export(name, make):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = make()
    combine_materials(root)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (name + ".glb")), export_format='GLB',
                             export_apply=True, export_yup=True, export_animations=False)


def trueno():
    root = node('Trueno')
    white = material('ceramic_paint', 'f2eee4', .28, .19, .44)
    black = material('black_trim', '22292c', .48, .15)
    glass = material('auto_glass', '536d77', .19, .28, .24)
    grille = material('grille', '13191b', .65)
    aluminum = material('painted_aluminum', '959c9c', .33, .59)
    red = material('tail_lens', '9f302a', .26)
    amber = material('indicator_lens', 'bb712d', .27)
    lamp = material('headlight_lens', 'd9d9c6', .21, .26)

    loft('three_door_body', [
        (-.706,.222,.252,.060,.34),(-.660,.243,.277,.094,.29),(-.48,.259,.289,.097,.27),
        (-.29,.257,.284,.101,.28),(.19,.248,.283,.094,.30),(.47,.238,.277,.082,.29),
        (.64,.218,.265,.072,.30),(.701,.202,.246,.050,.34)], white, root, 16)
    for z in [-.697,.689]:
        box('bumper', (0,.155,z),(.537,.075,.105),black,root,.012)
    for side in [-1,1]:
        x=side*.277
        box('lower_sill',(x,.172,.015),(.027,.070,1.245),black,root,.004)
        box('door_moulding',(x,.249,-.006),(.030,.036,1.132),black,root,.004)
        box('rear_side_trim',(x,.293,-.483),(.015,.034,.16),black,root,.004)
        box('door_handle',(side*.289,.319,-.255),(.013,.017,.076),black,root,.004)
        for z in [-.336,.354]:
            box('panel_shut_line',(side*.283,.286,z),(.007,.113,.0045),grille,root,.001)
        mirror=box('door_mirror',(side*.298,.386,.177),(.100,.039,.069),black,root,.011)
        mirror.rotation_euler.z=side*.19
        box('reflector',(side*.348,.387,.168),(.012,.024,.044),aluminum,root,.003)
        for z in [-.448,.418]:
            # The wheel arch remains open beneath the body belt. The animated tires sit outside it.
            points=[]
            for i in range(17):
                theta=math.pi*i/16
                points.append((side*(.285+.011*math.sin(theta)),.120+.128*math.sin(theta),z+.145*math.cos(theta)))
            for a,b in zip(points,points[1:]):
                taper('wheel_arch_lip',a,b,.009,.009,black,root,6)
        lens=box('tail_light',(side*.159,.252,-.700),(.176,.051,.018),red,root,.004)
        box('tail_indicator',(side*.211,.258,-.711),(.050,.027,.012),amber,root,.002)
        box('fog_lamp',(side*.196,.159,.747),(.074,.028,.019),amber,root,.003)
        box('bonnet_panel',(side*.191,.297,.579),(.127,.006,.124),black,root,.001)
        flap=node('popup_left' if side==-1 else 'popup_right',(side*.191,.295,.525),root)
        box('headlamp_case',(0,.012,.056),(.130,.039,.113),white,flap,.004)
        box('pop_up_lens',(0,.009,.117),(.104,.023,.010),lamp,flap,.002)

    cabin=[(-.642,.329,.238),(-.30,.461,.214),(-.111,.479,.219),(.107,.454,.227),(.292,.333,.247)]
    verts=[]
    for z,y,x in cabin:
        verts.extend([(-x,.302,z),(-x*.86,y-.009,z),(x*.86,y-.009,z),(x,.302,z)])
    faces=[]
    for i in range(4):
        for j in range(4):
            a=i*4+j; b=i*4+(j+1)%4
            faces.append((a,a+4,b+4,b))
    surface('sloping_hatch_cabin',verts,faces,glass,root)
    box('roof_skin',(0,.470,-.120),(.387,.023,.362),white,root,.011)
    for sign in [-1,1]:
        taper('a_pillar',(sign*.238,.324,.285),(sign*.199,.455,.108),.012,.013,white,root)
        taper('b_pillar',(sign*.247,.314,-.209),(sign*.194,.461,-.211),.012,.012,black,root)
        taper('c_pillar',(sign*.226,.325,-.599),(sign*.185,.465,-.306),.019,.014,white,root)
        taper('rain_gutter',(sign*.193,.462,.117),(sign*.183,.465,-.298),.008,.010,black,root)
    box('spoiler',(0,.344,-.650),(.504,.027,.136),black,root,.007)
    box('grille',(0,.214,.708),(.352,.051,.024),grille,root,.004)
    for y in [.197,.213,.226]:
        box('grille_bar',(0,y,.724),(.327,.004,.008),aluminum,root,.001)
    box('front_number_plate',(0,.152,.750),(.115,.052,.014),aluminum,root,.003)
    box('rear_number_plate',(0,.244,-.713),(.102,.041,.013),aluminum,root,.003)
    return root


export("ae86", trueno)
