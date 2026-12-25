"""Stress the frozen ensemble with camera-like distortions. Run from the repository root; takes about a minute."""
import os,sys,time
for k in('OMP_NUM_THREADS','MKL_NUM_THREADS','OPENBLAS_NUM_THREADS'): os.environ[k]='1'
sys.path.insert(0,os.getcwd())
import numpy as np,pandas as pd
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from scipy.interpolate import CubicSpline
from scipy.signal import butter,sosfiltfilt
T=np.arange(625)/125; REF=0.5554   # training channel_scale of filtered PPG
SOS=butter(2,[.5,8],'bandpass',fs=125,output='sos')
def fstd(x):
    p=np.pad(x,((0,0),(250,250)),mode='reflect',reflect_type='odd')
    return sosfiltfilt(SOS,p,axis=1)[:,250:875].std(1,keepdims=True)
def norm(x): return (x-x.mean(1,keepdims=True))/np.maximum(fstd(x),1e-9)*REF
def rs(x,fps,exp=True):
    t=np.arange(0,5+1/fps,1/fps)
    # exposure integration: average over a frame-long box, then sample
    if exp:
        w=max(1,round(125/fps)); p=np.pad(x,((0,0),(w,w)),mode='edge')
        x=np.stack([np.convolve(r,np.ones(w)/w,'same')[w:-w] for r in p])
    out=[]
    for r in x: out.append(CubicSpline(t,np.interp(t,T,r))(T))
    return np.array(out)
def noisy(x,db):
    g=np.random.default_rng(0); n=g.standard_normal(x.shape); n=sosfiltfilt(SOS,n,axis=1); n/=n.std(1,keepdims=True)
    return x+n*fstd(x)*10**(-db/20)
C={'original':lambda x:x,'gain x0.5':lambda x:x*.5,'gain x2':lambda x:x*2,
 'amplitude removed':norm,'inverted, amp removed':lambda x:norm(-x),
 '60fps':lambda x:rs(x,60),'30fps':lambda x:rs(x,30),'25fps':lambda x:rs(x,25),
 '30fps + amp removed':lambda x:norm(rs(x,30)),
 '30fps + amp removed + 10dB noise':lambda x:norm(noisy(rs(x,30),10))}
P=None
def init():
    global P
    import torch; torch.set_num_threads(1)
    from models.inference import load_selected_model
    P=load_selected_model(artifact_dir=Path('app/assets'))
def job(a):
    name,i,x=a
    v=C[name](x.astype(float)).astype(np.float32)
    r=P.predict_ppg(v,[str(j) for j in i]); 
    return name,i,r.predicted_sbp.to_numpy(),r.predicted_dbp.to_numpy()
if __name__=='__main__':
    t0=time.time(); d=Path('data/derived/selected_inputs/validation')
    ids=pd.read_csv(d/'ids.csv'); ref=pd.read_csv('data/derived/prepared/model_table.csv',usecols=['window_id','source_record_id','split','sbp','dbp'])
    ref=ref[ref.split=='validation'].set_index('window_id')
    ids['row']=np.arange(len(ids)); s=ids.sample(frac=1,random_state=7).copy()
    s['rec']=s.window_id.str.rsplit(':',n=1).str[0]; s=s.drop_duplicates('rec').head(1200)
    X=np.load(d/'minimal.npy',mmap_mode='r')[s.row.to_numpy()]; y=ref.loc[s.window_id,['sbp','dbp']].to_numpy()
    jobs=[(n,np.arange(k,min(k+100,len(X))),X[k:k+100]) for n in C for k in range(0,len(X),100)]
    out={n:np.full((len(X),2),np.nan) for n in C}
    with ProcessPoolExecutor(8,initializer=init) as ex:
        for n,i,a,b in ex.map(job,jobs): out[n][i,0]=a; out[n][i,1]=b
    base=out['original']; med=np.array([129.7,66.4]); rows=[]
    from scipy.stats import pearsonr
    for n,p in out.items():
        ok=np.isfinite(p).all(1); e=p-y
        rows.append([n,1-ok.mean(),*np.abs(e[ok]).mean(0),*e[ok].mean(0),pearsonr(p[ok,0],y[ok,0])[0],pearsonr(p[ok,1],y[ok,1])[0],np.nanmean(np.abs(p-base),0)[0]])
    print(pd.DataFrame(rows,columns='cond reject sbpMAE dbpMAE sbpBias dbpBias rS rD shiftS'.split()).round(3).to_string(index=False))
    print('sample-median const MAE',np.abs(y-np.median(y,0)).mean(0),'n',len(X),'sec',round(time.time()-t0))
