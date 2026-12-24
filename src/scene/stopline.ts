import * as T from 'three'
import {clamp} from '../lines.ts'
import {arrivalWindow,shortWindow,type Simulation} from '../simulation.ts'
import {prefs} from '../ui.ts'

const range=300
/** In Drive mode, a yellow line across the rails where the front of the train will
 * stop if the brake stays as it is. One mesh, made once and moved along the track. */
export class StopLine{
  mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(1.9,1.2,.1),transparent:true,opacity:0,fog:false}))
  /** Where the front of the train should stop: a white bar at the platform, there to aim the yellow one at. */
  goal=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(1.7,1.7,1.7),transparent:true,opacity:0,fog:false}))
  private near=0
  /** Position shown, for the middle of the formation as in the simulation. */
  at=0
  private shown=0
  private last=0
  constructor(){this.mesh.name='Stopping line';this.mesh.visible=false;this.goal.name='Stop marker';this.goal.visible=false}
  update(sim:Simulation,eye:number,now:number){
    const dt=clamp((now-this.last)/1000,0,.1)
    this.last=now
    const stop=prefs.stopLine&&sim.phase==='driving'&&sim.speed>.15&&sim.applied<0?sim.forecast():null
    const goal=stop!==null&&stop-sim.position<range?stop:null
    if(goal!==null)this.at=this.shown?this.at+(goal-this.at)*(1-Math.exp(-dt*9)):goal
    this.shown=clamp(this.shown+(goal===null?-4:5)*dt,0,1)
    // The marker shows on the whole approach, braking or not.
    const left=sim.remaining,aim=prefs.stopLine&&sim.mode==='drive'&&sim.phase==='driving'&&left<range&&left>-arrivalWindow-2
    this.near=clamp(this.near+(aim?5:-4)*dt,0,1)
    this.goal.visible=this.near>0
    if(this.near)this.place(this.goal,sim,sim.target.d,eye,this.near*.85,.7)
    this.mesh.visible=this.shown>0
    if(!this.shown)return
    // Green once the forecast lands inside the stop, so the two bars meeting reads as right.
    const off=this.at-sim.target.d,good=off<=arrivalWindow&&off>=-shortWindow
    this.mesh.material.color.setRGB(good?.25:1.9,good?1.9:1.2,good?.45:.1)
    this.place(this.mesh,sim,this.at,eye,this.shown*.94,1)
  }
  /** Painted flat nearby. Further away it stands up a little and lengthens, to stay as thick as a line on screen. */
  private place(mesh:T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>,sim:Simulation,at:number,eye:number,opacity:number,weight:number){
    const c=sim.course,d=at+c.halfTrain,p=c.frame(d),far=Math.abs(d-eye)
    const height=clamp(far*.0055,.025,.8)*weight
    mesh.position.set(p.x,p.y+.01+height/2,p.z)
    mesh.rotation.set(p.pitch,p.yaw,0,'YXZ')
    mesh.scale.set(2.7,height,(.22+far*.008)*weight)
    mesh.material.opacity=opacity
  }
  dispose(){for(const m of [this.mesh,this.goal]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}}
}
