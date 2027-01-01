import bpy, math, sys
from mathutils import Vector
kind,out=sys.argv[1],sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
M={}
def mat(c,r=.85,e=0):
    k=(c,r,e)
    if k in M: return M[k]
    m=bpy.data.materials.new(str(len(M))); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Specular IOR Level'].default_value=.15
    if e: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e
    M[k]=m; return m
def empty(p,parent=None):
    o=bpy.data.objects.new('e',None); sc.collection.objects.link(o); o.location=p; o.parent=parent; return o
def add(o,m,parent): bpy.ops.object.shade_smooth(); o.data.materials.append(m); o.parent=parent; return o
def ball(p,s,m,par,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=p,rotation=rot); o=bpy.context.object; o.scale=s; return add(o,m,par)
def cone(p,r,h,m,par,rot=(0,0,0),r2=0):
    bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r,radius2=r2,depth=h,location=p,rotation=rot); return add(bpy.context.object,m,par)
def wing(pts,m,par):
    me=bpy.data.meshes.new('w'); n=len(pts)
    me.from_pydata(pts,[],[(0,i,i+1) for i in range(1,n-1)]); o=bpy.data.objects.new('w',me); sc.collection.objects.link(o); o.data.materials.append(m); o.parent=par
    md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.05; return o
root=empty((0,0,0)); body=empty((0,0,0),root); legs=[]; wings=[]
def leg(x,y,m,r,foot):
    e=empty((x,y,.5),root); ball((0,0,-.22),(r,r*1.1,.28),m,e); ball((0,-.06,-.42),(r*1.1,r*1.35,.10),foot,e); legs.append((e,1 if (x>0)==(y<0) else -1))
blk=(.01,.008,.012); wht=(1,1,1)
if kind=='bear':
    b=mat((.25,.085,.025)); c=mat((.80,.52,.25)); red=mat((.50,.025,.035)); g=mat((1,.50,.03),.4)
    ball((0,.18,.68),(.50,.66,.48),b,body); ball((0,-.1,.55),(.38,.44,.36),c,body)
    head=empty((0,-.5,1.0),body); ball((0,-.12,.08),(.52,.46,.46),b,head); ball((0,-.52,-.03),(.24,.17,.17),c,head); ball((0,-.68,.04),(.09,.06,.07),mat(blk),head)
    for x in(-1,1):
        ball((x*.38,0,.46),(.18,.11,.18),b,head); ball((x*.38,-.08,.46),(.11,.06,.11),c,head); ball((x*.22,-.53,.15),(.08,.05,.11),mat(blk),head); ball((x*.19,-.57,.20),(.030,.02,.035),mat(wht,.5,2),head)
        leg(x*.30,-.30,b,.19,b); leg(x*.32,.52,b,.21,b)
    ball((0,.30,.98),(.54,.60,.25),red,body); ball((0,.72,.72),(.50,.16,.40),red,body); ball((0,.86,.85),(.13,.12,.13),b,body)
    bpy.ops.mesh.primitive_torus_add(location=(0,-.28,.86),major_radius=.38,minor_radius=.07,rotation=(1.0,0,0)); add(bpy.context.object,g,body)
    bpy.ops.mesh.primitive_torus_add(location=(0,0,.50),major_radius=.24,minor_radius=.06); add(bpy.context.object,g,head)
    for a in range(5): cone((.24*math.cos(a*1.257-1.57),.24*math.sin(a*1.257-1.57),.63),.07,.22,g,head)
    scale=3.1
else:
    w=mat((.74,.76,.74)); t=mat((.015,.20,.28)); t2=mat((.03,.36,.44)); g=mat((1,.52,.05),.4); cr=mat((.95,.74,.40))
    ball((0,.25,.72),(.36,.62,.38),w,body); ball((0,.05,.62),(.28,.46,.30),cr,body); ball((0,-.25,.95),(.24,.26,.36),w,body,(.5,0,0))
    head=empty((0,-.45,1.28),body); ball((0,-.05,.05),(.34,.34,.31),w,head); ball((0,-.36,-.04),(.20,.24,.15),w,head); ball((0,-.56,0),(.06,.04,.04),mat(blk),head)
    for x in(-1,1):
        cone((x*.17,.10,.42),.09,.50,g,head,(-.65,x*.35,0)); ball((x*.17,-.30,.13),(.07,.05,.11),mat(blk),head); ball((x*.15,-.34,.18),(.028,.02,.035),mat(wht,.5,2),head)
        cone((x*.34,.08,.08),.11,.36,t2,head,(0,x*1.3,0))
        leg(x*.24,-.18,w,.14,g); leg(x*.27,.60,w,.17,g)
        e=empty((x*.22,.15,1.02),body); wings.append((e,x))
        wing([(0,.0,0),(x*.55,-.18,.52),(x*1.05,.02,.62),(x*1.18,.38,.34),(x*.95,.45,.12),(x*.78,.62,.06),(x*.55,.52,-.02),(x*.32,.66,-.05),(0,.42,0)],t2,e)
        for q in((x*1.05,.02,.62),(x*.78,.62,.06),(x*1.18,.38,.34)):
            d=Vector(q); cone(d/2,.05,d.length,g,e,d.to_track_quat('Z','Y').to_euler(),.02)
    for i in range(6): cone((0,-.1+i*.17,1.12-i*.035+(.16 if i==0 else 0)),.09,.24,t,body,(-.5,0,0))
    for i in range(7): ball((0,.85+i*.17,.66-.05*i+.022*i*i),(.20-.02*i,.16,.20-.02*i),w if i%2==0 else t2,body)
    cone((0,2.12,1.05),.20,.46,t,body,(-.9,0,0))
    scale=4.3
def light(rot,e,c): l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=c; l.angle=.05; o=bpy.data.objects.new('s',l); o.rotation_euler=rot; sc.collection.objects.link(o)
light((.75,-.45,0),2.5,(1,.95,.85))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; n=wd.node_tree.nodes['Background']; n.inputs[0].default_value=(.42,.48,.80,1); n.inputs[1].default_value=.5
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=scale; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
t0=Vector((0,0,.72)); el=math.radians(38); co.location=t0+Vector((0,-8*math.cos(el),8*math.sin(el))); co.rotation_euler=(t0-co.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=False; sc.cycles.max_bounces=2; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
px=int(scale*26); sc.render.resolution_x=sc.render.resolution_y=px*2; sc.render.use_persistent_data=True
for d in range(8):
    root.rotation_euler[2]=d*math.pi/4
    for f in range(8):  # 0-5 걷기, 6 웅크림, 7 공격
        ph=f/6*2*math.pi if f<6 else 0
        for e,s in legs: e.rotation_euler[0]=.62*math.sin(ph)*s if f<6 else (.25*(-1 if e.location[1]<0 else 1)*(1 if f==7 else -1))
        body.location=(0,0,.05*abs(math.sin(ph))) if f<6 else ((0,.14,-.10) if f==6 else (0,-.22,.03))
        body.rotation_euler[0]=0 if f<6 else (-.12 if f==6 else .14)
        head.rotation_euler[0]=.06*math.sin(ph*2) if f<6 else (-.35 if f==6 else .18)
        for e,x in wings: e.rotation_euler[1]=x*(-.30*math.sin(ph) if f<6 else (-.55 if f==6 else .35))
        sc.render.filepath=f'{out}/{kind}_{d}_{f}.png'; bpy.ops.render.render(write_still=True)
