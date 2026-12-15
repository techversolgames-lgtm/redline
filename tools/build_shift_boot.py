"""Placeholder shift boot with the RedlineGoods option breakdown.

Not a measured RedlineGoods SKU. Proportions are generic.

Modes, as separate meshes:
- two-tone half: left half vs right half, one seam down the front and back
- two-tone quad: four panels, front+back one color and the two sides the other
- opposite thread: a stitch row on each side of the seam, each in the other panel's color
- joint stripes: ShiftBoot_JointStripes, sitting on the panel seams
- racing stripes: ShiftBoot_RacingStripes, a front-to-back pair
- piping: ShiftBoot_Piping, a leather welt in the seam (used instead of the stitch)
- shifter: ShiftBoot_Shaft + ShiftBoot_Knob
"""

import array
import math
import os
import struct
import time
import zlib

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = r"d:\Threejs projects\Redline"
MODEL_DIR = os.path.join(ROOT, "assets", "models", "shift-boot")
TEX_DIR = os.path.join(ROOT, "assets", "textures", "leather")
GLB_PATH = os.path.join(MODEL_DIR, "shift-boot.glb")
BLEND_PATH = os.path.join(MODEL_DIR, "shift-boot.blend")

LEATHER_Z0 = 0.004
ANGLES = 96
PROFILE_STEPS = 4
TEX_SIZE = 1024
FRONT = -math.pi / 2.0
# Front and back panels. Narrower than a full quadrant so the center gore reads like the MINI and Mustang photos.
QUAD_FRONT_HALF = 0.58

# dz, half-width, half-depth, corner exponent, rearward lean.
# Tall gathered sack, cinched onto the neck, opening through the bezel.
RAW = [
    (0.000, 0.058, 0.058, 2.0, 0.0),
    (0.016, 0.064, 0.056, 2.04, 0.0),
    (0.038, 0.060, 0.050, 2.08, 0.0),
    (0.062, 0.048, 0.040, 2.04, 0.0),
    (0.086, 0.034, 0.028, 2.02, 0.0),
    (0.106, 0.022, 0.019, 2.0, 0.0),
    (0.122, 0.014, 0.013, 2.0, 0.0),
    (0.134, 0.0083, 0.0080, 2.0, 0.0),
]
DECOR_Z0 = 0.018
DECOR_Z1 = 0.122
COLLAR_DZ = 0.128
RACE_WIDTH = 0.20
RACE_GAP = 0.045

RED = (0.64, 0.012, 0.010, 1.0)
BLACK = (0.012, 0.011, 0.012, 1.0)
YELLOW = (0.82, 0.46, 0.012, 1.0)
IVORY = (0.78, 0.68, 0.48, 1.0)
KNOB = (0.86, 0.86, 0.84, 1.0)
CHROME = (0.92, 0.93, 0.95, 1.0)

T0 = time.time()


def lap(label):
    print(f"{label}: {time.time() - T0:.1f}s", flush=True)


def smoother(edge0, edge1, x):
    span = edge1 - edge0
    if span <= 1e-8:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / span))
    return t * t * (3.0 - 2.0 * t)


def ang_dist(a, b):
    return abs((a - b + math.pi) % (2.0 * math.pi) - math.pi)


def superellipse(theta, hx, hy, n):
    c = math.cos(theta)
    s = math.sin(theta)
    e = 2.0 / n
    x = math.copysign(abs(c) ** e, c) * hx
    y = math.copysign(abs(s) ** e, s) * hy
    return x, y


def sample_at_dz(dz):
    if dz <= RAW[0][0]:
        return RAW[0]
    if dz >= RAW[-1][0]:
        return RAW[-1]
    for i in range(len(RAW) - 1):
        z0 = RAW[i][0]
        z1 = RAW[i + 1][0]
        if z0 <= dz <= z1:
            t = (dz - z0) / (z1 - z0)
            a = RAW[i]
            b = RAW[i + 1]
            return tuple(a[k] * (1.0 - t) + b[k] * t for k in range(5))
    return RAW[-1]


def quad_seams():
    return [
        (FRONT - QUAD_FRONT_HALF) % (2.0 * math.pi),
        (FRONT + QUAD_FRONT_HALF) % (2.0 * math.pi),
        (FRONT + math.pi - QUAD_FRONT_HALF) % (2.0 * math.pi),
        (FRONT + math.pi + QUAD_FRONT_HALF) % (2.0 * math.pi),
    ]


def half_seams():
    return [
        FRONT % (2.0 * math.pi),
        (FRONT + math.pi) % (2.0 * math.pi),
    ]


def tone_material(mid, kind):
    """1 = front/back (or the right half). 0 = the two side panels (or the left half)."""
    rel = (mid - FRONT) % (2.0 * math.pi)
    if kind == "half":
        return 1 if rel < math.pi else 0
    if ang_dist(mid, FRONT) <= QUAD_FRONT_HALF + 1e-4:
        return 1
    if ang_dist(mid, (FRONT + math.pi) % (2.0 * math.pi)) <= QUAD_FRONT_HALF + 1e-4:
        return 1
    return 0


def ring_point(theta, sample):
    height = RAW[-1][0]
    t = max(0.0, min(1.0, sample[0] / height))
    fade = math.sin(math.pi * t)
    # One soft bulge per quadrant. Quad seams sit in the valleys between panels.
    pleat = math.cos(4.0 * (theta - FRONT)) * 0.0065 * fade
    pleat += math.sin(2.0 * (theta - FRONT) + 0.5) * 0.0022 * fade
    x, y = superellipse(theta, max(0.004, sample[1] + pleat), max(0.004, sample[2] + pleat * 0.9), sample[3])
    return Vector((x, y, LEATHER_Z0 + sample[0]))


def surface_frame(sample, theta):
    point = ring_point(theta, sample)
    tangent = ring_point(theta + 0.03, sample) - point
    above = ring_point(theta, sample_at_dz(min(RAW[-1][0], sample[0] + 0.006))) - point
    normal = tangent.cross(above)
    outward = Vector((point.x, point.y - sample[4], 0.0))
    if normal.length < 1e-8 or normal.dot(outward) < 0.0:
        normal = outward + Vector((0.0, 0.0, 0.25))
    normal.normalize()
    return point, normal


def purge():
    names = []
    for obj in list(bpy.data.objects):
        if obj.name.startswith("ShiftBoot") or obj.name in {"PreviewGround", "Cube", "Light"} or obj.name.startswith("SB_"):
            names.append(obj.name)
            bpy.data.objects.remove(obj, do_unlink=True)
    col = bpy.data.collections.get("ShiftBoot")
    if col is not None:
        bpy.data.collections.remove(col)
    for mat in list(bpy.data.materials):
        if mat.name.startswith("SB_"):
            bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        if img.name.startswith("SB_"):
            bpy.data.images.remove(img)
    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    print("removed", names, flush=True)


def hash2(ix, iy, seed):
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    n = (n ^ (n >> 16)) & 0xFFFFFFFF
    return n / 4294967295.0


def value_noise(x, y, period, seed):
    px = x * period
    py = y * period
    x0 = int(math.floor(px)) % period
    y0 = int(math.floor(py)) % period
    x1 = (x0 + 1) % period
    y1 = (y0 + 1) % period
    fx = px - math.floor(px)
    fy = py - math.floor(py)
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)
    v00 = hash2(x0, y0, seed)
    v10 = hash2(x1, y0, seed)
    v01 = hash2(x0, y1, seed)
    v11 = hash2(x1, y1, seed)
    return (v00 * (1.0 - sx) + v10 * sx) * (1.0 - sy) + (v01 * (1.0 - sx) + v11 * sx) * sy


def leather_height(x, y):
    octaves = ((6, 11, 0.22), (16, 23, 0.28), (42, 47, 0.28), (108, 71, 0.22))
    total = 0.0
    weight = 0.0
    for period, seed, amp in octaves:
        total += value_noise(x, y, period, seed) * amp
        weight += amp
    return total / weight


def write_png(path, width, height, rgba):
    raw = bytearray()
    row = width * 4
    for y in range(height):
        raw.append(0)
        start = y * row
        raw.extend(rgba[start : start + row])

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    with open(path, "wb") as handle:
        handle.write(png)


def build_textures():
    os.makedirs(TEX_DIR, exist_ok=True)
    paths = {
        "albedo": os.path.join(TEX_DIR, "leather_albedo.png"),
        "normal": os.path.join(TEX_DIR, "leather_normal.png"),
        "rough": os.path.join(TEX_DIR, "leather_roughness.png"),
    }
    if all(os.path.exists(path) and os.path.getsize(path) > 0 for path in paths.values()):
        print("reuse textures", flush=True)
        return paths
    size = TEX_SIZE
    height_map = array.array("f", [0.0]) * (size * size)
    for y in range(size):
        row = y * size
        for x in range(size):
            height_map[row + x] = leather_height(x / size, y / size)
    albedo = bytearray(size * size * 4)
    normal = bytearray(size * size * 4)
    rough = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            h = height_map[y * size + x]
            shade = int(max(0, min(255, (0.80 + 0.20 * h) * 255)))
            i = (y * size + x) * 4
            albedo[i : i + 4] = bytes((shade, shade, shade, 255))
            left = height_map[y * size + (x - 1) % size]
            right = height_map[y * size + (x + 1) % size]
            down = height_map[((y - 1) % size) * size + x]
            up = height_map[((y + 1) % size) * size + x]
            dx = (right - left) * 4.5
            dy = (up - down) * 4.5
            nx, ny, nz = -dx, -dy, 1.0
            length = math.sqrt(nx * nx + ny * ny + nz * nz)
            normal[i] = int((nx / length * 0.5 + 0.5) * 255)
            normal[i + 1] = int((ny / length * 0.5 + 0.5) * 255)
            normal[i + 2] = int((nz / length * 0.5 + 0.5) * 255)
            normal[i + 3] = 255
            rv = int(max(0.40, min(0.84, 0.50 + (1.0 - h) * 0.22)) * 255)
            rough[i : i + 4] = bytes((rv, rv, rv, 255))
    write_png(paths["albedo"], size, size, albedo)
    write_png(paths["normal"], size, size, normal)
    write_png(paths["rough"], size, size, rough)
    return paths


FONT = {
    "1": ("01110", "00100", "00100", "00100", "00100", "00100", "01110"),
    "2": ("11110", "00001", "00001", "01110", "10000", "10000", "11111"),
    "3": ("11110", "00001", "00001", "01110", "00001", "00001", "11110"),
    "4": ("00010", "00110", "01010", "10010", "11111", "00010", "00010"),
    "5": ("11111", "10000", "10000", "11110", "00001", "00001", "11110"),
    "6": ("01110", "10000", "10000", "11110", "10001", "10001", "01110"),
    "R": ("11110", "10001", "10001", "11110", "10100", "10010", "10001"),
}


def paint(buf, size, x, y, rgb):
    if x < 0 or y < 0 or x >= size or y >= size:
        return
    i = (y * size + x) * 4
    buf[i : i + 4] = bytes((rgb[0], rgb[1], rgb[2], 255))


def fill_rect(buf, size, x0, y0, x1, y1, rgb):
    for y in range(max(0, y0), min(size, y1)):
        for x in range(max(0, x0), min(size, x1)):
            paint(buf, size, x, y, rgb)


def draw_glyph(buf, size, left, top, char, scale, rgb):
    rows = FONT[char]
    for row, bits in enumerate(rows):
        for col, bit in enumerate(bits):
            if bit != "1":
                continue
            fill_rect(
                buf, size,
                left + col * scale, top + row * scale,
                left + (col + 1) * scale, top + (row + 1) * scale,
                rgb,
            )


def build_knob_textures():
    """White ball. The 6-speed gate is drawn for the crown, with a white margin."""
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, "knob_shift.png")
    size = TEX_SIZE
    white = (244, 244, 242)
    ink = (22, 22, 22)
    buf = bytearray(size * size * 4)
    for i in range(0, len(buf), 4):
        buf[i : i + 4] = bytes((white[0], white[1], white[2], 255))
    cx = size // 2
    gate_gap = int(size * 0.118)
    gates = (cx - gate_gap, cx, cx + gate_gap)
    mid = cx + int(size * 0.01)
    arm = int(size * 0.145)
    top, bot = mid - arm, mid + arm
    thick = max(14, size // 58)
    fill_rect(buf, size, gates[0] - int(size * 0.07), mid - thick // 2, gates[2] + int(size * 0.07), mid + thick // 2, ink)
    for gate in gates:
        fill_rect(buf, size, gate - thick // 2, top, gate + thick // 2, bot, ink)
    scale = max(12, size // 78)
    glyph_w = 5 * scale
    glyph_h = 7 * scale
    for gate, char in zip(gates, ("1", "3", "5")):
        draw_glyph(buf, size, gate - glyph_w // 2, top - glyph_h - scale, char, scale, ink)
    for gate, char in zip(gates, ("2", "4", "6")):
        draw_glyph(buf, size, gate - glyph_w // 2, bot + scale, char, scale, ink)
    draw_glyph(buf, size, gates[0] - int(size * 0.07) - glyph_w - scale, mid - glyph_h // 2, "R", scale, ink)
    write_png(path, size, size, buf)
    return {"albedo": path}


def load_image(name, path, non_color):
    img = bpy.data.images.load(path, check_existing=False)
    img.name = name
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    img.pack()
    return img


def set_socket(node, names, value):
    for name in names:
        socket = node.inputs.get(name)
        if socket is not None:
            socket.default_value = value
            return


def leather_material(name, color, images):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(node for node in nt.nodes if node.type == "BSDF_PRINCIPLED")
    set_socket(bsdf, ["Metallic"], 0.0)
    set_socket(bsdf, ["Roughness"], 0.55)
    set_socket(bsdf, ["IOR"], 1.45)
    set_socket(bsdf, ["Specular IOR Level"], 0.22)
    set_socket(bsdf, ["Specular Tint"], (0.72, 0.58, 0.46, 1))
    set_socket(bsdf, ["Sheen Weight"], 0.06)
    set_socket(bsdf, ["Sheen Roughness"], 0.5)
    set_socket(bsdf, ["Coat Weight"], 0.0)
    albedo = nt.nodes.new("ShaderNodeTexImage")
    albedo.image = images["albedo"]
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    factor = mix.inputs.get("Factor")
    if factor is not None and factor.type == "VALUE":
        factor.default_value = 1.0
    color_inputs = [socket for socket in mix.inputs if socket.type == "RGBA"]
    color_inputs[0].default_value = color
    nt.links.new(albedo.outputs["Color"], color_inputs[1])
    color_out = mix.outputs.get("Result_Color") or next(socket for socket in mix.outputs if socket.type == "RGBA")
    nt.links.new(color_out, bsdf.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeTexImage")
    rough.image = images["rough"]
    nt.links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
    nimg = nt.nodes.new("ShaderNodeTexImage")
    nimg.image = images["normal"]
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.8
    nt.links.new(nimg.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    mat.use_backface_culling = True
    return mat


def knob_material(name, image):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(node for node in nt.nodes if node.type == "BSDF_PRINCIPLED")
    set_socket(bsdf, ["Metallic"], 0.0)
    set_socket(bsdf, ["Roughness"], 0.32)
    set_socket(bsdf, ["Specular IOR Level"], 0.4)
    set_socket(bsdf, ["Coat Weight"], 0.12)
    set_socket(bsdf, ["Coat Roughness"], 0.18)
    albedo = nt.nodes.new("ShaderNodeTexImage")
    albedo.image = image
    albedo.interpolation = "Linear"
    albedo.extension = "EXTEND"
    nt.links.new(albedo.outputs["Color"], bsdf.inputs["Base Color"])
    mat.use_backface_culling = True
    return mat


def plain_material(name, color, roughness, sheen=0.0, specular=0.5, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    set_socket(bsdf, ["Base Color"], color)
    set_socket(bsdf, ["Metallic"], metallic)
    set_socket(bsdf, ["Roughness"], roughness)
    set_socket(bsdf, ["Specular IOR Level"], specular)
    set_socket(bsdf, ["Sheen Weight"], sheen)
    set_socket(bsdf, ["Coat Weight"], 0.0)
    mat.use_backface_culling = True
    return mat


def mix_color_socket(mat):
    mix = next(node for node in mat.node_tree.nodes if node.type == "MIX")
    return next(socket for socket in mix.inputs if socket.type == "RGBA" and not socket.is_linked)


def new_mesh_object(collection, name, mesh, material, option):
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if material is not None:
        if len(mesh.materials) == 0:
            mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.update()
    obj["option"] = option
    return obj


def apply_modifiers(obj):
    deps = bpy.context.evaluated_depsgraph_get()
    new_mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps), depsgraph=deps)
    old = obj.data
    obj.modifiers.clear()
    obj.data = new_mesh
    if old.users == 0:
        bpy.data.meshes.remove(old)


def build_shell(collection, mat_side, mat_center, kind):
    samples = []
    for i in range(len(RAW) - 1):
        a, b = RAW[i], RAW[i + 1]
        for step in range(PROFILE_STEPS):
            t = step / PROFILE_STEPS
            samples.append(tuple(a[k] * (1.0 - t) + b[k] * t for k in range(5)))
    samples.append(RAW[-1])
    seams = quad_seams() if kind == "quad" else half_seams()
    angles = [2.0 * math.pi * i / ANGLES for i in range(ANGLES)]
    angles.extend(seams)
    angles = sorted(set(round(angle, 5) for angle in angles))
    bm = bmesh.new()
    verts = []
    for sample in samples:
        verts.append([bm.verts.new(ring_point(angle, sample)) for angle in angles])
    count = len(angles)
    for i in range(len(samples) - 1):
        for j in range(count):
            j2 = (j + 1) % count
            face = bm.faces.new((verts[i][j], verts[i][j2], verts[i + 1][j2], verts[i + 1][j]))
            span = (angles[j2] - angles[j]) % (2.0 * math.pi)
            mid = (angles[j] + span * 0.5) % (2.0 * math.pi)
            face.material_index = tone_material(mid, kind)
    bm.normal_update()
    probe = max(bm.verts, key=lambda vert: vert.co.x)
    if probe.normal.x < 0.0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new("ShiftBoot_Shell")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_side)
    mesh.materials.append(mat_center)
    obj = bpy.data.objects.new("ShiftBoot_Shell", mesh)
    collection.objects.link(obj)
    modifier = obj.modifiers.new("Solidify", "SOLIDIFY")
    modifier.thickness = 0.0015
    modifier.offset = -1.0
    modifier.use_rim = True
    if hasattr(modifier, "use_even_offset"):
        modifier.use_even_offset = True
    apply_modifiers(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    print("shell", len(obj.data.polygons), flush=True)
    return obj


def wrinkle(obj):
    for vert in obj.data.vertices:
        fade = smoother(LEATHER_Z0 + 0.03, LEATHER_Z0 + 0.05, vert.co.z)
        fade *= 1.0 - smoother(LEATHER_Z0 + 0.11, LEATHER_Z0 + 0.125, vert.co.z)
        if fade <= 0.0:
            continue
        sample = sample_at_dz(vert.co.z - LEATHER_Z0)
        ox = vert.co.x
        oy = vert.co.y - sample[4]
        mag = math.hypot(ox, oy) or 1.0
        push = math.sin(vert.co.x * 48.0 + vert.co.z * 36.0) * math.sin(vert.co.y * 22.0)
        push *= 0.0011 * fade
        vert.co.x += ox / mag * push
        vert.co.y += oy / mag * push
    obj.data.update()


def assign_uv(obj):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    layer = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        raw = []
        for loop in face.loops:
            co = loop.vert.co
            u = (math.atan2(co.y, co.x) + math.pi) / (2.0 * math.pi)
            raw.append(u)
            loop[layer].uv = (u, co.z / 0.12)
        if max(raw) - min(raw) > 0.5:
            for loop in face.loops:
                if loop[layer].uv.x < 0.5:
                    loop[layer].uv.x += 1.0
        for loop in face.loops:
            u, v = loop[layer].uv
            loop[layer].uv = (u * 2.0, v * 2.2)
    bm.to_mesh(mesh)
    bm.free()


def split_leather(shell, collection, mat_side, mat_center, names, options):
    source = shell.data

    def extract(mat_index, name, material, option):
        bm = bmesh.new()
        bm.from_mesh(source)
        doomed = [face for face in bm.faces if face.material_index != mat_index]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        loose = [vert for vert in bm.verts if not vert.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        return new_mesh_object(collection, name, mesh, material, option)

    side = extract(0, names[0], mat_side, options[0])
    center = extract(1, names[1], mat_center, options[1])
    bpy.data.objects.remove(shell, do_unlink=True)
    if source.users == 0:
        bpy.data.meshes.remove(source)
    print("side", len(side.data.polygons), "center", len(center.data.polygons), flush=True)
    return side, center


def closest_hit(objects, origin, direction, distance):
    direction = direction.normalized()
    best = None
    for obj in objects:
        hit, loc, normal, _index = obj.ray_cast(origin, direction, distance=distance)
        if not hit:
            continue
        dist = (loc - origin).length
        if best is None or dist < best[0]:
            best = (dist, loc.copy(), normal.normalized())
    if best is None:
        return None
    return best[1], best[2]


def snap(objects, point, normal, push):
    # Stay on the designed seam. A raycast walks onto the next pleat and pulls piping off the joint.
    return point + normal * push, normal


def add_band(bm, objects, theta0, theta1, dz0, dz1, push, steps=22):
    cols = []
    for i in range(steps):
        dz = dz0 + (dz1 - dz0) * i / (steps - 1)
        sample = sample_at_dz(dz)
        col = []
        for theta in (theta0, theta1):
            point, normal = surface_frame(sample, theta)
            loc, nrm = snap(objects, point, normal, push)
            col.append(bm.verts.new(loc))
        cols.append(col)
    for i in range(len(cols) - 1):
        a, b = cols[i], cols[i + 1]
        bm.faces.new((a[0], a[1], b[1], b[0]))


def finish_band(bm, collection, name, material, option):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for face in bm.faces:
        center = face.calc_center_median()
        if face.normal.x * center.x + face.normal.y * center.y < 0.0:
            face.normal_flip()
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return new_mesh_object(collection, name, mesh, material, option)


def build_joint_stripes(collection, material, leather):
    bm = bmesh.new()
    half = 0.05
    for seam in quad_seams():
        add_band(bm, leather, seam - half, seam + half, DECOR_Z0, DECOR_Z1, 0.0011)
    return finish_band(bm, collection, "ShiftBoot_JointStripes", material, "jointStripes")


def racing_edges():
    edges = []
    for facing in (FRONT, FRONT + math.pi):
        edges.extend((
            facing - RACE_GAP - RACE_WIDTH,
            facing - RACE_GAP,
            facing + RACE_GAP,
            facing + RACE_GAP + RACE_WIDTH,
        ))
    return edges


def build_racing_stripes(collection, material, leather):
    bm = bmesh.new()
    for facing in (FRONT, FRONT + math.pi):
        add_band(
            bm, leather,
            facing - RACE_GAP - RACE_WIDTH, facing - RACE_GAP,
            DECOR_Z0, DECOR_Z1, 0.0012, steps=28,
        )
        add_band(
            bm, leather,
            facing + RACE_GAP, facing + RACE_GAP + RACE_WIDTH,
            DECOR_Z0, DECOR_Z1, 0.0012, steps=28,
        )
    return finish_band(bm, collection, "ShiftBoot_RacingStripes", material, "racingStripes")


def build_racing_stitches(collection, material, leather):
    bm = bmesh.new()
    for theta in racing_edges():
        stitches_along(bm, leather, theta, DECOR_Z0 + 0.002, DECOR_Z1 - 0.002, 0.0007)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new("ShiftBoot_Stitching_Racing")
    bm.to_mesh(mesh)
    bm.free()
    return new_mesh_object(collection, "ShiftBoot_Stitching_Racing", mesh, material, "racingThread")


def add_tube(bm, points, radius, sides=8):
    if len(points) < 2:
        return
    frames = []
    up = Vector((0.0, 0.0, 1.0))
    for i, point in enumerate(points):
        if i == 0:
            tangent = points[1] - point
        elif i == len(points) - 1:
            tangent = point - points[i - 1]
        else:
            tangent = points[i + 1] - points[i - 1]
        if tangent.length < 1e-8:
            continue
        tangent.normalize()
        side = tangent.cross(up)
        if side.length < 1e-6:
            side = Vector((1.0, 0.0, 0.0))
        side.normalize()
        radial = tangent.cross(side).normalized()
        ring = []
        for s in range(sides):
            angle = 2.0 * math.pi * s / sides
            ring.append(bm.verts.new(point + (side * math.cos(angle) + radial * math.sin(angle)) * radius))
        frames.append(ring)
    for i in range(len(frames) - 1):
        for s in range(sides):
            j = (s + 1) % sides
            bm.faces.new((frames[i][s], frames[i][j], frames[i + 1][j], frames[i + 1][s]))


def build_piping(collection, material, leather):
    bm = bmesh.new()
    for seam in quad_seams():
        points = []
        for i in range(28):
            dz = DECOR_Z0 + (DECOR_Z1 - DECOR_Z0) * i / 27.0
            point, normal = surface_frame(sample_at_dz(dz), seam)
            loc, _nrm = snap(leather, point, normal, 0.0007)
            points.append(loc)
        add_tube(bm, points, 0.0023, sides=8)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new("ShiftBoot_Piping")
    bm.to_mesh(mesh)
    bm.free()
    return new_mesh_object(collection, "ShiftBoot_Piping", mesh, material, "piping")


def add_stitch(bm, center, tangent, normal):
    tangent = tangent - normal * tangent.dot(normal)
    if tangent.length < 1e-8:
        return
    tangent.normalize()
    side = normal.cross(tangent)
    if side.length < 1e-8:
        return
    side.normalize()
    normal = tangent.cross(side).normalized()
    radius = 0.00075
    length = 0.0030
    sides = 5
    rings = []
    for end in (-length * 0.5, length * 0.5):
        ring = []
        for i in range(sides):
            angle = 2.0 * math.pi * i / sides
            pos = center + tangent * end + (normal * math.cos(angle) + side * math.sin(angle)) * radius
            ring.append(bm.verts.new(pos))
        rings.append(ring)
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))


def stitches_along(bm, objects, theta, dz0, dz1, push):
    points = []
    normals = []
    for i in range(36):
        dz = dz0 + (dz1 - dz0) * i / 35.0
        point, normal = surface_frame(sample_at_dz(dz), theta)
        loc, nrm = snap(objects, point, normal, push)
        points.append(loc)
        normals.append(nrm)
    spacing = 0.0038
    distance = spacing * 0.5
    for i in range(len(points) - 1):
        seg = points[i + 1] - points[i]
        seglen = seg.length
        if seglen < 1e-8:
            continue
        direction = seg / seglen
        traveled = 0.0
        while distance <= seglen - traveled + 1e-9:
            traveled += distance
            if traveled > seglen:
                break
            add_stitch(bm, points[i] + direction * traveled, direction, normals[i])
            distance = spacing
        distance -= seglen - traveled


def build_stitches(collection, mat_on_center, mat_on_side, leather):
    made = []
    groups = (
        ("ShiftBoot_Stitching_OnCenter", mat_on_center, "oppositeThreadOnCenter", -1.0),
        ("ShiftBoot_Stitching_OnSide", mat_on_side, "oppositeThreadOnSide", 1.0),
    )
    for name, material, option, direction in groups:
        bm = bmesh.new()
        for seam in quad_seams():
            # direction -1 sits toward the dark panel, +1 toward the side panel
            toward_front = -1.0 if ang_dist(seam, FRONT) < ang_dist(seam, FRONT + math.pi / 2.0) else 1.0
            theta = seam + toward_front * direction * 0.055
            stitches_along(bm, leather, theta, DECOR_Z0, DECOR_Z1, 0.00045)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        made.append(new_mesh_object(collection, name, mesh, material, option))
    collar = bmesh.new()
    count = 22
    points = []
    normals = []
    for i in range(count):
        theta = 2.0 * math.pi * i / count
        point, normal = surface_frame(sample_at_dz(COLLAR_DZ), theta)
        loc, nrm = snap(leather, point, normal, 0.0002)
        points.append(loc)
        normals.append(nrm)
    for i in range(count):
        j = (i + 1) % count
        add_stitch(collar, points[i], points[j] - points[i], normals[i])
    bmesh.ops.recalc_face_normals(collar, faces=list(collar.faces))
    mesh = bpy.data.meshes.new("ShiftBoot_Stitching_Collar")
    collar.to_mesh(mesh)
    collar.free()
    made.append(new_mesh_object(collection, "ShiftBoot_Stitching_Collar", mesh, mat_on_side, "collarThread"))
    return made


def build_tone_stitches(collection, material, leather, seams, name, option):
    """Same thread color on both sides of every seam, as in the two-tone photos."""
    bm = bmesh.new()
    for seam in seams:
        stitches_along(bm, leather, seam - 0.048, DECOR_Z0, DECOR_Z1, 0.0004)
        stitches_along(bm, leather, seam + 0.048, DECOR_Z0, DECOR_Z1, 0.0004)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return new_mesh_object(collection, name, mesh, material, option)


def build_bezel(collection, material):
    # Chrome console ring. The boot rises through the opening.
    profile = [
        (0.000, 0.063),
        (0.010, 0.063),
        (0.012, 0.068),
        (0.014, 0.076),
        (0.0142, 0.082),
        (0.010, 0.084),
        (0.002, 0.084),
        (0.000, 0.078),
    ]
    bm = revolve(profile, segments=128, caps=False)
    mesh = bpy.data.meshes.new("ShiftBoot_BaseTrim")
    bm.to_mesh(mesh)
    bm.free()
    return new_mesh_object(collection, "ShiftBoot_BaseTrim", mesh, material, "trim")


def add_cylinder(bm, p0, p1, radius, segments=28):
    axis = p1 - p0
    quat = axis.to_track_quat("Z", "Y")
    rings = []
    for end in (0.0, 1.0):
        center = p0.lerp(p1, end)
        ring = []
        for i in range(segments):
            angle = 2.0 * math.pi * i / segments
            local = quat @ Vector((math.cos(angle) * radius, math.sin(angle) * radius, 0.0))
            ring.append(bm.verts.new(center + local))
        rings.append(ring)
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    bm.faces.new(tuple(reversed(rings[0])))
    bm.faces.new(tuple(rings[1]))


def revolve(profile, segments=72, caps=True):
    bm = bmesh.new()
    rings = []
    for z, radius in profile:
        ring = []
        span = max(radius, 0.0002)
        for i in range(segments):
            angle = 2.0 * math.pi * i / segments
            ring.append(bm.verts.new((math.cos(angle) * span, math.sin(angle) * span, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segments):
            nxt = (s + 1) % segments
            bm.faces.new((rings[i][s], rings[i][nxt], rings[i + 1][nxt], rings[i + 1][s]))
    if caps and profile[0][1] > 0.001:
        bm.faces.new(tuple(reversed(rings[0])))
    if caps and profile[-1][1] > 0.001:
        bm.faces.new(tuple(rings[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    limit = math.radians(52.0)
    for edge in bm.edges:
        if len(edge.link_faces) == 2 and edge.calc_face_angle() > limit:
            edge.smooth = False
    return bm


def build_shifter(collection, metal, knob_mat, neck_mat):
    # MINI-style stick: matte neck the leather closes around, then a turned chrome collar and ball.
    neck_profile = [
        (0.030, 0.0062),
        (0.110, 0.0068),
        (0.136, 0.0072),
        (0.150, 0.0076),
        (0.156, 0.0080),
    ]
    neck_bm = revolve(neck_profile, segments=64)
    neck_mesh = bpy.data.meshes.new("ShiftBoot_Neck")
    neck_bm.to_mesh(neck_mesh)
    neck_bm.free()
    neck = new_mesh_object(collection, "ShiftBoot_Neck", neck_mesh, neck_mat, "shifter")

    # Turned collar: two rings and a groove, flat on top so the ball can sit on it.
    shaft_profile = [
        (0.148, 0.0070),
        (0.151, 0.0090),
        (0.1532, 0.0114),
        (0.1552, 0.0116),
        (0.1564, 0.0084),
        (0.1578, 0.0112),
        (0.1596, 0.0120),
        (0.1610, 0.0120),
    ]
    shaft_bm = revolve(shaft_profile, segments=128)
    shaft_mesh = bpy.data.meshes.new("ShiftBoot_Shaft")
    shaft_bm.to_mesh(shaft_mesh)
    shaft_bm.free()
    shaft = new_mesh_object(collection, "ShiftBoot_Shaft", shaft_mesh, metal, "shifter")

    radius = 0.027
    center_z = 0.1610 + radius - 0.0032
    knob_bm = bmesh.new()
    bmesh.ops.create_uvsphere(
        knob_bm,
        u_segments=96,
        v_segments=48,
        radius=radius,
        calc_uvs=True,
    )
    bmesh.ops.translate(knob_bm, verts=list(knob_bm.verts), vec=(0.0, 0.0, center_z))
    uv_layer = knob_bm.loops.layers.uv.active or knob_bm.loops.layers.uv.new("UVMap")
    center = Vector((0.0, 0.0, center_z))
    # Planar project from above so the gate sits on the crown, readable from the front.
    cap_z = radius * 0.48
    reach = math.sqrt(max(radius * radius - cap_z * cap_z, 1e-8))
    scale = reach / 0.46
    for face in knob_bm.faces:
        face.smooth = True
        rel = face.calc_center_median() - center
        for loop in face.loops:
            if rel.z >= cap_z:
                point = loop.vert.co - center
                loop[uv_layer].uv = (0.5 + point.x / scale, 0.5 + point.y / scale)
            else:
                loop[uv_layer].uv = (0.01, 0.01)
    knob_mesh = bpy.data.meshes.new("ShiftBoot_Knob")
    knob_bm.to_mesh(knob_mesh)
    knob_bm.free()
    knob = new_mesh_object(collection, "ShiftBoot_Knob", knob_mesh, knob_mat, "shifter")
    return neck, shaft, knob


def studio():
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.70, 0.72, 0.76, 1)
    bg.inputs["Strength"].default_value = 0.34

    def area(name, location, energy, size, color):
        light = bpy.data.lights.new(name, "AREA")
        light.energy = energy
        light.size = size
        light.color = color
        obj = bpy.data.objects.new(name, light)
        scene.collection.objects.link(obj)
        obj.location = Vector(location)
        direction = Vector((0.0, 0.0, 0.11)) - obj.location
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    area("SB_Key", (0.55, -0.42, 0.48), 9.0, 0.6, (1.0, 0.96, 0.90))
    area("SB_Fill", (-0.50, -0.48, 0.28), 2.8, 0.7, (0.82, 0.86, 1.0))
    area("SB_Rim", (-0.10, 0.62, 0.36), 5.0, 0.3, (1.0, 0.94, 0.88))
    area("SB_Top", (0.0, -0.05, 0.72), 1.6, 0.45, (1.0, 0.98, 0.96))

    cam = bpy.data.objects.get("Camera")
    if cam is None:
        cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
        scene.collection.objects.link(cam)
    cam.location = Vector((0.20, -0.58, 0.30))
    aim = Vector((0.0, 0.0, 0.13)) - cam.location
    cam.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 85
    cam.data.clip_start = 0.01
    scene.camera = cam
    ground = plain_material("SB_Ground", (0.30, 0.29, 0.28, 1), 0.9, specular=0.15)
    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0.0, 0.0, 0.0))
    plane = bpy.context.active_object
    plane.name = "PreviewGround"
    plane.data.materials.append(ground)
    try:
        scene.view_settings.view_transform = "AgX"
    except TypeError:
        pass
    ee = getattr(scene, "eevee", None)
    if ee is not None and hasattr(ee, "use_raytracing"):
        ee.use_raytracing = True
    if ee is not None and hasattr(ee, "taa_render_samples"):
        ee.taa_render_samples = 28


def shown(obj, visible):
    obj.hide_viewport = not visible
    obj.hide_render = not visible


def render_to(path):
    scene = bpy.context.scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 760
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    print("rendered", path, flush=True)


def export_glb(root, objects):
    os.makedirs(MODEL_DIR, exist_ok=True)
    export_objects = [root, *objects]
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in export_objects:
        obj.hide_viewport = False
        obj.hide_render = False
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    op = bpy.ops.export_scene.gltf
    allowed = {prop.identifier for prop in op.get_rna_type().properties}
    kwargs = {
        "filepath": GLB_PATH,
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_yup": True,
        "export_texcoords": True,
        "export_normals": True,
        "export_materials": "EXPORT",
        "export_extras": True,
        "export_image_format": "AUTO",
    }
    with bpy.context.temp_override(active_object=root, selected_objects=export_objects):
        op(**{key: value for key, value in kwargs.items() if key in allowed})
    print("glb", os.path.getsize(GLB_PATH), flush=True)


def save_blend():
    os.makedirs(MODEL_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, copy=True)


def main():
    purge()
    paths = build_textures()
    knob_paths = build_knob_textures()
    images = {
        "albedo": load_image("SB_leather_albedo", paths["albedo"], False),
        "rough": load_image("SB_leather_rough", paths["rough"], True),
        "normal": load_image("SB_leather_normal", paths["normal"], True),
    }
    knob_image = load_image("SB_knob_shift", knob_paths["albedo"], False)
    mat_side = leather_material("SB_Leather_Side", RED, images)
    mat_center = leather_material("SB_Leather_Center", BLACK, images)
    mat_stripe = leather_material("SB_JointStripe", YELLOW, images)
    mat_racing = leather_material("SB_RacingStripe", RED, images)
    mat_piping = leather_material("SB_Piping", IVORY, images)
    mat_thread_center = plain_material("SB_Thread_OnCenter", (0.85, 0.04, 0.02, 1.0), 0.38, sheen=0.12, specular=0.3)
    mat_thread_side = plain_material("SB_Thread_OnSide", BLACK, 0.42, sheen=0.05, specular=0.25)
    mat_thread_racing = plain_material("SB_Thread_Racing", (0.78, 0.76, 0.70, 1.0), 0.4, sheen=0.08, specular=0.3)
    mat_thread_tone = plain_material("SB_Thread_Tone", (0.92, 0.90, 0.84, 1.0), 0.35, sheen=0.1, specular=0.28)
    mat_chrome = plain_material("SB_Chrome", CHROME, 0.045, specular=0.5, metallic=1.0)
    mat_knob = knob_material("SB_Knob", knob_image)
    mat_neck = plain_material("SB_Neck", (0.015, 0.014, 0.014, 1.0), 0.62, specular=0.2)

    collection = bpy.data.collections.new("ShiftBoot")
    bpy.context.scene.collection.children.link(collection)
    shell = build_shell(collection, mat_side, mat_center, "quad")
    wrinkle(shell)
    assign_uv(shell)
    side, center = split_leather(
        shell, collection, mat_side, mat_center,
        ("ShiftBoot_SideLeather", "ShiftBoot_CenterPanel"),
        ("twoToneQuadSide", "twoToneQuadCenter"),
    )
    half_shell = build_shell(collection, mat_side, mat_center, "half")
    wrinkle(half_shell)
    assign_uv(half_shell)
    half_left, half_right = split_leather(
        half_shell, collection, mat_side, mat_center,
        ("ShiftBoot_HalfLeft", "ShiftBoot_HalfRight"),
        ("twoToneHalfLeft", "twoToneHalfRight"),
    )
    leather = [side, center]
    half_leather = [half_left, half_right]
    bpy.context.view_layer.update()
    stripes = build_joint_stripes(collection, mat_stripe, leather)
    racing = build_racing_stripes(collection, mat_racing, leather)
    piping = build_piping(collection, mat_piping, leather)
    stitch_center, stitch_side, stitch_collar = build_stitches(
        collection, mat_thread_center, mat_thread_side, leather
    )
    stitch_quad = build_tone_stitches(
        collection, mat_thread_tone, leather, quad_seams(),
        "ShiftBoot_Stitching_Quad", "twoToneQuadThread",
    )
    stitch_half = build_tone_stitches(
        collection, mat_thread_tone, half_leather, half_seams(),
        "ShiftBoot_Stitching_Half", "twoToneHalfThread",
    )
    stitch_racing = build_racing_stitches(collection, mat_thread_racing, leather)
    trim = build_bezel(collection, mat_chrome)
    neck, shaft, knob = build_shifter(collection, mat_chrome, mat_knob, mat_neck)
    lap("built")

    root = bpy.data.objects.new("ShiftBoot_Root", None)
    collection.objects.link(root)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.04
    root["placeholder"] = True
    root["note"] = "Generic placeholder. Not a measured RedlineGoods boot."
    parts = {
        "side": side,
        "center": center,
        "half_left": half_left,
        "half_right": half_right,
        "stripes": stripes,
        "racing": racing,
        "piping": piping,
        "stitch_center": stitch_center,
        "stitch_side": stitch_side,
        "stitch_collar": stitch_collar,
        "stitch_quad": stitch_quad,
        "stitch_half": stitch_half,
        "stitch_racing": stitch_racing,
        "trim": trim,
        "neck": neck,
        "shaft": shaft,
        "knob": knob,
    }
    for obj in parts.values():
        obj.parent = root
    kit = list(parts.values())
    studio()
    export_glb(root, kit)

    side_color = mix_color_socket(mat_side)
    center_color = mix_color_socket(mat_center)
    red = tuple(side_color.default_value)
    black = tuple(center_color.default_value)

    hardware = (shaft, knob, trim, neck)

    def show_mode(names, leather_set):
        for obj in parts.values():
            shown(obj, obj in names or obj in hardware or obj in leather_set)
        for obj in names:
            shown(obj, True)

    show_mode([stitch_quad, stitch_collar], (side, center))
    render_to(os.path.join(MODEL_DIR, "preview-twotone.png"))
    render_to(os.path.join(MODEL_DIR, "preview-twotone-quad.png"))

    show_mode([stitch_half, stitch_collar], (half_left, half_right))
    render_to(os.path.join(MODEL_DIR, "preview-twotone-half.png"))

    side_color.default_value = black
    center_color.default_value = black
    show_mode([stripes, stitch_center, stitch_side, stitch_collar], (side, center))
    render_to(os.path.join(MODEL_DIR, "preview-stripes.png"))

    show_mode([racing, stitch_racing, stitch_collar], (side, center))
    render_to(os.path.join(MODEL_DIR, "preview-racing.png"))

    side_color.default_value = red
    center_color.default_value = black
    show_mode([piping], (side, center))
    render_to(os.path.join(MODEL_DIR, "preview-piping.png"))

    show_mode([stitch_quad, stitch_collar], (side, center))
    save_blend()
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"
            area.spaces.active.shading.type = "MATERIAL"
    lap("done")


if __name__ == "__main__":
    main()
