import sys
from PIL import Image
pre,n,cols,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
ims=[Image.open(f'/home/claude/outlap/out/s{pre}{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size
o=Image.new('RGB',(w*cols,h*((n+cols-1)//cols)))
for i,m in enumerate(ims): o.paste(m,((i%cols)*w,(i//cols)*h))
f=float(sys.argv[5]) if len(sys.argv)>5 else 1
o.resize((int(o.width*f),int(o.height*f)),Image.LANCZOS).save('/home/claude/outlap/out/'+out)
