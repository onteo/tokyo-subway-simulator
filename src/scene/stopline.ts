import * as T from 'three'
import {clamp} from '../lines.ts'
import {arrivalWindow,shortWindow,type Simulation} from '../simulation.ts'
import {prefs} from '../ui.ts'

const range=450
/** The brake step the line assumes while the driver has not braked yet: a medium service brake. */
export const previewNotch=-4
/** In Drive mode, a yellow line across the rails where the front of the train will stop: with the
 * brake as it is, or before any braking, with a medium brake applied now. So it runs ahead under
 * power and comes back with the brake. One mesh, made once and moved along the track. */
export class StopLine{
  mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(1.9,1.2,.1),transparent:true,opacity:0,fog:false}))
  /** Where the front of the train should stop: a white bar at the platform, there to aim the yellow one at. */
  goal=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(1.7,1.7,1.7),transparent:true,opacity:0,fog:false}))
  private near=0
  private live=1
  /** Position shown, for the middle of the formation as in the simulation. */
  at=0
  private shown=0
  private last=0
  constructor(){this.mesh.name='Stopping line';this.mesh.visible=false;this.goal.name='Stop marker';this.goal.visible=false}
  update(sim:Simulation,eye:number,now:number){
    const dt=clamp((now-this.last)/1000,0,.1)
    this.last=now
    const braking=sim.applied<0
    // Shown on the approach to a station, not all the way down the line.
    const stop=prefs.stopGuide&&sim.phase==='driving'&&sim.speed>.15&&(braking||sim.remaining<range+400)?sim.forecast(braking?undefined:previewNotch):null
    const goal=stop!==null&&stop-sim.position<range?stop:null
    if(goal!==null)this.at=this.shown?this.at+(goal-this.at)*(1-Math.exp(-dt*9)):goal
    this.shown=clamp(this.shown+(goal===null?-4:5)*dt,0,1)
    // The marker shows on the whole approach, braking or not.
    const left=sim.remaining,aim=prefs.stopGuide&&sim.mode==='drive'&&sim.phase==='driving'&&left<range&&left>-arrivalWindow-2
    this.near=clamp(this.near+(aim?5:-4)*dt,0,1)
    this.goal.visible=this.near>0
    if(this.near)this.place(this.goal,sim,sim.target.d,eye,this.near*.85,.7)
    this.mesh.visible=this.shown>0
    if(!this.shown)return
    // Green once the forecast lands inside the stop, so the two bars meeting reads as right.
    const off=this.at-sim.target.d,good=off<=arrivalWindow&&off>=-shortWindow
    this.mesh.material.color.setRGB(good?.25:1.9,good?1.9:1.2,good?.45:.1)
    // Fainter while it is only a preview of braking.
    this.live+=((braking?1:.55)-this.live)*(1-Math.exp(-dt*8))
    this.place(this.mesh,sim,this.at,eye,this.shown*.94*this.live,1)
  }
  /** Painted flat nearby. Further away it stands up like a board across the track, so it can be seen from the cab. */
  private place(mesh:T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>,sim:Simulation,at:number,eye:number,opacity:number,weight:number){
    const c=sim.course,d=at+c.halfTrain,p=c.frame(d),far=Math.abs(d-eye)
    const height=clamp((far-12)*.014,.03,2.6)*weight
    mesh.position.set(p.x,p.y+.01+height/2,p.z)
    mesh.rotation.set(p.pitch,p.yaw,0,'YXZ')
    mesh.scale.set(3.1,height,(.26+far*.006)*weight)
    mesh.material.opacity=opacity
  }
  dispose(){for(const m of [this.mesh,this.goal]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}}
}
