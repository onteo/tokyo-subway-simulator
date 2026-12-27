#!/usr/bin/env python3
"""Make the track and tree assets of the open sections from the Bob scripts here.

  ballast.pipe  three tiling maps of the stone bed. Bob renders the stones from
                above (colour times ambient light); the normals come from the
                same stones, rasterised here from Bob's GLB.
  leaves.pipe   one spray of leaves, public/materials/track_leaves.webp
  track.pipe    sleeper and rail fastening, packed into src/scene/models.data.ts
  tree.pipe     trunk and leaf cards, packed into the same file

Needs bob, numpy and Pillow. Run: python3 tools/track-models/build.py [part ...]
"""
import base64,json,struct,subprocess,sys,tempfile
from pathlib import Path
import numpy as np
from PIL import Image

HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/'public'/'materials'
TILE=1.2;PIXELS=1024;FLOOR=1.44

def bob(name,*wanted):
    """Run a script and return the files it wrote, by extension."""
    out={kind:TMP/f'{name}.{kind}' for kind in wanted};flags=[]
    if 'png' in out:flags+=['--render',str(out['png'])]
    if 'glb' in out:flags+=['--scene','--out',str(out['glb'])]
    subprocess.run(['bob','eval','-q',*flags,str(HERE/f'{name}.pipe')],check=True)
    return [out[kind] for kind in wanted]

def parts(path):
    """Every mesh of the file as (name, world matrix, positions, triangles)."""
    data=path.read_bytes()
    length=struct.unpack('<I',data[12:16])[0]
    doc=json.loads(data[20:20+length]);blob=data[28+length:]
    def read(index):
        a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']]
        kind={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']]
        width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        start=v.get('byteOffset',0)+a.get('byteOffset',0);item=np.dtype(kind).itemsize*width
        stride=v.get('byteStride',item)
        raw=np.lib.stride_tricks.as_strided(np.frombuffer(blob,np.uint8)[start:],(a['count'],item),(stride,1))
        return np.frombuffer(raw.tobytes(),kind).reshape(-1,width)
    def matrix(node):
        if 'matrix' in node:return np.array(node['matrix'],float).reshape(4,4).T
        x,y,z,w=node.get('rotation',(0,0,0,1));m=np.eye(4)
        m[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])*np.array(node.get('scale',(1,1,1)))
        m[:3,3]=node.get('translation',(0,0,0));return m
    out=[]
    def walk(index,parent):
        node=doc['nodes'][index];world=parent@matrix(node)
        if 'mesh' in node:
            for part in doc['meshes'][node['mesh']]['primitives']:
                p=read(part['attributes']['POSITION']).astype(float);i=read(part['indices']).reshape(-1,3)
                out.append((node.get('name',''),world,p,i))
        for child in node.get('children',[]):walk(child,world)
    for index in doc['scenes'][doc.get('scene',0)]['nodes']:walk(index,np.eye(4))
    return out

def raster(tris,size):
    """Highest surface per pixel, seen from straight above."""
    height=np.full((size,size),-1.);normal=np.zeros((size,size,3));normal[...,2]=1
    n=np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0]);length=np.linalg.norm(n,axis=1)
    keep=(n[:,2]>1e-12)&(length>0);tris=tris[keep];n=n[keep]/length[keep,None]
    q=(tris[...,:2]/TILE+.5)*size
    for t,p,k in zip(tris,q,n):
        x0,y0=np.maximum(np.ceil(p.min(0)-.5),0).astype(int);x1,y1=np.minimum(np.floor(p.max(0)-.5),size-1).astype(int)
        if x1<x0 or y1<y0:continue
        x,y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a,b,c=p;d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        u=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/d;v=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/d
        z=t[0,2]+u*(t[1,2]-t[0,2])+v*(t[2,2]-t[0,2])
        view=height[y0:y1+1,x0:x1+1];hit=(u>=0)&(v>=0)&(u+v<=1)&(z>view)
        view[hit]=z[hit];normal[y0:y1+1,x0:x1+1][hit]=k
    return height[::-1],normal[::-1]

def rounded(a):
    """Flat facets look like cut glass. Blur the edges over a few millimetres."""
    for axis in (0,1):a=sum(np.roll(a,s,axis)*w for s,w in ((-2,.1),(-1,.24),(0,.32),(1,.24),(2,.1)))
    return a

def ballast():
    png,glb=bob('ballast','png','glb')
    picture=Image.open(png).convert('RGB');tris=[]
    for _,world,p,i in parts(glb):
        p=p@world[:3,:3].T+world[:3,3]
        tris.append(np.stack([p[:,0],-p[:,2],p[:,1]],1)[i])
    # An orthographic camera in Bob frames the whole scene. The dark floor
    # under the stones tells how many pixels a metre takes.
    column=np.asarray(picture)[:,picture.width//2+int(picture.width*.31)].mean(1)
    half=(column<150).sum()/FLOOR*TILE/2;c=picture.width/2
    colour=picture.resize((PIXELS,PIXELS),Image.LANCZOS,(c-half,c-half,c+half,c+half))
    _,normal=raster(np.concatenate(tris),PIXELS*2)
    normal=rounded(rounded(normal)).reshape(PIXELS,2,PIXELS,2,3).mean((1,3))
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    light=np.asarray(colour).astype(float).mean(2)
    rough=np.clip(238-(light-light.mean())*.35,190,255)
    def save(a,kind,quality,side=PIXELS):
        im=a if isinstance(a,Image.Image) else Image.fromarray(a.astype(np.uint8))
        if side!=PIXELS:im=im.resize((side,side),Image.LANCZOS)
        path=OUT/f'track_ballast_{kind}.jpg';im.save(path,quality=quality,optimize=True,progressive=True);print(path.name,path.stat().st_size)
    save(colour,'Diffuse',86);save((normal*.5+.5)*255+.5,'nor_gl',84);save(rough,'Rough',72,512)

def leaves(side=512):
    png,=bob('leaves','png')
    im=Image.open(png).convert('RGBA');im=im.crop(im.getbbox());n=max(im.size)
    page=Image.new('RGBA',(n,n));page.paste(im,((n-im.width)//2,(n-im.height)//2))
    a=np.asarray(page.resize((side,side),Image.LANCZOS)).astype(float);alpha=a[...,3:]/255
    # Spread the leaf colours outwards, or mipmaps pull in black edges.
    colour=a[...,:3].copy();known=alpha[...,0]>.6
    while not known.all():
        total=np.zeros_like(colour);count=np.zeros((side,side,1))
        for axis in (0,1):
            for step in (-1,1):
                k=np.roll(known,step,axis)[...,None];total+=np.roll(colour,step,axis)*k;count+=k
        new=~known&(count[...,0]>0);colour[new]=(total/np.maximum(count,1))[new];known|=new
    out=np.concatenate([colour,a[...,3:]],2).clip(0,255).astype(np.uint8)
    path=OUT/'track_leaves.webp';Image.fromarray(out).save(path,quality=80,method=6,exact=True);print(path.name,path.stat().st_size)

def models():
    """Quantised vertex data, small enough to live beside the scene code."""
    shapes={}
    def pack(name,p,n,index,uv=None,shade=None):
        reach=float(np.abs(p).max());text=lambda a,kind:base64.b64encode(np.asarray(a).astype(kind).tobytes()).decode()
        shapes[name]=dict(reach=round(reach,5),p=text(np.round(p/reach*32767),'<i2'),n=text(np.round(n*127),'i1'),i=text(index,'<u2'))
        if uv is not None:shapes[name]['uv']=text(np.round(uv*255),'u1')
        if shade is not None:shapes[name]['c']=text(np.round(shade*255),'u1')
        print(name,len(p),'vertices',len(index)//3,'triangles')
    def solid(path,part,hide_floor):
        """One part with its own normals, without faces nobody can look at."""
        for name,world,p,i in parts(path):
            if name!=part:continue
            t=p[i];n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
            keep=~(hide_floor&(n[:,1]<-.9));t=t[keep];n=n[keep]
            return t.reshape(-1,3),np.repeat(n,3,0)
    def weld(p,n):
        rows,back=np.unique(np.round(np.concatenate([p,n],1),4),axis=0,return_inverse=True)
        return rows[:,:3],rows[:,3:],back.reshape(-1)
    glb,=bob('track','glb')
    for name in ('sleeper','seat'):pack(name,*weld(*solid(glb,name,True)))
    glb,=bob('tree','glb')
    p,_=solid(glb,'wood',False)
    # Round limbs: average the face normals around every shared point.
    t=p.reshape(-1,3,3);face=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    points,back=np.unique(np.round(p,5),axis=0,return_inverse=True);back=back.reshape(-1)
    n=np.zeros_like(points);np.add.at(n,back,np.repeat(face,3,0));n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    pack('trunk',points,n,back)
    # Leaf cards take the soft normals of the whole crown. Leaves near its
    # heart and underside sit in the shade of the others.
    corner=np.array([(-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)],float);middle=np.array((0,.655,0));P=[];N=[];U=[];C=[];I=[]
    for name,world,p,_ in parts(glb):
        if not name.startswith('card'):continue
        q=corner*np.abs(p).max()@world[:3,:3].T+world[:3,3];out=(q-middle)/np.array((.36,.385,.36));r=np.linalg.norm(out,axis=1)
        k=len(P)*4;P.append(q);n=out+np.array((0,.35,0));N.append(n/np.linalg.norm(n,axis=1,keepdims=True))
        U.append(corner[:,[0,2]]*(.5,-.5)+.5);C.append(np.clip(.34+.5*r+.2*out[:,1],.25,1));I+=[k,k+2,k+1,k,k+3,k+2]
    pack('leaves',np.concatenate(P),np.concatenate(N),I,np.concatenate(U),np.concatenate(C))
    path=HERE.parents[1]/'src'/'scene'/'models.data.ts'
    path.write_text('// Written by tools/track-models/build.py from the Bob scripts beside it.\nexport const packed='+json.dumps(shapes,separators=(',',':'))+' as const\n')
    print(path.name,path.stat().st_size)

with tempfile.TemporaryDirectory() as tmp:
    TMP=Path(tmp);jobs=dict(ballast=ballast,leaves=leaves,models=models)
    for name in sys.argv[1:] or jobs:jobs[name]()
