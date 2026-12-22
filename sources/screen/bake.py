from PIL import Image,ImageOps,ImageFilter
import os
O='/tmp/site/img';os.makedirs(O,exist_ok=True)
def ink(im,name,size,gam=1.0,lo=70,hi=205):
    im=im.convert('L').resize(size,Image.LANCZOS)
    a=im.point(lambda v:int(255*min(1,max(0,(hi-v)/(hi-lo)))**gam))
    r=Image.new('RGBA',im.size,(34,25,18,0));r.putalpha(a);r.save(f'{O}/{name}.webp',quality=82,method=4);print(name,os.path.getsize(f'{O}/{name}.webp'))
S={'musk':(188,.05),'fire':(197,.11),'aim':(194,.11),'bay':(182,.1),'carry':(212,.06),'rest':(215,.08),'shoulder':(71,.08),'pike':(245,.1),'pikehorse':(254,.06),'pikelow':(257,.22),'gren':(68,.08),'capt':(29,.09)}
for k,(n,y) in S.items():
    im=Image.open(f'/tmp/w/cr/{n:03d}.png');w,h=im.size;m=8;t=int(h*y);ink(im.crop((m,t,w-m,t+w-2*m)),k,(264,264),1.25)
q=ImageOps.autocontrast(Image.open('/tmp/w/pl/q26-000.jpg').convert('L'),cutoff=1);ink(q.crop((92,786,350,1044+14)).resize((258,258)),'horse',(264,264),1.1)
import glob
import subprocess
subprocess.run(['pdfimages','-j','-f','14','-l','14',"/mnt/project-files/L'Art Militaire François (Giffart, 1697).pdf",'/tmp/w/t14'])
q=Image.open(glob.glob('/tmp/w/t14*')[0]).convert('L');print(q.size);q.crop((0,60,q.size[0],480)).save('/tmp/w/orn.png')
Image.open('/tmp/w/d_0.png').convert('RGB').save(O+'/field.jpg',quality=84)
def one(k,n,y,lo,hi,g):
    im=Image.open(f'/tmp/w/cr/{n:03d}.png');w,h=im.size;m=8;t=int(h*y);ink(im.crop((m,t,w-m,t+w-2*m)),k,(264,264),g,lo,hi)
one('gren',68,.08,25,165,1.15); one('shoulder',71,.08,20,150,1.1); one('carry',212,.06,45,190,1.2); one('capt',29,.09,45,190,1.2)
q=Image.open('/tmp/w/orn.png'); ink(q.crop((92,192,868,258)),'flowers',(388,33),1,45,125); ink(q.crop((268,14,592,78)),'fleuron',(162,32),1,45,125)
