"""Renders public/assets/tex/people.webp: 32 Microsoft Rocketbox people (MIT) in 6 motion-captured poses each.
Usage: python tools/crowd_atlas.py <rocketbox_dir> <cast.txt> <work_dir> <part> <parts>   once per part, then
       python tools/crowd_atlas.py join <work_dir> <out.webp>          (needs: pip install bpy pillow)
Rows: seated, seated in another way, then two moments each of clapping and of cheering, so that switching between the two moves."""
import sys, os, math, random, glob
CW, CH, W, H = 128, 212, 1.4, 1.4 * 212 / 128
COLS, ROWS = 32, 6
if sys.argv[1] == 'join':
    from PIL import Image
    a = Image.new('RGBA', (COLS * CW, ROWS * CH))
    for i in range(COLS):
        for r in range(ROWS): a.paste(Image.open(f'{sys.argv[2]}/{i}_{r}.png'), (i * CW, r * CH))
    a.save(sys.argv[3], quality=84, method=6); a.resize((COLS * CW // 2, ROWS * CH // 2), Image.LANCZOS).save(sys.argv[3].replace('.webp', '_s.webp'), quality=84, method=6); sys.exit()
import bpy
from mathutils import Matrix, Vector
RAW, CAST, OUT, PART, PARTS = sys.argv[1], open(sys.argv[2]).read().split(), sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
os.makedirs(OUT, exist_ok=True); ANIM = f'{RAW}/Assets/Animations/all_animations_max_motextr_static/'
SIT = {'m': ['idle_neutral_01', 'idle_relaxed_01', 'idle_waiting_01', 'gestic_thoughtful', 'idle_look_around', 'idle_neutral_02', 'idle_touch_face', 'breathe_01'], 'f': ['idle_neutral_01', 'idle_relaxed_01', 'idle_waiting_01', 'gestic_thoughtful', 'idle_look_around', 'idle_neutral_02', 'idle_touch_face', 'idle_touch_hair']}
CHEER = {'m': ['cheer_01', 'cheer_03', 'cheer_04', 'cheer_05'], 'f': ['cheer_01', 'cheer_02', 'cheer_03', 'cheer_04', 'cheer_05']}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def load(f):
    b = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f); return [o for o in bpy.data.objects if o not in b]
def arm_of(objs): return [o for o in objs if o.type == 'ARMATURE'][0]
cache = {}
def clip(name):
    if name not in cache:
        objs = load(ANIM + name + '.max.fbx'); a = arm_of(objs)
        for o in objs: o.hide_render = True
        cache[name] = (a, a.animation_data.action.frame_range[:])
    return cache[name]
peaks = {}
def best(c, pick):
    """The frames of a cheer with the hands highest, spread apart so that people differ."""
    if c not in peaks:
        src, (f0, f1) = clip(c); v = []
        for f in range(int(f0) + 5, int(f1) - 12, 3): sc.frame_set(f); v.append((max((src.matrix_world @ src.pose.bones[f'Bip01 {h} Hand'].matrix.to_translation()).z for h in 'LR'), f))
        v.sort(reverse=True); out = []
        for z, f in v:
            if all(abs(f - g) > 14 for g in out): out.append(f)
        peaks[c] = out
    return peaks[c][pick % min(3, len(peaks[c]))]
def pose(arm, src):
    """Copies bone directions in world space, so any body can take any clip."""
    done = {}; inv = arm.matrix_world.inverted()
    for pb in arm.pose.bones:  # parents come first
        rest = pb.bone.matrix_local; base = done[pb.parent.name] @ pb.parent.bone.matrix_local.inverted() @ rest if pb.parent else rest
        want = base.copy(); s = src.pose.bones.get('Bip01' + pb.name[5:] if pb.name.startswith('Bip') else pb.name)
        if s:
            q = (inv @ src.matrix_world @ s.matrix).to_quaternion(); want = Matrix.LocRotScale(base.to_translation(), q, base.to_scale())
            if not pb.parent or pb.name[5:] in ('', ' Pelvis'): want.translation = (inv @ (src.matrix_world @ s.matrix)).to_translation()
        pb.matrix_basis = base.inverted() @ want; done[pb.name] = want
sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1
sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = CW, CH; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.82, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
for loc, e, size in [((-5, -7, 9), 900, 3), ((6, -5, 8), 420, 3)]:
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = H; co = bpy.data.objects.new('c', cam); co.location = (0, -10, H / 2 - 0.05); co.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(co); sc.camera = co
for i in range(COLS):
    if i % PARTS != PART or os.path.exists(f'{OUT}/{i}_{ROWS - 1}.png'): continue
    rnd = random.Random(i * 7 + 3); path = f'{RAW}/Assets/Avatars/{CAST[i]}'; name = os.path.basename(path); sex = 'f' if 'Female' in name else 'm'; child = 'Child' in name
    objs = load(f'{path}/Export/{name}.fbx'); arm = arm_of(objs); arm.animation_data_clear()
    for me in [o for o in objs if o.type == 'MESH']:
        for m in me.data.materials:
            kind = next((k for k in ('body', 'head', 'opacity') if k in m.name), 'body'); t = glob.glob(f'{path}/Textures/*_{kind}_color.tga')
            m.use_nodes = True; n = m.node_tree; n.nodes.clear(); out = n.nodes.new('ShaderNodeOutputMaterial'); b = n.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = 0.8; n.links.new(b.outputs[0], out.inputs[0])
            if t:
                x = n.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(t[0], check_existing=True); n.links.new(x.outputs[0], b.inputs['Base Color'])
                if kind == 'opacity': n.links.new(x.outputs[1], b.inputs['Alpha'])
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root); top = arm
    while top.parent: top = top.parent
    top.parent = root
    a, b = rnd.sample(SIT[sex], 2); cl = f'{sex}_claphands_0{1 + i % 2}'; ch = f'{sex}_{CHEER[sex][i % len(CHEER[sex])]}'; k1, k2 = 0.3 + rnd.random() * 0.4, 0.3 + rnd.random() * 0.4
    for r, (c, k, plus) in enumerate([(f'{sex}_sit_chair_{a}', rnd.random(), 0), (f'{sex}_sit_chair_{b}', rnd.random(), 0), (cl, k1, 0), (cl, k1, 5), (ch, k2, 0), (ch, k2, 9)]):
        src, (f0, f1) = clip(c); fr = int(f0 + (f1 - f0) * (0.1 + 0.8 * k)); fr = best(c, i % 3) if r > 3 else fr; sc.frame_set(fr + plus); root.rotation_euler = (0, 0, 0); root.location = (0, 0, 0); bpy.context.view_layer.update(); pose(arm, src); bpy.context.view_layer.update()
        P = arm.matrix_world @ next(b for b in arm.pose.bones if b.name.endswith('Pelvis')).matrix.to_translation(); feet = min((arm.matrix_world @ pb.matrix.to_translation()).z for pb in arm.pose.bones if 'Toe' in pb.name or 'Foot' in pb.name)
        yaw = (random.Random(i * 13 + r // 2).random() - 0.5) * (0.9 if r < 2 else 0.6); root.rotation_euler = (0, 0, yaw); c0, s0 = math.cos(yaw), math.sin(yaw); root.location = (-(P.x * c0 - P.y * s0), 0, 0.02 - feet if r > 1 else 0.02 - feet)
        sc.render.filepath = f'{OUT}/{i}_{r}.png'; bpy.ops.render.render(write_still=True)
    for o in objs + [root]: bpy.data.objects.remove(o)
print('done', PART)
