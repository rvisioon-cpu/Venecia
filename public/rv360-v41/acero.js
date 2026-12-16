// Arte de Venecia v35 adaptado al selector y las superficies del motor.
export function cabinSurface(kind){const canvas=document.createElement('canvas'),w=canvas.width=kind===2?1024:640,h=canvas.height=kind===2?192:1024,c=canvas.getContext('2d');let seed=734+kind;const random=()=>((seed=seed*16807%2147483647)/2147483647);function fill(x,y,a,b,colors,vertical=false){const g=c.createLinearGradient(x,y,vertical?x:x+a,vertical?y+b:y);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));c.fillStyle=g;c.fillRect(x,y,a,b)}if(kind===1){c.translate(w,0);c.scale(-1,1)}fill(0,0,w,h,kind===2?['#475051','#9a9f9b','#c5c6be','#a5a7a1','#565e5d']:['#424a49','#858986','#aaa9a1','#bcbdb7','#b3b4ae','#9da29f','#737d7a','#858d8b','#a5a8a2']);fill(0,0,w,h,['#141b1cce','#fff6e51e','#0000','#05151926','#161f2070'],true);for(let i=0;i<15500;i++){c.fillStyle=random()>.5?'#fff1':'#15171810';c.fillRect(random()*w,random()*(h+320)-320,random()*.82,random()*370)}if(kind!==2){fill(w-14,0,14,h,['#9ea19c','#e5e5dc','#686e69','#252827','#090f0f']);fill(0,0,28,h,['#111815cc','#0000']);fill(0,h-8,w,8,['#0000','#090f0f'],true)}else{fill(0,0,w,10,['#141f20','#fff7','#0000'],true);fill(0,h-15,w,15,['#0000','#151b1b','#050b0a'],true)}return canvas}
// Un lienzo para la cabina, el selector táctil y el panel de la palma.
const logo = new Image()
logo.src = '/identity/logo_venecia_transparent.png'
const steel=['#5b8583','#e0f3ef','#88a3a3','#fcfff7','#67918e']
const mint='#99f4dc'
const dial=(c,x,y,r,color)=>{
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
function paint(c,x0,y0,x1,y1,...colors){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
function plate(c,x,y,w,h,r,fill,stroke){
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fillStyle=fill
  c.fill()
  if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke()}
}
function label(c,text,x,y,font,color,size,spacing=0,align='center'){
  c.save()
  c.font=font+' system-ui'
  c.textAlign=align
  c.textBaseline='middle'
  c.fillStyle=color
  if('letterSpacing' in c)c.letterSpacing=spacing+'px'
  c.fillText(text,x,y,size)
  c.restore()
}
let stamp
function signature(c,x,y,w){
  if(!logo.naturalWidth){
    label(c,'VENECIA',x,y-6,'500 22px','#fff',w,6)
    label(c,'PUEBLO LIBRE',x,y+16,'600 10px',mint,w,2)
    return
  }
  if(!stamp){
    stamp=document.createElement('canvas')
    stamp.width=1080;stamp.height=Math.round(1080*logo.naturalHeight/logo.naturalWidth)
    const g=stamp.getContext('2d')
    g.imageSmoothingQuality='high'
    g.drawImage(logo,0,0,stamp.width,stamp.height)
    g.globalCompositeOperation='source-in'
    g.fillStyle=paint(g,0,0,0,stamp.height,'#fff','#f6fffc','#ecfffa',mint)
    g.fillRect(0,0,1080,stamp.height)
  }
  const h=w*stamp.height/stamp.width
  c.drawImage(stamp,x-w/2,y-h/2,w,h)
}
function face(c,w,h){
  plate(c,1,1,w-2,h-2,23,'#03191c','#000b')
  plate(c,3,3,w-6,h-6,21,paint(c,0,0,w,h*.45,...steel))
  plate(c,7,7,w-14,h-14,17,paint(c,0,0,w*.4,h,'#136164','#0a4145','#072e32','#0b494b'),'#042326')
  plate(c,12,12,w-24,h-24,13,'transparent','#a2efdd61')
}
export function badge43(){
  const cv=document.createElement('canvas')
  cv.width=1080;cv.height=480
  const c=cv.getContext('2d')
  function render(){c.setTransform(3,0,0,3,0,0);face(c,360,160);signature(c,180,80,265)}
  render()
  return {canvas:cv,render}
}
export function whenLogoReady(fn){
  if(!logo.complete)logo.addEventListener('load',fn,{once:true})
}
function key(c,x,y,n,lit,hot,down){
  c.save()
  c.translate(x,y+(down?1.3:0))
  c.shadowBlur=13;c.shadowOffsetY=6;c.shadowColor='#0009'
  dial(c,0,0,38,'#011a1a')
  c.shadowColor='transparent';c.shadowOffsetY=0
  dial(c,0,0,37,paint(c,-25,-25,25,25,...steel))
  dial(c,0,0,34,'#051f21')
  if(lit||hot){
    c.shadowColor='#40ffe0';c.shadowBlur=lit?22:13
    dial(c,0,0,32.7,lit?'#c1fff0':mint)
    c.shadowBlur=0
  }
  const colors=lit?['#e4fff7','#94efda','#5dd4c0']:hot?['#229f99','#0f7376','#084e51']:['#196668','#0c484c','#062d30']
  dial(c,0,0,30,paint(c,-4,-30,4,30,...colors))
  c.beginPath();c.arc(0,0,28,0,Math.PI*2)
  c.lineWidth=.9;c.strokeStyle=lit?'#ffffffbc':'#baffeb42';c.stroke()
  label(c,n,0,0,'600 27px',lit?'#062e32':'#f7fffe',50)
  c.restore()
}
export function veneciaLift(currentFloor,stops,cabin=false){
  const W=360,H=532,canvas=document.createElement('canvas')
  canvas.width=W*3;canvas.height=H*3
  const c=canvas.getContext('2d')
  c.scale(3,3)
  const desc=n=>stops[n-1]?.name||''
  const zones=stops.map((f,i)=>[i+1,i<2?128+i*104:76+((i-2)%3)*104,428-Math.floor((i+1)/3)*110])
  let ride=0,queued=0
  const backing=document.createElement('canvas')
  backing.width=canvas.width;backing.height=canvas.height
  function backdrop(){
    face(c,W,H)
    signature(c,180,48,195)
    plate(c,27,88,306,66,10,paint(c,0,88,0,154,'#021719','#05292c'),'#9dbab6')
    plate(c,100,99,1,44,0,'#9cdfd475')
    for(const x of [32,230])plate(c,x,502,98,1,0,'#a9dcd376')
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
      dial(c,180+i*9,503+j*5,1.5,'#40807e')
      dial(c,180+i*9,502+j*5,1.5,'#001f22')
    }
    backing.getContext('2d').drawImage(canvas,0,0)
  }
  function paintPanel(hover=0,pressed=0){
    c.clearRect(0,0,W,H)
    c.drawImage(backing,0,0,W,H)
    const focus=queued||ride||hover||currentFloor
    const title=queued?'SIGUIENTE PARADA':ride||hover&&hover!==currentFloor?'DESTINO':currentFloor?'PISO ACTUAL':'ASCENSOR'
    c.save()
    c.shadowColor='#75f7db99';c.shadowBlur=14
    label(c,focus||'↕',64,120,'500 36px',mint,55)
    c.restore()
    label(c,title,117,109,'650 11px',mint,205,1.7,'left')
    label(c,!focus?'Elige un piso':focus===1?desc(1):'Dptos. '+desc(focus),117,132,'500 18px','#f4fdfc',202,0,'left')
    for(const [n,x,y] of zones){
      const lit=n===(ride||currentFloor)||n===queued
      key(c,x,y,n,lit,n===hover,n===pressed)
      label(c,desc(n),x,y+51,'600 14px',lit||n===hover?mint:'#e6f6f3',100,.15)
    }
  }
  backdrop()
  paintPanel()
  return {canvas,W,H,zones,desc,paint:paintPanel,
    destination(to,next){ride=to;queued=next;paintPanel()},
    refresh(){backdrop();paintPanel()}}
}
