# 比相鄰格:「不該動的地方」有沒有變。取框左邊、框上緣、框內左緣(灰階),只算前 15.1 秒(有展示框的段落)
import subprocess,sys
def frames(f,crop,w,h):
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-t','15.1','-vf',f'crop={crop},format=gray','-f','rawvideo','-'],capture_output=True).stdout
    return [p[i:i+w*h] for i in range(0,len(p),w*h)]
regions={'框左框線':('24:700:170:740',24,700),'框上框線':('600:24:240:680',600,24),'框內左緣':('24:700:196:740',24,700)}
for path in sys.argv[1:]:
    print(path.split('/')[-1])
    for name,(c,w,h) in regions.items():
        fs=frames(path,c,w,h)
        d=[sum(abs(a-b) for a,b in zip(x,y))/(w*h) for x,y in zip(fs,fs[1:])]
        print(f'  {name}: {len(fs)} 格, 平均差 {sum(d)/len(d):.3f}, 最大 {max(d):.2f}, 差>1 的 {sum(v>1 for v in d)} 格', [round((i+1)/30,2) for i,v in enumerate(d) if v>1][:50])
