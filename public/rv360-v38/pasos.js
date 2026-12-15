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
 let prev='',nodes=[]
 function reset(){
   nodes=[...$('spots').children].filter(b=>b.matches('.walk,.escalera,.ascensor,.flight'))
   prev=''
 }
 for(const event of ['ready','error'])e.events.addEventListener(event,reset)
 e.webFrame=()=>{
   frame()
   if(e.busy||!nodes.length)return
   const small=innerWidth<=720&&innerHeight>innerWidth
   const sig=nodes.map(b=>b.hidden?'':b.style.left+b.style.top).join('|')+innerWidth+','+innerHeight
   if(prev===sig)return
   prev=sig
   const placed=[],distance=innerWidth<=720?50:56
   for(const b of nodes){
     if(b.hidden)continue
     const x=parseFloat(b.style.left)*innerWidth/100
     const match=b.style.top.match(/,\s*([\d.]+)%/)
     if(!match)continue
     const y=Math.min(innerHeight-32,Math.max(29,Number(match[1])*innerHeight/100))
     const base=Math.min(y,innerHeight-(small?114:32))
     let py=base
     // Solo se desplaza el control en pantalla. Las coordenadas de la escena no cambian.
     for(let k=0;k<=nodes.length*2;k++){
       py=base+(k%2?1:-1)*Math.ceil(k/2)*distance
       if(py<28||py>innerHeight-(small?110:28))continue
       if(placed.every(p=>Math.hypot(x-p.x,py-p.y)>=distance))break
     }
     b.style.translate='0 '+(py-y)+'px'
     placed.push({x,y:py})
   }
 }
}


