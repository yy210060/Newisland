"""Package the three supplied models for the Atlas.

Run with Blender --background --python and pass Alphonse's GLB, Edward's
ZIP, Levi's GLB, and an output directory after --. Pack each export with
gltfpack -c -kn -km -ke -vpf to retain the rig and outfit material names.
"""
from io import BytesIO
from pathlib import Path
from statistics import mean
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from mathutils import Matrix, Vector


BONES = {'hips': 'Pelvis', 'chest': 'Spine1', 'head': 'Head'}
for side in ('L', 'R'):
    for label, bone in [('upperLeg', 'Thigh'), ('lowerLeg', 'Calf'), ('foot', 'Foot'),
                        ('upperArm', 'UpperArm'), ('lowerArm', 'Forearm'), ('hand', 'Hand')]:
        BONES[label + side] = f'{side} {bone}'


def rig_parts(mesh):
    # Source parts are split at UV seams. Connect matching positions so an
    # entire armor island moves on one bone, including its seam vertices.
    point_ids = {}
    groups = []
    points = []
    for vertex in mesh.data.vertices:
        key = tuple(round(axis, 4) for axis in vertex.co)
        if key not in point_ids:
            point_ids[key] = len(points)
            points.append(vertex.co)
            groups.append([])
        groups[point_ids[key]].append(vertex.index)
    indices = [0] * len(mesh.data.vertices)
    for i, group in enumerate(groups):
        for index in group:
            indices[index] = i
    adjacency = [set() for _ in points]
    for link in mesh.data.edges:
        a, b = [indices[i] for i in link.vertices]
        adjacency[a].add(b)
        adjacency[b].add(a)
    unseen = set(range(len(points)))
    while unseen:
        pending = [unseen.pop()]
        component = []
        while pending:
            i = pending.pop()
            component.append(i)
            connected = unseen.intersection(adjacency[i])
            pending.extend(connected)
            unseen.difference_update(connected)
        yield [index for i in component for index in groups[i]], [points[i] for i in component]


def armor_bone(name, pts):
    x = mean(p.x for p in pts)
    z = mean(p.z for p in pts)
    side = 'L' if x > 0 else 'R'
    if 'BackOFknee' in name:
        return ('foot' if max(p.z for p in pts) < 18 else 'lowerLeg') + side
    if 'brucket' in name:
        if z < 118:
            return 'hand' + side
        if z < 147:
            return 'lowerArm' + side
        if z < 168:
            return 'upperArm' + side
        return 'chest'
    if name.startswith(('Helmet', 'Helm', 'Horn', 'mask', 'helmet', 'Hair', 'Ears', 'gridle')):
        return 'head'
    if name.startswith(('Legs_Top', 'Legtop')) or name.startswith('Pants') and abs(x) > 7:
        return 'upperLeg' + side
    return 'chest' if z > 143 and not name.startswith('Leather_Sides') else 'hips'


def make_armor_rig(meshes):
    parts = [(m.parent.name, m) for m in meshes]
    armature = bpy.data.armatures.new('Armor joints')
    rig = bpy.data.objects.new('Alphonse', armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def joint(name, start, end, parent=None):
        bone = armature.edit_bones.new(name)
        bone.head, bone.tail = start, end
        if parent:
            bone.parent = armature.edit_bones[parent]

    joint('hips', (0, 6, 120), (0, 5, 136))
    joint('chest', (0, 5, 136), (0, 5, 176), 'hips')
    joint('head', (0, 4, 191), (0, 3, 214), 'chest')
    for side, sign in [('L', 1), ('R', -1)]:
        hip = (sign * 17.3, 6.8, 119.5)
        knee = (sign * 17.6, 1.3, 61.5)
        ankle = (sign * 17.7, 6.5, 12.5)
        shoulder = (sign * 32.7, 4.5, 170)
        elbow = (sign * 44.9, 5.6, 149.8)
        wrist = (sign * 53.3, -7, 115.0)
        joint('upperLeg' + side, hip, knee, 'hips')
        joint('lowerLeg' + side, knee, ankle, 'upperLeg' + side)
        joint('foot' + side, ankle, (sign * 17.7, -12, 4.8), 'lowerLeg' + side)
        joint('upperArm' + side, shoulder, elbow, 'chest')
        joint('lowerArm' + side, elbow, wrist, 'upperArm' + side)
        joint('hand' + side, wrist, (sign * 54.2, -14, 97), 'lowerArm' + side)
    bpy.ops.object.mode_set(mode='OBJECT')

    primary = []
    for name, mesh in parts:
        mesh.data.transform(mesh.matrix_world)
        mesh.parent = rig
        mesh.matrix_parent_inverse = Matrix.Identity(4)
        mesh.matrix_basis = Matrix.Identity(4)
        mesh.name = name
        assignment = {}
        for indices, points in rig_parts(mesh):
            bone = armor_bone(name, points)
            assignment.setdefault(bone, []).extend(indices)
        for bone, indices in assignment.items():
            mesh.vertex_groups.new(name=bone).add(indices, 1., 'REPLACE')
        modifier = mesh.modifiers.new('Armor joints', 'ARMATURE')
        modifier.object = rig
        if name.startswith('Cloth_Low'):
            accent = mesh.data.materials[0].copy()
            accent.name = 'outfit_tabard'
            mesh.data.materials[0] = accent
        else:
            primary.append(mesh)

    # These two internal joints cover the open ends of the modeled plates
    # when the rigid knees bend further than the source standing pose.
    lining = bpy.data.materials.new('Knee joint lining')
    lining.use_nodes = True
    shader = lining.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.035, .045, .055, 1)
    shader.inputs['Roughness'].default_value = .82
    for side, sign in [('L', 1), ('R', -1)]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=10.8)
        joint_mesh = bpy.context.object
        joint_mesh.name = 'Knee lining ' + side
        joint_mesh.data.transform(Matrix.Translation(Vector((sign * 17.6, 1.3, 61.5))))
        joint_mesh.parent = rig
        joint_mesh.data.materials.append(lining)
        for polygon in joint_mesh.data.polygons:
            polygon.use_smooth = True
        joint_mesh.vertex_groups.new(name='lowerLeg' + side).add(
            list(range(len(joint_mesh.data.vertices))), 1., 'REPLACE')
        joint_mesh.modifiers.new('Armor joints', 'ARMATURE').object = rig
        primary.append(joint_mesh)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = primary[0]
    for mesh in primary:
        mesh.select_set(True)
    bpy.ops.object.join()
    primary[0].name = 'Armor'
    return [m for m in rig.children if m.type == 'MESH']


def retain_rig(meshes, name):
    edward = name == 'resident-edward'
    omit = ('FaceShocked', 'Weapon') if edward else ('SwordL', 'SwordR')
    for obj in meshes[:]:
        label = obj.data.materials[0].name
        if any(part in label for part in omit):
            meshes.remove(obj)
            bpy.data.objects.remove(obj, do_unlink=True)
        elif ('+coat' if edward else 'Cloak') in label:
            obj.data.materials[0].name = 'outfit_coat' if edward else 'outfit_cloak'
        elif not edward and '-ODM' in label:
            # Keep the belt-mounted cases on the waist when the thighs move.
            obj.vertex_groups.clear()
            obj.vertex_groups.new(name='Bip001 Pelvis_13').add(
                list(range(len(obj.data.vertices))), 1., 'REPLACE')
    rig = next(obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE')
    for label, original in BONES.items():
        if not edward and label == 'hips':
            # Levi's upper torso and hips share this parent. Keep them together when sitting.
            bone = rig.data.bones['Bip001_102']
        else:
            bone = next(b for b in rig.data.bones if b.name.removeprefix('Bip001 ').rsplit('_', 1)[0] == original)
        bone.name = label
    return meshes


def normalize(name, meshes):
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ vertex.co for obj in meshes for vertex in obj.data.vertices]
    ground = min(point.z for point in points)
    height = max(point.z for point in points) - ground
    feet = [point for point in points if point.z < ground + height * .043]
    dx = (min(p.x for p in feet) + max(p.x for p in feet)) * .5
    dy = (min(p.y for p in feet) + max(p.y for p in feet)) * .5
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    tops = set()
    for mesh in meshes:
        top = mesh
        while top.parent:
            top = top.parent
        tops.add(top)
    for top in tops:
        origin = top.matrix_world.copy()
        top.parent = root
        top.matrix_world = origin
    root.matrix_world = Matrix.Scale(1 / height, 4) @ Matrix.Translation(Vector((-dx, -dy, -ground)))
    bpy.context.view_layer.update()


def downsample_images(directory):
    for i, image in enumerate(bpy.data.images):
        if image.source != 'FILE' or max(image.size) <= 1024:
            continue
        width, height = image.size
        ratio = 1024 / max(width, height)
        image.scale(round(width * ratio), round(height * ratio))
        # Replace the packed byte stream as well as Blender's loaded pixels.
        encode = directory / f'texture-{i}.png'
        image.file_format = 'PNG'
        image.save(filepath=str(encode))
        raw = encode.read_bytes()
        image.pack(data=raw, data_len=len(raw))


def export(source, output, name, temporary):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH' and obj.data.materials]
    meshes = make_armor_rig(meshes) if name == 'resident-alphonse' else retain_rig(meshes, name)
    normalize(name, meshes)
    downsample_images(temporary)
    nodes = set(meshes)
    for mesh in meshes:
        parent = mesh.parent
        while parent:
            nodes.add(parent)
            parent = parent.parent
    bpy.ops.object.select_all(action='DESELECT')
    for node in nodes:
        node.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(output / f'{name}.glb'), use_selection=True,
                             export_format='GLB', export_image_format='WEBP', export_image_quality=90,
                             export_animations=False, export_yup=True)
    print('Exported', name)


def main():
    armor, edward, levi, output = [Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]]
    with TemporaryDirectory() as path:
        temporary = Path(path)
        with ZipFile(edward) as outer, ZipFile(BytesIO(outer.read('source/edwar.zip'))) as inner:
            for name in ('edwar.bin', 'edwar.gltf', 'Edward_Base_FaceX.png', 'Edward_Base_JasonX.png'):
                (temporary / name).write_bytes(inner.read(name))
        for source, name in [(armor, 'resident-alphonse'), (temporary / 'edwar.gltf', 'resident-edward'),
                             (levi, 'resident-levi')]:
            export(source, output, name, temporary)


if __name__ == '__main__':
    main()
