"""Secuencia de desarme de un teléfono genérico (sin logo ni marcas de Apple).

Uso:   python teardown.py <escritorio|celular> <primero> <último> <paso> <escala> <muestras> <salida>
Salida: cuadros PNG con transparencia y anclas.json (posición en pantalla de cada pieza al final).
Necesita el paquete bpy. Después: node tools/render/export-teardown.mjs <salida>

Convención: teléfono en el plano XY, pantalla hacia +Z, medidas en centímetros.
"""
import bpy, json, math, os, random, sys
import numpy as np
from mathutils import Matrix, Quaternion, Vector

LAYOUT, FIRST, LAST, STEP, SCALE, SAMPLES, OUT = sys.argv[1], *map(int, sys.argv[2:5]), float(sys.argv[5]), int(sys.argv[6]), sys.argv[7]
FRAMES = 100
W, H, D = 7.15, 14.96, 0.84
rad = math.radians
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


# ---------- Materiales ----------
def lin(h):
    c = [int(h.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


_mats = {}
def mat(name, col, metal=0.0, rough=.4, coat=0.0, brushed=0.0, bump=0.0, scale=60):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(col)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = .04
    if brushed:
        b.inputs["Anisotropic"].default_value = brushed
    if bump:  # grano fino: rompe el aspecto de plástico liso
        tc, n, bp = (nt.nodes.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeBump"))
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 6
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = .02
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _mats[name] = m
    return m


FRAME = mat("marco", "#83ad97", 1, .22, brushed=.3)
INNER = mat("interior", "#7d9689", 1, .42, bump=.12, scale=90)
GLASS = mat("vidrio-trasero", "#1d5a40", .15, .3, .5)
BLACK = mat("vidrio-negro", "#050706", 0, .1, 1)
DARK = mat("oscuro", "#1a1f1d", .1, .5, bump=.1)
FLEX = mat("flex", "#2a221a", .1, .38, .4)
FLEXO = mat("flex-cobre", "#8a5a26", .35, .4, .4)
BATT = mat("bateria", "#17191a", .05, .42, .25, bump=.18, scale=5)
LABEL = mat("etiqueta", "#dfe4e1", 0, .6)
INK = mat("tinta", "#59625d", 0, .7)
PCB = mat("placa", "#0e2f22", .1, .42, .5)
STEEL = mat("acero", "#c3c9c6", 1, .3, brushed=.5, bump=.06, scale=200)
STEEL2 = mat("acero-mate", "#9aa19e", 1, .45, bump=.1, scale=120)
GOLD = mat("dorado", "#d0a24a", 1, .28)
COPPER = mat("cobre", "#b8713a", 1, .3)
CHIP = mat("chip", "#111413", 0, .45, .15)
CAP = mat("componente", "#a58d6c", .1, .5)
LENS = mat("lente", "#03060a", 0, .03, 1)
IRIS = mat("iris", "#173f63", .7, .1, 1)
BAND = mat("antena", "#a9c4b6", 0, .45)
MAGNET = mat("iman", "#6f7673", 1, .35)
HOLE = mat("hueco", "#020303", 0, .9)


# ---------- Geometría ----------
def finish(o, parent, loc=(0, 0, 0), bevel=0.0, seg=3, smooth=True):
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, "ANGLE", rad(50)
    if smooth:
        o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = False
    o.location, o.parent = loc, parent
    return o


def prism(pts, z0, z1, m, parent, loc=(0, 0, 0), bevel=0.0, seg=3):
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new("p")
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = bpy.data.objects.new("p", me)
    S.collection.objects.link(o)
    return finish(o, parent, loc, bevel, seg)


def rounded(w, h, r, seg=18, power=2 / 2.35):
    r = min(r, w / 2, h / 2)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = rad(a0 + 90 * i / seg)
            c, s = math.cos(a), math.sin(a)
            pts.append((cx + r * math.copysign(abs(c) ** power, c), cy + r * math.copysign(abs(s) ** power, s)))
    return pts


def shell(profile, m, parent):
    """Aro hueco: perfil cerrado de (retiro desde el borde, z, radio) recorriendo el contorno del equipo."""
    loops = [[(x, y, z) for x, y in rounded(W - 2 * i, H - 2 * i, r, 28)] for i, z, r in profile]
    n, k = len(loops[0]), len(loops)
    f = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % k) * n + (i + 1) % n, ((a + 1) % k) * n + i) for a in range(k) for i in range(n)]
    me = bpy.data.meshes.new("aro")
    me.from_pydata([v for l in loops for v in l], [], f)
    me.materials.append(m)
    o = bpy.data.objects.new("aro", me)
    S.collection.objects.link(o)
    return finish(o, parent)


def fillet(poly, r, seg=6):
    """Redondea las esquinas de un polígono cualquiera (placa en L)."""
    out = []
    for i, p in enumerate(poly):
        a, b, c = Vector(poly[i - 1]), Vector(p), Vector(poly[(i + 1) % len(poly)])
        d1, d2 = (a - b).normalized(), (c - b).normalized()
        s, e = b + d1 * r, b + d2 * r
        for k in range(seg + 1):
            t = k / seg
            out.append(tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e))
    return out


def box(w, h, d, m, parent, loc, r=.06, bevel=.02, seg=2):
    return prism(rounded(w, h, r, 5, 1), -d / 2, d / 2, m, parent, loc, bevel, seg)


def cyl(r, d, m, parent, loc, bevel=.02, n=64):
    return prism([(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)], -d / 2, d / 2, m, parent, loc, bevel)


def ring(r, tube, m, parent, loc, n=96, a0=0.0, a1=360.0, flat=1.0):
    """Toro completo o en arco; flat aplasta la sección."""
    closed = a1 - a0 >= 360
    k = 10
    v, f = [], []
    cols = n if closed else n + 1
    for i in range(cols):
        a = rad(a0 + (a1 - a0) * i / n)
        for j in range(k):
            b = 2 * math.pi * j / k
            q = r + tube * math.cos(b)
            v.append((q * math.cos(a), q * math.sin(a), tube * flat * math.sin(b)))
    for i in range(n):
        for j in range(k):
            f.append((i * k + j, ((i + 1) % cols) * k + j, ((i + 1) % cols) * k + (j + 1) % k, i * k + (j + 1) % k))
    if not closed:
        f += [tuple(range(k))[::-1], tuple(range(n * k, n * k + k))]
    me = bpy.data.meshes.new("t")
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = bpy.data.objects.new("t", me)
    S.collection.objects.link(o)
    return finish(o, parent, loc)


def ribbon(points, width, m, parent, across=(1, 0, 0), thick=.018):
    """Cable flex: cinta que sigue una curva suave por los puntos dados."""
    P = [Vector(p) for p in points]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    path = []
    for i in range(1, len(P) - 2):
        for k in range(10):
            t = k / 10
            a, b, c, d = P[i - 1:i + 3]
            path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-2])
    side = Vector(across).normalized() * width / 2
    v, f = [], []
    for i, p in enumerate(path):
        tan = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        nor = tan.cross(side).normalized() * thick / 2
        v += [p - side - nor, p + side - nor, p + side + nor, p - side + nor]
    for i in range(len(path) - 1):
        for j in range(4):
            f.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
    f += [(3, 2, 1, 0), tuple(len(v) - 4 + i for i in range(4))]
    me = bpy.data.meshes.new("r")
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = bpy.data.objects.new("r", me)
    S.collection.objects.link(o)
    return finish(o, parent)


def text(s, size, m, parent, loc):
    c = bpy.data.curves.new("txt", "FONT")
    c.body, c.size, c.align_x, c.extrude = s, size, "CENTER", .001
    c.materials.append(m)
    o = bpy.data.objects.new("txt", c)
    S.collection.objects.link(o)
    o.location, o.parent = loc, parent
    return o


def screw(parent, x, y, z, r=.11):
    cyl(r, .07, STEEL, parent, (x, y, z), .015, 28)
    cyl(r * .5, .02, HOLE, parent, (x, y, z + .032), 0, 5)


def connector(parent, x, y, z, w=.62, h=.24, rot=0.0):
    e = group(parent, (x, y, z))
    e.rotation_euler.z = rad(rot)
    box(w, h, .07, CHIP, e, (0, 0, 0), .04)
    box(w * .8, h * .38, .03, GOLD, e, (0, 0, .045), .02, .005)


def group(parent, loc=(0, 0, 0)):
    e = bpy.data.objects.new("g", None)
    S.collection.objects.link(e)
    e.location, e.parent = loc, parent
    return e


def wallpaper():
    w, h = 700, 1500
    y, x = np.mgrid[0:h, 0:w]
    u, v = x / w, y / h
    base, g, l = (np.array(lin(c)[:3]) for c in ("#0a1a13", "#287A50", "#d6f5df"))
    d = np.hypot(u - 1.15, (v - .12) * 2.1)
    t = np.zeros_like(u)
    for r0, wd, a in ((.55, .10, .9), (.86, .13, .75), (1.22, .17, .6), (1.62, .2, .45)):
        e = (d - r0) / wd
        t += a * np.where(e < 0, np.exp(-(e * 3.2) ** 2), np.exp(-(e * .9) ** 2))
    t = np.clip(t, 0, 1)[..., None]
    img = np.ones((h, w, 4), np.float32)
    img[..., :3] = base * (1 - t) + g * t + t ** 5 * l * .55
    im = bpy.data.images.new("w", w, h, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(img.ravel())
    im.update()
    m = bpy.data.materials.new("pantalla")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    ti, tc = nt.nodes.new("ShaderNodeTexImage"), nt.nodes.new("ShaderNodeTexCoord")
    ti.image = im
    nt.links.new(tc.outputs["Generated"], ti.inputs["Vector"])
    nt.links.new(ti.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.4
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Roughness"].default_value = .3
    b.inputs["Specular IOR Level"].default_value = .12  # con reflejo pleno, de costado la imagen se lava
    return m


# ---------- Piezas. Cada una vive en su grupo, en coordenadas del teléfono armado ----------
root = group(None)
parts = {}
def part(name, pivot=(0, 0, 0)):
    parts[name] = group(root, pivot)
    parts[name]["home"] = pivot
    return parts[name]


# Pantalla: vidrio, panel, respaldo metálico y flex
p = part("pantalla")
prism(rounded(W - .12, H - .12, 1.2), .33, .44, BLACK, p, bevel=.05, seg=5)
prism(rounded(W - .5, H - .5, 1.02), .441, .447, wallpaper(), p)
prism(rounded(1.95, .54, .27, 12, 1), .4475, .449, mat("isla", "#000000", 0, .15, 1), p, (0, H / 2 - .86, 0))
cyl(.13, .004, IRIS, p, (.62, H / 2 - .86, .45), 0, 40)
prism(rounded(W - .42, H - .42, 1.05), .25, .33, STEEL2, p, bevel=.02)

# Sensores frontales: cámara, proyector y luz ambiente en un soporte de acero
p = part("sensores", (0, 6.45, .16))
box(3.7, .82, .1, STEEL, p, (0, 0, 0), .12)
for x, r in ((-1.35, .27), (-.45, .2), (.55, .31), (1.35, .17)):
    cyl(r + .07, .16, DARK, p, (x, 0, .1), .02)
    cyl(r, .05, LENS, p, (x, 0, .19), .015)
    cyl(r * .45, .02, IRIS, p, (x, 0, .22), 0, 32)
ribbon([(-1.5, -.3, .02), (-1.6, -.75, .1), (-1.6, -1.25, .04)], .5, FLEXO, p)
connector(p, -1.6, -1.35, .06)

# Tapas de conectores con sus tornillos
p = part("tapas", (1.9, -.6, .2))
prism(fillet([(-.9, -1.5), (.95, -1.5), (.95, 1.2), (.2, 1.2), (.2, 1.75), (-.9, 1.75)], .12), -.03, .03, STEEL, p, bevel=.015)
box(1.1, .5, .02, STEEL2, p, (0, -.2, .035), .06, .005)
for x, y in ((-.7, -1.28), (.75, -1.28), (-.7, 1.5), (.75, .98)):
    screw(p, x, y, .06)

# Batería: celda, bordes sellados, etiqueta, tiras adhesivas y flex
p = part("bateria", (-1.4, -.52, 0))
prism(rounded(3.5, 7.9, .32), -.2, .2, BATT, p, bevel=.1, seg=6)
box(3.3, .34, .03, DARK, p, (0, 3.72, .2), .05)
box(2.75, 4.3, .008, LABEL, p, (0, -.35, .203), .12, 0)
text("Li-ion", .52, INK, p, (0, 1.05, .209))
text("Batería recargable", .2, INK, p, (0, .72, .209))
for i in range(9):
    box(2.2 - .35 * ((i * 5) % 4), .045, .002, INK, p, (-.12 * ((i * 5) % 4), .3 - i * .17, .209), .01, 0)
for i in range(16):
    box(.03 + .03 * (i * 7 % 3), .5, .002, INK, p, (-.95 + i * .125, -1.95, .209), .005, 0)
for x in (-.9, .9):
    box(.55, .5, .015, LABEL, p, (x, -4.05, -.12), .06, 0)
ribbon([(1.5, 1.3, .16), (1.85, 1.3, .26), (2.35, 1.3, .2)], .5, FLEX, p, (0, 1, 0))
connector(p, 2.45, 1.3, .21, .5, .24, 90)

# Placa lógica en L, con blindajes, chips y componentes chicos
p = part("placa", (1.6, .6, 0))
L = [(.55, -4.5), (3.2, -4.5), (3.2, 3.9), (.2, 3.9), (.2, 6.2), (-3.2, 6.2), (-3.2, 3.62), (.55, 3.62)]
L = [(x - 1.6, y - .6) for x, y in L]
prism(fillet(L, .16), -.14, -.04, PCB, p, bevel=.012, seg=2)
prism(fillet([(x * .985, y * .992) for x, y in L], .16), -.2, -.145, GOLD, p)
chips = [(.3, 2.15, 1.95, 1.7, STEEL), (.3, -.05, 1.75, 1.75, CHIP), (.3, -2.0, 1.95, 1.5, STEEL), (-.1, -3.75, 1.15, 1.1, CHIP),
         (-3.55, 4.55, 1.75, 1.35, STEEL), (-1.95, 4.3, .95, .95, CHIP)]
for x, y, w, h, m in chips:
    box(w, h, .17, m, p, (x, y, .045), .1 if m is STEEL else .03, .025)
    if m is STEEL:
        box(w - .28, h - .28, .008, STEEL2, p, (x, y, .134), .08, .004)
    else:
        text("LZ-%02d" % (int(abs(x * 7 + y * 3)) % 90 + 10), .2, INK, p, (x, y - .06, .132))
def free(x, y, w, h):
    inside = (-1.0 < x < 1.52 and -5.0 < y < 3.2) or (-4.7 < x < -1.5 and 3.15 < y < 5.5)
    return inside and all(abs(x - a) > (c + w) / 2 + .03 or abs(y - b) > (d + h) / 2 + .03 for a, b, c, d, _ in placed)
placed = list(chips)
for _ in range(2600):
    w, h = random.choice([(.09, .05), (.05, .09), (.14, .08), (.08, .14), (.2, .16), (.3, .22)])
    x, y = random.uniform(-4.7, 1.55), random.uniform(-5.0, 5.5)
    if free(x, y, w, h) and len(placed) < 330:
        placed.append((x, y, w, h, None))
        box(w, h, .05, random.choice([CAP, CAP, CHIP, STEEL2]), p, (x, y, -.015), .01, 0)
connector(p, 1.05, -3.6, 0, .5, .24, 90)
connector(p, .85, -4.75, 0, .7, .24)
for x, y in ((1.42, 3.05), (-.88, -4.9), (-4.6, 5.38), (-4.6, 3.2)):
    ring(.11, .03, GOLD, p, (x, y, -.03), 28)

# Cámaras traseras: módulo con tres lentes hacia atrás (gira al salir para mostrarlas)
CAMC = (1.82, 5.5, -.08)
p = part("camaras", CAMC)
prism(rounded(2.85, 2.8, .45), -.12, .2, STEEL2, p, bevel=.05)
prism(rounded(2.6, 2.55, .38), .2, .23, STEEL, p, bevel=.01)
for x, y, r in ((.66, .66, .62), (.66, -.66, .62), (-.68, 0, .62)):
    cyl(r, .3, DARK, p, (x, y, -.24), .04)
    ring(r - .05, .05, STEEL, p, (x, y, -.39), 72)
    cyl(r - .12, .04, LENS, p, (x, y, -.39), .015)
    ring(r * .52, .025, mat("aro", "#2b3330", .8, .25), p, (x, y, -.41), 64)
    cyl(r * .3, .02, IRIS, p, (x, y, -.415), .005, 48)
ribbon([(-1.2, -.9, .1), (-1.75, -.9, .22), (-2.2, -.9, .16)], .55, FLEXO, p, (0, 1, 0))
connector(p, -2.3, -.9, .18, .55, .24, 90)

# Motor háptico
p = part("haptico", (-1.95, -5.85, 0))
box(2.35, 1.55, .42, STEEL, p, (0, 0, 0), .16, .05)
box(1.7, .95, .015, STEEL2, p, (0, 0, .215), .1, .005)
for x in (-1.0, 1.0):
    screw(p, x, .6, .23, .09)
ribbon([(1.1, .35, .1), (1.45, .5, .2), (1.6, .95, .14)], .32, FLEXO, p, (.8, -.6, 0))

# Parlante inferior y auricular
p = part("parlante", (2.05, -5.85, 0))
prism(fillet([(-1.15, -.95), (1.2, -.95), (1.2, 1.05), (.1, 1.05), (.1, .7), (-1.15, .7)], .14), -.2, .2, DARK, p, bevel=.04)
box(1.5, .95, .02, STEEL2, p, (.05, -.15, .205), .1, .008)
for i in range(6):
    cyl(.045, .02, HOLE, p, (-.55 + i * .24, -.72, .205), 0, 20)
connector(p, .7, .82, .22, .45, .2)
p = part("auricular", (-1.0, 7.02, .1))
box(1.9, .4, .3, DARK, p, (0, 0, 0), .1, .03)
box(1.4, .16, .02, STEEL, p, (0, 0, .155), .05, .005)

# Puerto de carga USB-C con su flex y micrófonos
p = part("puerto", (0, -6.75, -.06))
box(1.02, .75, .34, STEEL, p, (0, -.1, 0), .15, .04)
prism(rounded(.9, .26, .13, 10, 1), -.02, .02, HOLE, p, (0, -.485, 0)).rotation_euler.x = rad(90)
ribbon([(.0, .2, .14), (0, .7, .2), (0, 1.15, .12), (.1, 1.75, .1)], .8, FLEX, p)
connector(p, .1, 1.85, .13, .75, .26)
for x in (-.72, .72):
    ribbon([(x * .5, .1, .05), (x, .12, .1), (x * 1.55, .1, .05)], .3, FLEX, p, (0, 1, 0))
    cyl(.15, .1, GOLD, p, (x * 1.6, .1, .08), .02, 32)

# Marco con fondo, líneas de antena, botones, torretas y perforaciones
p = part("marco")
shell([(0, -.27, 1.25), (.05, -.335, 1.22), (.16, -.36, 1.14), (.3, -.36, 1.06), (.3, .33, 1.06), (.27, .35, 1.08),
       (.12, .35, 1.15), (.05, .325, 1.22), (0, .26, 1.25)], FRAME, p)
prism(rounded(W - .44, H - .44, 1.05), -.31, -.285, INNER, p)
for s in (-1, 1):
    for y in (5.55, -5.55):
        box(.03, .12, D - .2, BAND, p, (s * (W / 2 - .008), y, -.015), .01, 0)
    box(.12, .03, D - .2, BAND, p, (s * 2.0, s * (H / 2 - .008), -.015), .01, 0)
for x, y, l in ((W / 2, 2.35, 1.5), (-W / 2, 3.3, .85), (-W / 2, 2.1, .85), (-W / 2, 4.6, .45)):
    box(.12, l, .27, FRAME, p, (x, y, 0), .05, .04)
for i in range(5):
    for s in (-1, 1):
        cyl(.075, .05, HOLE, p, (s * (1.25 + i * .28), -H / 2 + .005, 0), 0, 24).rotation_euler.x = rad(90)
for x, y in ((-3.05, 6.0), (3.05, 6.0), (-3.05, 3.55), (3.05, -4.75), (-3.05, -4.75), (.45, -4.75), (-3.0, -6.3), (3.0, -6.3), (.35, 3.75)):
    cyl(.17, .3, INNER, p, (x, y, -.15), .02, 32)
    cyl(.07, .02, HOLE, p, (x, y, .005), 0, 20)
for i in range(11):
    box(.12, .4, .12, INNER, p, ((-1) ** i * 3.3, -5.4 + i * 1.02, .02), .03, .01)
box(3.6, 8.0, .012, mat("grafito", "#2b302e", .3, .5, bump=.2), p, (-1.4, -.52, -.28), .2, 0)
prism(rounded(2.7, 2.65, .4), -.284, -.276, HOLE, p, (CAMC[0], CAMC[1], 0))

# Bobina de carga inalámbrica con anillo de imanes
p = part("bobina", (0, -.4, -.338))
cyl(2.05, .025, DARK, p, (0, 0, 0), .005, 96)
for i in range(11):
    ring(.75 + i * .105, .045, COPPER, p, (0, 0, .004), 110, flat=.45)
for i in range(18):
    ring(2.42, .17, MAGNET, p, (0, 0, 0), 8, i * 20 + 1.2, i * 20 + 18.8, .12)
box(.42, 1.7, .03, MAGNET, p, (0, -3.55, 0), .08, .01)
ribbon([(1.2, 1.4, .004), (1.9, 2.2, .004), (2.3, 3.0, .004)], .45, FLEXO, p, (.8, -.5, 0))

# Tapa trasera con el relieve de las cámaras
p = part("tapa")
prism(rounded(W - .12, H - .12, 1.2), -.47, -.37, GLASS, p, bevel=.05, seg=5)
prism(rounded(W - .75, 3.7, .95), -.62, -.46, GLASS, p, (0, 5.3, 0), bevel=.08, seg=5)
for x, y, r in ((.66, .66, .62), (.66, -.66, .62), (-.68, 0, .62)):
    cyl(r + .14, .16, FRAME, p, (CAMC[0] + x, CAMC[1] + y, -.68), .04)
    cyl(r, .04, LENS, p, (CAMC[0] + x, CAMC[1] + y, -.765), .01)
prism(rounded(W - .7, H - .7, 1.0), -.37, -.362, DARK, p)


# ---------- Coreografía ----------
# (desplazamiento final x, y, z; inicio y fin en la línea de tiempo; giro en Y)
MOVES = {
    "pantalla":  ((0, 0, 16.2), .02, .34, 0),
    "tapa":      ((0, 0, -16.6), .10, .42, 0),
    "bateria":   ((0, 0, 7.0), .32, .62, 0),
    "placa":     ((0, 0, 2.5), .40, .70, 0),
    "tapas":     ((0, 0, 11.6), .30, .62, 0),
    "sensores":  ((0, 0, 11.6), .58, .86, 0),
    "auricular": ((0, .55, 11.6), .62, .90, 0),
    "camaras":   ((-1.8, 0, -1.4), .60, .92, 180),
    "haptico":   ((0, -.35, 7.0), .62, .92, 0),
    "parlante":  ((0, -.35, 2.5), .65, .95, 0),
    "puerto":    ((0, 0, -1.6), .68, .98, 0),
    "bobina":    ((0, 0, -11.4), .64, .97, 0),
    "marco":     ((0, 0, -6.6), .22, .70, 0),
}
INSIDE = {"bateria", "placa", "tapas", "sensores", "auricular", "camaras", "haptico", "parlante", "puerto", "bobina"}
DESK = LAYOUT == "escritorio"
ZK = 1.0 if DESK else .76


def ease(t, a, b):
    t = min(1, max(0, (t - a) / (b - a)))
    return t * t * t * (t * (6 * t - 15) + 10)


def quat(yaw, tilt):
    """tilt 90: parado de frente a la cámara. tilt 0: acostado con la pantalla hacia arriba."""
    return Matrix.Rotation(rad(yaw), 4, "Z").to_quaternion() @ Matrix.Rotation(rad(tilt), 4, "X").to_quaternion()


START = quat(-26, 90)
END = quat(-55, 90) if DESK else quat(-32, 0)


def pose(t):
    root.rotation_mode = "QUATERNION"
    root.rotation_quaternion = START.slerp(END, ease(t, 0, .55 if DESK else .5))
    fz = MOVES["marco"][0][2] * ease(t, *MOVES["marco"][1:3])
    for name, o in parts.items():
        (x, y, z), a, b, spin = MOVES[name]
        e = ease(t, a, b)
        z = (fz + (z - MOVES["marco"][0][2]) * e if name in INSIDE else z * e) if name != "marco" else fz
        if name in INSIDE:  # sale del chasis en línea recta; recién después se acomoda a los costados
            e2 = ease(t, a + (b - a) * .45, b)
            x, y = x * e2, y * e2
            o.rotation_euler.y = rad(spin) * e2
        else:
            x, y = x * e, y * e
        h = o["home"]
        o.location = (h[0] + x, h[1] + y, h[2] + z * ZK)
    k = ease(t, 0, .5 if DESK else .3)
    # La cámara abre el plano mientras el equipo se despliega.
    cam.data.lens = CAM["lens"][0] + (CAM["lens"][1] - CAM["lens"][0]) * k
    cam.data.shift_x = CAM["shift"][0] * ease(t, .3, .56)
    cam.data.shift_y = CAM["shift"][1] * k
    cam.location = Vector(CAM["from"]).lerp(Vector(CAM["to"]), k)
    cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()


# ---------- Cámara, luces y render ----------
CAM = ({"from": (0, -70, 5), "to": (0, -70, 9), "lens": (82, 66), "shift": (0, 0)} if DESK
       else {"from": (0, -70, 5), "to": (0, -66.5, 21.5), "lens": (118, 79), "shift": (.12, -.026)})
S.render.resolution_x, S.render.resolution_y = (1440, 900) if DESK else (900, 1240)
S.render.resolution_percentage = round(SCALE * 100)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
cam.data.sensor_width = cam.data.sensor_height = 36
cam.data.sensor_fit = "HORIZONTAL" if DESK else "VERTICAL"
S.collection.objects.link(cam)
S.camera = cam


device = bpy.data.collections.new("equipo")
for o in list(S.collection.objects):
    if o.type in {"MESH", "FONT"}:
        device.objects.link(o)


def light(loc, target, w, h, power, col="#ffffff", shadow=False):
    l = bpy.data.lights.new("a", "AREA")
    l.energy, l.shape, l.size, l.size_y, l.color = power, "RECTANGLE", w, h, lin(col)[:3]
    o = bpy.data.objects.new("a", l)
    S.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    if not shadow:  # solo ilumina el equipo: el piso recibe una única sombra suave
        o.light_linking.receiver_collection = device


world = bpy.data.worlds.new("w")
S.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = lin("#f4faf7")
world.node_tree.nodes["Background"].inputs[1].default_value = .5
light((-24, -26, 26), (0, 0, 0), 16, 16, 7600)
light((30, -12, 12), (4, 0, 0), 5, 30, 5200)
light((0, 24, 24), (0, 0, 0), 26, 10, 3800, "#eefaf3")
light((-4, -40, -4), (0, 0, 0), 18, 8, 1500)
light((-3, -4, 34), (0, 0, 0), 26, 26, 3200, shadow=True)

floor = prism([(-120, -120), (120, -120), (120, 120), (-120, 120)], -.1, 0, mat("piso", "#ffffff", 0, .9), None, (0, 0, -9.3 if DESK else -17.5))
floor.is_shadow_catcher = True
floor.hide_render = not DESK  # en vertical las piezas flotan y la sombra quedaría cortada

S.render.engine = "CYCLES"
S.cycles.samples = SAMPLES
S.cycles.use_adaptive_sampling = True
S.cycles.adaptive_threshold = .05
S.cycles.use_denoising = True
S.cycles.max_bounces = 5
S.cycles.seed = 3  # ruido fijo: evita que titile entre cuadros
S.render.use_persistent_data = True
S.render.film_transparent = True
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_mode = "RGBA"
os.makedirs(OUT, exist_ok=True)

from bpy_extras.object_utils import world_to_camera_view
pose(1)
bpy.context.view_layer.update()
anchors = {}
for name, g in parts.items():
    pts = [world_to_camera_view(S, cam, o.matrix_world @ Vector(c)) for o in g.children_recursive if o.type == "MESH" for c in o.bound_box]
    xs, ys = [q.x for q in pts], [1 - q.y for q in pts]
    anchors[name] = [round(v * 100, 2) for v in (min(xs), min(ys), max(xs), max(ys))]
json.dump(anchors, open(f"{OUT}/anclas.json", "w"), indent=1)

for i in range(FIRST, LAST + 1, STEP):
    pose(i / (FRAMES - 1))
    S.render.filepath = f"{OUT}/{i:03d}.png"
    if not os.path.exists(S.render.filepath):  # permite retomar una tanda cortada
        bpy.ops.render.render(write_still=True)
