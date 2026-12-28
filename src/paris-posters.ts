/** Made-up French posters, drawn rather than photographed. Each fills a 2:1 panel. */
export function poster(c:CanvasRenderingContext2D,i:number,w:number,h:number){
 const [title,sub,paper,ink,accent]=[
 ['Jazz à Paris','NUITS DE JUIN  •  20 H','#132f43','#f9eccc','#e95d38'],
 ['RIVIERA','LE SUD EN TRAIN','#f8e3bd','#13475c','#fa8048'],
 ['Minuit','PARFUM DE PARIS','#29152d','#f2dba8','#bb657d'],
 ['LE VÉLO','LA VILLE EN LIBERTÉ','#facd4c','#26334a','#e74b32'],
 ['Orsay','PEINTURE  /  SCULPTURE','#303a34','#fff5d4','#f1a452'],
 ['ÉTÉ 26','FESTIVAL DE LA SEINE','#c44135','#fff7ca','#ffb963'],
 ['Café Bleu','TORRÉFIÉ À PARIS','#072440','#ffdf96','#26789b'],
 ['LES ALPES','PRENEZ DE LA HAUTEUR','#cfe7eb','#172e51','#cf4234']][i%8]
 c.save();c.scale(w/1000,h/500)
 const disk=(x:number,y:number,r:number,f:string)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 const poly=(f:string,...p:number[])=>{c.fillStyle=f;c.beginPath();for(let k=0;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);c.closePath();c.fill()}
 c.fillStyle=paper;c.fillRect(0,0,1000,500)
 disk(790,225,185,accent)
 if(i===0||i===5){
 for(let r=165;r>0;r-=10)disk(823,268,r,r%20===5?'#0b1421':'#24233a')
 disk(823,268,58,ink);disk(823,268,9,paper)
 poly(ink,615,365,655,121,785,69,781,126,668,169,640,375);disk(598,369,42,ink)
 }else if(i===3){
 for(let x of [600,880]){disk(x,334,104,ink);disk(x,334,89,paper)}
 c.beginPath();for(let [x,y] of [[600,334],[708,334],[838,212],[656,212],[600,334],[656,212],[708,334],[635,160],[614,160],[664,160]])c.lineTo(x,y)
 c.strokeStyle=ink;c.lineWidth=12;c.stroke();poly(ink,876,339,794,111,851,119,850,132,817,132,887,333)
 }else if(i===6){
 disk(873,268,81,ink);disk(873,268,57,accent);disk(738,272,129,ink);c.fillStyle=ink;c.fillRect(609,212,258,64);c.fillRect(576,403,322,12)
 for(let x of [684,736,788])poly(ink,x,181,x+22,123,x+7,78,x+2,123)
 }else if(i===2||i===4){
 for(let k=0;k<16;k++){c.save();c.translate(782,250);c.rotate(k*.3927);c.fillStyle=k%2?ink:paper;c.beginPath();c.ellipse(0,86,18,87,0,0,7);c.fill();c.restore()}disk(782,250,42,accent)
 }else{
 poly(ink,350,457,702,130,755,204,815,116,1000,275,1000,500,240,500)
 poly('#fdf9eb',590,235,702,130,755,204,700,181,664,232,650,205)
 for(let k=0;k<5;k++)poly(paper,550,375+k*19,990,352+k*19,990,360+k*19)
 }
 c.textAlign='left';c.textBaseline='middle';c.fillStyle=ink;c.font='bold 22px Arial';c.fillText('◆   PARIS   /   0'+(i+1),45,54)
 c.font=i%2?'900 118px Arial':'italic bold 138px Georgia';c.fillText(title,40,223,522)
 c.font='bold 29px Arial';c.fillText(sub,49,324,458);c.fillRect(48,369,174,5)
 c.restore()
}
