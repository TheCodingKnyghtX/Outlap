# Spectrogram and loudness of one or more renders. python3 tools/listen/spec.py out.png name[:from-to] ... (names in out/listen)
import numpy as np, sys, json, subprocess, re
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
sr=48000; D='out/listen/'; A=sys.argv[2:]
fig,ax=plt.subplots(len(A),1,figsize=(19,4.6*len(A)),squeeze=False)
for k,a in enumerate(A):
    n,_,w=a.partition(':'); d=np.fromfile(f'{D}{n}.f32',dtype='<f4').reshape(-1,5); t0=0
    ev=json.load(open(f'{D}{n}.json'))
    if w: t0,t1=map(float,w.split('-')); d=d[int(t0*sr):int(t1*sr)]
    x=(d[:,0]+d[:,1])/2; T=len(x)/sr; N=4096 if T>8 else 2048 if T>1.5 else 512; H=max(32,int(len(x)/1400)); st=np.arange(0,len(x)-N,H); win=np.hanning(N)
    S=np.stack([np.abs(np.fft.rfft(x[s:s+N]*win)) for s in st])*4/N; f=np.fft.rfftfreq(N,1/sr); m=f<9000
    b=ax[k,0]; b.imshow(20*np.log10(np.maximum(S[:,m],1e-7)).T,origin='lower',aspect='auto',vmin=-90,vmax=-22,cmap='magma',extent=[t0,t0+T,0,9]); b.set_title(a); b.set_ylabel('kHz')
    for e in ev:
        if e['type']=='shift' and t0<=e['t']<=t0+T: b.plot([e['t']]*2,[8.6,9],color='#6f6' if e['up'] else '#6cf',lw=2)
        if e['type']=='pop' and t0<=e['t']<=t0+T: b.plot([e['t']]*2,[8.6,9],color='w',lw=1)
    r=d[:,2]; q=b.twinx(); q.plot(t0+np.arange(0,len(r),480)/sr,r[::480],color='w',lw=.6,alpha=.6); q.set_ylim(0,r.max()*1.6)
    P=(S**2).mean(0); tot=P.sum(); bands=[(20,80),(80,250),(250,800),(800,2000),(2000,5000),(5000,20000)]
    o=subprocess.run(['ffmpeg','-hide_banner','-i',f'{D}{n}.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    I=re.findall(r'I:\s+(-?[\d.]+) LUFS',o); L=re.findall(r'LRA:\s+([\d.]+)',o)
    print(f"{a:22s} {I[-1] if I else '?'} LUFS, range {L[-1] if L else '?'} | bands 20 80 250 800 2k 5k:",' '.join(f'{10*np.log10(P[(f>=p)&(f<q0)].sum()/tot):.0f}' for p,q0 in bands),f'| peak {20*np.log10(np.abs(d[:,:2]).max()):.1f}')
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=62)
