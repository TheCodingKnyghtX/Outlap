# Orders, smoothness and colour of an engine sweep. python3 tools/listen/sweep.py [cars] -> out/listen/sweep.png
import numpy as np, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
sr=48000; D='out/listen/'; ids=(sys.argv[1] if len(sys.argv)>1 else 'gt,formula,club').split(',')
fire={'gt':4,'formula':5,'club':3}
O=[.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7.5,8,9,10,12,15,16,20]
db=lambda x:20*np.log10(np.maximum(x,1e-7))
fig,ax=plt.subplots(len(ids),4,figsize=(26,5.2*len(ids)),squeeze=False)
for c,i in enumerate(ids):
    for r,n in enumerate(['power','coast']):
        d=np.fromfile(f'{D}sweep_{i}_{n}.f32',dtype='<f4').reshape(-1,4); x={'ex':(d[:,0]+d[:,1])/2,'in':d[:,2],'all':(d[:,0]+d[:,1])/2+d[:,2]}[sys.argv[2] if len(sys.argv)>2 else 'ex']; rpm=d[:,3].astype(float)
        N=8192; H=4096; st=np.arange(sr,len(x)-sr-N,H); w=np.hanning(N); F=np.stack([x[s:s+N] for s in st]); R=rpm[st+N//2]
        A=np.abs(np.fft.rfft(F*w,axis=1))*4/N; f=np.fft.rfftfreq(N,1/sr); m=f<10000
        ph=np.cumsum(rpm/60)/sr*2*np.pi; T={}
        for o in O:
            z=x*np.exp(-1j*o*ph); T[o]=db(np.abs(np.stack([z[s:s+N] for s in st])@w)*4/N)
        a=ax[c,r*2]; a.imshow(db(A[:,m]).T,origin='lower',aspect='auto',vmin=-80,vmax=-12,cmap='magma',extent=[0,len(st),0,10]); a.set_title(f'{i} {n}: kHz, idle to limit')
        t=np.arange(len(st)); fit=lambda y:np.polyval(np.polyfit(t,y,4),t); sm=lambda y:np.convolve(np.pad(y,2,'edge'),np.ones(5)/5,'valid')
        fn=T[fire[i]]; rms=db(np.sqrt((F**2).mean(1))); a=ax[c,r*2+1]
        for o in sorted({fire[i]/2,fire[i],fire[i]*2,1.5,2.5,.5,4.5}): a.plot(R,T[o],label=f'order {o:g}',lw=1.2)
        a.plot(R,rms,'k',lw=2,label='level'); a.set_ylim(-80,0); a.legend(fontsize=8,ncol=3); a.set_xscale('log')
        cen=(A*f).sum(1)/A.sum(1); q=len(t)//3; bands=[(20,80),(80,250),(250,800),(800,2500),(2500,8000),(8000,20000)]
        print(f'{i:8s}{n:6s} level {rms[:3].mean():.0f} to {rms[-3:].mean():.0f} dB, bumps: level {np.abs(sm(rms)-fit(rms)).max():.1f} firing note {np.abs(sm(fn)-fit(fn)).max():.1f} dB | centre {cen[:8].mean():.0f} to {cen[-8:].mean():.0f} Hz')
        for nm,s in zip(['low','mid','high'],[slice(0,q),slice(q,2*q),slice(2*q,None)]):
            P=(A[s]**2).mean(0); tot=P.sum()
            print('  ',f'{nm:5s}',' '.join(f'{o:g}:{T[o][s].mean()-fn[s].mean():.0f}' for o in O),'| bands',' '.join(f'{10*np.log10(P[(f>=a0)&(f<b0)].sum()/tot):.0f}' for a0,b0 in bands))
plt.tight_layout(); plt.savefig(D+'sweep.png',dpi=48)
