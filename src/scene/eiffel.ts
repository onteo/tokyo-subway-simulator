import * as T from 'three'
import type {Course} from '../course.ts'

/** The left bank beside the Pont de Bir-Hakeim: the tower (modelled in Bob, see tools/paris-models),
 *  its lawns, the stone quays of the Seine with their trees, and a few boats.
 *  The river here is drawn straight, so the tower is set back on the bank at about its true distance. */
const stone=0xcdc3ab,lawn=0x52733d,path=0xc9b993,leaf=[0x3d5a2c,0x4a6a33,0x35502a,0x5a7437]
export class Eiffel{
  private group=new T.Group()
  private iron=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0xffab3d,emissiveIntensity:0})
  private matte=new T.MeshLambertMaterial()
  private lamps=new T.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:0})
  private released=false
  constructor(private scene:T.Scene,c:Course){
    scene.add(this.group)
    const passy=c.stations.find(s=>s.stop.code==='L605'),bir=c.stations.find(s=>s.stop.code==='L606')
    const river=passy&&bir&&c.track.water?.find(([a,b])=>a>Math.min(passy.d,bir.d)&&b<Math.max(passy.d,bir.d))
    if(!passy||!bir||!river)return
    // Distances grow towards Bir-Hakeim on the way to Nation, and fall on the way back.
    const s=bir.d>passy.d?1:-1,left=s>0?river[1]:river[0],right=s>0?river[0]:river[1]
    const ground=Math.min(1.4,Math.min(c.frame(river[0]).y,c.frame(river[1]).y)-2.85)+.52
    // The tower is upstream, on the left of a train bound for Nation.
    const side=this.upstream(c,passy.d,bir.d,left+s*210)
    const boxes:[T.Matrix4,number][]=[],crowns:[T.Matrix4,number][]=[],glow:T.Matrix4[]=[],o=new T.Object3D()
    const put=(list:[T.Matrix4,number][],d:number,lateral:number,y:number,w:number,h:number,l:number,color:number)=>{
      const f=c.place(d,lateral)
      o.position.set(f.x,y,f.z);o.rotation.set(0,f.yaw,0);o.scale.set(w,h,l);o.updateMatrix()
      list.push([o.matrix.clone(),color])
    }
    let seed=77
    const rng=()=>(seed=seed*16807%2147483647)/2147483647
    for(const [edge,out] of [[left,s],[right,-s]] as const){
      // Quay wall with its coping, a lower towpath, and plane trees along the upper quay.
      for(let x=-1050;x<1050;x+=60){
        if(Math.abs(x)<9)continue
        put(boxes,edge+out*1.6,x+30,ground+1.9,60.4,5.6,3.2,stone)
        put(boxes,edge+out*1.4,x+30,ground+4.85,60.4,.38,3.9,0xe3dccb)
        put(boxes,edge-out*2.6,x+30,ground-.2,60.4,1.2,5.4,0xb5ad99)
        put(boxes,edge+out*19,x+30,ground+2.2,60.4,5,32,0x8f8f86)
        // Weathering: darker runs below the coping and at the waterline.
        for(let k=0;k<5;k++){
          const w=2+rng()*7
          put(boxes,edge-out*.02,x+rng()*58,ground+1.2+rng()*3,w,.9+rng()*2.6,.06,[0xa39b86,0x8f8876,0xb8ae93,0x7d7868][k%4])
        }
        put(boxes,edge-out*.03,x+30,ground-.55,60.4,.7,.06,0x6f705f)
      }
      for(let x=-1040;x<1040;x+=13){
        if(Math.abs(x)<16)continue
        const r=3.4+rng()*1.6,d=edge+out*(9+rng()*2)
        put(boxes,d,x,ground+6.8,.42,4.4,.42,0x4a3d32)
        put(crowns,d,x,ground+10.4+rng(),r,r*1.15,r,leaf[rng()*4|0])
        if(x%39<13){
          put(boxes,edge+out*4.4,x+6,ground+7.2,.16,4.6,.16,0x2c3531)
          put(boxes,edge+out*4.4,x+6,ground+9.7,.5,.62,.5,0x2c3531)
          o.position.copy(c.place(edge+out*4.4,x+6) as unknown as T.Vector3);o.position.y=ground+9.7;o.rotation.set(0,0,0);o.scale.setScalar(.9);o.updateMatrix()
          glow.push(o.matrix.clone())
        }
      }
    }
    // Sightseeing boats and moored barges.
    const boat=(d:number,x:number,length:number,hull:number,cabin:number)=>{
      put(boxes,d,x,ground-.1,length,1.5,6.4,hull)
      put(boxes,d,x,ground+1.5,length*.78,1.7,5.4,0xe9ece8)
      put(boxes,d,x,ground+2.5,length*.8,.22,5.8,cabin)
      for(let k=0;k<Math.floor(length/3.2);k++)put(boxes,d,x-length*.37+k*3.2,ground+1.55,2.1,.9,5.5,0x27323a)
    }
    const width=Math.abs(left-right)
    boat(left-s*width*.3,side*150,44,0xf2f1ea,0xc9402e);boat(left-s*width*.62,-side*210,38,0xf2f1ea,0x2f6f8f)
    boat(left-s*11,side*330,36,0x2d3b3f,0x7a8a3b);boat(right+s*11,side*90,30,0x3c2f2a,0x9a5b3a)
    boat(right+s*11,-side*260,34,0x26343c,0xc8a03c);boat(left-s*width*.45,side*520,40,0xf2f1ea,0x38707a)
    // The Pont d'Iéna in front of the tower: a low stone bridge on four piers.
    const middle=(left+right)/2
    put(boxes,middle,side*470,ground+5.1,15,1.5,width+10,0xd6cdb6)
    for(const u of [-1,1])put(boxes,middle,side*470+u*7.3,ground+6.3,.5,1,width+10,0xe2dac6)
    for(let k=1;k<=4;k++)put(boxes,right+s*width*k/5,side*470,ground+1.6,17,6,4.6,0xc4bba3)
    // Where the river turns out of sight, the far quays and their houses close the view.
    for(const u of [-1,1]){
      put(boxes,middle,u*1075,ground+2,50,5.4,width+140,stone)
      for(let k=0;k<Math.ceil((width+140)/26);k++){
        const d=right-s*70+s*k*26,tall=19+Math.floor(rng()*3)*3
        put(boxes,d,u*(1092+rng()*5),ground+4.7+tall/2,20,tall,24.5,[0xe6d9bd,0xdccdaa,0xe9dfc8,0xd5c9b0][k%4])
        put(boxes,d,u*(1093+rng()*4),ground+4.7+tall+1.4,16.5,2.8,24.5,0x70777d)
        const r=4.4+rng()*1.5
        put(crowns,d+s*6,u*1058,ground+10.5,r,r*1.15,r,leaf[k%4])
      }
    }
    // The Champ de Mars: lawns either side of a gravel walk, ranks of trees, and the gardens by the river.
    const at=left+s*215,axis=side*560
    put(boxes,at,axis,ground+2.4,260,5,260,path)
    for(const u of [-1,1])put(boxes,at+u*78,axis,ground+4.95,236,.2,62,lawn)
    for(const u of [-1,1])for(let k=0;k<22;k++)for(const row of [118,132]){
      const r=4+rng()*1.6
      put(boxes,at+u*row,axis-126+k*12,ground+7.6,.5,5.4,.5,0x4a3d32)
      put(crowns,at+u*row,axis-126+k*12,ground+12+rng(),r,r*1.2,r,leaf[rng()*4|0])
    }
    this.instances(new T.BoxGeometry(),boxes,this.matte)
    this.instances(new T.IcosahedronGeometry(1,1),crowns,this.matte)
    const bulbs=new T.InstancedMesh(new T.SphereGeometry(.5,8,6),this.lamps,glow.length)
    glow.forEach((m,i)=>bulbs.setMatrixAt(i,m))
    bulbs.frustumCulled=false;this.group.add(bulbs)
    const foot=c.place(at,axis)
    void this.tower(foot.x,ground+4.9,foot.z,foot.yaw+.6)
  }
  /** Which side of the track the tower is on, from where three stations sit on the map. */
  private upstream(c:Course,passy:number,bir:number,d:number){
    const map=(code:string)=>c.stations.find(s=>s.stop.code===code)!.stop
    const a=map('L605'),b=map('L606'),fa=c.frame(passy),fb=c.frame(bir)
    // Map and scene may be turned against each other, but one keeps the handedness of the other.
    const mx=b.x-a.x,my=b.y-a.y,sx=fb.x-fa.x,sz=fb.z-fa.z,n=mx*mx+my*my
    const p=(sx*mx+sz*my)/n,q=(sz*mx-sx*my)/n,u=-2600-a.x,v=-935-a.y
    const x=fa.x+p*u-q*v,z=fa.z+q*u+p*v
    const one=c.place(d,1),two=c.place(d,-1)
    return Math.hypot(one.x-x,one.z-z)<Math.hypot(two.x-x,two.z-z)?1:-1
  }
  private instances(geometry:T.BufferGeometry,list:[T.Matrix4,number][],material:T.Material){
    const mesh=new T.InstancedMesh(geometry,material,list.length),color=new T.Color()
    list.forEach(([m,hex],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(hex))})
    mesh.frustumCulled=false
    this.group.add(mesh)
  }
  private async tower(x:number,y:number,z:number,yaw:number){
    const data=await (await fetch('./models/eiffel.bin')).arrayBuffer()
    if(this.released)return
    const [vertices,indices]=new Uint32Array(data,0,2),box=new Float32Array(data,8,6)
    const packed=new Uint16Array(data,32,vertices*3),positions=new Float32Array(vertices*3)
    for(let i=0;i<positions.length;i++)positions[i]=box[i%3]+packed[i]/65535*box[3+i%3]
    const colours=new Uint8Array(data,32+vertices*6,vertices*3)
    const start=32+Math.ceil(vertices*9/4)*4
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.BufferAttribute(colours,3,true))
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(data,start,indices),1))
    const mesh=new T.Mesh(geometry,this.iron)
    mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.frustumCulled=false
    this.group.add(mesh)
  }
  /** Floodlit in gold after dark, with the quay lamps lit. */
  glow(amount:number){
    this.iron.emissiveIntensity=amount
    this.lamps.opacity=Math.min(1,amount*1.4)
  }
  dispose(){
    this.released=true
    this.scene.remove(this.group)
    this.group.traverse(m=>{if(m instanceof T.Mesh)m.geometry.dispose()})
    this.iron.dispose();this.matte.dispose();this.lamps.dispose()
  }
}
