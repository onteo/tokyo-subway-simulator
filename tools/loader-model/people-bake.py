"""Poses the rigged people of a GLB at one moment of its animation and writes each as a standing OBJ with UVs.
   python3 -I bake.py people.glb outdir [time]"""
import sys; sys.path.append('/Users/machintosh/Library/Python/3.9/lib/python/site-packages')
import json,struct,pathlib,numpy as np
src,out=sys.argv[1],pathlib.Path(sys.argv[2]); t=float(sys.argv[3]) if len(sys.argv)>3 else 0.0
raw=open(src,'rb').read(); l=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+l]); binary=raw[20+l+8:]
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n=N[a['type']]; dt=np.dtype('<'+CT[a['componentType']])
    off=v.get('byteOffset',0)+a.get('byteOffset',0); stride=v.get('byteStride') or dt.itemsize*n
    if stride==dt.itemsize*n: r=np.frombuffer(binary,dt,a['count']*n,off).reshape(a['count'],n)
    else: r=np.stack([np.frombuffer(binary,dt,n,off+k*stride) for k in range(a['count'])])
    if a.get('normalized'): r=r/np.iinfo(dt).max
    return r.astype(np.float64) if dt.kind=='f' or a.get('normalized') else r
nodes=j['nodes']; T=[np.array(n.get('translation',[0,0,0]),float) for n in nodes]; R=[np.array(n.get('rotation',[0,0,0,1]),float) for n in nodes]; S=[np.array(n.get('scale',[1,1,1]),float) for n in nodes]
for a in j.get('animations',[])[:1]:
    for c in a['channels']:
        s=a['samplers'][c['sampler']]; times=acc(s['input'])[:,0]; vals=acc(s['output']); k=int(np.clip(np.searchsorted(times,t),0,len(times)-1))
        {'translation':T,'rotation':R,'scale':S}[c['target']['path']][c['target']['node']]=vals[k]
def mat(i):
    if 'matrix' in nodes[i]: return np.array(nodes[i]['matrix'],float).reshape(4,4).T
    x,y,z,w=R[i]/np.linalg.norm(R[i]); m=np.eye(4)
    m[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])*S[i]
    m[:3,3]=T[i]; return m
parent={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
G={}
def glob(i):
    if i not in G: G[i]=(glob(parent[i]) if i in parent else np.eye(4))@mat(i)
    return G[i]
people={}
for i,n in enumerate(nodes):
    if 'mesh' not in n or 'skin' not in n: continue
    skin=j['skins'][n['skin']]; ibm=acc(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); J=np.stack([glob(b)@ibm[k] for k,b in enumerate(skin['joints'])])
    for p in j['meshes'][n['mesh']]['primitives']:
        at=p['attributes']; v=acc(at['POSITION']); uv=acc(at['TEXCOORD_0']); jo=acc(at['JOINTS_0']).astype(int); w=acc(at['WEIGHTS_0']); w=w/w.sum(1,keepdims=True)
        h=np.c_[v,np.ones(len(v))]; posed=np.einsum('vk,vkab,vb->va',w,J[jo],h)[:,:3]
        idx=acc(p['indices']).reshape(-1,3) if 'indices' in p else np.arange(len(v)).reshape(-1,3)
        people.setdefault(n['skin'],[]).append((posed,uv,idx,p['material']))
out.mkdir(exist_ok=True)
for im_i,im in enumerate(j['images']):
    v=j['bufferViews'][im['bufferView']]; (out/f'tex{im_i}.png').write_bytes(binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
tex=lambda m:j['textures'][j['materials'][m]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
for k,parts in sorted(people.items()):
    allv=np.concatenate([p[0] for p in parts]); z=np.c_[allv[:,0],-allv[:,2],allv[:,1]]
    c=np.array([(z[:,0].min()+z[:,0].max())/2,(z[:,1].min()+z[:,1].max())/2,z[:,2].min()])
    lines=[]; base=1
    for posed,uv,idx,m in parts:
        q=np.c_[posed[:,0],-posed[:,2],posed[:,1]]-c
        lines+=['v %.5f %.5f %.5f'%tuple(r) for r in q]+['vt %.5f %.5f'%(u,1-vv) for u,vv in uv]+['f '+' '.join(f'{a+base}/{a+base}' for a in f) for f in idx]; base+=len(q)
    (out/f'p{k}.obj').write_text('\n'.join(lines)+'\n')
    print(k,'height %.2f'%(z[:,2].max()-z[:,2].min()),'wide %.2f %.2f'%(np.ptp(z[:,0]),np.ptp(z[:,1])),'tex',sorted({tex(p[3]) for p in parts}),len(allv))
# The man in the pink shirt wears black here: his own copy of the palette, its pinks and purples darkened.
import colorsys
from PIL import Image
im=Image.open(out/'tex0.png').convert('RGB'); px=im.load()
for y in range(im.height):
    for x in range(im.width):
        r,g,b=[c/255 for c in px[x,y]]; h,s,v=colorsys.rgb_to_hsv(r,g,b)
        if .72<h<.95 and s>.25: px[x,y]=tuple(round((.07+v*.13)*255) for _ in range(3))
im.save(out/'tex0-black.png')
