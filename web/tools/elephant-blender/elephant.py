"""Blender 腳本:用程式做一頭寫實的非洲象並算圖(透明背景的側面圖)。
風格:低面數寫實(low-poly realistic)——比例、光影是真象,表面是少量的平面小塊,不做皺褶貼圖。
--svg 檔名:不算圖,改輸出「幾何低多邊形」的 SVG(每個三角形一個純色小塊,光影照面的朝向上色,像插畫)。
用法:blender -b -P elephant.py -- --out /path/out.png --pose stand|eat|walk --phase 0.0 --samples 96 [--res 1600]
身體用 Skin 修改器從骨架(點與半徑)長出來,再細分、位移出皺褶;材質是灰褐色的皮膚加腳下的紅土。"""
import bpy, bmesh, math, sys, random
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default
OUT = arg('--out', '/tmp/elephant.png')
POSE = arg('--pose', 'stand')
PHASE = float(arg('--phase', '0'))
SAMPLES = int(arg('--samples', '64'))
SVG = arg('--svg', '')
YAW = float(arg('--yaw', '36'))
RES = int(arg('--res', '1280'))

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat_skin():
    m = bpy.data.materials.new('skin'); m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links
    for x in list(n): n.remove(x)
    out = n.new('ShaderNodeOutputMaterial'); bsdf = n.new('ShaderNodeBsdfPrincipled')
    tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['Object'], sep.inputs[0])
    # 下半身的紅土:越低越紅褐
    ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = 0.05; ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[0].color = (0.30, 0.17, 0.10, 1); ramp.color_ramp.elements[1].color = (0.27, 0.255, 0.245, 1)
    l.new(sep.outputs['Z'], ramp.inputs['Fac'])
    # 皮膚斑駁:低頻噪聲調色
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 5.0; noise.inputs['Detail'].default_value = 8
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[0].default_value = 0.18
    mix.inputs[7].default_value = (0.22, 0.2, 0.19, 1)
    l.new(ramp.outputs['Color'], mix.inputs[6]); l.new(noise.outputs['Fac'], mix.inputs[0])
    mix.inputs[0].default_value = 0.35
    l.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.92
    l.new(bsdf.outputs[0], out.inputs[0])
    return m

def mat_simple(name, color, rough=0.5, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color; b.inputs['Roughness'].default_value = rough
    if coat: b.inputs['Coat Weight'].default_value = coat
    return m

SKIN = mat_skin()
IVORY = mat_simple('ivory', (0.86, 0.8, 0.66, 1), 0.38)
NAIL = mat_simple('nail', (0.62, 0.56, 0.46, 1), 0.55)
EYE = mat_simple('eye', (0.03, 0.02, 0.015, 1), 0.08, 0.9)
HAIR = mat_simple('hair', (0.06, 0.05, 0.045, 1), 0.7)

# ---------- 骨架 ----------
def lerp(a, b, t): return a + (b - a) * t
def walk_offset(phase, off):  # 腿前後擺動(x 位移)與抬腳(z)
    a = math.sin((phase + off) * 2 * math.pi)
    lift = max(0.0, math.cos((phase + off) * 2 * math.pi))
    return 0.32 * a, 0.14 * lift

def build_skeleton():
    """非洲象的比例:肩高約 3.1,身長約肩高的 1.1 倍,頭大、耳朵大,腿是粗柱、膝下到地面約肩高的 45%,鼻子垂到地面。"""
    verts = []   # (x, y, z, rx, ry)
    edges = []
    def add(p, rx, ry=None):
        verts.append((p[0], p[1], p[2], rx, ry if ry is not None else rx)); return len(verts) - 1
    def chain(idx_list):
        for a, b in zip(idx_list, idx_list[1:]): edges.append((a, b))
    rump = add((-1.5, 0, 2.3), 0.92, 0.86)
    hip = add((-0.85, 0, 2.42), 1.0, 0.95)
    mid = add((0.15, 0, 2.38), 1.0, 0.96)
    sh = add((1.05, 0, 2.44), 1.0, 0.92)
    neck = add((1.55, 0, 2.52), 0.78, 0.72)
    head = add((2.02, 0, 2.62), 0.82, 0.74)
    face = add((2.62, 0, 2.26), 0.42, 0.38)
    brow = add((2.12, 0, 3.12), 0.45, 0.42)
    chain([rump, hip, mid, sh, neck, head, face]); edges.append((head, brow))
    legs = {}
    for name, x, off in (('fl', 1.0, 0.0), ('fr', 1.0, 0.5), ('bl', -1.05, 0.5), ('br', -1.05, 0.0)):
        side = 1 if name[1] == 'l' else -1
        dx, dz = (walk_offset(PHASE, off) if POSE == 'walk' else (0.0, 0.0))
        torso = sh if name[0] == 'f' else hip
        hh = add((x, side * 0.58, 1.9), 0.5, 0.48)
        k = add((x + dx * 0.5, side * 0.56, 1.05 + dz * 0.4), 0.37, 0.37)
        a = add((x + dx, side * 0.56, 0.42 + dz), 0.31, 0.31)
        f = add((x + dx + 0.05, side * 0.56, 0.13 + dz), 0.4, 0.34)
        chain([torso, hh, k, a, f]); legs[name] = (x + dx, side * 0.56, dz)
    up = 1.0 if POSE == 'eat' else 0.0
    pts = [(2.95, 0, 2.0), (lerp(3.0, 3.25, up), 0, lerp(1.5, 1.78, up)), (lerp(3.1, 3.4, up), 0, lerp(0.85, 1.35, up)), (lerp(3.04, 3.1, up), 0, lerp(0.38, 1.1, up)), (lerp(3.28, 2.8, up), 0, lerp(0.2, 1.45, up))]
    rad = [0.34, 0.3, 0.26, 0.21, 0.15]
    ti = [add(p, r, r * 0.95) for p, r in zip(pts, rad)]
    edges.append((face, ti[0])); chain(ti)
    return verts, edges, legs

verts, edges, legs = build_skeleton()
# 身體:每個骨架點放一顆橢球、每段骨架連一個圓錐,全部合併成一個,再用體素重新網格化成乾淨的單一曲面,最後減面
def prim_sphere(loc, scale):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=loc)
    o = bpy.context.active_object; o.scale = scale; return o
def prim_cone(p0, r0, p1, r1):
    d = Vector(p1) - Vector(p0); L = d.length
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r0, radius2=r1, depth=L, location=(Vector(p0) + Vector(p1)) / 2)
    o = bpy.context.active_object
    o.rotation_euler = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler(); return o
parts = []
for v in verts:
    parts.append(prim_sphere(v[:3], (v[3], v[4], v[3])))
for a_, b_ in edges:
    va, vb = verts[a_], verts[b_]
    parts.append(prim_cone(va[:3], (va[3] + va[4]) / 2, vb[:3], (vb[3] + vb[4]) / 2))
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
ob = bpy.context.active_object; ob.name = 'elephant'; me = ob.data
GEO = False
rm = ob.modifiers.new('Remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = float(arg('--voxel', '0.1')); rm.use_smooth_shade = False
dec = ob.modifiers.new('Low', 'DECIMATE'); dec.ratio = float(arg('--ratio', '0.1'))
ob.data.materials.append(SKIN)

# ---------- 耳朵 ----------
def make_ear(side):
    bm = bmesh.new()
    n = 10
    pts = []
    for i in range(n):
        t = i / n * 2 * math.pi
        up = max(0.0, math.sin(t))
        w = 0.6 * (0.8 + 0.4 * up)
        z = math.sin(t) * (0.8 if math.sin(t) > 0 else 1.05)
        pts.append((math.cos(t) * w, 0, z))
    vs = [bm.verts.new(p) for p in pts]; c = bm.verts.new((0.0, 0, 0))
    for i in range(n): bm.faces.new((c, vs[i], vs[(i + 1) % n]))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=0, use_grid_fill=True)
    # 耳朵彎成弧形、上緣較厚的邊
    for v in bm.verts:
        v.co.y += 0.18 * (v.co.x ** 2) * (1 if side > 0 else -1) * 0.8
        v.co.y += 0.06 * math.sin(v.co.z * 4)
    m = bpy.data.meshes.new('ear'); bm.to_mesh(m); bm.free()
    e = bpy.data.objects.new('ear', m); scene.collection.objects.link(e)
    e.location = (1.4, side * 0.7, 2.3)
    e.rotation_euler = Euler((0, math.radians(-8), math.radians(-24 * side)), 'XYZ')
    e.scale = (1.4, 1.4, 1.4)
    e.data.materials.append(SKIN)
    so = e.modifiers.new('Solid', 'SOLIDIFY'); so.thickness = 0.035
    
    return e
make_ear(1); make_ear(-1)

# ---------- 象牙、眼睛、趾甲、尾巴 ----------
def make_tusk(side):
    cu = bpy.data.curves.new('tusk', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.085; cu.bevel_resolution = 0; cu.resolution_u = 3; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
    pts = [(2.6, side * 0.3, 1.95), (3.25, side * 0.46, 1.5), (3.8, side * 0.42, 1.85)]
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = 1.0
    sp.bezier_points[2].radius = 0.18; sp.bezier_points[1].radius = 0.8
    o = bpy.data.objects.new('tusk', cu); scene.collection.objects.link(o); o.data.materials.append(IVORY); return o
make_tusk(1); make_tusk(-1)

def sphere(name, loc, scale, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale; o.data.materials.append(mat)
    return o
for side in (1, -1):
    sphere('eye', (2.38, side * 0.55, 2.66), (0.07, 0.06, 0.07), EYE)

tail = bpy.data.curves.new('tail', 'CURVE'); tail.dimensions = '3D'; tail.bevel_depth = 0.035; tail.resolution_u = 3
sp = tail.splines.new('BEZIER'); sp.bezier_points.add(2)
for bp, p in zip(sp.bezier_points, [(-2.2, 0, 2.3), (-2.45, 0.02, 1.55), (-2.4, 0.0, 0.85)]):
    bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
to = bpy.data.objects.new('tail', tail); scene.collection.objects.link(to); to.data.materials.append(SKIN)
for i in range(14):
    h = bpy.data.curves.new('hair', 'CURVE'); h.dimensions = '3D'; h.bevel_depth = 0.012; h.resolution_u = 1
    s2 = h.splines.new('BEZIER'); s2.bezier_points.add(1)
    a = random.uniform(-0.12, 0.12)
    for bp, p in zip(s2.bezier_points, [(-2.4, a * 0.3, 0.87), (-2.4 + a, a, 0.52 - random.random() * 0.12)]):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ho = bpy.data.objects.new('hair', h); scene.collection.objects.link(ho); ho.data.materials.append(HAIR)

# ---------- 地面(只接陰影)、光、相機 ----------
bpy.ops.mesh.primitive_plane_add(size=40, location=(0.6, 0, 0))
ground = bpy.context.active_object; ground.is_shadow_catcher = True
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.0; sun.angle = math.radians(2.5)
so_ = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so_); so_.rotation_euler = (math.radians(52), math.radians(8), math.radians(-48))
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links
wn['Background'].inputs[0].default_value = (0.62, 0.72, 0.86, 1); wn['Background'].inputs[1].default_value = 0.55
cam = bpy.data.cameras.new('cam'); cam.lens = 70
co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co); scene.camera = co
co.location = (0.55, -14.5, 1.6); co.rotation_euler = (math.radians(90), 0, 0)
if POSE == 'eat': co.location.z = 1.9


# ---------- 幾何低多邊形 SVG ----------
import hashlib
from bpy_extras.object_utils import world_to_camera_view

def hexc(c): return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v * 255)))) for v in c)
def mixc(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
SKIN_RAMP = [(0.0, (0.1, 0.13, 0.12)), (0.4, (0.33, 0.38, 0.33)), (0.75, (0.62, 0.66, 0.56)), (1.0, (0.9, 0.9, 0.8))]
IVORY_RAMP = [(0.0, (0.52, 0.46, 0.36)), (0.6, (0.86, 0.8, 0.66)), (1.0, (1.0, 0.97, 0.88))]
DARK_RAMP = [(0.0, (0.02, 0.02, 0.03)), (1.0, (0.2, 0.2, 0.24))]
AMBER = [(0.0, (0.55, 0.32, 0.08)), (1.0, (1.0, 0.78, 0.25))]
EAR_IN = (0.66, 0.5, 0.52)
DUST = (0.62, 0.45, 0.32)
def ramp(stops, t):
    t = max(0.0, min(1.0, t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1: return mixc(c0, c1, (t - t0) / (t1 - t0 or 1))
    return stops[-1][1]

def export_svg(path):
    deps = bpy.context.evaluated_depsgraph_get()
    cam = scene.camera
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 7.6
    ang = math.radians(YAW)
    R = 16.0; cx0 = 0.9
    cam.location = (cx0 + R * math.sin(ang), -R * math.cos(ang), 1.7)
    cam.data.shift_y = -0.04
    cam.rotation_euler = (math.radians(90), 0, ang)
    bpy.context.view_layer.update()
    W, H = 1400, 784
    scene.render.resolution_x, scene.render.resolution_y = W, H
    fwd = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    L = Vector((-0.62, -0.38, 0.68)).normalized()
    tris = []
    for ob in scene.objects:
        if ob.type not in {'MESH', 'CURVE'} or ob.name.startswith(('Plane',)) or ob is ground: continue
        ev = ob.evaluated_get(deps)
        me2 = ev.to_mesh(); me2.calc_loop_triangles()
        mw = ev.matrix_world
        kind = 'skin' if ob.name == 'elephant' else ob.name.split('.')[0]
        for tri in me2.loop_triangles:
            vs = [mw @ me2.vertices[i].co for i in tri.vertices]
            n = (vs[1] - vs[0]).cross(vs[2] - vs[0])
            if n.length < 1e-9: continue
            n.normalize()
            facing = n.dot(fwd)
            if kind in ('ear', 'tail', 'hair'):
                if facing > 0: n = -n  # 雙面:翻向鏡頭
            elif facing > 0.02: continue  # 背面
            else: pass
            if n.dot(fwd) > 0: n = -n
            cen = sum(vs, Vector()) / 3
            lam = max(0.0, n.dot(L))
            # 面向光 + 一點環境光;朝上的面更亮,朝下的更暗
            t = 0.08 + 0.95 * lam + 0.18 * n.z
            h = int(hashlib.md5(f'{ob.name}{tri.index}'.encode()).hexdigest()[:4], 16) / 65535.0
            t += (h - 0.5) * 0.09
            if kind == 'skin':
                col = ramp(SKIN_RAMP, t)
                low = max(0.0, min(1.0, (0.9 - cen.z) / 0.9))  # 腳邊沾紅土
                col = mixc(col, DUST, 0.5 * low * low)
            elif kind == 'ear':
                col = ramp(SKIN_RAMP, t)
                rr = math.hypot(cen.x - ob.location.x, cen.z - ob.location.z) / 1.2
                col = mixc(col, EAR_IN, max(0.0, 0.42 * (1.0 - rr)))
            elif kind in ('tusk',):
                col = ramp(IVORY_RAMP, t)
            elif kind == 'eye':
                col = ramp(AMBER, t + 0.2)
            elif kind == 'hair':
                col = ramp(DARK_RAMP, t)
            else:
                col = ramp(SKIN_RAMP, t)
            pts = []
            for v in vs:
                p = world_to_camera_view(scene, cam, v)
                pts.append((p.x * W, (1 - p.y) * H, p.z))
            depth = sum(p[2] for p in pts) / 3
            tris.append((depth, pts, col))
        ev.to_mesh_clear()
    tris.sort(key=lambda t: -t[0])  # 遠的先畫
    # 地面陰影:橢圓(以腳底的位置為準)
    sx = world_to_camera_view(scene, cam, Vector((0.0, 0, 0.0)))
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
           f'<ellipse cx="{sx.x * W:.1f}" cy="{(1 - sx.y) * H - 8:.1f}" rx="{W * 0.31:.0f}" ry="{H * 0.034:.0f}" fill="#3a2a18" opacity=".22"/>']
    for _, pts, col in tris:
        d = ' '.join(f'{x:.1f},{y:.1f}' for x, y, _ in pts)
        c = hexc(col)
        out.append(f'<polygon points="{d}" fill="{c}" stroke="{c}" stroke-width=".7" stroke-linejoin="round"/>')
    out.append('</svg>')
    open(path, 'w').write('\n'.join(out))
    print('SVG 三角形', len(tris), '->', path)

if SVG:
    export_svg(SVG)
    raise SystemExit
scene.render.engine = 'CYCLES'; scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    scene.cycles.device = 'GPU'
except Exception as e:
    print('GPU 不可用,用 CPU', e)
scene.render.film_transparent = True
scene.render.resolution_x = RES; scene.render.resolution_y = int(RES * 0.56)
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = OUT
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
bpy.ops.render.render(write_still=True)
print('已輸出', OUT)
