import sys;sys.path.insert(0,'/home/claude')
from lib import *
import ctypes
_l=ctypes.CDLL('/home/claude/top.so');_l.top.argtypes=[ctypes.c_void_p,ctypes.c_long]+[ctypes.c_float]*3+[ctypes.c_int]*2+[ctypes.c_void_p]
def top(t,x0,z0,m,W,H,out=None):
    t=np.ascontiguousarray(t,np.float32)
    if out is None: out=np.full((H,W),-1e9,np.float32)
    _l.top(t.ctypes.data,len(t),x0,z0,m,W,H,out.ctypes.data);return out
G='/home/claude/glb/'
def L(c,n): return np.load(f'{G}{c}_{n}.npy',mmap_mode='r')
def water(c,x0,z0,m,W,H):
    R=RW[c];w=np.load(f'/home/claude/water/{c}.npy');xs=(((np.arange(W)+.5)*m+x0-R[0])/R[4]).astype(int);zs=(((np.arange(H)+.5)*m+z0-R[2])/R[4]).astype(int)
    return w[np.clip(zs,0,w.shape[0]-1)][:,np.clip(xs,0,w.shape[1]-1)]
