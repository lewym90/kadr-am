import numpy as np
from scipy.signal import resample_poly
def f0(a,sr):
    a=resample_poly(a,16000,sr);a=a/max(1e-6,np.abs(a).max());F=[]
    for i in range(0,len(a)-800,160):
        x=a[i:i+800];x=x-x.mean()
        if np.sqrt((x**2).mean())<.06:continue
        c=np.correlate(x,x,'full')[799:]/((x**2).sum());c=c*800/np.arange(800,0,-1);m=c[45:160];j=int(np.argmax(m))
        if m[j]<.6:continue
        # pierwszy szczyt bliski najwyzszemu, zeby nie brac polowy tonu
        for q in range(1,j):
            if m[q]>.88*m[j] and m[q]>=m[q-1] and m[q]>=m[q+1]:j=q;break
        F.append(16000/(j+45))
    return float(np.median(F)) if F else 0
