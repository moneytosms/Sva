"""Procedural Ayu, following assets/masters/ayu.svg."""

from math import cos, pi, sin, sqrt, tau

import bpy
from common import LOOP_FRAMES, plush
from mathutils import Vector

HEAD_Z = 1.80
HEAD_X, HEAD_Y, HEAD_HEIGHT = 1.065, 0.70, 0.76


def sphere(name, center, axes, material, parent, detail=(48, 24)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=detail[0], ring_count=detail[1], location=center)
    obj = bpy.context.object
    obj.name = name
    obj.scale = axes
    obj.parent = parent
    obj.data.materials.append(material)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def face_front(x, z):
    return -HEAD_Y * sqrt(1 - (x / HEAD_X) ** 2 - ((z - HEAD_Z) / HEAD_HEIGHT) ** 2)


def face_detail(name, x, z, axes, material, parent):
    front = face_front(x, z)
    obj = sphere(name, (x, front - 0.005, z), axes, material, parent)
    normal = Vector((x / HEAD_X**2, front / HEAD_Y**2, (z - HEAD_Z) / HEAD_HEIGHT**2))
    obj.rotation_euler = normal.to_track_quat("-Y", "Z").to_euler()
    return obj


def smile(material, parent):
    curve = bpy.data.curves.new("Smile arc", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.022
    curve.bevel_resolution = 4
    curve.use_fill_caps = True
    arc = curve.splines.new("POLY")
    arc.points.add(24)
    for i, point in enumerate(arc.points):
        x = -0.129 + 0.258 * i / 24
        z = HEAD_Z - 0.215 + 0.057 * (x / 0.129) ** 2
        point.co = (x, face_front(x, z) - 0.019, z, 1)
    obj = bpy.data.objects.new("Smile", curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(material)
    for x in (-0.129, 0.129):
        z = HEAD_Z - 0.158
        sphere("Smile end", (x, face_front(x, z) - 0.019, z), (0.022, 0.022, 0.022), material, parent)


def sweep(points, t):
    a, b, c, d = points
    u = 1 - t
    center = a * u**3 + b * (3 * u**2 * t) + c * (3 * u * t**2) + d * t**3
    tangent = (b - a) * u**2 + (c - b) * (2 * u * t) + (d - c) * t**2
    return center, tangent


def frond(name, points, width, material, parent, *, scallops=0.0, thickness=0.74):
    points = [Vector(point) for point in points]
    origin = points[0]
    vertices, faces, tint = [], [], []
    rings, sides = 48, 16
    for ring in range(rings + 1):
        t = ring / rings
        center, tangent = sweep(points, t)
        across = Vector((-tangent.z, 0, tangent.x)).normalized()
        depth = tangent.cross(across).normalized()
        radius = width * max(0.025, sin(pi * t) ** 0.37)
        # Soft scallops translate the SVG gill filaments into the petal silhouette.
        fringe = 1 + scallops * sin(6 * tau * t) * sin(pi * t) ** 2
        amount = max(0.0, min(1.0, (t - 0.52) / 0.43))
        for side in range(sides):
            angle = tau * side / sides
            vertices.append(center - origin + across * (fringe * radius * cos(angle)) + depth * (radius * thickness * sin(angle)))
            tint.append(amount * amount * (3 - 2 * amount))

    for ring in range(rings):
        for side in range(sides):
            here = ring * sides + side
            nxt = ring * sides + (side + 1) % sides
            faces.append((here, nxt, nxt + sides, here + sides))
    faces.extend((tuple(reversed(range(sides))), tuple(range(rings * sides, (rings + 1) * sides))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    attribute = mesh.attributes.new("surface_tint", "FLOAT", "POINT")
    attribute.data.foreach_set("value", tint)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = origin
    obj.parent = parent
    obj.data.materials.append(material)
    return obj


def build_ayu():
    root = bpy.data.objects.new("Ayu", None)
    bpy.context.scene.collection.objects.link(root)
    body = plush("Blush pink", "ayuBody")
    shade = plush("Warm pink", "ayuShade")
    belly = plush("Belly", "ayuBelly")
    face = plush("Face with blush", "ayuBody", tip="ayuCheek", roughness=0.55)
    gill = plush("Gill petals", "ayuGills", tip="ayuGillTip", roughness=0.60)
    filaments = plush("Gill filaments", "ayuGills", tip="ayuGillTip", roughness=0.66)
    ink = plush("Porcelain navy", "ink", toon=False, roughness=0.34, emission=0.21)
    catchlight = plush("Catchlight", "surface", toon=False, emission=0.38)

    sphere("Body", (0, 0.06, 0.639), (0.60, 0.51, 0.51), shade, root)
    frond("Tail fin", [(0.08, 0.28, 0.48), (0.38, 0.58, 0.40), (0.78, 0.73, 0.34), (0.90, 0.90, 0.56)],
          0.147, shade, root, thickness=0.5)
    sphere("Belly", (0, -0.36, 0.54), (0.375, 0.175, 0.30), belly, root)
    for side in (-1, 1):
        foot = sphere("Foot", (side * 0.37, -0.34, 0.235), (0.222, 0.22, 0.13), body, root)
        foot.rotation_euler.y = -side * 0.26
        arm = sphere("Front flipper", (side * 0.448, -0.32, 0.52), (0.147, 0.18, 0.19), body, root)
        arm.rotation_euler.y = side * 0.49

    profiles = [
        (((0.75, 0.08, 2.27), (1.02, 0.09, 2.40), (1.10, 0.08, 2.76), (1.33, 0.10, 2.94)), 0.140),
        (((0.86, 0.10, 2.08), (1.17, 0.10, 2.13), (1.49, 0.06, 2.35), (1.72, 0.13, 2.30)), 0.151),
        (((0.80, 0.14, 1.88), (1.12, 0.13, 1.84), (1.38, 0.09, 1.76), (1.59, 0.13, 1.57)), 0.129),
    ]
    gills = []
    for side in (-1, 1):
        for i, (profile, width) in enumerate(profiles):
            points = [Vector((side * x, y, z + HEAD_Z - 1.97)) for x, y, z in profile]
            stem = frond(f"Gill {side:+} {i + 1}", points, width, gill, root, scallops=0.07)
            gills.append(stem)
            for t in (0.34, 0.49, 0.64, 0.78):
                base, tangent = sweep(points, t)
                tangent.normalize()
                across = Vector((-tangent.z, 0, tangent.x)).normalized()
                for edge in (-1, 1):
                    lateral = across * edge
                    start = base - points[0] + lateral * (width * 0.64)
                    length = width * (1.35 - t * 0.50)
                    curl = Vector((0, -0.019, 0))
                    end = start + lateral * length + tangent * (length * 0.68) + curl
                    frond("Gill filament", [start, start + lateral * (length * 0.48),
                          end - tangent * (length * 0.28), end], 0.026, filaments, stem, thickness=0.68)

    head = sphere("Head", (0, 0, HEAD_Z), (HEAD_X, HEAD_Y, HEAD_HEIGHT), face, root, detail=(120, 72))
    blush = head.data.attributes.new("surface_tint", "FLOAT", "POINT")
    values = []
    for vertex in head.data.vertices:
        x, y, z = vertex.co
        radius = ((abs(x) * HEAD_X - 0.666) / 0.157) ** 2 + ((z * HEAD_HEIGHT + 0.171) / 0.103) ** 2
        fade = max(0.0, 1 - radius) if y < 0 else 0.0
        values.append(0.66 * fade * (2 - fade))
    blush.data.foreach_set("value", values)
    for side in (-1, 1):
        x, z = side * 0.399, HEAD_Z + 0.05
        eye = face_detail("Eye", x, z, (0.111, 0.054, 0.116), ink, root)
        sphere("Eye catchlight", (eye.location.x - 0.029, eye.location.y - 0.045, z + 0.034),
               (0.033, 0.023, 0.035), catchlight, root)
        sphere("Soft eye reflection", (eye.location.x + 0.043, eye.location.y - 0.040, z - 0.046),
               (0.012, 0.010, 0.012), catchlight, root)
    smile(ink, root)
    return root, gills


def pose(root, gills, frame):
    phase = tau * (frame - 1) / LOOP_FRAMES
    root.rotation_euler.z = 0.175 * sin(phase)
    root.location.z = 0.045 * (1 - cos(phase))
    root.scale = (1 + 0.009 * sin(phase), 1, 1 + 0.012 * sin(phase))
    for index, obj in enumerate(gills):
        direction = 1 if index < 3 else -1
        offset = 0.37 * (index % 3)
        obj.rotation_euler.y = direction * 0.057 * (sin(phase + offset) - sin(offset))
