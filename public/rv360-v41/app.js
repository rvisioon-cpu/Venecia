import {optimizar} from './rendimiento.js'
import {interfaz} from './interfaz.js'
import {theme} from './core/model.js'
import {engine} from './core/engine.js'
import {web} from './adapters/web.js'
import {xr} from './adapters/xr.js'
import {connect,route,path,bindFloors} from './bridge.js'
const $=id=>document.getElementById(id),get=async u=>(await fetch(u)).json()
function notice(text){$('status').textContent=text;$('status').hidden=!text}
try{
 const [p,style,list]=await Promise.all([get('/rv360-v41/showrooms/venecia/project.json'),get('/rv360-v41/themes/venecia.json'),get('/rv360-v41/showrooms/index.json')])
 const m=connect(p),t=theme(style),url=new URL(location.href),first=route(m,url)
 const qa=url.searchParams.get('qa')==='1'
 for(const [k,v] of Object.entries(t))document.documentElement.style.setProperty('--'+k,v)
 const logo=new Image();logo.src=t.logo;logo.alt='Cima Prince';$('symbol').append(logo)
 $('project').textContent=t.brand
 // La visita usa la narración del recorrido de acceso, con el progreso y silencio del motor.
 const voiceKey='venecia:inicio'
 const owner=m.tours.get(sessionStorage.getItem(voiceKey))||m.tours.get(first.scene.tour)
 sessionStorage.setItem(voiceKey,owner.id)
 m.p.voice=owner.voice
 const e=engine(m,t,$('view'),$('audio'),notice)
 bindFloors(e)
 web(e,list,$);xr(e,$)
 interfaz(e,$)
 optimizar(e)
 // Al abrir un enlace de ingreso se usa el eje del espacio principal fotografiado.
 if(p.doors.some(d=>d.entry===first.scene.id)){
   const links=first.empty&&first.scene.alternate?.links||first.scene.links
   const target=links.find(l=>/^(Sala y comedor|Sala de estar|Pasillo|Escalera)$/.test(m.scenes.get(l.to).name))
   if(target)first.scene.view=[target.at[0],Math.max(-16,Math.min(10,target.at[1]*.4))]
 }
 if(qa)window.visit=e
 let empty=first.empty
 e.events.addEventListener('mount',()=>{
   if(e.scene.shared)e.empty=empty
   empty=e.empty
 })
 const local=(s,alt)=>{const u=new URL(path(s,alt),location.origin);if(qa)u.searchParams.set('qa','1');return u}
 $('brand').onclick=()=>{
   const sheet=$('sheet'),body=$('content')
   sheet.querySelector('h2').textContent='Recorridos de Venecia'
   body.replaceChildren()
   const grid=document.createElement('div');grid.className='grid tours';body.append(grid)
   for(const tour of p.tours){
    const a=document.createElement('a');a.href=local(m.scenes.get(tour.start),false)
    a.textContent=tour.name
    if(tour.id===e.scene?.tour)a.setAttribute('aria-current','true')
    grid.append(a)
   }
   sheet.showModal()
 }
// Count a successfully rendered tour once, not preloads or scene-to-scene movement.
let tourReadyForAnalytics=false, tourVisitStarted=false, tour;
function measureTourVisit(){
  if (qa || !tourReadyForAnalytics || tourVisitStarted || document.hidden || document.prerendering || !crypto.randomUUID) return;
  tourVisitStarted=true;
  document.removeEventListener('visibilitychange',measureTourVisit);
  document.removeEventListener('prerenderingchange',measureTourVisit);
  const body=JSON.stringify({tourKey:tour,eventId:crypto.randomUUID()});
  const send=()=>fetch('/api/analytics/tour-open',{
    method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,credentials:'omit'
  });
  send().then(r=>{if (r.status===503) setTimeout(()=>send().catch(()=>{}),1000)}).catch(()=>{});
}
document.addEventListener('visibilitychange',measureTourVisit);
document.addEventListener('prerenderingchange',measureTourVisit);

 e.events.addEventListener('ready',()=>{
   tour=e.scene.tour; tourReadyForAnalytics=true;measureTourVisit();
   const s=e.scene
   document.title='Venecia · '+m.tours.get(s.tour).name+' · '+s.name
   history.replaceState(null,'',local(s,e.empty))
   if(s.shared)$('section').textContent+=' · Vista compartida'
 })
 $('sheet').addEventListener('toggle',()=>{
  if($('sheet').open&&$('content').querySelector('.plan')&&!m.pins.has(e.scene.id))
    $('sheet').querySelector('h2').textContent='Plano · ubicación sin verificar'
 })
 window.addEventListener('hashchange',()=>{
   if(!e.busy){const target=route(m,new URL(location.href));if(target.scene.tour===e.scene.tour)e.go(target.scene.id,'map')}
 })
 await e.go(first.scene.id,'initial',first.empty)
}catch(err){notice(err.message);console.error(err)}
const heading=document.querySelector('#sheet h2')
new MutationObserver(()=>{
 if(heading.textContent==='Estás aquí')heading.textContent='Plano de referencia'
}).observe(heading,{childList:true})

