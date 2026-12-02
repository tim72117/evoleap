# 淡入淡出與換段視窗以外,不該動的邊緣有沒有任何變化;另量框內全白的連續時間
import subprocess,sys
def frames(f,crop,w,h):
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-t','15.1','-vf',f'crop={crop},format=gray','-f','rawvideo','-'],capture_output=True).stdout
    return [p[i:i+w*h] for i in range(0,len(p),w*h)]
win=[(4.15,4.97),(7.72,8.75),(12.12,12.9)]
for name,(c,w,h) in {'框左框線':('24:700:170:740',24,700),'框上框線':('600:12:240:680',600,12),'框內左緣':('24:700:196:740',24,700)}.items():
    fs=frames(sys.argv[1],c,w,h)
    d=[(round((i+1)/30,2),sum(abs(a-b) for a,b in zip(x,y))/(w*h)) for i,(x,y) in enumerate(zip(fs,fs[1:]))]
    out=[(t,round(v,2)) for t,v in d if not any(a<=t<=b for a,b in win) and v>1]
    print(name,'換段視窗外 差>1:',out, '視窗外最大',round(max(v for t,v in d if not any(a<=t<=b for a,b in win)),2))
fs=frames(sys.argv[1],'660:760:210:710',660,760)
blank=[i/30 for i,x in enumerate(fs) if min(x[::97])>245]
print('框內全白的時間點',[round(t,2) for t in blank])
