import json,os
B=os.path.dirname(os.path.abspath(__file__))
place={"x":0,"y":0,"w":1040,"h":1160}
def st(on,d,ms):
    s=dict(d); s["ms"]=ms; s["pause"]=0
    if on: s["on"]=on
    return s
A=lambda d,ms:st('a',d,ms); N=lambda d,ms:st('b',d,ms); S=lambda d,ms:st(None,d,ms)
steps=[
 # s1 0-4200
 S({"wait":200},200), A({"print":"all"},4000),
 # s2 4200-7750
 A({"mode":"parts"},400), A({"inspect":"nozzle"},1100), A({"inspect":False},150),
 A({"mode":"move"},300), A({"jog":"x+"},500), A({"jog":"x+"},500), A({"jog":"z+"},600),
 # s3 7750-12150
 S({"hide":"a"},150), S({"show":"b"},150), N({"name":"小明"},1500), N({"tag":"round"},700),
 N({"naming":True},600), N({"wait":200},200) if False else S({"wait":200},200), N({"save":True},800), N({"close":True},300),
 # s4 12150-15350
 N({"mode":"print"},250), N({"load":True},450), N({"browse":True},550), N({"file":True},450), N({"start":True},1500),
 # s5-s7 畫面框收起
 S({"wait":12650},12650),
]
json.dump({"title":"3D列印宣傳2","cast":{
 "a":{"actor":"print3d-layers","props":{"shape":"dome","height":30,"layer":5,"choices":[5,3,1,0.2]},"place":{"portrait":place,"landscape":place}},
 "b":{"actor":"print3d-nametag","hidden":True,"place":{"portrait":place,"landscape":place}}},
 "steps":steps},open(B+'/scripts2/promo/print3d-reel.json','w'),ensure_ascii=False,indent=1)
