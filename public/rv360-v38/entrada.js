// Los puntos de acceso y las alineaciones proceden de los enlaces de Venecia.
export function entradas(e){
 const p=e.model.p
 let origen,volver=false
 const focus=(yaw,pitch)=>{
   e.room.rotation.y+=(yaw-e.heading())*Math.PI/180
   e.pitch=pitch
 }
 e.events.addEventListener('busy',()=>{origen=e.scene?.id})
 e.events.addEventListener('mount',()=>{
   if(e.xr||origen===e.scene.id)return
   const id=e.scene.id
   const stop=p.stops.find(f=>f.landing===id&&f.code!=='1')
   if(stop&&(origen===stop.hall||volver||!origen)){
     e.fitDoors=true;e.zoom=1;e.resize()
     focus(e.model.landing(id),-9)
   }
   volver=false
   const door=p.doors.find(d=>d.entry===id&&d.hall===origen)
   if(door){
     const link=e.model.edges(id,e.empty).get(origen)
     focus(link.at[0]-180,e.scene.view[1])
   }
 })
 e.events.addEventListener('error',()=>{volver=false})
 return hall=>{if(!e.busy){volver=true;e.go(hall)}}
}

