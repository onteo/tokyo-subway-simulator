#!/usr/bin/env python3
"""Pack the Bob models of the Paris scenery for the game.

  eiffel.pipe   the tower, written to public/models/eiffel.bin

The file holds two uint32 (vertices, indices), the box of the model as six
float32 (minimum, size), then positions as uint16 within that box, one RGB
colour per vertex (padded to four bytes in all) and uint32 indices. Y is up, as in the GLB.

Needs bob and numpy. Run: python3 tools/paris-models/build.py
"""
import json,struct,subprocess,sys,tempfile
from pathlib import Path
import numpy as np

HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/'public'/'models'

def meshes(path):
    """Every mesh of the GLB as (positions in world space, triangles, base colour)."""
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
                p=read(part['attributes']['POSITION']).astype(float)
                p=(np.c_[p,np.ones(len(p))]@world.T)[:,:3]
                colour=doc['materials'][part['material']].get('pbrMetallicRoughness',{}).get('baseColorFactor',[.5,.5,.5,1])[:3]
                out.append((p,read(part['indices']).reshape(-1,3).astype(np.uint32),colour))
        for child in node.get('children',[]):walk(child,world)
    for index in doc['scenes'][doc.get('scene',0)]['nodes']:walk(index,np.eye(4))
    return out

def pack(name):
    with tempfile.TemporaryDirectory() as tmp:
        glb=Path(tmp)/(name+'.glb')
        subprocess.run(['bob','eval','-q','--scene','--out',str(glb),str(HERE/(name+'.pipe'))],check=True)
        parts=meshes(glb)
    points=[];colours=[];faces=[];base=0
    for p,i,colour in parts:
        points.append(p);faces.append(i+base);base+=len(p)
        # The colours in the script are meant as seen; the game reads vertex colours as linear.
        srgb=[round(255*(c**2.2)) for c in colour]
        colours.append(np.tile(np.array(srgb,np.uint8),(len(p),1)))
    p=np.concatenate(points);c=np.concatenate(colours);i=np.concatenate(faces)
    # Bob writes the GLB with Y up, as the game has it.
    low=p.min(0);size=p.max(0)-low
    q=np.round((p-low)/size*65535).astype(np.uint16)
    # The game shades these flat, so corners that meet can share a vertex.
    both,back=np.unique(np.c_[q,c.astype(np.uint16)],axis=0,return_inverse=True)
    q=both[:,:3].astype(np.uint16);c=both[:,3:].astype(np.uint8);i=back.reshape(-1)[i].astype(np.uint32);p=q
    body=q.tobytes()+c.tobytes()
    body+=b'\0'*(-len(body)%4)
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/(name+'.bin')).write_bytes(struct.pack('<II6f',len(p),i.size,*low,*size)+body+i.astype(np.uint32).tobytes())
    print(name,len(p),'vertices',len(i),'triangles',(OUT/(name+'.bin')).stat().st_size,'bytes')

if __name__=='__main__':
    for name in sys.argv[1:] or ['eiffel']:pack(name)
