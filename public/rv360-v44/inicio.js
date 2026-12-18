import {dispose} from './core/media.js'
// Mostrar un cubo ligero solo al arrancar. El motor confirma cada cambio con las seis caras nativas.
export function inicio(e){
 const load=e.media.load
 e.media.load=async(scene,empty)=>{
   if(e.scene)return load(scene,empty)
   const source=empty&&scene.alternate?scene.alternate:scene.media
   let small,done=false
   const preview={...scene,media:{...source,side:325,faces:source.faces.replace('{face}.jpg','tiles/1/{face}0_0.jpg')}}
   load(preview,false).then(group=>{
     if(done){dispose(group);return}
     small=group
     e.room.rotation.y=scene.view[0]*Math.PI/180
     e.pitch=scene.view[1]
     if(scene.verticalFov){
       const a=e.camera.aspect,rad=Math.PI/180
       const hf=Math.max(77,Math.min(133,2*Math.atan(Math.tan(scene.verticalFov*rad/2)*a)/rad))
       e.camera.fov=Math.min(110,2*Math.atan(Math.tan(hf*rad/2)/a)/rad)
       e.camera.updateProjectionMatrix()
     }
     e.room.add(group)
     document.body.classList.add('previa')
   }).catch(()=>{})
   try{return await load(scene,empty)}
   finally{
     done=true
     if(small)dispose(small)
     document.body.classList.remove('previa')
   }
 }
}
