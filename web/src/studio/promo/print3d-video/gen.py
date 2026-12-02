import json,sys
B='/private/tmp/claude-501/-Users-caitingyu-Documents-evoleap/ff0f5f09-db2e-461b-8390-0ad11c20f7d1/scratchpad/promo-video'
place={"x":20,"y":500,"w":1040,"h":1160}
def st(d,ms,tag=None,pause=0):
    s=dict(d); s["ms"]=ms; s["pause"]=pause
    if tag: s["chapter"]=tag
    return s
steps=[
 st({"wait":400},400,"hook"),
 st({"print":"all"},3700),
 st({"mode":"parts"},400,"parts"),
 st({"inspect":"nozzle"},1100),
 st({"inspect":False},200),
 st({"mode":"move"},300,"move"),
 st({"jog":"x+"},400),st({"jog":"x+"},400),st({"jog":"z+"},500),
 st({"mode":"layers"},300,"layer"),
 st({"slice":1},700),
 st({"print":"all"},2400),
 st({"hide":"a"},200),
 st({"show":"b"},300,"name"),
 st({"name":"小明"},1500),
 st({"tag":"round"},700),
 st({"mode":"check"},500,"check"),
 st({"size":9},600),st({"inset":3},900),
 st({"mode":"slice"},400,"slice"),
 st({"layer":"all"},1300),
 st({"mode":"make"},300,"save"),
 st({"naming":True},600),st({"wait":200},200),st({"save":True},700),st({"close":True},200),
 st({"mode":"print"},300,"file"),
 st({"load":True},600),st({"browse":True},800),st({"file":True},600),
 st({"start":True},2500,"print"),
 st({"mode":"pickup"},400,"pickup"),
 st({"cool":"all"},800),st({"take":True},1300),
 st({"wait":2800},2800,"end"),
]
who='a'
for x in steps:
    if 'hide' in x: who='b'
    elif not any(k in x for k in ('wait','show')): x['on']=who
json.dump({"title":"3D列印宣傳","cast":{
 "a":{"actor":"print3d-layers","props":{"shape":"dome","height":30,"layer":5,"choices":[5,3,1,0.2]},"place":{"portrait":place,"landscape":place}},
 "b":{"actor":"print3d-nametag","hidden":True,"place":{"portrait":place,"landscape":place}}},
 "steps":steps},open(B+'/scripts/promo/print3d-reel.json','w'),ensure_ascii=False,indent=1)
