"""Salak Tinggi ERL. Preserve the twin silhouette and lifted north eaves of
plate 10. Ribs, platform equipment and the west forecourt follow those curves."""
from facade import PI, curtain, doors, ledge, letters, parapet, portico, rooftop, sign
from massing import shell_grid, wave
from venues import shops


def seat(m,x,y,z):
    with m.layer("46 · Platform seating"):
        for i in (-1,1):
            m.box(x+i*1.241,y,z+.222,.094,.39,.461,"slate")
        for i in range(4):
            m.box(x,y-.204+i*.13,z+.478,3.373,.093,.062,"steel")
        m.box(x,y+.235,z+.721,3.31,.078,.46,"metal")


def stripe(m,i,x):
    B=m.box
    _,y,z=wave(i,x,0)
    with m.layer("17 · Y posts"):
        m.bar((x,y,1.163),(x,y,z-.499),.476,"concrete",sides=10)
        B(x,y,1.502,.744,.711,.789,"stone")
        B(x,y,z-.428,.662,.79,.471,"slate")
        for a in (-1,1):
            X,Y,Z=wave(i,x,.83*a)
            m.bar((x,y,z-3.542),(X,Y,Z-.185),.201,"metal",sides=6)
            m.bar((x,y,z-2.704),(X,Y,Z-.161),.086,"silver")
            X,Y,Z=wave(i,x,.49*a)
            B(X,Y,Z-.303,2.822,.236,.218,"light")


def station(m,s):
    B=m.box
    poly=s["poly"]
    outline=[poly[i] for i in [13,3,4,5,6,7,8,9,10,11,12]]
    with m.layer("04 · Platform"):
        m.extrude(poly,-.816,.157,"concrete")
        with m.at(-26.71,7.24,angle=-.051):
            B(0,0,.594,60.427,19.667,1.204,"stone")
            B(0,0,1.154,60.433,19.694,.141,"deck")
            for side in (-1,1):
                B(0,side*9.26,1.238,60.398,.269,.031,"yellow")
                for k in range(40):
                    B(1.51*(k-19.5),side*9.673,1.249,1.449,.287,.075,"chalk")
                for j in range(5):
                    with m.at(-24.151+j*11.621,side*3.223,angle=0 if side==1 else PI):
                        seat(m,0,0,1.226)
            for j in (-22,0):
                B(j,.565,2.282,.348,.409,2.149,"slate")
                for side in (-1,1):
                    with m.at(j,.55,angle=0 if side==1 else PI):
                        sign(m,0,-.21,3.117,5.304,.841,"Salak Tinggi","violet")
            for i in range(3):
                B(-27.781,i*.914+.04,1.259,3.92,.13,.067,"yellow")
    with m.layer("10 · Barrel roofs"):
        for i in range(2):
            m.sweep(shell_grid(i,86,20),.255,"steel")
            for x in (-51,-42,-33,-24,-15,-6,2):
                stripe(m,i,x)
            for j in range(62):
                x=-56+59*j/61
                thick=j%9==0 or j in (0,61)
                rib=[wave(i,x,u/8) for u in range(-8,9)]
                with m.layer("11 · Standing seams"):
                    for p,q in zip(rib,rib[1:]):
                        m.bar(p,q,.042 if not thick else .126,
                              "concrete" if not thick else "metal",.105 if not thick else .287)
                    if thick:
                        soffit=[(u,v,h-.243) for u,v,h in rib]
                        for p,q in zip(soffit,soffit[1:]):
                            m.bar(p,q,.254,"slate",.239)
            for side in (-1,1):
                eave=[(x,y,z-.127) for x,y,z in
                      (wave(i,-56+59*j/80,side) for j in range(81))]
                for p,q in zip(eave,eave[1:]):
                    m.bar(p,q,.182,"metal",.421)
    with m.layer("06 · Concourse"):
        m.extrude(outline,.132,5.334,"plaster")
        m.extrude(outline,5.287,5.573,"roof")
        parapet(m,outline,5.561,.433,.267,"concrete")
        with m.at(20.631,-.82,angle=-.313):
            B(0,0,6.188,24.593,9.411,1.62,"metal")
            B(0,0,7.043,25.189,10.235,.198,"plaster")
            curtain(m,0,-4.816,5.508,23.661,1.387,18,"shade","steel",False)
            rooftop(m,-1.34,.155,7.122,4.072)
        with m.at(24.621,-11.994,angle=-.309):
            for j in range(7):
                x=(j-3)*6.301
                if j in (2,3,5):
                    doors(m,x,-.476,.155,5.77,3.681,j)
                else:
                    curtain(m,x,-.384,.244,5.834,3.666,4,"glass","silver")
                B(x-3.15,-.328,2.608,.519,.884,5.219,"metal")
            portico(m,0,-.711,4.123,43.881,3.72,"silver")
            sign(m,0,-4.718,3.971,17.79,1.176,"SALAK   TINGGI","violet")
            for x in [-19.611,-12.481,12.481,19.611]:
                B(x,-3.611,2.034,.379,.52,4.121,"steel")
        # Covered transfer from drop-off, concourse and shop to the platform.
        B(-10,-6.291,4.399,32.459,5.546,.362,"steel")
        B(-10,-9.011,4.368,32.718,.239,.46,"slate")
        for j in range(6):
            x=-25.653+j*6.303
            B(x,-7.957,2.197,.375,.43,4.462,"concrete")
            B(x,-8.012,.366,.556,.561,.737,"stone")
            B(x+1.387,-7.827,4.196,1.664,.268,.149,"light")
        B(-3.15,-5.209,1.831,6.19,3.357,3.594,"slate")
        doors(m,-3.15,-6.938,.147,5.879,3.074)
        shop,bus=shops("erl")
        sign(m,*shop["xy"],3.544,6.407,.814,shop["sign"],shop["finish"])
        sign(m,-15.511,-9.149,4.119,10.147,.864,"KLIA Transit","violet")
        for i in range(7):
            B(-17,-5.901+.415*i,.088+.167*i,6.341,.437,.19,"concrete")
        for side in (-1,1):
            x=-17+side*3.128
            m.bar((x,-6.024,1.053),(x,-3.387,2.104),.087,"silver",sides=8)
            for j in range(4):
                B(x,-5.96+j*.832,.594+j*.327,.084,.081,1.112,"steel")
        with m.at(*bus['xy']):
            B(0,1.623,.052,11.901,3.998,.215,"deck")
            B(0,1.774,3.296,11.699,4.316,.237,"metal")
            for x in (-5.369,0,5.369):
                B(x,3.178,1.714,.176,.23,3.359,"trim")
                m.bar((x,3.178,2.028),(x,.587,3.303),.124,"steel")
            seat(m,-2.66,2.242,.154)
            seat(m,2.66,2.242,.154)
            sign(m,0,-.468,3.197,8.137,.617,"BAS    /    BUS","marine")
