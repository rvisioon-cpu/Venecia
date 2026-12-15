import {dispose} from './core/media.js'

const light=m=>({...m,side:325,faces:m.faces.replace('{face}.jpg','tiles/1/{face}0_0.jpg')})
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const network=()=>navigator.connection
const limited=()=>network()?.saveData||/2g|3g/.test(network()?.effectiveType)||network()?.downlink<3
const compact=()=>matchMedia('(max-width:820px), (pointer:coarse)').matches||navigator.deviceMemory<=4

// Adaptación de Venecia. El cargador y el renderizador siguen siendo los del motor.
export function optimizar(e){
 const {media,model}=e,load=media.load
 let current,serial=Promise.resolve(),idle,controller,slow=false,active
 const known=new Set()
 const remember=key=>{
   known.add(key)
   if(known.size>(compact()||e.xr?2:4))known.delete(known.values().next().value)
 }
 const marker=document.createElement('div')
 marker.style.cssText='position:fixed;bottom:0;left:0;height:3px;width:100%;pointer-events:none;background:linear-gradient(90deg,#0d5154,#8af0d6,#0d5154);z-index:2'
 marker.hidden=true
 document.body.append(marker)
 function cancel(){
   clearTimeout(idle)
   controller?.abort()
   active?.abort()
   controller=null
 }
 // No guardar copias decodificadas de los destinos probables. Usar la caché HTTP.
 function predict(job){
   if(current!==job||e.busy||document.hidden||limited())return
   const started=performance.now()
   let target,since=started
   function choose(){
     if(current!==job||e.busy||document.hidden||limited())return
     const yaw=e.heading(),now=performance.now()
     let best,score=Infinity
     for(const a of e.actions()){
       if(!a.to||a.kind==='lift'||a.kind==='exit')continue
       const delta=Math.abs(((a.at[0]-yaw+540)%360)-180)
       const cost=delta+(a.to===job.previous?18:0)
       if(cost<score){score=cost;best=a.to}
     }
     if(target!==best){target=best;since=now}
     if((score>65||now-since<300)&&now-started<4500){
       idle=setTimeout(choose,180);return
     }
     if(!target||score>65)return
     const next=model.scenes.get(target)
     if(!next)return
     const source=job.empty&&next.alternate||next.media
     if(known.has(source.faces))return
     const full=!slow&&!compact()&&!e.xr&&(network()?.downlink??8)>=6
     const paths=media.source({...next,media:full?source:light(source)},false).paths
     controller=new AbortController()
     const signal=controller.signal
     const work=async()=>{
       while(paths.length&&!signal.aborted&&!document.hidden){
         const r=await fetch(paths.shift(),{cache:'force-cache',priority:'low',signal})
         if(!r.ok)break
         await r.arrayBuffer()
       }
     }
     Promise.all([work(),work()]).catch(()=>{})
   }
   idle=setTimeout(choose,230)
 }
 function finish(job){
   if(job!==current||!job.ready||e.busy)return
   if(job.full){
     if(e.cube===job.preview){
       // Sustituir las seis caras en el mismo fotograma, conservando la cámara y los puntos.
       const group=e.cube
       for(const face of [...group.children])dispose(face)
       group.add(...job.full.children.slice())
     }else dispose(job.full)
     job.full=null
     job.preview=null
   }
   if(!job.native)return
   marker.hidden=true
   remember(job.source.faces)
   performance.mark('venecia-nativa')
   predict(job)
 }
 // Una sola carga nativa a la vez. Si se encadenan saltos, saltar los trabajos obsoletos.
 function native(job){
   const task=serial.then(async()=>{
     if(current!==job)return
     const start=performance.now()
     // En enlaces muy lentos evitar seis descargas grandes simultáneas con el mismo plazo.
     if(limited()&&!known.has(job.source.faces)){
       active=new AbortController()
       const signal=active.signal
       const queue=[...media.source(job.scene,job.empty).paths]
       const download=async()=>{
         while(queue.length&&!signal.aborted){
           const url=queue.shift()
           try{
             const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(35000)]),priority:'high'})
             if(r.ok)await r.arrayBuffer()
           }catch{break}
         }
       }
       await Promise.all([download(),download()])
       active=null
       if(current!==job)return
     }
     const group=await load(job.scene,job.empty)
     if(current!==job){dispose(group);return}
     if(!known.has(job.source.faces))slow=performance.now()-start>2100
     return group
   })
   serial=task.catch(()=>{})
   return task
 }
 media.load=async(scene,empty)=>{
   cancel()
   if(current?.full)dispose(current.full)
   const source=empty&&scene.alternate||scene.media
   const job=current={scene,empty,source,previous:e.scene?.id}
   marker.hidden=true
   // Comparar siempre con la captura original. Al volver, aprovechar la caché nativa.
   if(known.has(source.faces)||e.scene===scene||e.travel){
     const group=await native(job)
     job.native=true
     return group
   }
   const preview=load({...scene,media:light(source)},false).catch(()=>null)
   const hd=delay(limited()||slow?240:65).then(()=>native(job)).then(group=>({group}),error=>({error}))
   const first=await Promise.race([preview.then(small=>({small})),hd])
   if(!first.small){
     preview.then(g=>{if(g)dispose(g)})
     const result=await hd
     if(result.error)throw result.error
     job.native=true
     return result.group
   }
   job.preview=first.small
   job.preview.userData.variant=empty
   performance.mark('venecia-previa')
   async function upgrade(){
     const result=await hd
     if(current!==job){if(result.group)dispose(result.group);return}
     let group=result.group
     if(!group){
       await delay(750)
       if(current!==job)return
       group=await native(job).catch(()=>null)
       if(current!==job){if(group)dispose(group);return}
     }
     if(!group){
       marker.hidden=true
       e.notice('Vista previa · No se pudo cargar la resolución original. Vuelve a entrar al ambiente.')
       return
     }
     job.full=group
     job.native=true
     finish(job)
   }
   upgrade()
   return job.preview
 }
 media.hint=()=>{
   current.ready=true
   marker.hidden=current.native===true||e.xr
   finish(current)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 window.addEventListener('pagehide',cancel)
}
