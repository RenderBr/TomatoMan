"""Pack the animated model, its expression textures, a light rig and the Short's sound into a .blend file."""
import bpy, math, base64, tempfile
from pathlib import Path
from mathutils import Vector

folder=Path(__file__).resolve().parents[2]
models=folder/'media'/'models'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.render.fps=30
s.frame_start=0
s.frame_end=1727
s.sync_mode='AUDIO_SYNC'
bpy.ops.import_scene.gltf(filepath=str(models/'Tomato Man.glb'))
s.objects['Mesh_0'].name='Body • skinned'
s.objects['TomatoBody'].name='Dancer'
s.objects['Dancer'].show_in_front=False
s.objects['Dancer'].data.display_type='STICK'
s.objects['Dancer'].data.show_names=False
s.objects['TomatoMan'].empty_display_size=.16
s.objects['Tomato'].name='Tomato • face'
for m in bpy.data.materials:
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Specular IOR Level'].default_value=.175
    bs.inputs['Roughness'].default_value=.285
    if m.name=='face':
        nt=m.node_tree
        up=nt.nodes.get('Image Texture')
        up.image.name='Raised glance'
        dn=nt.nodes.new('ShaderNodeTexImage')
        dn.image=bpy.data.images.load(str(folder/'assets'/'face.jpg'))
        dn.image.name='Front expression'
        dn.image.pack()
        dn.location=up.location.copy()
        dn.location.y+=350
        mix=nt.nodes.new('ShaderNodeMixRGB')
        mix.location=up.location.copy()
        mix.location.x+=325
        mix.label="Lifted expression"
        nt.links.new(dn.outputs['Color'],mix.inputs[1])
        nt.links.new(up.outputs['Color'],mix.inputs[2])
        nt.links.new(mix.outputs[0],bs.inputs['Base Color'])
        for frame,value in [(0,0),(985,0),(1048,1),(1129,1),(1147,0),(1728,0)]:
            mix.inputs[0].default_value=value
            mix.inputs[0].keyframe_insert(data_path="default_value",frame=frame)
        bs.inputs['Specular IOR Level'].default_value=.061
    elif m.name=='body':
        m.node_tree.nodes.get('Image Texture').image.name='Scarlet skin'
for img in bpy.data.images:
    if img.packed_file:img.filepath='//'+img.name+'.jpg'
s.world=bpy.data.worlds.new('Night')
s.world.color=(.024,.002,.034)
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=True
s.render.resolution_x=864
s.render.resolution_y=1200
s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
s.view_settings.look='None'
s.view_settings.exposure=0
studio=bpy.data.collections.new('Studio')
s.collection.children.link(studio)
def at(o,p,t=(0,0,2.54)):
    studio.objects.link(o)
    o.location=p
    o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
at(cam,(0,-12,3.29),(0,0,2.42))
cam.data.type='ORTHO'
cam.data.ortho_scale=5.95
s.camera=cam
def lamp(name,p,power,color,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=size
    at(bpy.data.objects.new(name,data),p)
lamp('Key',(4.1,-4.5,5.2),713,(1,.81,.86),3.4)
lamp('Front',(-1,-5.9,3.1),294,(1,.94,.99),5.4)
lamp('Magenta rim',(-3.2,1.6,4.36),477,(1,.035,.64),2.03)
lamp('Violet rim',(3,2.5,4.2),485,(.4,.25,1),2.35)
def emission(name,color):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nt=m.node_tree
    e=nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value=(*color,1)
    nt.links.new(e.outputs[0],nt.nodes.get('Material Output').inputs[0])
    return m
pink=emission('Fuchsia',(.89,.015,.653))
blue=emission('Violet',(.318,.271,1.0))
line=emission('Grid',(.076,.003,.043))
def ribbon(name,paths,material,width):
    c=bpy.data.curves.new(name,'CURVE')
    c.dimensions='3D'
    c.bevel_depth=width
    c.bevel_resolution=2
    for path in paths:
        curve=c.splines.new('POLY')
        curve.points.add(len(path)-1)
        for a,p in zip(curve.points,path):a.co=(*p,1.)
    c.materials.append(material)
    studio.objects.link(bpy.data.objects.new(name,c))
ribbon('Lights',[[[x,3.4,0],[x,3.4,6.5]] for x in (-1.49,1.49)]+[[[-5,3.4,.015],[5,3.4,.015]]],pink,.012)
ribbon('Center',[[[0,3.4,0],[0,3.4,6.5]]],blue,.011)
ribbon('Grid',[[(i/2,-8,.001),(i/2,3.42,.001)] for i in range(-8,9)]+[[(-4,i/2,.001),(4,i/2,.001)] for i in range(-16,7)],line,.003)
ribbon('Ring',[[(1.86*math.cos(i*math.pi/100),1.86*math.sin(i*math.pi/100),.005) for i in range(201)]],blue,.008)
mat=bpy.data.materials.new('Dance floor')
mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.009,.002,.014,1)
bs.inputs['Roughness'].default_value=.132
mesh=bpy.data.meshes.new('Dance floor')
mesh.from_pydata([(-5,-10,0),(5,-10,0),(5,3.44,0),(-5,3.44,0)],[],[(0,1,2,3)])
mesh.materials.append(mat)
studio.objects.link(bpy.data.objects.new('Floor',mesh))
s.sequence_editor_create()
with tempfile.TemporaryDirectory() as temp:
    audio=Path(temp)/'Music.m4a'
    audio.write_bytes(base64.b64decode((folder/'assets'/'soundtrack.js').read_text().split("'")[1]))
    track=s.sequence_editor.strips.new_sound('Short • stereo',str(audio),1,0)
    track.sound.pack()
    track.sound.filepath='//Music.m4a'
    assert track.sound.packed_file
for frame,name in [(0,'Start'),(513,'First walk'),(576,'Breakdown'),(864,'Build'),(1055,'Glance'),(1119,'Turn'),(1152,'Drop'),(1215,'Return')]:
    s.timeline_markers.new(name,frame=frame)
s.frame_set(1055)
s.render.use_sequencer=False
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=s.objects['Dancer']
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.region_3d.view_perspective='CAMERA'
        space.region_3d.view_camera_zoom=5
        space.shading.type='SOLID'
        space.shading.color_type='TEXTURE'
        space.shading.studio_light='paint.sl'
s.render.filepath='//renders/Tomato'
bpy.ops.wm.save_as_mainfile(filepath=str(models/'Tomato Man.blend'),compress=True)
print('Packed',len(s.objects['Dancer'].data.bones),'bones,',len(bpy.data.images),'images and',track.sound.packed_file.size,'audio bytes')
