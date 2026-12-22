import numpy as np,json,sys
O={'yokohama':(-17500.,-60800.),'tokyo':(-7000.,-37000.)}
a,f=6378137.,1/298.257222101;e2=f*(2-f);L0=np.radians(139+50/60);P0=np.radians(36);m0=.9999
def M(p): return a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-(35*e2**3/3072)*np.sin(6*p))
def fwd(lo,la):
    p=np.radians(la);l=np.radians(lo)-L0;N=a/np.sqrt(1-e2*np.sin(p)**2);T=np.tan(p)**2;C=e2/(1-e2)*np.cos(p)**2;A=l*np.cos(p)
    return m0*N*(A+(1-T+C)*A**3/6),m0*(M(p)-M(P0)+N*np.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24))
def loc(c,lo,la): x,y=fwd(lo,la);return x-O[c][0],-(y-O[c][1])
def inv(c,x,z):
    lo,la=139.7,35.6
    for _ in range(8):
        X,Z=loc(c,lo,la);la-=(z-Z)/-110940*-1 if 0 else (z-Z)/110940.;lo+=(x-X)/(111320*np.cos(np.radians(la)))
    return lo,la
if __name__=='__main__':
    c=sys.argv[1];zm=int(sys.argv[2]);X=json.loads(sys.argv[3]);Z=json.loads(sys.argv[4])
    for z in Z:
        for x in X: lo,la=inv(c,x,z);print(x,z,f'{la:.5f}/{lo:.5f}',[round(v) for v in loc(c,lo,la)])
