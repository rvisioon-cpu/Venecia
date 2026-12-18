import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const load = path => JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)))
const p=load('rv360-v44/showrooms/venecia/project.json')
const scenes=new Map(p.scenes.map(s=>[s.id,s]))
test('Las 14 unidades tienen acceso al balcón en su propia planta',()=>{
  const tours=p.tours.filter(t=>t.id!==p.base)
  assert.equal(tours.length,14)
  for(const {id} of tours){
    const pins=p.plans.filter(m=>m.tour===id).flatMap(m=>m.pins.map(([key],i)=>[scenes.get(key),i+1]))
    const balconies=pins.filter(([s])=>s.slug==='balcon')
    assert.equal(balconies.length,1,id)
    const [[s,n]]=balconies
    assert.equal(s.tour,id)
    if(id.endsWith('2')) assert.equal(n,13,id)
    assert.ok(s.links.length)
    for(const l of s.links) assert.equal(scenes.get(l.to).tour,id)
  }
})
test('El punto 13 conecta con su sala en ambas vistas y cuenta con todas las texturas',()=>{
  for(const id of ['302','502','602','702']){
    const balcony=scenes.get('p'+id+'-13'),room=scenes.get('p'+id+'-12')
    for(const alt of [false,true]){
      const media=alt?balcony.alternate:balcony.media
      assert.equal(media.side,2600)
      assert.equal(media.source,(alt?'SIN.':'CON.')+id+'.13.png')
      for(const [a,b] of [[room,balcony],[balcony,room]])
        assert.equal((alt?a.alternate:a).links.filter(l=>l.to===b.id).length,1)
      for(const face of 'frblud')for(const file of [face+'.jpg','tiles/1/'+face+'0_0.jpg']){
        const path=media.faces.replace('{face}.jpg',file)
        assert.ok(existsSync(new URL('../public/showrooms/venecia/'+path,import.meta.url)),path)
      }
    }
  }
})
