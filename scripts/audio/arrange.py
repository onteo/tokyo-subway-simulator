"""Build our own arrangement of the sound bank from the four CC0 Freesound recordings.
usage: bank.py <raw dir with 24 kHz stereo wavs> <original field.wav> <original regions.json> <out dir>"""
import sys, json, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
raw,orig_wav,orig_json,out=sys.argv[1:5]
RATE=24000
A,B,C,D='315896','364883','364894','420655'   # train interior, train trip, station, brake screech
# role: (source, start s, end s, high-pass Hz, low-pass Hz, loop crossfade s)
PLAN={
 'vent':(A,37.5,50.5,80,6000,.8),'platform':(C,15.5,25.0,150,0,.8),'roll':(B,31.0,35.6,0,1800,.5),
 'rail':(B,48.5,56.3,120,5000,.6),'roar':(B,198.9,208.4,60,0,.8),'draft':(B,204.2,208.2,400,0,.5),
 'pass':(C,31.0,39.5,100,0,.7),'flange':(B,42.0,46.2,300,3000,.5),'friction':(D,1.6,7.6,1500,0,.6),
 'valve':(A,26.08,28.62,700,0,0),'breathe':(A,169.02,169.43,300,5000,0),'release':(A,130.35,132.10,1200,0,0),
 'chime':(A,54.76,55.86,350,0,0),'slide':(A,72.25,74.05,600,0,0),'shut':(A,70.49,70.94,120,0,0),
 'open':(A,55.92,56.37,120,0,0),'latch':(A,75.35,75.66,80,2000,0),'switch':(A,71.10,71.31,150,3000,0),
 'relay':(A,57.41,57.57,500,0,0),'thump':(A,116.72,116.95,60,2500,0),
 'seam1':(B,40.925,41.13,150,0,0),'seam2':(B,202.065,202.25,150,0,0),'seam3':(A,115.175,115.465,150,0,0),
}
def load(name):
    r,d=wavfile.read(f'{raw}/{name}.wav'); assert r==RATE; return d.astype(np.float64)/32768
src={k:load(k) for k in (A,B,C,D)}
r0,od=wavfile.read(orig_wav); od=od.astype(np.float64)/32768
oidx=json.load(open(orig_json))['regions']
rms=lambda x:float(np.sqrt((x**2).mean())+1e-12)
def cent(x):
    m=x.mean(axis=1); P=np.abs(np.fft.rfft(m*np.hanning(len(m))))**2; f=np.fft.rfftfreq(len(m),1/RATE); return float((f*P).sum()/P.sum())
chunks=[];regions={};cursor=0;report=[]
for key,(s,a,b,hp,lp,xf) in PLAN.items():
    pad=int(.25*RATE); i0=int(a*RATE); i1=int(b*RATE)
    x=src[s][max(0,i0-pad):i1+pad].copy()
    if hp: x=sosfiltfilt(butter(4,hp,'hp',fs=RATE,output='sos'),x,axis=0)
    if lp: x=sosfiltfilt(butter(4,lp,'lp',fs=RATE,output='sos'),x,axis=0)
    x=x[min(pad,i0):min(pad,i0)+(i1-i0)]
    if xf:
        n=int(xf*RATE); t=np.linspace(0,np.pi/2,n)[:,None]
        # equal-power crossfade of the tail into the head, so the loop point is seamless
        head=x[:n]*np.sin(t)+x[-n:]*np.cos(t); x=np.concatenate([head,x[n:-n]])
    else:
        n=int(.004*RATE); f=np.linspace(0,1,n)[:,None]; x[:n]*=f
        m=int(min(.03,len(x)/RATE*.2)*RATE); x[-m:]*=np.linspace(1,0,m)[:,None]
    o=od[oidx[key][0]:oidx[key][0]+oidx[key][1]]
    x*=rms(o)/rms(x)                      # same level as the bank the mixer was balanced for
    peak=np.abs(x).max()
    if peak>.97: x*=.97/peak
    regions[key]=[cursor,len(x)]; chunks.append(x); cursor+=len(x)+96
    chunks.append(np.zeros((96,2)))
    report.append(f"{key:9s} {s} {a:7.2f}-{b:7.2f}  len {len(x)/RATE:5.2f}s (orig {oidx[key][1]/RATE:5.2f}s)  cent {cent(x):5.0f} (orig {cent(o):5.0f})")
pcm=np.concatenate(chunks)
wavfile.write(f'{out}/field.wav',RATE,np.round(np.clip(pcm,-1,1)*32767).astype(np.int16))
json.dump({'rate':RATE,'regions':regions},open(f'{out}/regions.json','w'),indent=1)
print('\n'.join(report)); print('total',round(len(pcm)/RATE,1),'s')
