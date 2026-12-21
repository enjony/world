"""Local ENU detail on the Furong portals from east-1..7. Never fill the arch."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

from shore import Batch, finish

ROOT = Path(__file__).resolve().parents[2]


def build(folder, signs):
    font = bpy.data.fonts.load(str(ROOT/'models/fonts/MaShanZheng.ttf'))
    rng = random.Random(151338217)
    for name, color in {
        'west-portal': (.66, .575, .464), 'west-trim': (.445, .129, .054),
        'east-portal': (.214,.275,.091), 'east-trim': (.829,.796,.672),
        'vault': (.31, .285, .247),
    }.items():
        obj = bpy.context.scene.objects[name]
        obj.data.materials.clear()
        obj.data.materials.append(finish('洞门 · '+name, color))
    # Preserve all title geometry as native meshes, including the eight glyphs.
    glyphs = []
    for west in (True,False):
        obj = bpy.context.scene.objects['west-portal' if west else 'east-portal']
        obj['photos']='east-1..4' if west else 'east-5..7'
        rot = obj.rotation_euler.z
        loc = obj.matrix_world.translation
        side = Vector((math.cos(rot), math.sin(rot), 0))
        front = Vector((math.sin(rot), -math.cos(rot), 0))
        up = Vector((0, 0, 1))
        def point(u, h, v):
            return loc + side*u + up*h + front*v
        for j, ch in enumerate('芙蓉隧道'):
            u = (j - 1.5)*.87
            curve = bpy.data.curves.new(ch, 'FONT')
            curve.body = ch
            curve.font = font
            curve.align_x='CENTER'
            curve.align_y='CENTER'
            curve.size=.79 if west else .43
            curve.extrude=.025
            curve.bevel_depth=.005
            curve.bevel_resolution=1
            curve.resolution_u=5
            glyph=bpy.data.objects.new(ch,curve)
            folder.objects.link(glyph)
            glyph.location=point(u,5.67-.095*u*u if west else 4.93-.075*u*u,1.07 if west else 1.185)
            glyph.rotation_euler=(math.pi/2,0,rot)
            glyphs.append(glyph)
        if not west:
            continue
        # Fan out from the upper edge. Keep leaves and branches away from
        # the opening and from the corresponding raised inscriptions.
        leaves=[Batch() for _ in range(3)]
        for start in range(95):
            x=rng.uniform(-6.47,6.47)
            if x<1.1 and rng.random()>.34:continue
            y=9.46
            drop=rng.uniform(1.1,8.2)
            for j in range(int(drop/.097)):
                x-=.053+.032*math.sin(.151*j+start)
                y-=.097
                if abs(x)>6.61 or (abs(x)<1.97 and y<6.16):break
                if (x/4.26)**2+(max(y-1.24,0)/3.82)**2 < 1:break
                for sign in (-1,1):
                    pitch=rng.uniform(.047,.156)
                    c=point(x,y,1.137+rng.random()*.113)
                    d=side*sign*pitch-up*rng.uniform(.026,.13)
                    mid=c+d*.5+front*.03
                    cross=side*.043+up*sign*.064
                    leaf=rng.choice(leaves)
                    leaf.face([c,mid+cross,c+d,mid-cross] if sign<0 else [c,mid-cross,c+d,mid+cross])
        for i,col in enumerate([(.043,.116,.018),(.09,.18,.043),(.13,.25,.054)]):
            leaves[i].emit(folder,'芙蓉西口 · 垂藤 '+str(i+1),col)
    # The game draws this title with a canvas. Give the static sandbox
    # its own raised lettering on the east gable of the first sloping wing.
    yaw = math.pi/2 - .21
    for j, ch in enumerate("厦门大学海韵园"):
        u = (j-3)*1.75
        curve = bpy.data.curves.new(ch, "FONT")
        curve.font = font
        curve.body = ch
        curve.align_x = curve.align_y = "CENTER"
        curve.size = 1.62
        curve.extrude = .042
        curve.resolution_u = 5
        glyph = bpy.data.objects.new(ch, curve)
        folder.objects.link(glyph)
        glyph.location = (906 + u*math.cos(yaw) + 17.19*math.sin(yaw),
                          -486 + u*math.sin(yaw) - 17.19*math.cos(yaw), 21.06)
        glyph.rotation_euler = (math.pi/2,0,yaw)
        glyphs.append(glyph)
    # The dimensional schedule is the common source for the inscription on
    # the southern facade, the court signs and the gate plaques.
    start = len(glyphs)
    colors = []
    for row in signs:
        count = len(row["text"])
        yaw = row["yaw"]
        width = row["w"] / count
        for j, ch in enumerate(row["text"]):
            u = (j - (count - 1) / 2) * width
            curve = bpy.data.curves.new(ch, "FONT")
            curve.font = font
            curve.body = ch
            curve.align_x = curve.align_y = "CENTER"
            curve.size = min(width * .97, row["h"] * .94)
            curve.extrude = min(.041, curve.size*.052)
            curve.resolution_u = 5
            glyph = bpy.data.objects.new(ch, curve)
            folder.objects.link(glyph)
            glyph.location = (row["x"]+u*math.cos(yaw), -row["z"]+u*math.sin(yaw), row["y"])
            glyph.rotation_euler = (math.pi/2,0,yaw)
            glyphs.append(glyph)
            colors.append((row["lot"],row["fg"]))
    bpy.context.view_layer.update()
    depsgraph=bpy.context.evaluated_depsgraph_get()
    for index,glyph in enumerate(glyphs):
        mesh=bpy.data.meshes.new_from_object(glyph.evaluated_get(depsgraph))
        if index < 8:
            mesh.materials.append(finish("芙蓉 · 铜字",(.69,.385,.071),.38))
            name='洞口题字 · '
        elif index>=start:
            lot,tint = colors[index-start]
            rgb = tuple((int(tint[k:k+2],16)/255.)**2.2 for k in (1,3,5))
            mesh.materials.append(finish("题字 · "+tint,rgb,.38))
            name = lot.split(" · ")[0]+"题字 · "
        else:
            mesh.materials.append(finish("海韵 · 墨字",(.018,.036,.058),.44))
            name='海韵山墙 · '
        lettering=bpy.data.objects.new(name+glyph.name,mesh)
        folder.objects.link(lettering)
        lettering.matrix_world=glyph.matrix_world
        curve=glyph.data
        bpy.data.objects.remove(glyph,do_unlink=True)
        bpy.data.curves.remove(curve)
    bpy.data.fonts.remove(font)
    return {"tunnel":8, "haiyun":start-8, "campus":len(glyphs)-start}
