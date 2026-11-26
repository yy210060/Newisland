"""Prepare the Grab3D wardrobe and free pet GLBs for the Atlas.

The input directory contains the Character Mixer manifest and its cozy/ files,
plus animal_cat.glb and BiscuitPuppy.glb from the authors' free archives.
"""
from copy import deepcopy
from collections import defaultdict
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image


def read_glb(path):
    data = path.read_bytes()
    magic, version, length, manifest_size, chunk_type = struct.unpack_from('<4sIIII', data)
    assert magic == b'glTF' and version == 2 and length == len(data) and chunk_type == 0x4e4f534a
    return json.loads(data[20:20 + manifest_size]), data[28 + manifest_size:]


def write_glb(path, document, binary):
    manifest = json.dumps(document, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    manifest += b' ' * (-len(manifest) % 4)
    binary += b'\0' * (-len(binary) % 4)
    header = struct.pack('<4sIIII', b'glTF', 2, 28 + len(manifest) + len(binary), len(manifest), 0x4e4f534a)
    path.write_bytes(header + manifest + struct.pack('<II', len(binary), 0x004e4942) + binary)


def dressed_body_indices(document, binary, mesh):
    primitive = next(item for item in mesh['primitives'] if document['materials'][item['material']]['name'] == 'skin')
    vertices = document['accessors'][primitive['attributes']['POSITION']]
    source = document['accessors'][primitive['indices']]

    def entries(accessor, format_):
        view = document['bufferViews'][accessor['bufferView']]
        assert 'byteStride' not in view
        start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        count = accessor['count'] * struct.calcsize(format_)
        return struct.iter_unpack(format_, binary[start:start + count])

    # The vendor's torso is one closed island. The feet, arms, hands and neck
    # are separate, so covering the torso need not cut through a visible joint.
    pos = [tuple(round(value, 5) for value in xyz) for xyz in entries(vertices, '<fff')]
    layout = {5123: '<H', 5125: '<I'}[source['componentType']]
    indices = [item[0] for item in entries(source, layout)]
    links = defaultdict(set)
    for a, b, c in zip(indices[::3], indices[1::3], indices[2::3]):
        a, b, c = pos[a], pos[b], pos[c]
        links[a].update((b, c))
        links[b].update((a, c))
        links[c].update((a, b))
    torso = set()
    while links:
        pending, component = [next(iter(links))], set()
        while pending:
            vertex = pending.pop()
            if vertex in links:
                component.add(vertex)
                pending.extend(links.pop(vertex))
        if len(component) > len(torso):
            torso = component
    assert max(abs(point[0]) for point in torso) < .2 and min(point[1] for point in torso) > .31
    retained = [i for i in indices if pos[i] not in torso]
    assert retained and len(retained) % 3 == 0
    return struct.pack(layout[0] + layout[1] * len(retained), *retained), retained, source['componentType']


def build_wardrobe(source):
    manifest = json.loads((source / 'manifest.json').read_text())
    assert manifest['license'] == 'CC0-1.0'
    style = next(item for item in manifest['styles'] if item['id'] == 'cozy')
    model, _ = read_glb(source / style['skeleton'])
    model['asset']['copyright'] = 'Grab3D Character Mixer, Cozy, CC0 1.0. Modified for Soochow Human Rights Island.'
    bone_ids = {node['name']: index for index, node in enumerate(model['nodes'])}
    model['meshes'], model['materials'], model['accessors'], model['bufferViews'], model['skins'] = [], [], [], [], []
    binary = bytearray()
    for item in style['parts']:
        path = source / item['file']
        if not path.exists():
            continue
        part, bytes_ = read_glb(path)
        assert not part.get('images')
        assert len(part['meshes']) == len(part['skins']) == 1
        source_mesh = next(node for node in part['nodes'] if 'mesh' in node)
        assert source_mesh.get('matrix') is None and source_mesh.get('translation') is None
        view_base = len(model['bufferViews'])
        accessor_base = len(model['accessors'])
        material_base = len(model['materials'])
        binary += b'\0' * (-len(binary) % 4)
        for view in part['bufferViews']:
            model['bufferViews'].append({**view, 'byteOffset': len(binary) + view.get('byteOffset', 0)})
        binary += bytes_
        for accessor in part['accessors']:
            accessor = deepcopy(accessor)
            if 'bufferView' in accessor:
                accessor['bufferView'] += view_base
            if 'sparse' in accessor:
                for field in ('indices', 'values'):
                    accessor['sparse'][field]['bufferView'] += view_base
            model['accessors'].append(accessor)

        part_id = item['id']
        for material in part['materials']:
            role = material['name']
            model['materials'].append({**material, 'name': part_id + '_' + role, 'extras': {'palette': role}})
        mesh = deepcopy(part['meshes'][0])
        for primitive in mesh['primitives']:
            primitive['attributes'] = {name: idx + accessor_base for name, idx in primitive['attributes'].items()}
            for target in primitive.get('targets', []):
                for name in target:
                    target[name] += accessor_base
            primitive['indices'] += accessor_base
            primitive['material'] += material_base
        mesh['name'] = part_id
        part_index = len(model['meshes'])
        model['meshes'].append(mesh)
        skin = part['skins'][0]
        if item['slot'] == 'body':
            clean, retained, kind = dressed_body_indices(part, bytes_, part['meshes'][0])
            vertex_group = next(p for p in mesh['primitives'] if model['materials'][p['material']]['extras']['palette'] == 'skin')
            mesh['primitives'] = [vertex_group]
            binary += b'\0' * (-len(binary) % 4)
            view = len(model['bufferViews'])
            model['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(clean), 'target': 34963})
            binary += clean
            vertex_group['indices'] = len(model['accessors'])
            model['accessors'].append({'bufferView': view, 'componentType': kind, 'count': len(retained),
                                       'type': 'SCALAR', 'min': [min(retained)], 'max': [max(retained)]})
        model['skins'].append({
            'joints': [bone_ids[part['nodes'][idx]['name']] for idx in skin['joints']],
            'inverseBindMatrices': skin['inverseBindMatrices'] + accessor_base,
            'skeleton': bone_ids['hips']
        })
        model['scenes'][0]['nodes'].append(len(model['nodes']))
        model['nodes'].append({'name': part_id, 'mesh': part_index, 'skin': part_index, 'extras': {'part': part_id}})
    assert len(model['meshes']) >= 20
    model['buffers'] = [{'byteLength': len(binary)}]
    return model, bytes(binary)


def prepare_pet(path, cat):
    model, raw = read_glb(path)
    model['animations'] = [clip for clip in model['animations'] if clip['name'] in ('idle', 'walk')]
    if cat:
        scene = model['scenes'][model['scene']]
        scene['nodes'] = [idx for idx in scene['nodes'] if model['nodes'][idx]['name'] != 'cat_LOD1']
    model['asset']['copyright'] = (
        'Vuena Cute Pets Free, cat, CC0 1.0. Modified for Soochow Human Rights Island.' if cat else
        'Smooth Pets by Sneznyj 3D (sneznyj.com), CC BY 4.0. Modified for Soochow Human Rights Island.')
    binary = bytearray(raw)
    for image in model['images']:
        view = model['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        texture = Image.open(BytesIO(raw[start:start + view['byteLength']]))
        texture.thumbnail((512, 512), Image.Resampling.LANCZOS)
        encoded = BytesIO()
        texture.save(encoded, format='PNG', optimize=True)
        binary += b'\0' * (-len(binary) % 4)
        image['bufferView'] = len(model['bufferViews'])
        image['mimeType'] = 'image/png'
        model['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(encoded.getbuffer())})
        binary += encoded.getbuffer()
    model['buffers'][0]['byteLength'] = len(binary)
    return model, bytes(binary)


source, output = map(Path, sys.argv[1:3])
packer = sys.argv[3]
with TemporaryDirectory() as work:
    for name, (model, data) in [
        ('cozy-wardrobe', build_wardrobe(source)),
        ('cozy-cat-vuena', prepare_pet(source / 'animal_cat.glb', cat=True)),
        ('cozy-biscuit-puppy', prepare_pet(source / 'BiscuitPuppy.glb', cat=False))
    ]:
        prepared = Path(work) / (name + '.glb')
        write_glb(prepared, model, data)
        destination = output / prepared.name
        subprocess.run([packer, '-i', prepared, '-o', destination, '-c', '-kn', '-km', '-ke', '-vpf'], check=True)
        print(destination, destination.stat().st_size)
