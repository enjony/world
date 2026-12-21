"""Assemble a separate, editable campus diorama from the verified Blender master."""
from pathlib import Path
import sys, json, math, hashlib, tempfile
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import baicheng, grove, playing_fields, shore, relief_solid, landmark_trim, portals
import architecture_school, watersports
from projections import ITEMS
ROOT=HERE.parents[1]
STAGE=ROOT/'artifacts/rebuild'
ASSETS=ROOT/'source-code/frontend-web-ux/public/assets'
MODELS=ROOT/'models'

def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def folder(name,parent):
    c=bpy.data.collections.new(name)
    parent.children.link(c)
    return c

def monuments(parent):
    for name,col,x,y,angle in [
        ('chen-jiageng','群贤广场 · 陈嘉庚铜像',-986.0569786,230.6110563,-.437),
        ('luxun','鲁迅广场 · 石刻',-752,71,-3.04)
    ]:
        source=MODELS/(name+'.blend')
        with bpy.data.libraries.load(str(source),link=False) as (available,placed):
            assert col in available.collections
            placed.collections=[col]
        group=placed.collections[0]
        parent.children.link(group)
        root=bpy.data.objects.new(col+' · 定位',None)
        parent.objects.link(root)
        for ob in group.all_objects:
            if not ob.parent:ob.parent=root
        root.location=(x,y,0)
        root.rotation_euler.z=angle
        root['source_model']=source.name
        root['sha256']=sha(source)
        root['location_source']='monuments.ts · model estimate'
        for ob in group.all_objects:
            if ob.type=='FONT' and ob.data.font.filepath and not ob.data.font.packed_file:
                ob.data.font.pack()

def cameras(scene, gates):
    camera=scene.camera
    views=[
        ('全景 · 思明与海韵',(-90,105,12),(-.22,-1,1.05),3110),
        ('芙蓉湖 · 嘉庚楼群',(-632,280,16),(.56,-1,.86),500),
        ('建南大会堂与上弦场',(-718,-67,9),(-.21,-1,.68),325),
        ('群贤与演武',(-984,174,11),(-.4,-1,.78),420),
        ('海韵 · 学生公寓及教工区',(982,374,14),(.72,-1,.79),816),
        ('海韵 · 教学楼群',(809,-390,12),(.48,-1,.8),451),
        ('芙蓉隧道 · 西口',(-198.4,116.9,4.6),(-1,-.18,.24),31),
        ('白城天桥与海岸',(-261,-227,6),(-.56,-1,.91),300),
        ('艺术与法学',(354,-312,10),(.11,1,.72),530),
        ('情人谷 · 山地',(0,457,42),(.43,-1,1.35),862),
        ('思明及周边 · 总平面',(-260,410,0),(0,-.00001,1),4470),
        ('芙蓉隧道 · 海韵侧',(805.4,186.3,4.4),(1,.11,.28),40),
        ('海韵 · 学生公寓细部',(892,270,12),(.72,-1,.4),92),
        ('海韵 · 北区住宅背面',(1112,451,20),(-.32,1,.49),123),
        ('南普陀与五老峰',(-889,799,43),(-.48,-1,.84),1020),
        ('演武大桥与双子塔',(-1570,50,76),(-.73,-1,.76),1410),
        ('海韵园 · 东侧主门',(940,-473,5),(60,-8.43,26),120),
        ('法学院 · 东北翼',(312,-277,10),(60,60,56),125),
        ('建筑与土木工程学院 · 曾呈奎楼',(-982,-152,8),(1,-1,1),145),
        ('情人谷 · 思源谷水上训练基地',watersports.LOOK_AT,watersports.DIRECTION,65),
        ('思源谷 · 码头与龙舟',watersports.LOOK_AT,(-.65,-1,.58),32),
        ('思源谷 · 水库与浮标',(watersports.LOOK_AT[0]-19,watersports.LOOK_AT[1],41.3),(.09,-.5,1),113),
        ('法学院与艺术学院周边',(333,-240,12),(0,-100,90),620),
        ('上弦场 · 看台阶梯',(-731,-40,4),(62,-46,23),115),
    ]
    views.extend([
        ("艺术学院 · 临海题字墙",(494,-432,10),(-.26,-1,.31),66),
        ("艺术学院 · 西院台阶与连廊",(473,-389,10),(-1,-.58,.39),86),
        ("艺术学院 · 海岸与东区校门",(478,-402,6),(.06,-.28,1),215),
    ])
    for g in gates:
        # The twin towers sit in a narrow forecourt between residence blocks.
        # Rise over the front block and look down the entrance centre line.
        a=g['yaw']-(.025 if g['id']=='apartments' else .21)
        rise={'baicheng':.87,'apartments':.99}.get(g['id'],.34)
        views.append((g['name'],(g['x'],-g['z'],g['base']+g['height']*.4),
                      (math.sin(a),-math.cos(a),rise),
                      g['width']*1.48))
    views.extend([
        ("厦门软件园一期 · 海韵园对街",(1059,-340,17),(-112,-195,86),320),
        ("大南校门 · 公交场站",(-757,540,3),(-43,-20,30),102),
        ("海韵园 · 教学区外围",(856,-386,12),(.79,-1,.85),540),
        ("思明与海滨 · 园区边界",(-332,52,5),(.02,-.32,1),2650),
    ])
    group=folder('沙盘 · 分区机位',scene.collection)
    for i,(name,point,direction,span) in enumerate(views):
        cam=bpy.data.objects.new(name,bpy.data.cameras.new(name))
        group.objects.link(cam)
        d=Vector(direction).normalized()
        cam.location=Vector(point)+d*5200
        cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
        cam.data.type='ORTHO'
        cam.data.ortho_scale=span
        cam.data.clip_end=13500
        cam.data.display_size=1
        marker=scene.timeline_markers.new(name,frame=i+1)
        marker.camera=cam
    scene.frame_start=1
    scene.frame_end=len(views)
    scene.frame_set(1)
    scene.camera=group.objects[0]
    scene['templates']=json.dumps([v[0] for v in views],ensure_ascii=False)
    scene.render.resolution_x=1920;scene.render.resolution_y=1200
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.filepath='//../artifacts/rebuild/astra/native/'
    scene.render.engine='CYCLES'
    scene.cycles.samples=8
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.world.color=(.55,.67,.80)
    scene.view_settings.view_transform='AgX'
    for ob in scene.objects:
        if ob.type=='LIGHT' and ob.data.type=='SUN':
            ob.data.energy=3.8
            ob.data.angle=math.radians(3)
            ob.data.color=(1,.91,.76)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.clip_end=16000;v.clip_start=.45
                v.region_3d.view_location=views[0][1]
                v.region_3d.view_distance=1720
                v.region_3d.view_perspective='ORTHO'
                v.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
                v.overlay.show_overlays=False
                v.shading.type='SOLID'
                v.shading.color_type='OBJECT'
                v.shading.light='STUDIO'
                v.shading.show_cavity=True
    return len(views)

def drawings(scene):
    ai=ROOT/'data/survey/seedream'
    ref=read(ai/'index.json')
    checks={r['id']:r for r in ref['images']}
    assets=folder('即梦 AI 辅助图 · 仅造型推演',scene.collection)
    assets.hide_render=True
    assets.hide_viewport=True
    anchors={obj['lot']:obj for obj in scene.objects if 'lot'in obj}
    for entry in ITEMS:
        key=entry['id']
        file=ai/(key+'.png')
        assert sha(file)==checks[key]['original']
        assert hashlib.sha256(entry['prompt'].encode()).hexdigest()==checks[key]['prompt']
        root=anchors[entry['lots'][0]]
        sheet=bpy.data.objects.new(entry['name']+' · AI推演',None)
        sheet.empty_display_type='IMAGE'
        sheet.data=bpy.data.images.load(str(file))
        sheet.data.filepath='//../data/survey/seedream/'+file.name
        sheet.empty_display_size=85
        sheet.parent=root
        sheet.location=(0,0,30)
        sheet.rotation_euler=(math.pi/2,0,root['front_xz_yaw'][2])
        sheet['generated_by']='即梦 Seedream 5.5 · text only'
        sheet['evidence']='Concept only. Do not derive scale, coordinates or storey counts.'
        assets.objects.link(sheet)
    return len(checks)

def main():
    master=MODELS/'siming.blend'
    if not bpy.app.background or Path(bpy.data.filepath).resolve()!=master:raise ValueError('Use the unmodified architectural master in background mode')
    manifest=read(MODELS/'manifest.json')
    if sha(master)!=manifest['blendSHA256']:raise ValueError('Rebuild or verify architectural master')
    scene=bpy.context.scene
    scene.name='厦门大学 · 思明与海韵沙盘'
    backdrop=bpy.data.collections['场地 · 参照底图']
    for obj in list(backdrop.objects):bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.collections.remove(backdrop)
    site=folder('沙盘 · 实体场地',scene.collection)
    data=read(STAGE/'ground.json')
    shore.coast(folder('01 · 海湾地坪与湖泊',site))
    hill=folder('02 · 山体与隧洞',site)
    relief_solid.build(hill,data)
    relief_solid.build_wulao(hill,data)
    road=folder('03 · 道路与桥梁',site)
    network=shore.streets(road,data)
    baicheng.build(road,data)
    pitches=playing_fields.build(folder('04 · 运动场',site),data)
    totals=grove.build(folder('05 · 植被',site),data)
    monuments(folder('06 · 雕塑',site))
    accents=folder('07 · 建筑细部与洞口',site)
    trim=landmark_trim.build(accents)
    schedule=read(STAGE/'plan.json')
    inscriptions=portals.build(accents,schedule['lettering'])
    dock=folder('08 · 思源谷水上训练基地',site)
    water_training=watersports.build(dock)
    school=architecture_school.build(folder('09 · 建筑与土木工程学院',site))
    viewpoints=cameras(scene,schedule["gates"])
    refs=drawings(scene)
    scene['Astra']='city-sandbox-astra 1.3.0 • 56ddeb5'
    scene['physical_geometry']='Closed mountain relief, two bored tunnels, metre scale. See terrain.json and wulao.json.'
    scene['coverage']='224 map footprints incl. surroundings plus interpreted campus groups. Estimated grades, heights, trees and unrecorded facades.'
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version=0
    target=MODELS/'xmu-sandbox.blend'
    print('SAVING',target,flush=True)
    with tempfile.TemporaryDirectory(dir=MODELS) as tmp:
        # Keep local reference images relative to models/, including during the temporary save.
        candidate=Path(tmp)/target.name
        bpy.ops.wm.save_as_mainfile(filepath=str(candidate),compress=True,relative_remap=False,copy=True)
        candidate.replace(target)
    # Selection excludes photograph cameras and AI guides. Preserve linked tree meshes.
    out=ASSETS/'campus-site.glb'
    boats=ASSETS/'watersports.glb'
    with tempfile.TemporaryDirectory(dir=STAGE) as tmp:
        for group,asset in [(site,out),(dock,boats)]:
            bpy.ops.object.select_all(action='DESELECT')
            for ob in group.all_objects:ob.select_set(True)
            path=Path(tmp)/asset.name
            bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
                export_animations=False,export_cameras=False,export_lights=False,export_yup=True,
                export_materials='EXPORT',export_extras=True,export_texcoords=True,export_apply=False)
        for asset in [out,boats]:
            (Path(tmp)/asset.name).replace(asset)
    water_training['gameGLB']=sha(boats)
    result=dict(blender=bpy.app.version_string,source=manifest['blendSHA256'],blend=sha(target),glb=sha(out),
        waterTraining=water_training,architectureSchool=school,
        buildingsGLB=sha(ASSETS/'siming.glb'),osmFootprints=len(manifest['mapping']),lots=len(manifest['entries']),
        instances=manifest['instances'],trees=totals,fields=pitches,roadNetwork=network,drawings=refs,
        cameraViews=viewpoints,sculptures=2,trim=trim,portalLetters=inscriptions,photos=scene['reference_cameras'])
    (MODELS/'sandbox.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print("SANDBOX",target,out,totals,pitches,flush=True)
if __name__=='__main__':main()
