"""Shared studio and render settings for the Ayu hero."""

import argparse
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

TOKENS = json.loads((Path(__file__).resolve().parents[1] / "tokens.json").read_text())
FPS = 24
LOOP_FRAMES = 72


def arguments(default_frames):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=("BLENDER_EEVEE", "CYCLES"), default="BLENDER_EEVEE")
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--frames", type=int, default=default_frames)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--scene-out", type=Path, help="also save an editable Blender scene")
    tail = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = parser.parse_args(tail)
    if min(args.samples, args.width, args.height, args.frames) < 1 or args.frames > LOOP_FRAMES:
        parser.error(f"dimensions and samples must be positive and frames must be 1 to {LOOP_FRAMES}")
    if args.scene_out and args.scene_out.suffix.lower() != ".blend":
        parser.error("--scene-out must end in .blend")
    return args


def color(token):
    hex_color = TOKENS[token].removeprefix("#")
    srgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in srgb], 1.0)


def plush(name, token, *, tip=None, toon=True, roughness=0.58, emission=0.0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = color(token)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    surface = nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = color(token)
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Specular IOR Level"].default_value = 0.25
    surface.inputs["Emission Color"].default_value = color(token)
    surface.inputs["Emission Strength"].default_value = emission

    base_socket = None
    if tip:
        attribute = nodes.new("ShaderNodeAttribute")
        attribute.attribute_name = "surface_tint"
        tint = nodes.new("ShaderNodeMixRGB")
        tint.inputs[1].default_value = color(token)
        tint.inputs[2].default_value = color(tip)
        links.new(attribute.outputs["Fac"], tint.inputs[0])
        base_socket = tint.outputs[0]
        links.new(base_socket, surface.inputs["Base Color"])

    if toon and bpy.context.scene.render.engine == "BLENDER_EEVEE":
        diffuse = nodes.new("ShaderNodeBsdfDiffuse")
        illumination = nodes.new("ShaderNodeShaderToRGB")
        links.new(diffuse.outputs[0], illumination.inputs[0])
        tones = nodes.new("ShaderNodeValToRGB")
        tones.color_ramp.elements[0].position = 0.02
        tones.color_ramp.elements[0].color = (0.58, 0.58, 0.58, 1)
        mid = tones.color_ramp.elements.new(0.38)
        mid.color = (0.89, 0.89, 0.89, 1)
        tones.color_ramp.elements[2].position = 0.85
        tones.color_ramp.elements[2].color = (1.08, 1.08, 1.08, 1)
        links.new(illumination.outputs["Color"], tones.inputs[0])

        shaded = nodes.new("ShaderNodeMixRGB")
        shaded.blend_type = "MULTIPLY"
        shaded.inputs[0].default_value = 1.0
        shaded.inputs[1].default_value = color(token)
        if base_socket:
            links.new(base_socket, shaded.inputs[1])
        links.new(tones.outputs["Color"], shaded.inputs[2])
        ambient = nodes.new("ShaderNodeEmission")
        links.new(shaded.outputs[0], ambient.inputs["Color"])
        blend = nodes.new("ShaderNodeMixShader")
        blend.inputs[0].default_value = 0.55
        links.new(surface.outputs[0], blend.inputs[1])
        links.new(ambient.outputs[0], blend.inputs[2])
        links.new(blend.outputs[0], nodes.get("Material Output").inputs["Surface"])
    return material


def aim(obj, at):
    obj.rotation_euler = (Vector(at) - obj.location).to_track_quat("-Z", "Y").to_euler()


def area(scene, name, position, at, energy, size):
    lamp = bpy.data.lights.new(name, "AREA")
    lamp.energy = energy
    lamp.shape = "DISK"
    lamp.size = size
    obj = bpy.data.objects.new(name, lamp)
    scene.collection.objects.link(obj)
    obj.location = position
    aim(obj, at)


def studio(args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = args.engine
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = args.frames
    scene.view_settings.view_transform = "Standard"

    if args.engine == "CYCLES":
        scene.cycles.device = "CPU"
        scene.cycles.samples = args.samples
        scene.cycles.use_adaptive_sampling = False
        scene.cycles.use_denoising = False
        scene.cycles.seed = 42
        scene.cycles.use_animated_seed = False
    else:
        scene.eevee.taa_render_samples = args.samples

    world = bpy.data.worlds.new("Porcelain studio")
    world.use_nodes = True
    world.node_tree.nodes.get("Background").inputs["Color"].default_value = color("canvas")
    world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.24
    scene.world = world

    bpy.ops.mesh.primitive_plane_add(size=200)
    floor = bpy.context.object
    floor.name = "Porcelain sweep"
    porcelain = plush("Porcelain", "canvas", toon=False, roughness=0.85, emission=0.92)
    surface = porcelain.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = (*[value * 0.12 for value in color("canvas")[:3]], 1)
    surface.inputs["Specular IOR Level"].default_value = 0.0
    floor.data.materials.append(porcelain)

    area(scene, "Key", (-3.6, -4.7, 6), (0, 0, 1.7), 420, 4.2)
    area(scene, "Fill", (3.6, -2.8, 4.2), (0, 0, 1.6), 170, 4)
    area(scene, "Rim", (0.2, 3.6, 5.2), (0, 0, 1.6), 330, 3)

    lens = bpy.data.cameras.new("Hero portrait")
    lens.type = "ORTHO"
    lens.ortho_scale = 6.8
    camera = bpy.data.objects.new("Hero portrait", lens)
    scene.collection.objects.link(camera)
    camera.location = (0.52, -8.5, 4.45)
    aim(camera, (0, 0, 1.41))
    scene.camera = camera
    return scene


def write_frame(scene, frame, out):
    out.parent.mkdir(parents=True, exist_ok=True)
    scene.frame_set(frame)
    scene.render.filepath = str(out.resolve())
    bpy.ops.render.render(write_still=True)
