#include <stdlib.h>
#include <math.h>
#include <string.h>
// 上から見た高さラスタ（各画素の最大y）
void top(const float*t,long n,float x0,float z0,float m,int W,int H,float*out){
 for(long i=0;i<n;i++){const float*p=t+i*9;float ax=(p[0]-x0)/m,ay=(p[2]-z0)/m,bx=(p[3]-x0)/m,by=(p[5]-z0)/m,cx=(p[6]-x0)/m,cy=(p[8]-z0)/m;
  float d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(fabsf(d)<1e-6)continue;
  int X0=fmaxf(0,floorf(fminf(ax,fminf(bx,cx)))),X1=fminf(W-1,ceilf(fmaxf(ax,fmaxf(bx,cx)))),Y0=fmaxf(0,floorf(fminf(ay,fminf(by,cy)))),Y1=fminf(H-1,ceilf(fmaxf(ay,fmaxf(by,cy))));
  for(int y=Y0;y<=Y1;y++)for(int x=X0;x<=X1;x++){float X=x+.5f,Y=y+.5f;float u=((bx-X)*(cy-Y)-(by-Y)*(cx-X))/d,v=((cx-X)*(ay-Y)-(cy-Y)*(ax-X))/d,w=1-u-v;
   if(u<-.001f||v<-.001f||w<-.001f)continue;float h=u*p[1]+v*p[4]+w*p[7];float*o=out+(long)y*W+x;if(h>*o)*o=h;}}
}
