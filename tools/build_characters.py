"""Builds public/assets/characters.* from Microsoft Rocketbox (MIT) source files.
Usage: python tools/build_characters.py <rocketbox_raw_dir> <out_dir>   (needs: pip install bpy pillow numpy)
"""
import bpy, sys, os, json, glob, struct
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from PIL import Image, ImageDraw, ImageFilter
RAW, OUT = sys.argv[-2], sys.argv[-1]
os.makedirs(OUT + '/tex', exist_ok=True)
HEADS = ['Male_Adult_02','Male_Adult_04','Male_Adult_06','Male_Adult_08','Male_Adult_09','Male_Adult_10','Male_Adult_11','Male_Adult_12','Male_Adult_14','Male_Adult_16','Male_Adult_17','Male_Adult_20','Construction_Male_03','Medical_Male_01','Police_Male_01','Police_Male_05','Sports_Male_02','Sports_Male_03','Sports_Male_04']
BODIES = {'short': 'Male_Adult_09', 'long': 'Male_Adult_08'}
CLIPS = {'sprint':('m_run_fast_01',1,19,30),'run':('m_run_neutral',1,24,30),'walk':('m_walk_neutral',1,33,30),'idle1':('m_idle_neutral_01',1,240,15),'idle2':('m_idle_neutral_03',1,240,15),'look':('m_idle_look_around_01',1,140,15),'breathe':('m_idle_breathe_01',1,83,15),
 'cheer1':('m_cheer_01',1,220,20),'cheer2':('m_cheer_03',1,127,20),'cheer3':('m_cheer_04',1,203,20),'clap':('m_claphands_01',1,211,20),'sad':('m_gestic_listen_sad_01',1,240,15),'wait':('m_idle_waiting_01',1,240,15)}
def path(a): return glob.glob(f'{RAW}/Assets/Avatars/*/{a}')[0]
def tex(a, kind): return glob.glob(path(a) + f'/Textures/*_{kind}.tga')[0]
def load(f):
    before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f)
    return [o for o in bpy.data.objects if o not in before]
FACE = lambda n: n.startswith('Bip01') and not any(k in n for k in ('Pelvis','Spine','Neck','Head','Clavicle','UpperArm','Forearm','Hand','Finger','Thigh','Calf','Foot','Toe'))

bpy.ops.wm.read_factory_settings(use_empty=True)
rig = None; meshes = []
def take(avatar, wanted, name, keep=None):
    global rig
    objs = load(glob.glob(path(avatar) + f'/Export/{avatar}.fbx')[0])
    me = [o for o in objs if o.type == 'MESH'][0]; arm = [o for o in objs if o.type == 'ARMATURE'][0]
    out = []
    for suffix, matkey in wanted:
        o = me.copy(); o.data = me.data.copy(); bpy.context.scene.collection.objects.link(o)
        idx = [i for i, m in enumerate(o.data.materials) if m.name.split('.')[0].endswith(matkey)]
        if not idx: bpy.data.objects.remove(o); continue
        import bmesh
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != idx[0]], context='FACES')
        if keep and suffix == 'head':
            uv = bm.loops.layers.uv.active; seen = set(); kill = []
            for f in bm.faces:
                if f in seen: continue
                isl = []; st = [f]; seen.add(f)
                while st:
                    g = st.pop(); isl.append(g)
                    for e in g.edges:
                        for h in e.link_faces:
                            if h not in seen: seen.add(h); st.append(h)
                us = np.array([l[uv].uv[:] for g in isl for l in g.loops]); c = us.mean(0)
                if not keep(c[0], 1 - c[1]): kill += isl
            bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data); bm.free()
        # face bones become part of the head
        vg = o.vertex_groups; head = vg['Bip01 Head'].index; names = {g.index: g.name for g in vg}
        for v in o.data.vertices:
            w = {}
            for g in v.groups:
                n = names[g.group]; w['Bip01 Head' if FACE(n) else n] = w.get('Bip01 Head' if FACE(n) else n, 0) + g.weight
            for g in list(v.groups): vg[g.group].remove([v.index])
            for n, x in w.items(): vg[n].add([v.index], x, 'REPLACE')
        for g in [g for g in vg if FACE(g.name)]: vg.remove(g)
        o.data.materials.clear(); m = bpy.data.materials.new(name if suffix != 'hair' else 'hair_' + name); o.data.materials.append(m)
        o.name = f'{suffix}_{name}'; o.data.name = o.name
        for p in o.data.polygons: p.use_smooth = True
        out.append(o)
    bpy.data.objects.remove(me)
    if rig is None: rig = arm
    else:
        for o in out:
            for md in o.modifiers:
                if md.type == 'ARMATURE': md.object = rig
            mw = o.matrix_world.copy(); o.parent = rig; o.matrix_world = mw
        bpy.data.objects.remove(arm)
    meshes.extend(out); return out
b = {}
for k, a in BODIES.items(): b[k] = take(a, [('body', 'body')], k)[0]
HAT = {'Police_Male_01': lambda u, v: v < .66 or u < .36, 'Police_Male_05': lambda u, v: v < .62 or u < .36}
for a in HEADS: take(a, [('head', 'head'), ('hair', 'opacity')], a, HAT.get(a))
for o in list(bpy.data.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o)

# ---------- rest pose ----------
C = Matrix(((1,0,0),(0,0,1),(0,-1,0)))   # Blender Z-up to glTF Y-up
def q3(q): v = C @ Vector((q.x, q.y, q.z)); return (v.x, v.y, v.z, q.w)
BONES = [x.name for x in rig.data.bones if not FACE(x.name)]
rest = {n: (rig.matrix_world @ rig.data.bones[n].matrix_local).to_quaternion() for n in BONES}
bpy.context.view_layer.objects.active = rig; bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for eb in list(rig.data.edit_bones):
    if FACE(eb.name): rig.data.edit_bones.remove(eb)
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data_clear()
for o in bpy.data.objects: o.select_set(o == rig or o in meshes)
bpy.ops.export_scene.gltf(filepath=OUT + '/characters.glb', export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False, export_materials='PLACEHOLDER', export_skins=True, export_all_influences=False)

# ---------- clips: world rotation of each bone relative to the bind pose ----------
blob = bytearray(); index = {}
for name, (f, a, z, fps) in CLIPS.items():
    objs = load(f'{RAW}/anim/{f}.fbx'); arm = [o for o in objs if o.type == 'ARMATURE'][0]; sc = bpy.context.scene
    n = max(2, round((z - a) * fps / 30)); frames = []
    for i in range(n + 1):
        t = a + (z - a) * i / n; sc.frame_set(int(t), subframe=t - int(t))
        row = []
        for bn in BONES:
            d = (arm.matrix_world @ arm.pose.bones[bn].matrix).to_quaternion() @ rest[bn].inverted(); row += [round(c * 32767) for c in q3(d.normalized())]
        p = C @ (arm.matrix_world @ arm.pose.bones['Bip01 Pelvis'].matrix).to_translation(); frames.append((row, p))
    p0 = frames[0][1].copy(); p1 = frames[-1][1]; move = name in ('sprint', 'run', 'walk')
    off = len(blob)
    for i, (row, p) in enumerate(frames):
        s = i / n; bx = p0.x + (p1.x - p0.x) * s if move else p0.x; bz = p0.z + (p1.z - p0.z) * s if move else p0.z
        blob += struct.pack(f'<{len(row)}h', *row) + struct.pack('<3h', *[int(max(-3.2, min(3.2, c)) * 10000) for c in (p.x - bx, p.y, p.z - bz)])
        if (len(row) + 3) % 2: blob += b'\0\0'
    index[name] = dict(offset=off, frames=n + 1, fps=fps, stride=((len(BONES) * 4 + 3 + 1) // 2) * 4, speed=round(((p1 - p0).length) / ((z - a) / 30), 3), root=[round(c, 3) for c in p0])
    for o in objs: bpy.data.objects.remove(o)
open(OUT + '/clips.bin', 'wb').write(blob)

# ---------- textures ----------
def lin(c): c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
meta = dict(bones=BONES, clips=index, heads={}, bodies={})
for k, a in BODIES.items():
    S = 1024; im = Image.open(tex(a, 'body_color')).convert('RGB').resize((S, S), Image.LANCZOS); A = np.asarray(im).astype(float)
    m = b[k].data; vg = {g.index: g.name for g in b[k].vertex_groups}; uv = m.uv_layers.active.data
    lay = {n: Image.new('L', (S, S)) for n in ('foot', 'leg', 'arm', 'torso')}
    for p in m.polygons:
        w = {}
        for v in p.vertices:
            for g in m.vertices[v].groups: w[vg[g.group]] = w.get(vg[g.group], 0) + g.weight
        d = max(w, key=w.get); cx = np.mean([uv[l].uv[0] for l in p.loop_indices])
        r = 'foot' if ('Foot' in d or 'Toe' in d) else 'leg' if any(t in d for t in ('Thigh', 'Calf')) or ('Pelvis' in d and (cx < .31 or cx > .69)) else 'arm' if any(t in d for t in ('Arm', 'Hand', 'Finger', 'arm')) and (cx < .31 or cx > .69) else 'torso'
        pts = [(uv[l].uv[0] * S, (1 - uv[l].uv[1]) * S) for l in p.loop_indices]
        ImageDraw.Draw(lay[r]).polygon(pts, fill=255, outline=255)
    L = {n: np.asarray(i.filter(ImageFilter.MaxFilter(5))) > 0 for n, i in lay.items()}
    lum = A.mean(2); skinny = (A[..., 0] > A[..., 2] + 18) & (lum > 85)
    skinny = np.asarray(Image.fromarray((skinny * 255).astype('uint8')).filter(ImageFilter.MedianFilter(7))) > 127
    yy = np.arange(S)[:, None] / S; xx = np.arange(S)[None, :] / S; side = (xx < .31) | (xx > .69)
    foot = L['foot'] & ~L['arm'] & (yy > .6); leg = (L['leg'] | L['foot'] | L['torso']) & side & (yy < .45) & ~L['arm']; arm = L['arm'] & ~leg
    sleeve_end = .60 if k == 'short' else .735
    sleeve = arm & ~skinny & (yy < sleeve_end); torso = (L['torso'] | L['leg']) & ~arm & ~leg & ~foot; shirt = sleeve | torso
    blur = lambda x, r: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float)
    det = np.clip((lum + 12) / (blur(lum, 14) + 12), .72, 1.22)
    if k == 'short': det[int(.5*S):int(.86*S), int(.44*S):int(.60*S)] = 1.0
    det = 1 + (det - 1) * np.where(leg, .55, .9)
    out = A.copy(); cloth = shirt | leg
    out[cloth] = (det[..., None] * 150)[cloth]
    fl = np.clip((lum / max(1, np.percentile(lum[foot], 85))), .25, 1.05); out[foot] = (fl[..., None] * 200)[foot]
    if k == 'short':   # tattoo on one forearm
        y0, y1, x0, x1 = int(.70*S), int(.87*S), int(.07*S), int(.14*S); mir = A[y0:y1, S-x1:S-x0][:, ::-1]; out[y0:y1, x0:x1] = mir
    mask = np.zeros((S, S, 3), 'uint8'); mask[..., 0] = shirt * 255; mask[..., 1] = (leg & ~shirt) * 255; mask[..., 2] = (foot & ~shirt) * 255
    Image.fromarray(np.clip(out, 0, 255).astype('uint8')).save(f'{OUT}/tex/body_{k}.webp', quality=88)
    Image.fromarray(mask).filter(ImageFilter.GaussianBlur(.8)).save(f'{OUT}/tex/body_{k}_mask.webp', quality=92)
    Image.open(tex(a, 'body_normal')).convert('RGB').resize((S, S), Image.LANCZOS).save(f'{OUT}/tex/body_{k}_n.webp', quality=86)
    sk = arm & skinny & (yy > .76) & (yy < .84); meta['bodies'][k] = dict(skin=[round(float(x), 4) for x in lin(A[sk]).mean(0)])
for a in HEADS:
    im = Image.open(tex(a, 'head_color')).convert('RGB'); A = np.asarray(im.resize((512, 512)))
    im.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/tex/head_{a}.webp', quality=86)
    Image.open(tex(a, 'head_normal')).convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{OUT}/tex/head_{a}_n.webp', quality=84)
    o = glob.glob(path(a) + '/Textures/*_opacity_color.tga')
    if o: Image.open(o[0]).convert('RGBA').resize((512, 512), Image.LANCZOS).save(f'{OUT}/tex/hair_{a}.webp', quality=86)
    meta['heads'][a] = dict(skin=[round(float(x), 4) for x in lin(A[270:295, 210:300].reshape(-1, 3)).mean(0)], hair=bool(o))
json.dump(meta, open(OUT + '/characters.json', 'w'))
print('BONES', len(BONES), {k: (v['frames'], v['speed']) for k, v in index.items()}, {k: v['skin'] for k, v in meta['bodies'].items()})
