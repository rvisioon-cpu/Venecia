import {build} from './core/model.js'

// Dos posiciones fotografiadas por piso: parada y pasillo de las puertas.
// build valida el grafo peatonal completo y genera los viajes con su propio modelo.
export function connect(p) {
  const main=build(p)
  const stops=new Map(p.stops.map(f=>[f.hall,f]))
  const base=main.tours.get(p.base)
  const elevator=build({...p, floors:p.stops, doors:[], tours:[{...base,start:p.stops[0].hall}],
    scenes:p.stops.map(f=>({...main.scenes.get(f.hall),links:[]}))})
  const floors=new Map([...main.floors,...elevator.floors])
  const edges=(id,empty=false)=>{
    const links=main.edges(id,empty)
    if(!stops.has(id)) return links
    const result=new Map(links)
    for(const [dest,l] of elevator.edges(id)){
      const existing=links.get(dest)
      if(existing?.kind!=='ascensor'||existing.at.some((x,i)=>x!==l.at[i]))throw Error('Parada '+dest)
      result.set(dest,l)
    }
    return result
  }
  const pins=new Map(), plans=new Map()
  for(const level of p.levels){
    if(plans.has(level.id)||!/^media\/[a-f0-9]{24}\/plano\.jpg$/.test(level.image)||!level.pins.length||!(level.width>0&&level.height>0))throw Error('Plano '+level.id)
    plans.set(level.id,level)
    for(const [id,x,y] of level.pins){
      if(pins.has(id)||main.scenes.get(id)?.tour!==level.tour||![x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Pin '+id)
      pins.set(id,level)
    }
  }
  return {...main,p:{...p,floors:p.stops,plans:p.levels},plans,pins,floors,edges,stops,isLift:elevator.isLift,
    shift:(a,b,empty)=>stops.has(a)&&stops.has(b)?elevator.shift(a,b,empty):main.shift(a,b,empty)}
}

export function route(m,url){
  const t=url.pathname.split('/')[2]||url.searchParams.get('tourId')||url.searchParams.get('tour')||m.p.base
  if(!m.tours.has(t))throw Error('Unidad desconocida')
  const hash=url.hash.slice(1)
  const s=m.p.scenes.find(s=>s.tour===t&&(s.slug===hash||s.id===hash))
  const u=new URL(url)
  u.searchParams.delete('tourId')
  u.searchParams.set('tour',t)
  if(s)u.hash=s.id
  const result=m.resolve(u)
  if(result.scene.shared&&url.searchParams.get('version')==='entregable')result.empty=true
  return result
}
export function path(s,empty){
  return '/recorridos/'+s.tour+(empty?'?version=entregable':'')+'#'+s.slug
}

export function bindFloors(e){
  const m=e.model,select=e.selectFloor
  e.selectFloor=async (to,shortcut=true)=>{
    if(e.busy||!m.stops.has(to)||e.scene.tour!==m.p.base)return
    const from=e.scene.id,stop=m.stops.get(to)
    if(!m.floors.has(from))return select(stop.landing,shortcut)
    if(!m.stops.has(from)){
      if(stop.landing===from)return
      const origin=m.p.stops.find(f=>f.landing===from)
      if(!origin||!await e.go(origin.hall))return
    }
    return select(to,shortcut)
  }
}
