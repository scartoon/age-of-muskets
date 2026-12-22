# Paper tile taken from blank parts of the 1697 book itself: light evened out, colour kept, edges blended so it repeats.
import glob
from PIL import Image, ImageChops, ImageFilter, ImageDraw
def page(n): return Image.open(glob.glob(f'/tmp/w/bl/b{n}-*.jpg')[0]).convert('RGB')
im=page(60); print(im.size, im.crop((200,1250,800,1650)).resize((1,1),Image.BOX).getpixel((0,0)))
src=im.crop((90,1310,770,1700)); blur=src.filter(ImageFilter.GaussianBlur(45)); m=(231,222,199)
flat=ImageChops.add(src,ImageChops.invert(blur),1,-255); flat=Image.merge('RGB',[c.point(lambda v,b=b:0) for c,b in zip(flat.split(),m)]) if 0 else ImageChops.add(ImageChops.subtract(src,blur,1,128),Image.new('RGB',src.size,m),1,-128)
F=56; W,H=600,320; big=flat.crop((0,0,W+F,H+F))
def seam(im,W,H,F,horiz):
    out=im.crop((0,0,W,im.size[1])) if horiz else im.crop((0,0,im.size[0],H))
    if horiz: over=im.crop((W,0,W+F,im.size[1])); mask=Image.linear_gradient('L').rotate(90).resize((F,im.size[1])); mask=ImageChops.invert(mask) if mask.getpixel((0,0))<128 else mask
    else: over=im.crop((0,H,im.size[0],H+F)); mask=ImageChops.invert(Image.linear_gradient('L')).resize((im.size[0],F))
    out.paste(over,(0,0),mask); return out
t=seam(seam(big,W,H,F,True),W,H,F,False); t.save('/tmp/site/img/paper.webp',quality=86,method=4)
# faint mirrored type showing through from the other side of the title leaf
g=page(5).convert('L').crop((60,60,1000,1760)); g=ImageChops.subtract(g.filter(ImageFilter.GaussianBlur(30)),g.filter(ImageFilter.GaussianBlur(2.6))).point(lambda v:min(255,int(max(0,v-4)*8)))
r=Image.new('RGBA',g.size,(96,84,62,0)); r.putalpha(g); r=r.resize((470,850),Image.LANCZOS); r.save('/tmp/site/img/ghost.webp',quality=70,method=4)
c=Image.new('RGB',(W*2,H*2)); [c.paste(t,(x*W,y*H)) for x in(0,1) for y in(0,1)]; c.save('/tmp/w/tile.png')
a=page(6).crop((0,300,220,1000)).resize((440,1400)); b=page(22).crop((0,300,220,1000)).resize((440,1400)); d=page(129).crop((0,300,220,1000)).resize((440,1400)); e=Image.new('RGB',(1330,1400)); e.paste(a,(0,0)); e.paste(b,(445,0)); e.paste(d,(890,0)); e.save('/tmp/w/edges.png')
bg=Image.new('RGB',r.size,m); bg.paste(r,(0,0),r); bg.save('/tmp/w/gh.png')
