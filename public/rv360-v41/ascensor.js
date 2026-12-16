import * as T from './vendor/three.js'
import {cabinSurface,veneciaLift,badge43,whenLogoReady} from './acero.js'
import {canvasMesh} from './core/canvas.js'

// Se conserva el control del recorrido, el sonido y la cola del motor.
export function ascensor(e,$){
 const floors=e.model.p.stops, sheet=$('sheet')
 const number=id=>floors.findIndex(f=>f.hall===id||f.landing===id)+1
 const grid=()=> {
   if(!sheet.open||sheet.querySelector('h2').textContent!=='Elegir piso')return
   const list=$('content').querySelector('.grid')
   if(!list||list.classList.contains('botonera'))return
   const here=number(e.scene.id),panel=veneciaLift(here,floors)
   list.classList.add('botonera')
   list.prepend(panel.canvas)
   whenLogoReady(()=>panel.refresh())
   panel.canvas.setAttribute('aria-hidden','true')
   list.querySelectorAll('button').forEach((b,i)=>{
     const n=i+1,[,x,y]=panel.zones.find(z=>z[0]===n)
     b.style.left=(x-49)/panel.W*100+'%'
     b.style.top=(y-43)/panel.H*100+'%'
     b.setAttribute('aria-label','Piso '+n+' · '+floors[i].name+(here===n?' · Estás aquí':''))
     b.setAttribute('aria-current',String(here===n))
     b.dataset.floor=floors[i].hall
     b.disabled=here===n
     b.onpointerenter=b.onfocus=()=>panel.paint(n)
     b.onpointerdown=()=>panel.paint(n,n)
     b.onpointerleave=b.onblur=b.onpointercancel=()=>panel.paint()
   })
   sheet.setAttribute('aria-label',here?'Ascensor de Venecia · Piso '+here:'Elegir piso de Venecia')
 }
 new MutationObserver(grid).observe($('content'),{childList:true})
 sheet.addEventListener('close',()=>sheet.removeAttribute('aria-label'))
 const select=e.selectFloor
 let destination
 e.selectFloor=(id,mode)=>{if(!e.busy)destination=id;return select(id,mode)}
 e.events.addEventListener('busy',()=>queueMicrotask(()=>{
   const trip=e.travel
   if(!trip)return
   document.body.classList.add('viaje')
   const board=trip.board,group=board.parent,display=group.getObjectByName('Indicador de piso')
   const from=number(e.scene.id),to=number(destination)
   if(!display||!from||!to)return
   const panel=veneciaLift(from,floors,true)
   panel.destination(to,0)
   const apply=(m,c)=>{
     const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
     m.material.color.set(0xffffff);m.material.map=tex;m.material.needsUpdate=true
   }
   const metal=[cabinSurface(0),cabinSurface(1)]
   for(const m of group.children){
     if(m===board||m===display)continue
     const leaf=m.geometry.parameters.width===.807
     if(leaf)apply(m,metal[+(m.position.x>0)])
     else if(!m.position.y){
       apply(m,metal[+(m.position.x<0)])
       m.material.color.set(m.renderOrder===23?0x909b98:0x687573)
     }
   }
   if(e.xr){
     for(const m of group.children)if(m.renderOrder===20&&m.geometry.parameters.width===3.2)m.visible=false
     interior16(T,group,'VE')
   }
   const frame=document.createElement('canvas')
   frame.width=1200;frame.height=240
   const c=frame.getContext('2d')
   c.drawImage(cabinSurface(2),0,0,1200,240)
   c.fillStyle='#03272b';c.beginPath();c.roundRect(326,41,548,147,12);c.fill()
   c.fillStyle='#c8fff4';c.shadowBlur=24;c.shadowColor='#82efdb';c.fillRect(12,219,1176,8)
   const lintel=canvasMesh(T,frame,1.56,.312)
   lintel.position.set(0,.58,-1.36);lintel.renderOrder=24;group.add(lintel)
   display.position.set(0,.584,-1.35)
   display.scale.set(.89,.89,1)
   const mark=badge43()
   const plaque=canvasMesh(T,mark.canvas,.55,.55*4/9)
   plaque.name='Venecia · Pueblo Libre'
   plaque.renderOrder=26;plaque.position.set(-1.07,0,-1.34)
   group.add(plaque)
   whenLogoReady(()=>{
     if(!group.parent)return
     panel.refresh();board.material.map.needsUpdate=true
     mark.render();plaque.material.map.needsUpdate=true
   })
   const nativeMap=board.material.map,action=board.userData.action
   apply(board,panel.canvas)
   board.scale.set(.56/.49,.56*532/360/(.49*390/432),1)
   board.position.set(1.07,0,-1.32)
   board.userData.centers=Object.fromEntries(panel.zones.map(([n,x,y])=>[floors[n-1].hall,[x/panel.W,1-y/panel.H]]))
   board.userData.action=hit=>{
     const x=hit.uv.x*360,y=(1-hit.uv.y)*532
     const zone=panel.zones.find(([n,a,b])=>n&&Math.abs(x-a)<=49&&y>=b-43&&y<=b+60)
     if(!zone)return
     const i=zone[0]-1
     action({uv:{x:(i%3+.5)/3,y:1-(Math.floor(i/3)+.5)/3}})
   }
   const sections=group.children.filter(m=>m.geometry.parameters.width===.807||m.renderOrder===23)
   const tick=trip.tick,remove=trip.remove
   let last=null
   trip.tick=(time,ready)=>{
     const r=tick(time,ready)
     if(r.queued!==last){
       last=r.queued;panel.destination(to,number(last))
       board.material.map.needsUpdate=true
     }
     if(!e.xr){
       const v=Math.tan(e.camera.fov*Math.PI/360),u=v*e.camera.aspect
       group.rotation.set(e.pitch*Math.PI/180,-e.look*Math.PI/180,0,'YXZ')
       group.scale.x=u
       for(const wall of group.children){
         if(wall!==display&&wall!==board&&wall!==lintel&&wall.geometry.parameters.height===3.2){
           if(wall.position.y)wall.visible=false
           else wall.scale.y=Math.max(1,v*1.2)
         }
       }
       const portrait=e.camera.aspect<.96
       plaque.visible=!portrait
       plaque.scale.x=1/u
       const offset=portrait?-.5:0,ratio=portrait?.9:1
       for(const section of sections){
         const x=section.position
         if(section.renderOrder===23){
           const right=x.x>0
           section.scale.x=portrait&&right?2.05:1
           x.x=portrait?(right?.776:-1.78):(right?1.16:-1.16)
         }else{
           section.scale.x=ratio
           x.x=x.x*ratio-offset*x.z
         }
       }
       lintel.position.x=-offset*lintel.position.z
       display.position.x=-offset*display.position.z
       lintel.scale.x=ratio
       const width=Math.min(portrait?1.16*u:.50*u,1.02*v)
       board.scale.set(width/.49,width*532/360/(.49*390/432),1)
       board.position.x=portrait?.655:1.018
       board.position.y=0
       board.scale.x/=u
       lintel.position.y=display.position.y=(portrait?.63:.87)*v
       lintel.scale.y=Math.min(1,v*1.42)
       display.scale.y=.89*Math.min(lintel.scale.y,u)
       display.scale.x=display.scale.y/Math.max(u,.55)
       if(portrait)display.scale.x=.78
       if(portrait)display.scale.y=.78*u
     }
     if(r.done&&r.queued)destination=r.queued
     return r
   }
   trip.remove=()=>{nativeMap.dispose();remove();document.body.classList.remove('viaje')}
 }))
}




// Interior 360. Texturas de luz precalculadas, sin luces dinámicas ni solicitudes externas.
let cabinArt16
function materials16(brand){
 if(cabinArt16)return cabinArt16
 const ven=brand==='VE',ap=brand==='AP'
 const base=ven?'#0b3537':ap?'#172536':'#40352e'
 const light=ven?'#effff9':'#fff2cf',glow=ven?'#b3fff0':'#ffcf82'
 const metal=ven?['#344142','#afbab7','#fafffa','#83938f','#39403f','#dae6e2','#667372']:['#553828','#b58a5f','#fff3cc','#dbb780','#664937','#ffe7b9','#947052']
 const wood=ven?['#191c1d','#524b42','#796d5b','#302d26']:ap?['#22140f','#54301e','#885838','#382316']:['#36261e','#75533c','#ac855d','#59402b']
 let seed=2183
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const make=(w=1024,h=w)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d')}
 const grad=(c,x,y,u,v,...colors)=>{const g=c.createLinearGradient(x,y,u,v);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g}
 const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const glowLine=(c,x,y,w,h)=>{c.shadowColor=glow;for(const blur of [48,18,6]){c.shadowBlur=blur;rect(c,x,y,w,h,light)}c.shadowBlur=0}
 function vignette(c,d){
  for(let i=0;i<4;i++){rect(c,0,0,1024,d,grad(c,0,0,0,d,'#080400af','#09040120','#0000'));c.translate(1024,0);c.rotate(Math.PI/2)}
 }
 function wall(rear){
  const c=make()
  rect(c,0,0,1024,1024,'#16130f')
  for(let x=0;x<1024;x+=16){
   rect(c,x,0,14,1024,grad(c,x,0,x+14,0,...wood))
   for(let i=0;i<22;i++)rect(c,x+rand()*14,rand()*1200-600,.45+rand(),450+rand()*540,rand()>.55?'#ffce9328':'#10050048')
  }
  const x=rear?162:112,w=1024-x*2
  c.shadowBlur=35;c.shadowColor='#000'
  rect(c,x-14,0,w+28,1024,'#100e0d');c.shadowBlur=0
  const colors=ven?['#273535','#546160','#334949','#1d3032']:ap?['#3d2319','#79472b','#613a25','#321e16']:['#453932','#907c68','#736052','#453930']
  for(let k=0;k<3;k++){
   const a=x+w*k/3
   rect(c,a,0,w/3-2,1024,grad(c,x,0,x+w,0,...colors))
   rect(c,a,0,1.4,1024,'#ffefd364')
   for(let j=0;j<1300;j++)rect(c,a+rand()*(w/3-3),rand()*1100-500,rand()*1.6,200+rand()*640,rand()>.5?'#ffe4bb0e':'#11050010')
  }
  for(const a of [x-11,x+w+2]){
   rect(c,a,0,10,1024,grad(c,a,0,a+10,0,...metal))
   glowLine(c,a+3,0,3,991)
  }
  for(const a of [x+w/6,512,1024-x-w/6]){
   c.save();c.translate(a,24);c.scale(1,2.6)
   const spot=c.createRadialGradient(0,0,0,0,0,170);spot.addColorStop(0,light+'70');spot.addColorStop(1,light+'00');rect(c,-170,-12,340,180,spot);c.restore()
  }
  rect(c,0,0,1024,1024,grad(c,0,0,0,1024,'#0005','#0000','#0000','#09050335','#050300ac'))
  vignette(c,54)
  for(const y of [15,977]){
   rect(c,0,y-8,1024,18,grad(c,0,y-8,0,y+10,...metal))
   glowLine(c,0,y,1024,4)
  }
  rect(c,0,958,1024,66,grad(c,0,958,0,1024,'#141514','#48413b','#161512','#090909'))
  glowLine(c,0,958,1024,3)
  rect(c,45,692,934,95,grad(c,0,692,0,787,'#0000','#0803008f','#0000'))
  return c.canvas
 }
 function rim(c,d,width,color){
  c.strokeStyle=color;c.lineWidth=width;c.strokeRect(d,d,1024-2*d,1024-2*d)
 }
 const floor=make(),roof=make()
 rect(floor,0,0,1024,1024,grad(floor,0,0,820,1024,'#746d61','#d3c9b8','#b4aa9a','#e2d9ca','#958977'))
 for(let i=0;i<65000;i++)rect(floor,rand()*1024,rand()*1024,rand()*2,rand()*2,rand()>.5?'#432e1b21':'#ffffff35')
 for(let i=0;i<135;i++){
  let x=rand()*1500-220,y=rand()*1250-140,d=rand()*.9-.8
  floor.beginPath();floor.moveTo(x,y)
  for(let j=0;j<100;j++){d=d*.94+rand()*.4-.22;x+=rand()*6;y+=d*7+rand()*4-2;floor.lineTo(x,y)}
  floor.strokeStyle=i%3?'#fffbea47':'#49302138';floor.lineWidth=rand()*1.7;floor.stroke()
 }
 for(const n of [378,646]){rect(floor,n,90,1,844,'#41332370');rect(floor,90,n,844,1,'#41332370')}
 rim(floor,52,109,base);rim(floor,48,7,grad(floor,0,0,1024,900,...metal));rim(floor,105,6,metal[3])
 for(let i=0;i<4;i++){
  rect(floor,0,0,1024,200,grad(floor,0,0,0,200,glow+'80',glow+'22','#fff0'))
  floor.translate(1024,0);floor.rotate(Math.PI/2)
 }
 vignette(floor,48)
 rect(roof,0,0,1024,1024,grad(roof,0,0,930,1024,...metal))
 rim(roof,50,97,base);rim(roof,132,67,'#181614');rim(roof,186,30,metal[4])
 rect(roof,200,200,624,624,grad(roof,0,0,920,920,'#4a4740',base,'#19191a'))
 roof.shadowColor=glow
 for(const blur of [70,26,8]){
  roof.shadowBlur=blur;rim(roof,82,11,light);rim(roof,155,28,light)
 }
 roof.shadowBlur=0;rim(roof,219,4,metal[3])
 for(let n=0;n<4;n++){
  for(const a of [372,652]){
   for(const [r,col] of [[30,metal[1]],[26,'#171915'],[17,metal[5]],[14,light]]){
    roof.shadowBlur=r===14?32:0;roof.beginPath();roof.arc(a,267,r,0,7);roof.fillStyle=col;roof.fill()
   }
   roof.shadowBlur=0
  }
  for(let j=0;j<37;j++)rect(roof,332+j*10,42,5,19,'#090a0a')
  roof.translate(1024,0);roof.rotate(Math.PI/2)
 }
 rim(roof,328,3,metal[1]);rim(roof,348,3,metal[1]);vignette(roof,52)
 const trim=make(128,512)
 rect(trim,0,0,128,512,grad(trim,0,0,128,0,...metal));glowLine(trim,51,0,25,512)
 return cabinArt16={side:wall(false),back:wall(true),floor:floor.canvas,roof:roof.canvas,trim:trim.canvas,metal}
}

function interior16(T,g,brand,planes){
 const art=materials16(brand),sf=brand==='SF',ven=brand==='VE'
 const X=sf?1.44:1.46,Z=sf?1.40:1.5,F=sf?1.37:1.39,H=sf?1.55:1.50,Y=sf?-.32:0
 const maps=new Map()
 function mesh(geometry,props,x,y,z,order,name){
  const m=new T.Mesh(geometry,new T.MeshBasicMaterial({...props,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,opacity:0}))
  m.position.set(x,y,z);m.renderOrder=order;m.name=name;m.raycast=()=>{}
  g.add(m);planes?.push(m);return m
 }
 function panel(src,w,h,x,y,z,ry,rx,order){
  if(!maps.has(src)){
   const tex=new T.CanvasTexture(src);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;maps.set(src,tex)
  }
  const m=mesh(new T.PlaneGeometry(w,h),{map:maps.get(src),side:T.DoubleSide},x,y,z,order,'Revestimiento')
  m.rotation.set(rx,ry,0);return m
 }
 const order=sf?25:22.5
 for(const s of [-1,1]){
  panel(art.side,Z+F+.006,H*2+.006,s*X,Y,(Z-F)/2,-s*Math.PI/2,0,order)
  if(brand!=='AP')panel(art.trim,.055,H*2,.812*s,Y,-F+.008,0,0,26.1)
 }
 panel(art.back,X*2+.004,H*2+.006,0,Y,Z,Math.PI,0,order)
 for(const s of [-1,1])panel(s>0?art.roof:art.floor,X*2+.006,Z+F+.006,0,Y+s*H,(Z-F)/2,0,s*Math.PI/2,26.3)
 // Tubos con reflejos por vértice y tres anclajes por paño.
 const railY=Y-H+.942
 const shine=art.metal.map(k=>new T.Color(k))
 function tube(x,y,z,axis,len,r,ord){
  const geo=new T.CylinderGeometry(r,r,len,40),normal=geo.attributes.normal,colors=[]
  if(axis==='x')geo.rotateZ(Math.PI/2)
  if(axis==='z')geo.rotateX(Math.PI/2)
  for(let i=0;i<normal.count;i++){
   const v=normal.getY(i),t=Math.min(5.999,3+v*3),j=Math.floor(t)
   const col=shine[j].clone().lerp(shine[j+1],t-j)
   colors.push(col.r,col.g,col.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh(geo,{vertexColors:true},x,y,z,ord,'Pasamanos')
 }
 for(const s of [-1,0,1]){
  for(const p of [-1.075,0,1.075]){
   for(const [d,l,r] of [[.012,.022,.066],[.062,.10,.022]]){
    tube(s?s*(X-d):p,railY,s?p:Z-d,s?'x':'z',l,r,26.4+d)
   }
  }
  tube(s?s*(X-.115):0,railY,s?0:Z-.115,s?'z':'x',2.48,.033,26.8)
 }
}


if('requestIdleCallback' in window)window.requestIdleCallback(()=>materials16('VE'))
