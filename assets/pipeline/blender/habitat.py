"""Quiet porcelain pond, sculpted entirely in the hero scene."""

from math import cos, sin, tau

import bpy
from ayu_model import frond, sphere
from common import color, plush


def glazed(name, core, accent, fraction, roughness):
    material = plush(name, core, toon=False, roughness=roughness)
    rgb = tuple(a + (b - a) * fraction for a, b in zip(color(core), color(accent), strict=True))
    material.diffuse_color = rgb
    material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = rgb
    return material


def dish(material, parent):
    segments = 120
    profile = [(0.01, 0.015), (0.76, 0.016), (0.94, 0.028), (0.988, 0.062),
               (1, 0.104), (0.985, 0.145), (0.965, 0.165), (0.942, 0.163),
               (0.924, 0.143), (0.90, 0.095), (0.01, 0.090)]
    vertices = [
        (r * 2.54 * cos(tau * i / segments), r * 1.27 * sin(tau * i / segments) + 0.11, z)
        for r, z in profile for i in range(segments)
    ]
    faces = []
    for row in range(len(profile) - 1):
        for i in range(segments):
            a, b = row * segments + i, row * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    mesh = bpy.data.meshes.new("Rounded basin")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("Satin porcelain basin", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = True


def ripple(name, center, radius, start, end, material, parent):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.006
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(44)
    for i, point in enumerate(spline.points):
        progress = i / 44
        angle = start + progress * (end - start)
        point.co = (center[0] + radius * cos(angle), center[1] + radius * 0.59 * sin(angle), 0.15, 1)
        point.radius = 0.13 + 0.87 * sin(tau * progress / 2) ** 0.7
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(material)


def build_habitat():
    parent = bpy.data.objects.new("Porcelain pond", None)
    bpy.context.scene.collection.objects.link(parent)
    porcelain = glazed("Basin glaze", "canvas", "primarySoft", 0.28, 0.36)
    water = glazed("Water glaze", "primarySoft", "primary", 0.30, 0.28)
    nodes = water.node_tree.nodes
    links = water.node_tree.links
    surface = nodes.get("Principled BSDF")
    surface.inputs["Specular IOR Level"].default_value = 0.19
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.4
    noise.inputs["Detail"].default_value = 1.0
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.065
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], surface.inputs["Normal"])
    slate = glazed("River stone", "primarySoft", "primary", 0.32, 0.63)
    pale = glazed("Pale river stone", "canvas", "primary", 0.10, 0.66)
    grass = glazed("Blue-grey water leaves", "primarySoft", "primary", 0.44, 0.55)
    reed = glazed("Porcelain blue water leaves", "primarySoft", "primary", 0.28, 0.59)
    crest = glazed("Ripple light", "surface", "primarySoft", 0.37, 0.57)

    dish(porcelain, parent)
    sphere("Water surface", (0, 0.11, 0.135), (2.389, 1.188, 0.016), water, parent, detail=(120, 32))
    ripple("Front ripple", (0.05, -0.18), 1.16, 3.70, 5.83, crest, parent)
    ripple("Front ripple echo", (0.05, -0.18), 1.39, 4.13, 5.42, crest, parent)
    ripple("Left ripple", (-0.20, 0.08), 1.23, 2.72, 3.83, crest, parent)
    ripple("Right ripple", (0.03, 0.03), 1.26, 5.78, 6.68, crest, parent)

    stones = [
        ((-1.65, -0.27, 0.171), (0.28, 0.20, 0.114), slate, -0.49),
        ((-1.34, -0.57, 0.146), (0.158, 0.136, 0.074), pale, 0.28),
        ((-1.93, -0.03, 0.147), (0.15, 0.113, 0.061), pale, -0.81),
        ((1.72, 0.17, 0.169), (0.27, 0.185, 0.102), pale, 0.62),
        ((1.93, -0.04, 0.146), (0.14, 0.10, 0.057), slate, 0.38),
        ((1.50, -0.22, 0.145), (0.112, 0.092, 0.049), pale, 0.21),
    ]
    for i, (center, axes, surface, angle) in enumerate(stones):
        rock = sphere(f"Pebble {i + 1}", center, axes, surface, parent)
        rock.rotation_euler = (0.10, 0.13 * cos(i), angle)

    blades = [
        ((-1.77, 0.12, 0.15), (-1.80, 0.20, 0.36), (-2.20, 0.24, 0.67), (-2.32, 0.35, 0.77), 0.057),
        ((-1.78, 0.15, 0.15), (-1.79, 0.19, 0.48), (-1.94, 0.35, 0.82), (-2.02, 0.43, 0.97), 0.054),
        ((-1.77, 0.17, 0.15), (-1.71, 0.25, 0.40), (-1.68, 0.40, 0.73), (-1.53, 0.47, 0.81), 0.054),
        ((-1.77, 0.15, 0.15), (-1.73, 0.13, 0.32), (-1.43, 0.19, 0.45), (-1.28, 0.21, 0.43), 0.047),
        ((1.84, 0.40, 0.15), (1.85, 0.47, 0.42), (2.06, 0.54, 0.63), (2.17, 0.62, 0.70), 0.062),
        ((1.83, 0.42, 0.15), (1.84, 0.49, 0.37), (1.75, 0.54, 0.66), (1.71, 0.59, 0.78), 0.057),
        ((1.82, 0.44, 0.15), (1.81, 0.51, 0.37), (1.61, 0.51, 0.44), (1.49, 0.54, 0.51), 0.049),
    ]
    for i, (*points, width) in enumerate(blades):
        frond(f"Water leaf {i + 1}", points, width, reed if i % 2 else grass, parent, thickness=0.42)
    return parent
