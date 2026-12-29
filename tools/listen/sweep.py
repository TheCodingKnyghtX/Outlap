# Orders, smoothness and colour of an engine sweep. python3 tools/listen/sweep.py [cars] -> out/listen/sweep.png
import numpy as np, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy import signal
sr=48000; D='out/listen/'; ids=(sys.argv[1] if len(sys.argv)>1 else 'gt,formula,club').split(',')
fire={'gt':4,'formula':5,'club':3}
def load(i,n):
    d=np.fromfile(f'{D}sweep_{i}_{n}.f32',dtype='<f4').reshape(-1,4); return d
fig,ax=plt.subplots(2*2,len(ids),figsize=(6.4*len(ids),15),squeeze=False)
db=lambda x:20*np.log10(np.maximum(x,1e-7))
for c,i in enumerate(ids):
    for r,n in enumerate(['power','coast']):
        d=load(i,n); x=(d[:,0]+d[:,1])/2+d[:,2]; rpm=d[:,3]
        N=8192; f,t,S=signal.stft(x,sr,nperseg=N,noverlap=N-1024,window='hann'); A=np.abs(S)*2; rp=np.interp(t,np.arange(len(rpm))/sr,rpm)
        k=(t>1.2)&(t<14.8); m=f<10000
        a=ax[r*2,c]; a.pcolormesh(t,f[m],db(A[m]),vmin=-80,vmax=-12,cmap='magma',rasterized=True); a.set_title(f'{i} {n}')
        O=[.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7.5,8,9,10,12,15,16,20]; T={}
        for o in O:
            v=[]
            for j in np.where(k)[0]:
                fo=o*rp[j]/60; q=int(round(fo*N/sr)); v.append(A[max(0,q-2):q+3,j].max() if q+3<len(f) else 1e-7)
            T[o]=db(np.array(v))
        F=T[fire[i]]; w=np.ones(9)/9; sm=np.convolve(np.pad(F,4,'edge'),w,'valid'); tr=np.polyval(np.polyfit(np.arange(len(F)),F,4),np.arange(len(F)))
        rms=np.array([db(np.sqrt((x[int(u*sr)-1200:int(u*sr)+1200]**2).mean())) for u in t[k]])
        rt=np.polyval(np.polyfit(np.arange(len(rms)),rms,4),np.arange(len(rms)))
        thirds=[slice(0,len(F)//3),slice(len(F)//3,2*len(F)//3),slice(2*len(F)//3,None)]
        a=ax[r*2+1,c]; R=rp[k]
        for o in ([fire[i]/2,fire[i],fire[i]*2,fire[i]*3]+([1.5,2.5] if i=='gt' else [4.5] if i=='club' else [7.5])): a.plot(R,T[o],label=f'order {o:g}',lw=1.2)
        a.plot(R,rms,'k',lw=2,label='level'); a.set_ylim(-80,0); a.legend(fontsize=7,ncol=3); a.set_xscale('log')
        cen=[(f[:,None]*A)[:,j].sum()/A[:,j].sum() for j in np.where(k)[0]]
        fund=T[fire[i]]
        print(f'{i:8s}{n:6s} level {rms[2]:.0f} to {rms[-3]:.0f} dB, bumps: level {np.abs(rms-rt).max():.1f} firing note {np.abs(sm-tr).max():.1f} dB | centre {np.mean(cen[:20]):.0f} to {np.mean(cen[-20:]):.0f} Hz')
        for nm,s in zip(['low','mid','high'],thirds): print('    ',nm,' '.join(f'{o:g}:{np.mean(T[o][s]-fund[s]):.0f}' for o in O))
plt.tight_layout(); plt.savefig(D+'sweep.png',dpi=52)
