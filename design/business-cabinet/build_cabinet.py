"""Build a fresh isolated cabinet scene. Existing Blender scenes are preserved."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

ROOT = Path(r'C:\Users\cycla\Documents\ChatGPT\Second Brain\operator-experience-v1')
scene = bpy.data.scenes.new('Operator Business Cabinet')
bpy.context.window.scene = scene

def material(name, color, metallic=0, roughness=.36):
    mat = bpy.data.materials.new('BC_' + name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat

ivory = material('Ceramic', (.84, .865, .88))
inside = material('Interior', (.57, .63, .69), roughness=.5)
blue = material('Blue', (.30, .60, .80), roughness=.3)
lavender = material('Lavender', (.58, .45, .79), roughness=.3)
metal = material('Brushed_Aluminium', (.61, .68, .74), .65, .29)
ink = material('Ink', (.085, .13, .19), roughness=.7)
paper = material('Paper', (.94, .95, .97), roughness=.8)
accent = material('Accent', (.32, .48, .63))

def empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.location = location
    obj.parent = parent
    return obj

root = empty('BusinessCabinet')

def box(name, loc, size, mat, parent=root, bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.parent = parent
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft machined edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    return obj

def label(name, body, loc, size, parent, mat=ink):
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = body
    curve.size = size
    curve.align_x = 'LEFT'
    curve.extrude = .0007
    curve.resolution_u = 5
    obj = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = loc
    obj.rotation_euler = (math.pi / 2, 0, 0)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    return obj

box('Plinth', (0, .04, .15), (4.30, 1.37, .20), ivory, bevel=.09)
box('Toe_shadow', (0, .08, .04), (3.96, 1.13, .13), inside)
box('Left_shell', (-2.03, .08, 1.89), (.16, 1.24, 3.32), ivory, bevel=.05)
box('Right_shell', (2.03, .08, 1.89), (.16, 1.24, 3.32), ivory, bevel=.05)
box('Top_shell', (0, .08, 3.53), (4.17, 1.27, .15), ivory, bevel=.05)
box('Back_panel', (0, .65, 1.86), (4.01, .09, 3.20), inside)
box('Central_spine', (0, .07, 1.89), (.09, 1.17, 3.16), ivory)
for row in range(4):
    box('Shelf_' + str(row), (0, .08, .35 + row * .78), (3.97, 1.20, .065), metal, bevel=.012)
label('Cabinet_wordmark', 'BUSINESS', (-1.82, -.57, 3.41), .070, root, accent)

drawers = [('customers', 'Customers'), ('offers', 'Offers'), ('market', 'Market'),
           ('economics', 'Economics'), ('goals', 'Goals'), ('operations', 'Operations'),
           ('brand', 'Brand'), ('journey', 'Journey')]
for i, (section, title) in enumerate(drawers):
    column, row = i % 2, i // 2
    x = -.99 if column == 0 else .99
    z = 3.09 - row * .78
    drawer = empty('Drawer_' + section, (x, 0, z), root)
    drawer['section'] = section
    face_mat = blue if section == 'offers' else lavender if section in ('economics', 'brand') else ivory
    box('Face_' + section, (0, -.565, 0), (1.87, .09, .66), face_mat, drawer, .045)
    box('Tray_' + section, (0, .00, -.28), (1.78, 1.06, .045), inside, drawer, .012)
    box('SideL_' + section, (-.86, .005, -.12), (.038, 1.05, .31), metal, drawer, .01)
    box('SideR_' + section, (.86, .005, -.12), (.038, 1.05, .31), metal, drawer, .01)
    box('Rear_' + section, (0, .51, -.12), (1.76, .035, .31), metal, drawer, .01)
    box('Handle_inset_' + section, (.57, -.616, -.04), (.31, .012, .075), inside, drawer, .025)
    box('Handle_' + section, (.57, -.66, -.035), (.28, .08, .045), metal, drawer, .02)
    label('Label_' + section, title, (-.75, -.616, -.015), .16, drawer)
    # Empty anchors let browser data create the record cards without baking sample claims into the model.
    empty('Records_' + section, (0, -.03, -.19), drawer)

camera_data = bpy.data.cameras.new('Cabinet_camera')
camera = bpy.data.objects.new('Cabinet_camera', camera_data)
scene.collection.objects.link(camera)
camera.location = (5.2, -9.5, 6.0)
target = Vector((0, 0, 1.75))
camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 5.6
scene.camera = camera
scene.world = bpy.data.worlds.new('Cabinet_studio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.92, .95, 1, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .7
for name, loc, power, size in [('Key', (-3, -4, 7), 700, 5), ('Fill', (5, -1, 4), 450, 4), ('Rim', (1, 4, 6), 650, 3)]:
    light_data = bpy.data.lights.new('BC_' + name, 'AREA')
    light_data.energy = power
    light_data.shape = 'DISK'
    light_data.size = size
    light = bpy.data.objects.new('BC_' + name, light_data)
    scene.collection.objects.link(light)
    light.location = loc
    light.rotation_euler = (target - light.location).to_track_quat('-Z', 'Y').to_euler()

scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 900
scene.render.resolution_y = 800
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
print('Cabinet created:', len(scene.objects), 'objects; eight independent drawer groups.')

bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type in {'MESH', 'EMPTY'}:
        obj.select_set(True)
(ROOT / 'public/models').mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/business-cabinet.glb'),
    export_format='GLB', use_selection=True, export_apply=True, export_animations=False,
    export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'design/business-cabinet/business-cabinet.blend'), copy=True)
scene.render.filepath = str(ROOT / 'public/models/business-cabinet.png')
bpy.ops.render.render(write_still=True)
