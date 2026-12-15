// Límites del dibujo en los siete JPEG originales. Los puntos permanecen
// dentro del mismo sistema de coordenadas que la imagen, sin moverlos.
const bounds={
 '9a2897':[1038,97,3172,1939], '7da3b6':[413,144,3724,1841],
 '22b06f':[517,116,3468,1905], 'cf3ee7':[1115,84,3323,1964],
 '302879':[1121,181,3314,1889], '0fba3e':[677,124,3497,1866],
 '5f1833':[670,238,3501,1871]
}
const glyph=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
function frame(map,level,kind){
   const [x,y,r,b]=bounds[level.image.split('/')[1].slice(0,6)]||[0,0,4096,2048]
   const dx=Math.max(0,x-95),dy=Math.max(0,y-68)
   const w=Math.min(4096,r+95)-dx,h=Math.min(2048,b+68)-dy
   const crop=document.createElement('span')
   crop.className=kind
   crop.style.aspectRatio=(w/4096*level.width)/(h/2048*level.height)
   Object.assign(map.style,{width:409600/w+'%',height:204800/h+'%',left:-100*dx/w+'%',top:-100*dy/h+'%'})
   crop.append(map)

   crop.style.setProperty('--proporcion',crop.style.aspectRatio.split('/')[0])
   return crop
}
export function miniplano(e,$){
 const open=e.openPlan
 e.openPlan=(level=e.model.pins.get(e.scene.id))=>{
   if(!level)return
   open(level)
   const map=$('content').querySelector('.plan')
   if(!map)return
   const grid=map.nextElementSibling
   grid.before(frame(map,level,'lamina'))
 }
 const mini=$('mini'),panel=document.createElement('aside')
 panel.id='guia';panel.hidden=true
 mini.before(panel)
 const toggle=document.createElement('button'),caption=document.createElement('span')
 caption.className='nivel'
 toggle.id='plegar';toggle.setAttribute('aria-controls','mini')
 panel.append(mini,toggle)
 let folded=sessionStorage.getItem('venecia:compacto')==='1',last
 function fold(){
   panel.classList.toggle('compacto',folded)
   toggle.innerHTML=glyph(folded?'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16':'M5 12h14')
   toggle.title=folded?'Mostrar miniplano':'Minimizar miniplano'
   toggle.setAttribute('aria-label',toggle.title)
   toggle.setAttribute('aria-expanded',String(!folded))
 }
 fold()
 toggle.onclick=()=>{folded=!folded;fold();sessionStorage.setItem('venecia:compacto',folded?'1':'0')}
 function refresh(){
   const levels=e.plans(),here=e.model.pins.get(e.scene?.id)
   panel.hidden=!levels.length
   if(!levels.length){last=null;return}
   const level=here||(levels.includes(last)&&last)||levels[0]
   last=level
   mini.hidden=false
   let map=mini.querySelector('.plan')
   if(!map){
     map=document.createElement('div');map.className='plan'
     map.style.backgroundImage='url("'+level.src+'")'
     mini.append(map)
   }
   const crop=frame(map,level,'dibujo')
   const name=levels.length>1?level.name:'Dpto. '+level.tour
   caption.textContent=here?name:'Referencia'
   const expand=document.createElement('span');expand.className='ampliar'
   expand.innerHTML=glyph('M4 10V4h6m4 16h6v-6M4 4l6 6m4 4 6 6')
   mini.replaceChildren(caption,crop,expand)
   mini.title='Ampliar · '+name+(here?' · '+e.scene.name:' · Ubicación sin confirmar')
   mini.setAttribute('aria-label',mini.title)
   mini.onclick=()=>{if(!e.busy)e.openPlan(level)}
   const marker=map.querySelector('.here')
   if(marker)marker.textContent=''
 }
 for(const event of ['ready','error'])e.events.addEventListener(event,()=>{if(e.scene)refresh()})
}
