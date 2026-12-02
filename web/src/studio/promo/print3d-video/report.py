import json,sys
r=json.load(open(sys.argv[1]))
moves=sum(1 for a,b in zip(r,r[1:]) if a['stage']!=b['stage'])
print('stage moved frames',moves,'/',len(r)-1)
for A in ['print3d-layers','print3d-nametag']:
    prev=None;n=0
    for x in r:
        if A not in x: continue
        v=json.dumps([x[A]['root']]+x[A]['kids'])
        if v!=prev:
            n+=1
            if n<=20: print(A,x['ms'],x[A]['cls'],x[A]['root'],[(c.split()[0] if c else c,b[1],b[3]) for c,b in x[A]['kids'] if b])
        prev=v
    print(A,'layout variants over time:',n)
