"""Build the connected body mesh. Run in Blender's background mode from the game directory."""
import bpy
from math import cos, sin, exp, pi, sqrt
from mathutils import Vector
from array import array
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
points, faces = [], []

# Rings along Y, or Z on a foot. The base coordinates are in game space.
def loft(rows, n=40, foot=False):
    origin = len(points)
    for i, (x, y, z, w, d) in enumerate(rows):
        for j in range(n):
            theta = 2*pi*j/n
            dx, dz = sin(theta)*w, cos(theta)*d
            points.append((x+dx,-(z+dz),y) if not foot else (x+dx,-z,y+dz))
            if i:
                a=origin+(i-1)*n+j
                b=origin+(i-1)*n+(j+1)%n
                faces.append((a,b,b+n,a+n))
    faces.extend([tuple(range(origin+n-1,origin-1,-1)),tuple(range(len(points)-n,len(points)))])

# A curved torso. The upper rib cage sits slightly forwards of the pelvis.
loft([(0,y,z,w,d) for y,z,w,d in [
 (1.865,.034,.046,.042),(1.90,.035,.147,.102),(1.96,.028,.241,.157),
 (2.04,.016,.322,.202),(2.12,.011,.37,.237),(2.19,.003,.382,.25),
 (2.27,0,.371,.242),(2.39,.004,.338,.217),(2.51,.015,.301,.197),
 (2.58,.026,.291,.192),(2.66,.037,.298,.205),(2.78,.05,.321,.227),
 (2.91,.055,.345,.242),(3.03,.049,.356,.239),(3.13,.042,.351,.211),
 (3.23,.029,.354,.190),(3.31,.008,.393,.18),(3.365,0,.401,.16),
 (3.405,0,.379,.144),(3.44,0,.299,.13),(3.46,0,.186,.126),
 (3.50,0,.144,.127),(3.55,0,.138,.126),(3.65,.005,.148,.131),(3.72,0,.15,.14)
]],64)
for s in (-1,1):
    loft([(s*x,y,z,w,d) for x,y,z,w,d in [
        (.197, .08,-.014,.071,.076),(.197,.16,-.018,.086,.093),
        (.197, .25,-.019,.079,.085),(.197,.36,-.013,.067,.078),
        (.197, .48,-.011,.069,.081),(.20,.64,-.012,.087,.096),
        (.205, .82,-.022,.111,.121),(.205,.91,-.025,.115,.122),
        (.203, 1.01,-.01,.108,.115),(.201,1.11,.01,.103,.11),
        (.20,1.20,.025,.109,.12),(.20,1.248,.024,.115,.128),
        (.202,1.33,.019,.124,.131),(.21,1.49,.015,.143,.155),
        (.214,1.67,.012,.166,.178),(.214,1.81,.007,.18,.193),
        (.206,1.94,0,.191,.206),(.2,2.065,-.004,.201,.223),
        (.199,2.155,-.009,.198,.22),(.204,2.27,-.013,.166,.181),
        (.205,2.37,0,.114,.122),(.21,2.435,0,.06,.061)
    ]])
    # The two cheeks blend directly into the backs of the thighs.
    loft([(s*x,y,z,w,d) for x,y,z,w,d in [
        (.149,1.866,-.10,.026,.032),(.151,1.89,-.10,.095,.090),
        (.159,1.93,-.113,.148,.124),(.163,2,-.125,.175,.155),
        (.169,2.10,-.129,.198,.176),(.164,2.19,-.119,.199,.171),
        (.158,2.27,-.098,.181,.166),(.157,2.38,-.077,.142,.13),
        (.154,2.45,-.059,.07,.101)
    ]])
    loft([(s*(.197+.1*z),y,z,w,d) for z,y,w,d in [
        (-.125,.084,.014,.027),(-.11,.09,.067,.073),(-.075,.099,.088,.091),
        (-.035,.114,.096,.104),(.01,.13,.091,.117),(.065,.11,.09,.099),
        (.118,.087,.099,.072),(.20,.08,.112,.066),(.26,.071,.12,.059),
        (.314,.063,.116,.052),(.353,.061,.087,.044),(.373,.065,.045,.034)
    ]],32,True)
    for j in range(5):
        x=.134+.055*j
        tip=.438-.011*j-.003*j*j
        w=[.041,.033,.03,.027,.024][j]
        loft([(s*(x+k*.009),y,z,w*r,w*r*1.27) for k,(y,z,r) in enumerate([
            (.068,.25,.85),(.059,.295,1.05),(.055,tip-.04,1),(.056,tip-.012,.82),(.058,tip,.28)
        ])],16,True)
    # Rounded shoulders, slim elbows and a slightly wider forearm.
    loft([(s*x,y,z,w,d) for x,y,z,w,d in [
        (.904,2.128,.005,.055,.05),(.892,2.205,.005,.059,.057),(.866,2.29,.005,.061,.059),
        (.822,2.38,.005,.073,.069),(.748,2.508,.005,.094,.087),(.701,2.604,.005,.096,.088),
        (.666,2.661,.005,.091,.081),(.624,2.74,.006,.08,.077),(.592,2.82,.006,.079,.079),
        (.558,2.908,.006,.082,.085),(.51,3.02,.005,.087,.09),(.463,3.14,.004,.094,.099),
        (.425,3.246,0,.11,.11),(.397,3.316,0,.118,.119),(.373,3.367,0,.113,.113),
        (.35,3.412,0,.099,.092),(.322,3.438,0,.067,.065),(.284,3.452,0,.015,.018)
    ]],32)
    # Palms face the thighs. Each finger has its own tapered curl.
    loft([(s*x,y,z,w,d) for x,y,z,w,d in [
        (.986,1.94,.006,.03,.071),(.973,1.985,.011,.047,.117),
        (.951,2.048,.009,.064,.131),(.928,2.119,.011,.072,.109),
        (.903,2.175,.009,.066,.077),(.887,2.237,.004,.054,.056)
    ]],28)
    loft([(s*x,y,z,w,d) for x,y,z,w,d in [
        (.841,1.896,.156,.012,.015),(.846,1.916,.15,.024,.026),
        (.85,1.961,.147,.028,.029),(.856,2.009,.124,.031,.034),
        (.875,2.056,.095,.04,.041),(.905,2.119,.061,.047,.045),
        (.908,2.152,.034,.025,.022)
    ]],20)
    for j in range(4):
        z=.092-j*.061
        length=[.26,.296,.27,.213][j]
        r=[.024,.025,.023,.021][j]
        loft([(s*(.96+dx-.018*(1.5-j)),2.0-length*frac,z*(1+.47*frac)+shift,w*r,w*r)
            for frac,dx,shift,w in [(1,.04,.008,.28),(.964,.048,.009,.91),
               (.79,.063,.008,.99),(.58,.066,.007,1.05),(.34,.052,0,1.06),
               (.17,.034,0,1.13),(0,.013,0,1.35),(-.19,-.006,0,1.19)]],16)

mesh=bpy.data.meshes.new('Sculpt')
mesh.from_pydata(points,[],faces)
body=bpy.data.objects.new('TomatoBody',mesh)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active=body
body.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
mesh.remesh_voxel_size=.007
mesh.remesh_voxel_adaptivity=0
bpy.ops.object.voxel_remesh()
def modify(kind,**kwargs):
    m=body.modifiers.new(kind,kind)
    for key,value in kwargs.items():
        setattr(m,key,value)
    bpy.ops.object.modifier_apply(modifier=m.name)
modify('SMOOTH',factor=.82,iterations=20)
mesh=body.data

# Model the gluteal cleft, spine and collar without intersecting shells.
def bell(a,b):
    return exp(-(a/b)**2)
for v in mesh.vertices:
    x,back,y=v.co
    if abs(x)>.44: continue
    if back>.08 and 1.829<y<3.41:
        groove=(.066*bell(x,.032)+.023*bell(x,.09))*exp(-((y-2.035)/.232)**4)
        back-=groove*min(1,(back-.08)/.1)+.016*bell(x,.043)*bell(y-2.86,.41)
        back+=.007*bell(abs(x)-.174,.103)*bell(y-3.248,.15)
    if back<-.101 and 2.4<y<3.45:
        back+=.007*bell(x,.027)*bell(y-3.218,.105)
        back+=.010*bell(x,.019)*bell(y-2.667,.023)
        back-=.007*bell(abs(x)-.162,.149)*bell(y-3.328-.159*abs(x),.026)
    v.co.y=back
modify('SMOOTH',factor=.76,iterations=4)
modify('DECIMATE',ratio=min(1,30500/len(mesh.polygons)),use_collapse_triangulate=True)
modify('TRIANGULATE')
mesh=body.data
assert len(mesh.vertices)<65535
# A compact indexed rest mesh consumed by the Three.js rig.
buffer=array('I',[len(mesh.vertices),len(mesh.polygons)])
coords=array('f')
for v in mesh.vertices: coords.extend((v.co.x,v.co.z,-v.co.y))
indices=array('H')
for f in mesh.polygons:indices.extend(f.vertices)
out=Path.cwd()/'assets'/'sculpt.bin'
out.write_bytes(buffer.tobytes()+coords.tobytes()+indices.tobytes())
print('Sculpt:',len(mesh.vertices),'vertices,',len(mesh.polygons),'triangles')
