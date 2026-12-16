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



