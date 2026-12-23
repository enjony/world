def assemble(site, p, faces):
    key = site["id"]
    if key == "library":
        return library_wing(p, faces)
    if key in ("main-1", "main-4", "public"):
        return teaching(p, faces, key)
    if key in ("technology", "humanities", "economics", "biochem"):
        return college_wing(p, faces, key)
    if key == "activity" and p["id"] == "activity-3":
        return activity_hall(p)
    if key == "activity":
        return office(p, faces)
    if key == "gym":
        return gym(p)
    if key == "north-dining":
        return dining(p, faces)
    if key == "lingyun":
        return lingyun(p)
    if key in ("ruogu", "fengting"):
        return residence(p, key == "ruogu")
    raise ValueError(key)
