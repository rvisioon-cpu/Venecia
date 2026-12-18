import {protegerIsla} from './isla-segura.js'
import {miniplano} from './miniplano.js'
import {pasos} from './pasos.js'
import {menus} from './menus.js'
import {entradas} from './entrada.js'

const paths={
 plano:'M3 3h18v18H3z M3 13h6m4 0h8M13 3v10M9 17v4',
 mapa:'M12 3a9 9 0 1 0 .01 0M16 8l-2.5 5.5L8 16l2.5-5.5Z',
 lift:'M3 3h18v18H3zM8 16V8m-2 2 2-2 2 2m6-2v8m-2-2 2 2 2-2',
 sofa:'M5 13V8q0-3 3-3h8q3 0 3 3v5M5 11a2 2 0 0 0-4 0v5q0 2 2 2h18q2 0 2-2v-5a2 2 0 0 0-4 0v3H5zM5 18v2m14-2v2',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 tick:'M4 12l5 5L20 6',
 exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
 arrow:'M5 15l7-7 7 7',
 door:'M3 21h18M6 21V3h12v18M6 3l8 3v15m-3-8h.2'
}
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'}
export function interfaz(e,$){

 menus(e,$)
 miniplano(e,$)
 pasos(e,$);protegerIsla(e)
 entradas(e)
 const nav=$('paths').parentNode,swap=$('compare'),group=document.createElement('div')
 group.id='vistas';group.setAttribute('role','group');group.setAttribute('aria-label','Cambiar vista del ambiente')
 swap.before(group)
 for(const id of ['map','paths','compare']){
   const node=$(id)
   node.hidden=true;node.inert=true
   node.setAttribute('aria-hidden','true')
 }
 $('floors').innerHTML=icon('lift')+'<span>Pisos</span>'
 const options=['Amoblado','Entregable'].map((label,i)=>{
   const b=document.createElement('button')
   b.id=i?'entregable':'amoblado'
   b.innerHTML=icon(i?'cube':'sofa')+'<span>'+label+'</span>'+icon('tick')
   b.setAttribute('aria-label',label)
   b.onclick=()=>{
     if(e.busy||!!i===!!e.empty)return
     group.setAttribute('aria-busy','true')
     group.classList.toggle('vacio',!!i)
     options.forEach(item=>item.setAttribute('aria-pressed',String(item===b)))
     e.swap()
   }
   for(const k of ['pointerenter','focus','pointerdown'])b.addEventListener(k,()=>{if(!!i!==!!e.empty)e.predict(e.scene.id,'swap')})
   for(const k of ['pointerleave','blur','pointercancel'])b.addEventListener(k,()=>e.predict(null))
   group.append(b)
   return b
 })
 const back=$('return')
 for(const k of ['pointerenter','focus','pointerdown'])back.addEventListener(k,()=>{
   const s=e.scene?.id
   e.predict(e.model.entries.get(s)?.hall||e.model.floors.get(s)?.landing)
 })
 for(const k of ['pointerleave','blur','pointercancel'])back.addEventListener(k,()=>e.predict(null))
 const refresh=()=>{
   const scene=e.scene
   if(!scene)return
   const unit=e.model.entries.get(scene.id)
   if(unit)back.title='Volver al pasillo del piso '+unit.plate[0]
   else back.removeAttribute('title')
   document.body.classList.toggle('ingreso',!!unit)
   group.removeAttribute('aria-busy')
   group.hidden=!scene.alternate
   if(scene.alternate){
     options.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===!!e.empty)))
     group.classList.toggle('vacio',e.empty)
   }
   const hall=e.model.p.floors.find(f=>f.landing===scene.id&&f.code!=='1')
   if(hall){
     $('section').textContent='Venecia  ·  Piso '+hall.code
     $('title').textContent='Departamentos '+hall.name.replace(' · ',' y ')
   }
   if(unit){
     $('section').textContent='Piso '+unit.plate[0]+'  ·  Departamento '+unit.plate
     $('title').textContent='Ingreso'
   }
   for(const b of $('spots').children){
     b.removeAttribute('title')
     if(b.classList.contains('plate')){
       const number=b.textContent
       b.innerHTML='<strong>'+number+'</strong><span>Entrar '+icon('exit')+'</span>'
       b.setAttribute('aria-label','Entrar al departamento '+number)
     }else if(b.classList.contains('lift')) b.innerHTML=icon('lift')+'Ascensor'
     else if(b.classList.contains('exit')) b.innerHTML=icon('exit')+'Al pasillo'
     else if(b.matches('.walk,.ascensor,.escalera')){
       b.innerHTML=icon('arrow');const label=document.createElement('span');label.textContent=b.getAttribute('aria-label');b.append(label)
     }
   }
 }
 e.events.addEventListener('ready',refresh)
 e.events.addEventListener('error',refresh)
}



