/** Paris street fronts for the skyline, drawn rather than photographed: four tiling modules of
 *  three storeys by three bays in one sheet, laid out like art/facades.png. Cut limestone, tall
 *  windows with shutters and iron balconets, one running balcony, and the streaks rain leaves
 *  under every ledge. The fourth is a plain post-war block, as on the Front de Seine. */
type Ctx=CanvasRenderingContext2D
const S=1024
function module(c:Ctx,n:number,rng:()=>number){
  const stone=['#e7d9bc','#dfcfae','#d8ccb6','#cdc6b6'][n],pale=['#f3e8d0','#ecdfc3','#e6dcc8','#dcd6c8'][n]
  const shade=['#bfae8d','#b5a482','#aea28c','#a29c8e'][n]
  c.fillStyle=stone;c.fillRect(0,0,S,S)
  // Grain of the stone.
  for(let i=0;i<5200;i++){
    c.fillStyle=rng()<.5?'rgba(255,250,235,.05)':'rgba(70,55,35,.05)'
    c.fillRect(rng()*S,rng()*S,2+rng()*5,1+rng()*3)
  }
  const floor=S/3,bay=S/3
  if(n===3){
    // Concrete frame, ribbon windows and enamelled panels below them.
    for(let f=0;f<3;f++){
      const y=f*floor
      c.fillStyle='#2c3944';c.fillRect(0,y+70,S,150)
      c.fillStyle='#b9b4a6';c.fillRect(0,y+220,S,121)
      c.fillStyle='rgba(40,34,28,.2)';c.fillRect(0,y+220,S,7)
      for(let k=0;k<9;k++){
        c.fillStyle='#d5d0c3';c.fillRect(k*S/9-4,y+66,8,158)
        if(rng()<.4){c.fillStyle='rgba(230,225,205,.5)';c.fillRect(k*S/9+8,y+74,S/9-16,60+rng()*80)}
      }
    }
  }else{
    // Courses of ashlar.
    c.strokeStyle='rgba(88,70,44,.16)';c.lineWidth=2
    for(let y=0;y<S;y+=34){
      c.beginPath();c.moveTo(0,y);c.lineTo(S,y);c.stroke()
      for(let x=(y/34%2)*46;x<S;x+=92){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+34);c.stroke()}
    }
    for(let f=0;f<3;f++){
      const top=f*floor,running=f===1
      // String course above each storey, with its shadow.
      c.fillStyle=pale;c.fillRect(0,top,S,16)
      c.fillStyle='rgba(60,44,24,.3)';c.fillRect(0,top+16,S,6)
      for(let b=0;b<3;b++){
        const x=b*bay+bay/2-58,y=top+56,w=116,h=232
        c.fillStyle=pale;c.fillRect(x-14,y-14,w+28,h+20)
        c.fillStyle=shade;c.fillRect(x-14,y-22,w+28,8)
        const shut=rng()
        if(shut<.22){
          // Closed shutters.
          c.fillStyle=n===1?'#aeb7b1':'#c9cdc6';c.fillRect(x,y,w,h)
          c.strokeStyle='rgba(60,66,64,.35)';c.lineWidth=2
          for(let v=y+6;v<y+h;v+=9){c.beginPath();c.moveTo(x+4,v);c.lineTo(x+w-4,v);c.stroke()}
          c.fillStyle='rgba(50,56,54,.5)';c.fillRect(x+w/2-1,y,3,h)
        }else{
          const glass=c.createLinearGradient(0,y,0,y+h)
          glass.addColorStop(0,'#3d4c5a');glass.addColorStop(.5,'#26313b');glass.addColorStop(1,'#1c252d')
          c.fillStyle=glass;c.fillRect(x,y,w,h)
          if(shut>.7){c.fillStyle='rgba(236,230,214,.55)';c.fillRect(x+6,y+6,w-12,h*(.25+rng()*.45))}
          c.fillStyle='#efece2';c.fillRect(x+w/2-3,y,6,h)
          for(const v of [.3,.64])c.fillRect(x,y+h*v-2,w,5)
          c.strokeStyle='#efece2';c.lineWidth=6;c.strokeRect(x+3,y+3,w-6,h-6)
        }
        // Iron balconet across the foot of the window.
        if(!running){
          c.fillStyle='#1d2224';c.fillRect(x-10,y+h-62,w+20,5);c.fillRect(x-10,y+h-6,w+20,5)
          for(let v=x-8;v<x+w+10;v+=10)c.fillRect(v,y+h-60,3,56)
        }
        // Rain streaks under the sill.
        for(let k=0;k<3;k++){
          const sx=x-10+rng()*(w+10),g=c.createLinearGradient(0,y+h+4,0,y+h+34+rng()*60)
          g.addColorStop(0,'rgba(58,46,30,.3)');g.addColorStop(1,'rgba(58,46,30,0)')
          c.fillStyle=g;c.fillRect(sx,y+h+4,6+rng()*14,96)
        }
      }
      if(running){
        // The long balcony of the noble storey: a stone slab on brackets and a patterned rail.
        const y=top+floor-56
        c.fillStyle=pale;c.fillRect(0,y+50,S,13)
        c.fillStyle='rgba(50,38,22,.38)';c.fillRect(0,y+63,S,9)
        c.fillStyle='#1b2022';c.fillRect(0,y-10,S,6);c.fillRect(0,y+44,S,6)
        for(let v=0;v<S;v+=11)c.fillRect(v,y-8,3,56)
        for(let v=0;v<S;v+=44){c.beginPath();c.arc(v+22,y+18,12,0,7);c.lineWidth=3;c.strokeStyle='#1b2022';c.stroke()}
        for(let v=40;v<S;v+=bay/2){c.fillStyle=shade;c.fillRect(v,y+63,22,26)}
      }
    }
  }
  // Soot and damp: broad faint patches, and dark runs from the top of the module.
  for(let i=0;i<26;i++){
    const x=rng()*S,y=rng()*S,r=40+rng()*130,g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,`rgba(52,44,34,${.05+rng()*.09})`);g.addColorStop(1,'rgba(52,44,34,0)')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  for(let i=0;i<14;i++){
    const x=rng()*S,y=Math.floor(rng()*3)*floor+20,g=c.createLinearGradient(0,y,0,y+70+rng()*150)
    g.addColorStop(0,'rgba(44,36,26,.26)');g.addColorStop(1,'rgba(44,36,26,0)')
    c.fillStyle=g;c.fillRect(x,y,5+rng()*16,230)
  }
}
export function parisFacades(){
  const sheet=document.createElement('canvas');sheet.width=sheet.height=S*2
  const c=sheet.getContext('2d')!
  let seed=9241
  const rng=()=>(seed=seed*16807%2147483647)/2147483647
  // The shader reads region n at ((n%2)/2, n<2 ? 1/2 : 0) with V up, so the first pair is the upper row here.
  for(let n=0;n<4;n++){c.save();c.translate(n%2*S,n<2?0:S);c.beginPath();c.rect(0,0,S,S);c.clip();module(c,n,rng);c.restore()}
  return sheet
}
