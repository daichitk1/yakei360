#include <math.h>
#include <string.h>
#include <stdlib.h>
// 6面キューブに三角形を描き、最前面のidと距離を残す。 faces: +x,-x,+y,-y,+z,-z
typedef struct{float x,y,z;}V;
static void face(int f,const float*p,V*o){float x=p[0],y=p[1],z=p[2];switch(f){case 0:o->x=z;o->y=y;o->z=x;break;case 1:o->x=-z;o->y=y;o->z=-x;break;case 2:o->x=x;o->y=z;o->z=y;break;case 3:o->x=x;o->y=-z;o->z=-y;break;case 4:o->x=-x;o->y=y;o->z=z;break;default:o->x=x;o->y=y;o->z=-z;}}
static void tri(V a,V b,V c,int N,int id,float*iz,int*ids){
 float h=N*.5f;float ax=h+h*a.x/a.z,ay=h-h*a.y/a.z,bx=h+h*b.x/b.z,by=h-h*b.y/b.z,cx=h+h*c.x/c.z,cy=h-h*c.y/c.z;
 float d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(fabsf(d)<1e-9f)return;
 float mx=fminf(ax,fminf(bx,cx)),Mx=fmaxf(ax,fmaxf(bx,cx)),my=fminf(ay,fminf(by,cy)),My=fmaxf(ay,fmaxf(by,cy));if(Mx<0||mx>N||My<0||my>N)return;
 int X0=mx<0?0:(int)mx,X1=Mx>N-1?N-1:(int)Mx,Y0=my<0?0:(int)my,Y1=My>N-1?N-1:(int)My;float ia=1/a.z,ib=1/b.z,ic=1/c.z,k=1/d;
 for(int y=Y0;y<=Y1;y++){float Y=y+.5f;for(int x=X0;x<=X1;x++){float X=x+.5f;float u=((bx-X)*(cy-Y)-(by-Y)*(cx-X))*k,v=((cx-X)*(ay-Y)-(cy-Y)*(ax-X))*k,w=1-u-v;if(u<0||v<0||w<0)continue;
  float q=u*ia+v*ib+w*ic;long i=(long)y*N+x;if(q>iz[i]){iz[i]=q;ids[i]=id;}}}
}
void cube(const float*t,long n,const float*e,int N,int id0,float ex,float*iz,int*ids){
 float nr=.3f;
 for(long i=0;i<n;i++){const float*p=t+i*9;float q[9];for(int k=0;k<9;k++)q[k]=p[k]-e[k%3];
  if(ex>0){float mx=(q[0]+q[3]+q[6])/3,mz=(q[2]+q[5]+q[8])/3;if(mx*mx+mz*mz<ex*ex)continue;}
  for(int f=0;f<6;f++){V v[3];for(int k=0;k<3;k++)face(f,q+k*3,v+k);
   if(v[0].z<nr&&v[1].z<nr&&v[2].z<nr)continue;
   if((v[0].x>v[0].z&&v[1].x>v[1].z&&v[2].x>v[2].z)||(-v[0].x>v[0].z&&-v[1].x>v[1].z&&-v[2].x>v[2].z)||(v[0].y>v[0].z&&v[1].y>v[1].z&&v[2].y>v[2].z)||(-v[0].y>v[0].z&&-v[1].y>v[1].z&&-v[2].y>v[2].z))continue;
   V o[5];int m=0;for(int k=0;k<3;k++){V a=v[k],b=v[(k+1)%3];int A=a.z>=nr,B=b.z>=nr;if(A)o[m++]=a;if(A!=B){float s=(nr-a.z)/(b.z-a.z);V c={a.x+(b.x-a.x)*s,a.y+(b.y-a.y)*s,nr};o[m++]=c;}}
   for(int k=1;k+1<m;k++)tri(o[0],o[k],o[k+1],N,id0+(int)i,iz+(long)f*N*N,ids+(long)f*N*N);}}
}
