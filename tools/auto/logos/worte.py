import json, math, sys
from shapely.geometry import LineString, Polygon, box, Point
from shapely.ops import unary_union
from shapely import affinity
def wort(letters, text, w, luft, skew=0, joins='mitre', schnitt=None, extra={}):
    teile=[]; x=0
    for i,ch in enumerate(text):
        linien,b=letters[ch]
        g=unary_union([LineString(l).buffer(w/2,cap_style='flat',join_style=joins,mitre_limit=5) for l in linien]).intersection(box(-1,-w/2,3,1+w/2))
        if ch in extra: g=extra[ch]
        teile.append(affinity.translate(g,x,0)); x+=b+w+luft.get(text[i:i+2],luft['*'])
    a=unary_union(teile)
    if schnitt: a=a.difference(schnitt(a.bounds))
    if skew: a=affinity.skew(a,xs=skew,origin=(0,1))
    x0,y0,x1,y1=a.bounds; a=affinity.scale(affinity.translate(a,-x0,-y0),1000/(x1-x0),1000/(x1-x0),origin=(0,0))
    d=''
    for p in (a.geoms if hasattr(a,'geoms') else [a]):
        for r in [p.exterior,*p.interiors]: d+='M'+'L'.join(f'{u:.1f} {v:.1f}' for u,v in list(r.coords)[:-1])+'Z'
    return {'d':d,'h':a.bounds[3]}
bogen=lambda cx,cy,rx,ry,a,b,n=60:[(cx+rx*math.cos(math.radians(a+(b-a)*k/n)),cy+ry*math.sin(math.radians(a+(b-a)*k/n))) for k in range(n+1)]
kant={'V':([[(-.03,-.17),(.43,.985),(.89,-.17)]],.86),'A':([[(-.03,1.17),(.43,.015),(.89,1.17)]],.86),
 'R':([[(0,1.3),(0,0),(.60,0),(.80,.19),(.80,.41),(.60,.60),(0,.60)],[(.40,.60),(.90,1.18)]],.82),
 'G':([[(.84,0),(.2,0),(0,.2),(0,.8),(.2,1),(.80,1),(.80,.54),(.44,.54)]],.80),
 'H':([[(0,-.3),(0,1.3)],[(.80,-.3),(.80,1.3)],[(0,.5),(.80,.5)]],.80),'E':([[(.74,0),(0,0),(0,1),(.74,1)],[(0,.5),(.62,.5)]],.70),
 'N':([[(0,1.3),(0,-.02),(.82,1.02),(.82,-.3)]],.82),'I':([[(0,-.3),(0,1.3)]],0),'K':([[(0,-.3),(0,1.3)],[(.86,-.2),(.14,.5),(.92,1.2)]],.80)}
rund={'N':([[(0,1.3),(0,-.01),(.86,1.01),(.86,-.3)]],.86),'O':([bogen(.55,.5,.55,.5,0,360)],1.1),'C':([bogen(.55,.5,.55,.5,-48,-312)],1.0),
 'T':([[(-.02,0),(.90,0)],[(.44,0),(.44,1.3)]],.88),'A':([[(-.03,1.12),(.48,.01),(.99,1.12)]],.96),
 'R':([[(0,1.3),(0,0),(.56,0)]+bogen(.56,.29,.29,.29,-90,90)+[(0,.58)],[(.46,.58),(.88,1.15)]],.84)}
O=affinity.scale(Point(.55,.5).buffer(1,64),.585,.535); finster=affinity.scale(Point(.525,.515).buffer(1,64),.50,.475)
W={}
W['varghen']=wort(kant,'VARGHEN',.150,{'*':.26,'VA':-.12,'AR':.16})
sl=lambda b: Polygon([(b[0]-1,.60),(b[2]+1,.36),(b[2]+1,.42),(b[0]-1,.66)])
W['raiken']=wort(kant,'RAIKEN',.215,{'*':.20,'RA':.06,'AI':.10},skew=-14,schnitt=sl)
W['noctara']=wort(rund,'NOCTARA',.070,{'*':.30,'CT':.12,'NO':.26,'OC':.24,'TA':.06,'AR':.22,'RA':.16},joins='round',extra={'O':O.difference(finster)})

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
def schrift(datei,text,sperr=0,skew=0,gross={}):
    f=TTFont(datei); c=f.getBestCmap(); g=f.getGlyphSet(); x=0; pen=SVGPathPen(g,ntos=lambda v:f'{v:.1f}'); B=BoundsPen(g); t=math.tan(math.radians(-skew))
    for ch in text:
        k=gross.get(ch,1); T=(k,0,t*k,-k,x,0); g[c[ord(ch)]].draw(TransformPen(pen,T)); g[c[ord(ch)]].draw(TransformPen(B,T)); x+=g[c[ord(ch)]].width*k+sperr
    x0,y0,x1,y1=B.bounds; m=1000/(x1-x0); return {'d':pen.getCommands(),'h':(y1-y0)*m,'t':f'scale({m:.5f}) translate({-x0:.1f} {-y0:.1f})'}
W['marvento']=schrift('f/michroma-latin-400-normal.woff2','MARVENTO',40,-12)
W['valmorin']=schrift('f/italiana-latin-400-normal.woff2','VALMORIN',110)
rund['D']=([[(0,-.01)]+[(.40,0)]+bogen(.40,.5,.50,.5,-90,90)+[(0,1),(0,-.01)]],.90)
kant['O']=([[(.42,0),(.18,0),(0,.18),(0,.82),(.18,1),(.66,1),(.84,.82),(.84,.18),(.66,0),(.40,0)]],.84); kant['Z']=([[(-.02,0),(.80,0),(.02,1),(.84,1)]],.82); kant['U']=([[(0,-.3),(0,.80),(.20,1),(.62,1),(.82,.80),(.82,-.3)]],.82)
W['ondaro']=wort(rund,'ONDARO',.125,{'*':.30,'DA':.12,'AR':.20,'ON':.28,'RO':.18},joins='round',extra={'O':affinity.scale(Point(.55,.5).buffer(1,64),.6125,.5625).difference(affinity.scale(Point(.55,.5).buffer(1,64),.4875,.4375))})
W['nerevo']=wort(kant,'NEREVO',.165,{'*':.24,'EV':.06,'VO':.04,'RE':.20},skew=-14)
W['azzurano']=schrift('f/marcellus-latin-400-normal.woff2','AZZURANO',160)
json.dump(W,open(sys.argv[1],'w'))
print({k:round(v['h']) for k,v in W.items()})
