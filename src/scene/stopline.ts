import * as T from 'three'
import {clamp} from '../lines.ts'
import type {Simulation} from '../simulation.ts'
import {prefs} from '../ui.ts'

const range=300
/** In Drive mode, a yellow line across the rails where the front of the train will
 * stop if the brake stays as it is. One mesh, made once and moved along the track. */
export class StopLine{
  mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(1.9,1.2,.1),transparent:true,opacity:0,fog:false}))
  /** Position shown, for the middle of the formation as in the simulation. */
  at=0
  private shown=0
  private last=0
  constructor(){this.mesh.name='Stopping line';this.mesh.visible=false}
  update(sim:Simulation,eye:number,now:number){
    const dt=clamp((now-this.last)/1000,0,.1)
    this.last=now
    const stop=prefs.stopLine&&sim.phase==='driving'&&sim.speed>.15&&sim.applied<0?sim.forecast():null
    const goal=stop!==null&&stop-sim.position<range?stop:null
    if(goal!==null)this.at=this.shown?this.at+(goal-this.at)*(1-Math.exp(-dt*9)):goal
    this.shown=clamp(this.shown+(goal===null?-4:5)*dt,0,1)
    this.mesh.visible=this.shown>0
    if(!this.shown)return
    const c=sim.course,d=this.at+c.halfTrain,p=c.frame(d),far=Math.abs(d-eye)
    // Painted flat nearby. Further away it stands up a little and lengthens, to stay as thick as a line on screen.
    const height=clamp(far*.0055,.025,.8)
    this.mesh.position.set(p.x,p.y+.01+height/2,p.z)
    this.mesh.rotation.set(p.pitch,p.yaw,0,'YXZ')
    this.mesh.scale.set(2.7,height,.22+far*.008)
    this.mesh.material.opacity=this.shown*.94
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
