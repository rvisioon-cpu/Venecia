export function menus(e,$){
 const content=$('content'),sheet=$('sheet')
 function preview(button,scene,empty){
   if(!scene||button.querySelector('img'))return
   const img=new Image(),source=empty&&scene.alternate||scene.media
   img.src='/rv360-v39/vistas/'+source.faces.split('/')[1]+'.jpg'
   img.alt='';img.decoding='async'
   button.prepend(img)
 }
 new MutationObserver(()=>{
   if(!sheet.open)return
   const tours=content.querySelector('.tours')
   if(tours){
     const list=e.model.p.tours
     tours.querySelectorAll('a').forEach((a,i)=>preview(a,e.model.scenes.get(list[i].start),false))
   }
 }).observe(content,{childList:true})
 // Estilo de las placas en las etiquetas del adaptador XR. Mantiene la geometría y sus acciones.
 function plates(){
   if(!e.xr)return
   const doors=e.model.p.doors.filter(d=>d.hall===e.scene?.id)
   if(!doors.length)return
   e.world.traverse(mesh=>{
     const d=doors.find(door=>door.entry===mesh.userData.to)
     const map=mesh.material?.map
     if(!d||!map?.image?.getContext||mesh.userData.venecia)return
     mesh.userData.venecia=true
     const c=map.image.getContext('2d')
     c.clearRect(0,0,640,256)
     const g=c.createLinearGradient(0,0,590,200)
     ;['#fff2cf','#cdb28a','#fff1d9','#cfb590'].forEach((v,i)=>g.addColorStop(i/3,v))
     c.fillStyle=g;c.beginPath();c.roundRect(6,6,628,244,28);c.fill()
     c.fillStyle='#0c4142';c.beginPath();c.roundRect(14,163,612,79,18);c.fill()
     c.textAlign='center';c.textBaseline='middle';c.font='140px Georgia';c.fillText(d.plate,320,86)
     c.font='600 49px system-ui';c.fillStyle='#fff';c.fillText('Entrar  →',320,202)
     map.needsUpdate=true
   })
 }
 e.events.addEventListener('ready',()=>queueMicrotask(plates))
 e.renderer.xr.addEventListener('sessionstart',()=>requestAnimationFrame(plates))
}
