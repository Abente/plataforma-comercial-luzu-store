import bpy, sys, math, numpy as np
from mathutils import Vector
args=sys.argv[1:]; scene_name=args[0]; res=float(args[1]); samples=int(args[2]); out=args[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(name,col,metal=0,rough=.4,coat=0,emit=None,es=0,trans=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(col); b.inputs['Metallic'].default_value=metal
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Coat Roughness'].default_value=.04
    if emit: b.inputs['Emission Color'].default_value=lin(emit); b.inputs['Emission Strength'].default_value=es
    return m
def rr_pts(w,h,r,n=5.0,seg=22):
    # esquinas de curvatura continua (superelipse suave)
    pts=[]
    for cx,cy,a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(seg+1):
            a=math.radians(a0+90*i/seg); c,s=math.cos(a),math.sin(a); p=2/2.35
            pts.append((cx+r*math.copysign(abs(c)**p,c),cy+r*math.copysign(abs(s)**p,s)))
    return pts
def slab(name,w,h,d,r,bev,m,parent,loc=(0,0,0),bseg=6):
    pts=rr_pts(w,h,r); n=len(pts)
    v=[(x,y,-d/2) for x,y in pts]+[(x,y,d/2) for x,y in pts]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); me.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=bseg; b.limit_method='ANGLE'; b.angle_limit=math.radians(60)
    for p in me.polygons: p.use_smooth=True
    wn=o.modifiers.new('wn','WEIGHTED_NORMAL'); wn.keep_sharp=False
    o.location=loc; o.parent=parent; return o
def cyl(r,d,m,parent,loc,bev=.05,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,vertices=96,location=loc,rotation=rot); o=bpy.context.object
    o.data.materials.append(m)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4
    for p in o.data.polygons: p.use_smooth=True
    o.modifiers.new('wn','WEIGHTED_NORMAL'); o.parent=parent; return o
def empty(loc,rot):
    e=bpy.data.objects.new('e',None); S.collection.objects.link(e); e.location=loc; e.rotation_euler=[math.radians(a) for a in rot]; return e
def wallpaper(kind='luz'):
    W,H=700,1500; y,x=np.mgrid[0:H,0:W]; u=x/W; v=y/H
    base=np.array(lin('#0a1a13')[:3]); g=np.array(lin('#287A50')[:3]); l=np.array(lin('#d6f5df')[:3])
    img=np.zeros((H,W,4),np.float32); img[...,3]=1
    # haces de luz curvos, propios de la marca
    d=np.hypot((u-1.15)*1.0,(v-.12)*2.1)
    t=np.zeros_like(u)
    for r0,wd,a in ((.55,.10,.9),(.86,.13,.75),(1.22,.17,.6),(1.62,.2,.45)):
        e=(d-r0)/wd; t+=a*np.where(e<0,np.exp(-(e*3.2)**2),np.exp(-(e*.9)**2))
    t=np.clip(t,0,1)[...,None]
    c=base*(1-t)+g*t+ (t**5)*l*.55
    img[...,:3]=c
    im=bpy.data.images.new('w',W,H,float_buffer=True,is_data=False); im.colorspace_settings.name='Linear Rec.709'
    im.pixels.foreach_set(img.ravel()); im.update(); return im
def screen_mat(st=1.5):
    m=bpy.data.materials.new('screen'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=wallpaper(); tc=nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Generated'],t.inputs['Vector']); nt.links.new(t.outputs['Color'],b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value=st; b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Roughness'].default_value=.08
    return m
BLACK=lambda:mat('blk','#050706',0,.12,1)
LENS=lambda:mat('lens','#04070a',0,.03,1)
def camera_block(root,body,ring,z,lay='triple',W=7.15,H=14.96):
    # módulo propio: barra horizontal suave con lentes en línea
    pl=slab('plate',W-1.0,2.9,.22,1.45,.1,body,root,(0,H/2-2.05,z-.09))
    n=3 if lay=='triple' else 2
    for i in range(n):
        x=W/2-1.95-i*1.95
        zz=z-.2
        cyl(.86,.2,ring,root,(x,H/2-2.05,zz-.06),.05)
        cyl(.74,.06,BLACK(),root,(x,H/2-2.05,zz-.165),.02)
        cyl(.42,.05,LENS(),root,(x,H/2-2.05,zz-.19),.02)
        cyl(.2,.04,mat('iris','#12324a',.6,.12,1),root,(x,H/2-2.05,zz-.21),.01)
    fx=-W/2+1.6 if n==2 else -W/2+1.25
    cyl(.27,.06,mat('flash','#f3ead2',0,.25,1),root,(fx,H/2-2.05,z-.21),.02)
def phone(loc,rot,glass,frame,lay='triple',W=7.15,H=14.96,D=.84,home=False,screen=1.5):
    r=empty(loc,rot); fr=mat('frame',frame,1,.27); gl=mat('glass',glass,.15,.34,.35)
    slab('frame',W,H,D,1.25,.2,fr,r)
    slab('back',W-.22,H-.22,.1,1.15,.045,gl,r,(0,0,-D/2-.012))
    slab('front',W-.16,H-.16,.1,1.18,.045,BLACK(),r,(0,0,D/2+.012))
    if home:
        slab('scr',W-.5,H-3.6,.012,.06,0,screen_mat(screen),r,(0,0,D/2+.066)); cyl(.55,.02,mat('hb','#1a1d1c',.5,.3),r,(0,-H/2+.95,D/2+.066),.01)
    else:
        slab('scr',W-.5,H-.5,.012,1.02,0,screen_mat(screen),r,(0,0,D/2+.066)); slab('isl',1.9,.52,.01,.26,0,mat('isl','#000000',0,.2),r,(0,H/2-.85,D/2+.077))
    camera_block(r,gl,fr,-D/2-.05,lay,W,H)
    for y,l in ((2.3,1.1),(3.9,1.0)): slab('btn',.1,l,.3,.05,.03,fr,r,(W/2+.02,y,0))
    slab('btn2',.1,1.7,.3,.05,.03,fr,r,(-W/2-.02,2.6,0))
    return r
def light(loc,target,size,power,col='#ffffff',sy=None):
    L=bpy.data.lights.new('a','AREA'); L.energy=power; L.size=size; L.color=lin(col)[:3]
    if sy: L.shape='RECTANGLE'; L.size_y=sy
    o=bpy.data.objects.new('a',L); S.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
def cam(loc,target,lens,rx,ry):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); S.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.camera=o
    S.render.resolution_x=int(rx*res); S.render.resolution_y=int(ry*res)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True
def world(c,s): n=w.node_tree.nodes['Background']; n.inputs[0].default_value=lin(c); n.inputs[1].default_value=s
# Convención: el teléfono está en el plano XY, pantalla hacia +Z. rot X=90 lo para (pantalla hacia -Y, cámara).
if scene_name=='hero':
    world('#9fd8bb',.10)
    phone((-2.3,2.2,.5),(90,0,180+28),'#1d5a40','#7fa893','triple')
    phone((3.1,-1.6,-.5),(90,0,-24),'#164C35','#8fb5a1','triple',screen=1.7)
    light((-13,-6,7),(-2,2,0),3,1500,'#f3fff8',14); light((14,3,6),(2,0,0),2,1900,'#ffffff',16)
    light((0,-15,13),(0,0,1),9,700,'#e6fff1'); light((-3,12,8),(0,0,2),8,1300,'#c9f5db')
    cam((0,-41,2.2),(.4,-.2,.1),85,1200,1200)
elif scene_name=='trade':
    world('#ffffff',.55)
    phone((-4.1,1.2,-1.1),(90,0,30),'#d8dad8','#c9ccca','dual',W=6.4,H=12.9,home=True,screen=1.1)
    phone((3.2,-.6,0),(90,0,180+26),'#1d5a40','#7fa893','triple')
    light((-12,-10,9),(0,0,0),8,1500); light((13,-3,7),(2,0,0),3,1500,sy=14); light((0,-16,2),(0,0,0),10,500)
    cam((0,-50,2),(-.2,0,0),85,1200,1000)
elif scene_name=='service':
    world('#ffffff',.5)
    root=empty((0,0,0),(0,0,0)); rot=(66,0,38)
    root.rotation_euler=[math.radians(a) for a in (90,0,-52)]
    W,H=7.15,14.96; fr=mat('f','#8fb5a1',1,.27); gl=mat('g','#1d5a40',.15,.34,.35)
    # pantalla
    slab('front',W-.16,H-.16,.16,1.18,.05,BLACK(),root,(0,0,9.6)); slab('scr',W-.5,H-.5,.012,1.02,0,screen_mat(1.3),root,(0,0,9.69)); slab('isl',1.9,.52,.01,.26,0,mat('i','#000000'),root,(0,H/2-.85,9.7))
    # componentes
    dk=mat('dk','#16211c',.2,.45); pcb=mat('pcb','#123c2b',.1,.45,.3); au=mat('au','#c9a35a',1,.3); st=mat('st','#b9c2bd',1,.32)
    slab('bat',3.5,8.6,.42,.35,.1,dk,root,(-.9,-1.0,4.50)); slab('lab',2.7,3.2,.01,.15,0,mat('lab','#e9efeb',0,.6),root,(-.9,-.4,4.72))
    slab('pcb',2.1,9.6,.14,.3,.03,pcb,root,(2.1,.2,4.50))
    for y,h,mm in ((3.6,1.5,st),(1.7,1.6,dk),(-.2,1.3,st),(-2.0,1.4,dk),(-3.7,1.0,au)): slab('ch',1.5,h,.16,.12,.03,mm,root,(2.1,y,4.64))
    slab('cam',5.6,2.1,.5,.5,.1,dk,root,(-.1,5.8,4.50))
    for i in range(3):
        cyl(.72,.2,st,root,(1.8-i*1.85,5.8,4.80),.04); cyl(.5,.1,LENS(),root,(1.8-i*1.85,5.8,4.90),.02)
    slab('hap',3.4,1.0,.4,.2,.08,st,root,(-.9,-6.2,4.50)); slab('spk',2.0,1.4,.4,.2,.08,dk,root,(2.1,-6.0,4.50))
    # chasis hueco
    f=slab('chas',W,H,.84,1.25,.12,fr,root,(0,0,.6)); cut=slab('cut',W-.5,H-.5,.84,1.05,0,fr,root,(0,0,.9)); cut.hide_render=True
    b=f.modifiers.new('bool','BOOLEAN'); b.object=cut; b.operation='DIFFERENCE'; f.modifiers.move(2,0)
    cyl(2.2,.04,au,root,(0,-.6,.55),.01); cyl(1.35,.06,dk,root,(0,-.6,.57),.01)
    # tapa
    slab('back',W-.1,H-.1,.16,1.2,.05,gl,root,(0,0,-5.2))
    light((-12,-12,16),(0,0,2),8,2300); light((15,-4,8),(0,0,2),4,1500,sy=14); light((0,14,14),(0,0,2),8,1200)
    cam((-1.2,-60,7),(-1.2,0,.1),82,1400,1000)
else: # producto: dorso + frente, color por nombre
    COL={'negro':('#23262a','#5b6065'),'blanco':('#eceee9','#cfd2cf'),'verde':('#2f5b46','#8fae9f'),'azul':('#8fa9c4','#a9bed3'),'natural':('#b3aa9d','#b9b0a4')}
    c,lay=scene_name.split('-'); g,fr=COL[c]; world('#ffffff',.6)
    phone((-1.7,1.6,0),(90,0,180+14),g,fr,lay); phone((2.2,-1.2,0),(90,0,-16),g,fr,lay,screen=1.35)
    light((-12,-10,8),(0,0,0),7,1300); light((13,-4,6),(0,0,0),3,1300,sy=14); light((0,12,10),(0,0,0),8,900)
    cam((0,-46,1.5),(.25,0,0),85,900,900)
S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.cycles.max_bounces=6
S.render.film_transparent=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=out
bpy.ops.render.render(write_still=True)
