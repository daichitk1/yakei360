# 架空の看板の画像（店名はすべて作りもの）
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import random,math
B='/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc';S='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
f=lambda n,p=B:ImageFont.truetype(p,n,index=0)
V=[('居酒屋 灯台','#b81414','#fff',S),('珈琲 月灯','#20140c','#ffdca8',S),('焼鳥 夕凪','#fbf4e6','#a01010',S),('ホテル汐見','#0b2560','#fff',B),('カラオケ七色','#ffd21a','#c01048',B),('寿司 波音','#fdfaf2','#10306a',S),('くすり','#0a8a4a','#fff',B),('歯科','#f6fbff','#0a7ab8',B),('酒場ともしび','#141414','#ff9a4a',S),('学習塾みらい','#1258b8','#fff36a',B),('麻雀 南風','#0d6b3a','#fff',B),('中華そば 港','#e0341a','#fff36a',B),('整体','#fff','#2a8a3a',B),('BAR 夜凪','#0c1024','#8ad8ff',B),('焼肉ほむら','#1a0a08','#ff6a3a',S),('漫画喫茶','#ff7a1a','#fff',B)]
H=[('みなと屋書店','#14406b','#fff',B),('YONAGI COFFEE','#1d3a2c','#f4ead2',B),('青灯堂','#fbf8ee','#1a3a8a',S),('港町ベーカリー','#f6e6c4','#7a3a10',S),('まるなみストア 24時間','#f4f8fa','#0a7a5a',B),('居酒屋 灯台','#3a1408','#ffd9a0',S),('夜凪クリニック','#fff','#0a8a7a',B),('灯台不動産','#ffcf1a','#1a1a1a',B),('くすりの月見草','#e8f6ea','#0a7a3a',B),('洋食 かもめ亭','#7a1a14','#ffe8c0',S),('花音 FLOWER','#fbeef2','#c03a6a',S),('BAR 海月','#0a1024','#7ae0ff',B),('餃子一番星','#e0401a','#fff36a',B),('古着 NAMIOTO','#1c1c20','#f0f0f0',B),('立ち飲み 潮','#241208','#ffb45a',S),('ラーメン 港','#c81a14','#fff',B)]
random.seed(4)
for i,(t,b,c,p) in enumerate(V):
    t=t.replace(' ','');n=len(t);w=256;h=w*n+60;im=Image.new('RGB',(w,h),b);d=ImageDraw.Draw(im);d.rectangle((9,9,w-10,h-10),outline=c,width=5)
    for k,ch in enumerate(t):
        q=Image.new('L',(230,230),0);e=ImageDraw.Draw(q);e.text((115,112),ch,font=f(186,p),fill=255,anchor='mm')
        if ch=='ー': q=q.transpose(Image.ROTATE_90).transpose(Image.FLIP_LEFT_RIGHT)
        im.paste(Image.new('RGB',q.size,c),(13,30+k*w+13),q)
    im.save(f'yonagi/tex/v{i}.png')
for i,(t,b,c,p) in enumerate(H):
    im=Image.new('RGB',(1536,256),b);d=ImageDraw.Draw(im);n=150
    while d.textlength(t,font=f(n,p))>1380: n-=6
    d.text((768,122),t,font=f(n,p),fill=c,anchor='mm')
    if i%3==0: d.rectangle((0,226,1536,256),fill=c)
    im.save(f'yonagi/tex/h{i}.png')
def post(i,c0,c1,fn):
    im=Image.new('RGB',(900,600));px=im.load()
    a=[int(c0[j:j+2],16) for j in(1,3,5)];b=[int(c1[j:j+2],16) for j in(1,3,5)]
    for y in range(600):
        for x in range(900): k=(x/900*.4+y/600*.6);px[x,y]=tuple(int(a[j]*(1-k)+b[j]*k) for j in range(3))
    d=ImageDraw.Draw(im);fn(d);im.save(f'yonagi/tex/p{i}.png')
def p0(d):
    d.ellipse((620,60,790,230),fill='#ffe9b0')
    for k in range(18): h=80+(k*73)%190;d.rectangle((k*50,600-h,k*50+46,600),fill='#0c1228')
    d.text((420,300),'夜を、歩こう。',font=f(104),fill='white',anchor='mm')
def p1(d):
    for k in range(30): r=10+k*7%44;x=k*197%900;y=k*131%600;d.ellipse((x-r,y-r,x+r,y+r),outline='white',width=5)
    d.rounded_rectangle((90,90,270,520),50,fill='#e83a6a');d.rectangle((90,220,270,340),fill='white');d.text((585,260),'海月ソーダ',font=f(110),fill='#08326e',anchor='mm');d.text((585,400),'しゅわっと、深海。',font=f(52),fill='#08326e',anchor='mm')
def p2(d): d.text((450,170),'TOMOSHIBI',font=f(124),fill='white',anchor='mm');d.text((450,320),'冬の大感謝祭',font=f(92),fill='#fff',anchor='mm');d.text((450,470),'12/26 START',font=f(96),fill='#ffe14a',anchor='mm')
def p3(d):
    for r in range(60,360,50): d.ellipse((300-r,300-r*.42,300+r,300+r*.42),outline='#7ae0ff',width=9)
    d.ellipse((230,230,370,370),fill='#ffd28a');d.text((640,430),'星空プラネット',font=f(70),fill='white',anchor='mm')
post(0,'#0a1a4a','#c04a7a',p0);post(1,'#e9f7ff','#4ab8e8',p1);post(2,'#ff7a1a','#c0143a',p2);post(3,'#081024','#2a1a6a',p3)
im=Image.new('RGB',(2048,300),'#7a1410');d=ImageDraw.Draw(im);d.rectangle((14,14,2033,285),outline='#ffd98a',width=8);d.text((1024,142),'夜凪 灯通り',font=f(196,S),fill='#fff2cf',anchor='mm');im.save('yonagi/tex/gate.png')
for i,(t,c) in enumerate([('酒','#c4201a'),('祭','#c4201a'),('灯','#e8dcc0')]):
    im=Image.new('RGB',(512,256),c);d=ImageDraw.Draw(im)
    for x in(128,384): d.text((x,124),t,font=f(150,S),fill='#1a0a06' if i<2 else '#a01810',anchor='mm')
    for y in range(0,256,16): d.line((0,y,512,y),fill=tuple(int(int(c[j:j+2],16)*.72) for j in(1,3,5)),width=2)
    im.save(f'yonagi/tex/l{i}.png')
im=Image.new('RGB',(768,320),'#12294f');d=ImageDraw.Draw(im)
for k,ch in enumerate('灯台'): d.text((230+k*310,165),ch,font=f(220,S),fill='#f4ecd8',anchor='mm')
im.save('yonagi/tex/noren.png')
# 自販機の正面
im=Image.new('RGB',(512,900),'#e9eef2');d=ImageDraw.Draw(im);random.seed(2)
for r in range(3):
    for k in range(8):
        c=random.choice(['#c81a1a','#1a5ac8','#1a8a3a','#e8b81a','#f4f4f4','#5a2a14','#e86a1a','#18181c']);x=26+k*58;y=40+r*170;d.rounded_rectangle((x,y,x+44,y+120),9,fill=c);d.rectangle((x+6,y+40,x+38,y+74),fill='white');d.rectangle((x,y+130,x+44,y+144),fill='#2a6ad8')
d.rectangle((0,590,512,900),fill='#c8d2da');d.rectangle((60,760,450,850),fill='#22262a');im.save('yonagi/tex/vend.png')
