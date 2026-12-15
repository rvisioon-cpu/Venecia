import {anclar} from './suelo.js'
// Una puerta visible por baño, incluso si el recorrido de origen contiene
// varios saltos a través del mismo umbral. Se conserva el grafo completo.
export function salida(scene,actions,from){
 if(!/^Baño\b/i.test(scene.name)||actions.length<2)return actions
 return [actions.find(a=>a.to===from)||actions[0]]
}
export function pasos(e,$){
 // Encuadre de llegada. El usuario conserva el giro, el zoom y el control de la mirada.
 const interior=s=>s.tour!==e.model.p.base||e.model.floors.has(s.id)||['recepcion','lobby','ingreso-a-cocheras','bicicletero','estacionamientos'].includes(s.slug)
 for(const s of e.model.scenes.values())if(interior(s))s.verticalFov=76
 let last,from
 const actions=e.actions
 e.events.addEventListener('mount',()=>{
   if(!last&&!e.xr&&/^Baño\b/i.test(e.scene.name)){
     const [yaw,pitch]=e.actions()[0].at
     e.room.rotation.y=yaw*Math.PI/180
     e.pitch=Math.min(e.pitch,pitch+Math.min(22,e.camera.fov*.26))
   }
   if(last!==e.scene.id){
     from=last;last=e.scene.id
     if(e.xr||!interior(e.scene))return
     const steps=e.actions().filter(a=>a.kind==='walk'||a.kind==='escalera')
     if(!steps.length)return
     const depth=Math.max(...steps.map(a=>-a.at[1]))
     const tilt=Math.min(23,Math.max(9,depth-e.camera.fov*.355))
     e.pitch=Math.min(e.pitch,-tilt)
   }
 })
 e.actions=()=>anclar(e,salida(e.scene,actions(),from))
 const frame=e.webFrame
 const controls=[...document.querySelectorAll('#guia,#place,nav,#brand,#tools')]
 let nodes=[],prev='',zones,dimensions=new Map()
 function invalidate(){zones=null;prev='';dimensions.clear()}
 const safe=document.createElement('div')
 safe.style.cssText='position:fixed;pointer-events:none;visibility:hidden;inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
 document.body.append(safe)
 let bounds
 const observer=new ResizeObserver(invalidate)
 observer.observe(safe)
 controls.forEach(el=>observer.observe(el))
 window.addEventListener('resize',invalidate)
 window.visualViewport?.addEventListener('resize',invalidate)
 function reset(){
   nodes=[...$('spots').children]
   invalidate()
 }
 for(const event of ['ready','error'])e.events.addEventListener(event,reset)
 e.webFrame=()=>{
   frame()
   if(e.busy||!nodes.length)return
   const visible=nodes.filter(b=>!b.hidden)
   const sig=nodes.map(b=>b.hidden?'':b.style.left+b.style.top).join('|')
   if(prev===sig)return
   prev=sig
   if(!visible.length)return
   if(!zones){
     bounds=safe.getBoundingClientRect()
     zones=controls.map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
   }
   const occupied=zones.slice()
   const points=visible.map(b=>{
     if(!dimensions.has(b))dimensions.set(b,[b.offsetWidth/2,b.offsetHeight/2])
     const [w,h]=dimensions.get(b)
     const x=parseFloat(b.style.left)*innerWidth/100
     const y=Math.min(innerHeight-32,Math.max(29,parseFloat(b.style.top.split(',')[1])*innerHeight/100))
     return {b,x,y,w,h}
   })
   for(const {b,x,y,w,h} of points){
     const [px,py]=libre(x,y,w,h,occupied,bounds)
     b.style.translate=(px-x)+'px '+(py-y)+'px'
     occupied.push({left:px-w,right:px+w,top:py-h,bottom:py+h})
   }
 }
}

// Desplazar solo la zona táctil y su icono. Conservar el anclaje 360° y el destino.
export function libre(x,y,w,h,occupied,bounds){
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
 for(const gap of [9,3,0]){
   const dx=w+gap,dy=h+gap
   const left=bounds.left+dx,right=bounds.right-dx,top=bounds.top+dy,bottom=bounds.bottom-dy
   const cx=clamp(x,left,right),cy=clamp(y,top,bottom)
   const fits=(u,v)=>occupied.every(r=>u+dx<=r.left||u-dx>=r.right||v+dy<=r.top||v-dy>=r.bottom)
   if(fits(cx,cy))return [cx,cy]
   // La posición válida más cercana está sobre un borde o en una esquina.
   const xs=[cx,left,right],ys=[cy,top,bottom]
   for(const r of occupied){
     xs.push(r.left-dx,r.right+dx)
     ys.push(r.top-dy,r.bottom+dy)
   }
   let best,score=Infinity
   for(const u of xs)for(const v of ys){
     if(u<left||u>right||v<top||v>bottom)continue
     const d=(u-x)**2+(v-y)**2
     if(d<score&&fits(u,v)){best=[u,v];score=d}
   }
   if(best)return best
 }
 return [clamp(x,bounds.left+w,bounds.right-w),clamp(y,bounds.top+h,bounds.bottom-h)]
}
