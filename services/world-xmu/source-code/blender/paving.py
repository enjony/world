"""Planar overlays for the Blender site. Run in the project's Shapely environment.
Only merge segments sharing one elevation. Never flatten the climbing roads or bridges.
"""
import json
import sys
import shapely as geo


def flatten(poly):
    # Reuse vertices across triangles. Interior courtyards and islands stay clear.
    vertices, faces, index = [], [], {}
    area = 0
    for p in geo.get_parts(poly):
        if p.geom_type != 'Polygon' or p.area < .00001:
            continue
        for triangle in geo.get_parts(geo.constrained_delaunay_triangles(p)):
            if triangle.area < 1e-7:
                continue
            face = []
            for v in list(geo.orient_polygons(triangle).exterior.coords)[:-1]:
                if v not in index:
                    index[v] = len(vertices)
                    vertices.append(v)
                face.append(index[v])
            faces.append(face)
            area += triangle.area
    if abs(area-poly.area) > .03:
        raise ValueError('Paving area changed in triangulation')
    return vertices, faces


def surfaces(rows, land, sand, buildings, water, seams=()):
    walk, road = [], []
    for width, path in rows:
        if len(path) < 2:
            continue
        strip = geo.LineString(path).buffer(width / 2, quad_segs=4, cap_style='flat', join_style='round')
        (walk if width < 5 else road).append(strip)
    def merge(shapes):
        return geo.union_all(shapes, grid_size=.002)
    def clean(p):
        return geo.set_precision(p, .002).simplify(.012)
    road = clean(merge(road))
    walk = clean(merge(walk).difference(road))
    # Break the granite edging where a road or footpath joins the main carriageway.
    curb = road.difference(road.buffer(-.22, quad_segs=3)).difference(walk.buffer(.12))
    # Keep the road open where flat pavement continues as a graded strip.
    for x,y,width in seams:
        curb = curb.difference(geo.Point(x,y).buffer(width/2-.22))
    curb = clean(curb)
    coast = geo.LineString(land)
    beaches = merge([geo.Polygon(r) for r in sand]).buffer(0)
    wet = clean(beaches.intersection(coast.buffer(8.5)))
    # The actual edge of the sand may deviate slightly from an OSM coastline.
    boundary = geo.Polygon([*land, (land[-1][0], 1850), (land[0][0],1850)]).buffer(0)
    dry = boundary.union(beaches)
    sea = dry.buffer(3,quad_segs=5).difference(dry)
    foam = clean(sea.intersection(beaches.buffer(4)))
    # Shallow perimeter paving at ground-level buildings, set back from open water.
    sites = merge([geo.Polygon(r).buffer(1.5,quad_segs=2, join_style='mitre') for r in buildings])
    ponds = merge([geo.Polygon(r).buffer(1) for r in water])
    apron = clean(sites.difference(ponds))
    return {k:flatten(p) for k,p in dict(road=road,walk=walk,curb=curb,wet=wet,foam=foam,apron=apron).items()}


if __name__ == '__main__':
    json.dump(surfaces(**json.load(sys.stdin)), sys.stdout, separators=(',',':'),allow_nan=False)
