#!/bin/bash
# run a scenario, hide proxy chatter, tile the shots
cd /home/claude/outlap; rm -f out/p_*.png; node tools/play.mjs $1 2>&1 | grep -v "agent-proxy\|accounts.google\|^If a host\|^Allowed\|^Use the Read\|clients2\|^$"
python3 - "${2:-2}" "${3:-0.75}" <<'P'
import sys,glob
from PIL import Image
f=sorted(glob.glob('/home/claude/outlap/out/p_*.png'))
ims=[Image.open(x).convert('RGB') for x in f]
if ims:
  c=int(sys.argv[1]); w=max(i.width for i in ims); h=max(i.height for i in ims); r=(len(ims)+c-1)//c; o=Image.new('RGB',(w*c,h*r))
  for k,m in enumerate(ims): o.paste(m,((k%c)*w,(k//c)*h))
  k=float(sys.argv[2]); o.resize((int(o.width*k),int(o.height*k)),Image.LANCZOS).save('/home/claude/outlap/out/sheet.png'); print([x.split('/')[-1] for x in f])
P
