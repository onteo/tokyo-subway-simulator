"""Renders the loading screen's station model with Bob and writes its layers to public/loader.
   python3 tools/loader-model/build.py [path to bob]"""
import json,re,subprocess,sys,pathlib
from PIL import Image,ImageChops
here=pathlib.Path(__file__).parent; root=here.parent.parent; out=root/'public'/'loader'; tmp=here/'out'
bob=sys.argv[1] if len(sys.argv)>1 else str(pathlib.Path.home()/'Projects/kartal-3d/arac/bob')
out.mkdir(exist_ok=True); tmp.mkdir(exist_ok=True)
SIZE,SPP,STOP=1600,96,11
def render(name,**sets):
    path=tmp/(name+'.png')
    subprocess.run([bob,'eval','-q','--size',f'{SIZE}x{SIZE}','--spp',str(SPP),'--render',str(path),'--set',';'.join(f'{k}={v}' for k,v in sets.items()),str(here/'station.pipe')],check=True,stderr=subprocess.DEVNULL,cwd=root)
    return Image.open(path)
def webp(image,name,q=82):
    png=tmp/(name+'.png'); image.save(png)
    subprocess.run(['cwebp','-quiet','-q',str(q),'-alpha_q','90',str(png),'-o',str(out/(name+'.webp'))],check=True)
hexs=lambda n:'"#%06x"'%n
# the still scene twice, with the line-coloured parts white and black: their difference is where the line's colour goes
white=render('white',layer=1,linec='"#ffffff"').convert('RGB'); black=render('black',layer=1,linec='"#000000"').convert('RGB')
webp(black,'ground',86)
# Tokyo's own taxi stands by the entrance there: only the still ground differs
webp(render('black-tokyo',layer=1,linec='"#000000"',city='"tokyo"').convert('RGB'),'ground-tokyo',86)
r,g,b=ImageChops.subtract(white,black).split(); shade=ImageChops.lighter(ImageChops.lighter(r,g),b).point(lambda v:0 if v<10 else v)
tint=Image.new('RGBA',black.size,(255,255,255,0)); tint.putalpha(shade); webp(tint,'tint',90)
# what covers the train: the still scene cut out by the front layer's outline
cover=black.convert('RGBA'); cover.putalpha(render('front',layer=3).getchannel('A')); webp(cover,'front',86)
# every line's train at the stopping place, cropped to one shared box
fleet=re.findall(r"car\('(\w+)','[^']*','[^']*',(?:[\d.]+,){8}(\w+),(\w+),(\w+)",(root/'src/train/fleet.ts').read_text())
silver=re.search(r'const silver=(0x\w+)',(root/'src/train/fleet.ts').read_text()).group(1)
box=None
for code,body,band,accent in fleet:
    col=lambda v:hexs(int(silver if v=='silver' else v,16))
    img=render('train-'+code,layer=2,head=STOP,body=col(body),band=col(band),accent=col(accent))
    box=box or tuple(v+d for v,d in zip(img.getbbox(),(-4,-4,4,4)))
    webp(img.crop(box),'train-'+code,84)
# how far the picture of the train moves for each metre of track
def mark(head):
    done=subprocess.run([bob,'eval','--json','--visibility','--size',f'{SIZE}x{SIZE}','--spp','1','--set',f'layer=2;head={head}',str(here/'station.pipe')],capture_output=True,text=True,cwd=root)
    return json.loads(done.stdout)['visibility']['parts']['t_sign']['visible_bbox_px']
a,b=mark(0),mark(10)
print(json.dumps({'box':[round(v/SIZE,5) for v in box],'perMetre':[round((b[0]-a[0])/10/SIZE,6),round((b[1]-a[1])/10/SIZE,6)],'stop':STOP,'ground':'#%02x%02x%02x'%black.getpixel((40,40)),'ground2':'#%02x%02x%02x'%black.getpixel((SIZE-40,SIZE-40))}))
