import {interfaz} from './interfaz.js'
import {inicio} from './inicio.js'
import { build, theme } from './core/model.js'
import { engine } from './core/engine.js'
import { web } from './adapters/web.js'
import { xr } from './adapters/xr.js'
const $ = (id) => document.getElementById(id)
const notice = (text) => {
  $('status').textContent = text
  $('status').hidden = !text
}
const get = async (url) => {
  const res = await fetch(url)
  if (!res.ok) throw Error('No se pudo abrir ' + url)
  return res.json()
}
try {
  const url = new URL(location.href),
    list = await get('/rv360-v44/showrooms/index.json')
  const id = list.default
  if (!list.projects.includes(id)) throw Error('Showroom desconocido')
  const model = build(await get('/rv360-v44/showrooms/' + id + '/project.json'))
  const selected = model.p.theme
  if (!list.themes.includes(selected) || model.p.id !== id)
    throw Error('Revisar tema y proyecto')
  const t = theme(await get('/rv360-v44/themes/' + selected + '.json'))
  for (const [k, v] of Object.entries(t))
    if (typeof v === 'string')
      document.documentElement.style.setProperty('--' + k, v)
  if (t.cabin?.logo) {
    const logo = new Image()
    logo.src = '/rv360-v44/themes/' + t.cabin.logo
    // Versión en negativo del logotipo en las superficies oscuras de la cabina.
    await logo.decode().then(async()=>{
      const layer=document.createElement('canvas')
      layer.width=logo.naturalWidth;layer.height=logo.naturalHeight
      const c=layer.getContext('2d')
      c.drawImage(logo,0,0);c.globalCompositeOperation='source-in'
      c.fillStyle=t.paper;c.fillRect(0,0,layer.width,layer.height)
      logo.src=layer.toDataURL()
      await logo.decode()
      Object.defineProperty(t,'liftLogo',{value:logo})
    }).catch(()=>{})
  }
  document.title = t.brand + ' · Recorrido 360°'
  $('boot').firstElementChild.textContent = t.brand
  $('project').textContent = t.brand
  $('symbol').textContent = t.symbol
  const { scene, empty, plan } = model.resolve(url)
  const voiceKey = 'rv360:' + id + ':' + model.p.preview + ':first'
  const owner =
    model.tours.get(sessionStorage.getItem(voiceKey)) ||
    model.tours.get(scene.tour)
  sessionStorage.setItem(voiceKey, owner.id)
  if (owner.voice) model.p.voice = owner.voice
  const e = engine(model, t, $('view'), $('audio'), notice)
  web(e, list, $)
  xr(e, $)
  const logoMarca=new Image()
  logoMarca.src='/rv360-v44/cima-prince.png'
  logoMarca.alt='Cima Prince'
  $('symbol').replaceChildren(logoMarca)
  interfaz(e,$)
  inicio(e)
  const qa=url.searchParams.get('qa')==='1'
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
    document.title='Venecia · '+model.tours.get(e.scene.tour).name+' · '+e.scene.name
  })
  if (url.searchParams.get('qa') === '1') window.visit = e
  if (await e.go(scene.id, 'initial', empty)) {
    if (plan) e.openPlan(plan)
    else if (
      url.searchParams.get('panel') === 'pisos' &&
      model.isLift &&
      scene.tour === model.p.base
    )
      e.openFloors()
  }
} catch (error) {
  $('boot').hidden = true
  notice(error.message)
  $('retry').hidden = false
  $('retry').onclick = () => location.reload()
  console.error(error)
}

