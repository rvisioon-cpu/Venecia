import * as T from './vendor/three.js'

// Los dos triángulos del botón se unen justo en el centro. Si Three omite
// un impacto en la diagonal, comprobar el plano local y sus límites exactos.
function asegurarToque(mesh){
 const original=mesh.raycast,inverse=new T.Matrix4(),ray=new T.Ray(),p=new T.Vector3()
 mesh.raycast=function(caster,hits){
   const start=hits.length
   original.call(this,caster,hits)
   if(hits.length>start)return
   ray.copy(caster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
   if(ray.direction.z>=-1e-7||ray.origin.z<0)return
   ray.at(-ray.origin.z/ray.direction.z,p)
   const {width,height}=this.geometry.parameters
   const u=.5+p.x/width,v=.5+p.y/height
   if(u<0||u>1||v<0||v>1)return
   p.applyMatrix4(this.matrixWorld)
   const distance=caster.ray.origin.distanceTo(p)
   if(distance>=caster.near&&distance<=caster.far)
     hits.push({object:this,uv:new T.Vector2(u,v),distance,point:p.clone()})
 }
}

// La Isla y el plano comparten una superficie. Reservar su silueta angular
// desde la cabeza y mover solo los marcadores en conflicto, sin cambiar destinos.
export function protegerIsla(e){
 const originals=new WeakMap()
 const updater=new T.Object3D()
 const v=()=>new T.Vector3(),local=new T.Quaternion(),orientation=new T.Quaternion()
 const center=v(),previous=v(),rotation=new T.Quaternion(),zero=v()
 let lastPanel,lastFirst,lastShape
 function layout(){
   if(!e.xr){lastPanel=lastShape=lastFirst=null;return}
   if(e.busy)return
   const group=e.room.children.find(g=>g.isGroup&&g.children[0]?.userData.to)
   if(!group||!group.visible)return
   const panel=e.world.children.find(o=>o.name==='Menú del recorrido'&&o.visible)
   local.copy(e.room.quaternion).invert()
   if(panel){
     center.copy(panel.position).sub(e.center.position).applyQuaternion(local)
     orientation.copy(local).multiply(panel.quaternion)
   }
   const first=group.children[0]
   if(first===lastFirst&&panel===lastPanel&&(!panel||(
     panel.geometry===lastShape&&center.distanceToSquared(previous)<.000064&&
     Math.abs(rotation.dot(orientation))>.999995)))return
   if(panel&&panel!==lastPanel)asegurarToque(panel)
   lastFirst=first;lastPanel=panel;lastShape=panel?.geometry
   previous.copy(center);rotation.copy(orientation)
   const planes=[]
   const dist=center.length()
   if(panel&&dist>.2){
     const {width,height}=panel.geometry.parameters
     const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
       v().set(x*width/2,y*height/2,0).applyQuaternion(orientation).add(center))
     for(let i=0;i<4;i++){
       const normal=v().crossVectors(corners[i],corners[(i+1)%4]).normalize()
       if(normal.dot(center)>0)normal.negate()
       planes.push(normal)
     }
   }
   // Alinear la profundidad con la Isla reduce el paralaje desde la mano.
   group.scale.setScalar(planes.length?T.MathUtils.clamp(dist,1,2.8)/2.4:1)
   const points=group.children.map(mesh=>{
     if(!originals.has(mesh)){
       asegurarToque(mesh)
       originals.set(mesh,mesh.position.clone().normalize())
     }
     const base=originals.get(mesh),{width,height}=mesh.geometry.parameters
     const radius=Math.atan2(Math.hypot(width,height)*.56,2.4)
     const limit=Math.sin(radius+.068)
     const clear=p=>!planes.length||planes.some(n=>p.dot(n)>limit)
     return {mesh,base,radius,clear,free:clear(base)}
   })
   // Priorizar los puntos libres para no desplazar una puerta al mover otra.
   points.sort((a,b)=>Number(b.free)-Number(a.free))
   const placed=[]
   for(const {mesh,base,radius,clear} of points){
     const fits=p=>clear(p)&&placed.every(a=>a.pos.dot(p)<Math.cos(a.radius+radius+.014))
     const pos=base.clone()
     if(!fits(pos)){
       const right=v().crossVectors(base,Math.abs(base.y)>.99?v().set(0,0,1):v().set(0,1,0)).normalize()
       const up=v().crossVectors(right,base)
       // Buscar en anillos sobre la esfera de navegación, con preferencia lateral.
       search:for(let i=1;i<=45;i++){
         const a=i*Math.PI/90,c=Math.cos(a),s=Math.sin(a)
         for(let j=0;j<32;j++){
           const t=(j%2)*Math.PI+Math.floor(j/2)*Math.PI/16
           pos.copy(base).multiplyScalar(c).addScaledVector(right,s*Math.cos(t)).addScaledVector(up,s*Math.sin(t))
           if(fits(pos))break search
         }
       }
     }
     mesh.position.copy(pos).multiplyScalar(2.4)
     mesh.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(zero,mesh.position,mesh.up))
     placed.push({pos,radius})
   }
   group.updateMatrixWorld(true)
 }
 // El adaptador actualiza la escena antes de consultar el rayo y antes de dibujar.
 updater.updateMatrixWorld=layout
 e.world.add(updater)
}
