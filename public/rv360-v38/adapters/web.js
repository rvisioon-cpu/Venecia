import * as T from '../vendor/three.js'
import { norm } from '../core/model.js'
import { vector } from '../core/engine.js'
export function web(e, list, $) {
  const { model: m, camera, room, events } = e,
    p = m.p
  const stage = $('stage'),
    spots = $('spots'),
    sheet = $('sheet'),
    content = $('content')
  const icon = (d) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'
  $('audio').innerHTML =
    icon('M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12') +
    icon('M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6') +
    icon('M5 9a8 8 0 1 1 1 9M5 3v6h6')
  $('screen').innerHTML = icon('M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6')
  $('screen').hidden = !document.fullscreenEnabled
  $('screen').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  const el = (tag, parent, text) => {
    const node = document.createElement(tag)
    parent.append(node)
    if (text) node.textContent = text
    return node
  }
  function button(label, action, current = false, parent = content) {
    const b = el('button', parent, label)
    if (current) b.setAttribute('aria-current', 'true')
    b.onclick = () => {
      sheet.close()
      action()
    }
    return b
  }
  function popup(title) {
    sheet.querySelector('h2').textContent = title
    content.replaceChildren()
    if (!sheet.open) sheet.showModal()
  }
  $('close').onclick = () => sheet.close()
  sheet.onclick = (ev) => {
    const box = sheet.getBoundingClientRect()
    if (
      ev.target === sheet &&
      (ev.clientX < box.left ||
        ev.clientX > box.right ||
        ev.clientY < box.top ||
        ev.clientY > box.bottom)
    )
      sheet.close()
  }
  $('paths').disabled = true
  $('brand').onclick = () => {
    popup('Recorridos')
    function link(label, params, active) {
      const a = el('a', content, label)
      a.href = '/panorama/?' + new URLSearchParams(params)
      if (active) a.setAttribute('aria-current', 'true')
    }
    const url = new URL(location.href)
    el('h3', content, 'Showroom')
    for (const id of list.projects)
      link(id === p.id ? e.theme.brand : id, { proyecto: id }, id === p.id)
    el('h3', content, 'Tema')
    for (const id of list.themes) {
      const a = el('a', content, id)
      url.searchParams.set('tema', id)
      a.href = url.href
    }
    el('h3', content, 'Visitar')
    for (const tour of p.tours)
      link(
        tour.name,
        {
          proyecto: p.id,
          tour: tour.id,
          tema: new URL(location.href).searchParams.get('tema') || p.theme,
        },
        tour.id === e.scene?.tour,
      )
  }
  function floors(shortcut = true) {
    popup('Elegir piso')
    const grid = el('div', content)
    grid.className = 'grid'
    for (const f of p.floors) {
      const b = button(
        '',
        () => e.selectFloor(f.hall, shortcut),
        f.hall === e.scene.id,
        grid,
      )
      el('b', b, f.code)
      el(
        'span',
        b,
        f.name +
          ' ' +
          p.doors
            .filter((d) => d.hall === f.hall)
            .map((d) => d.plate)
            .join(' · '),
      )
    }
  }
  events.addEventListener('floors', () => {
    if (!e.xr) floors(false)
  })
  $('floors').onclick = () => floors(true)
  $('paths').onclick = () => {
    popup('Desde ' + e.scene.name)
    for (const a of e.actions()) button(a.name, a.run)
  }
  function plan(parent, mapped, mini) {
    const node = el('div', parent)
    node.className = 'plan'
    node.style.aspectRatio = mapped.width + '/' + mapped.height
    node.style.setProperty('--ratio', mapped.width / mapped.height)
    node.style.backgroundImage = 'url("' + mapped.src + '")'
    mapped.pins.forEach(([id, x, y], i) => {
      const current = id === e.scene.id
      const b = mini
        ? el('span', node, current ? '▲' : '')
        : button(String(i + 1), () => e.go(id, 'map'), current, node)
      if (mini) b.className = 'pin' + (current ? ' here' : '')
      b.style.left = x + '%'
      b.style.top = y + '%'
      b.title = m.scenes.get(id).name
      b.setAttribute('aria-label', b.title)
    })
  }
  e.openPlan = (map = m.pins.get(e.scene.id)) => {
    if (!map) return
    popup(p.preview ? 'Esquema de prueba' : 'Estás aquí')
    if (e.plans().length > 1)
      for (const level of e.plans())
        button(level.name, () => e.openPlan(level), map === level)
    plan(content, map, false)
    const grid = el('div', content)
    grid.className = 'grid'
    map.pins.forEach(([id], i) =>
      button(
        i + 1 + ' · ' + m.scenes.get(id).name,
        () => e.go(id, 'map'),
        id === e.scene.id,
        grid,
      ),
    )
  }
  $('mini').onclick = $('map').onclick = () => e.openPlan()
  $('compare').onclick = e.swap
  let markers = [],
    pin
  function sync() {
    const s = e.scene,
      t = m.tours.get(s.tour),
      map = m.pins.get(s.id)
    $('title').textContent = s.name
    $('section').textContent = t.name + (p.preview ? '  ·  Simulación 3D' : '')
    $('compare').hidden = !s.alternate
    $('compare').textContent = e.empty ? 'Ver amoblado' : 'Ver entregable'
    $('floors').hidden = !m.isLift || s.tour !== p.base
    $('map').hidden = $('mini').hidden = !map
    $('mini').replaceChildren()
    if (map) plan($('mini'), map, true)
    pin = $('mini').querySelector('.here')
    const url = new URL(location.href)
    url.searchParams.set('tour', t.id)
    if (url.searchParams.has('tourId')) url.searchParams.set('tourId', t.ficha)
    if (e.empty) url.searchParams.set('version', 'entregable')
    else url.searchParams.delete('version')
    url.hash = s.id
    history.replaceState(null, '', url)
    spots.replaceChildren()
    markers = e.actions().map((a) => {
      const label =
        {
          plate: a.door?.plate,
          lift: '↕  Pisos',
          exit: '↩  Salir',
          flight: '↑',
          puerta: '⇧',
          escalera: '↗',
        }[a.kind] || '⌃'
      const b = button(label, a.run, false, spots)
      b.dataset.to = a.to
      b.className = a.kind
      b.title = a.name
      b.setAttribute('aria-label', a.name)
      if (a.door) b.dataset.material = a.door.material
      if (a.kind === 'plate')
        b.style.width = Math.max(78, a.door.span * 480) + 'px'
      return { b, dir: vector(a.at) }
    })
  }
  events.addEventListener('busy', () => {
    stage.dataset.ready = 'false'
    spots.hidden = true
    document.querySelector('nav').inert = true
  })
  for (const name of ['ready', 'error'])
    events.addEventListener(name, () => {
      if (e.scene) {
        sync()
        $('paths').disabled = false
      }
      stage.dataset.ready = String(!!e.scene)
      spots.hidden = false
      document.querySelector('nav').inert = false
    })
  e.webFrame = () => {
    camera.updateMatrixWorld()
    if (pin)
      pin.style.transform =
        'translate(-50%,-50%) rotate(' + e.heading() + 'deg)'
    for (const { b, dir } of markers) {
      const v = dir.clone().applyQuaternion(room.quaternion).project(camera)
      b.hidden =
        e.busy || v.z > 1 || v.z < 0 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1
      if (!b.hidden) {
        b.style.left = (v.x + 1) * 50 + '%'
        b.style.top = 'clamp(29px, ' + (1 - v.y) * 50 + '%, calc(100% - 32px))'
      }
    }
  }
  const aim = (x, y) => {
    e.look = norm(e.look + x)
    e.pitch = T.MathUtils.clamp(e.pitch + y, -84, 84)
  }
  let drag
  stage.onpointerdown = (ev) => {
    if (ev.target.closest('button')) return
    stage.setPointerCapture(ev.pointerId)
    drag = ev
  }
  stage.onpointermove = (ev) => {
    if (!drag) return
    const scale = camera.fov / innerHeight
    aim(
      (drag.clientX - ev.clientX) * scale,
      (ev.clientY - drag.clientY) * scale,
    )
    drag = ev
  }
  stage.onpointerup =
    stage.onpointercancel =
    stage.onlostpointercapture =
      () => (drag = null)
  stage.onwheel = (ev) => {
    e.zoom = T.MathUtils.clamp(e.zoom + ev.deltaY * 0.001, 0.5, 1.55)
    e.resize()
  }
  window.addEventListener('keydown', (ev) => {
    if (sheet.open || e.xr) return
    const k = {
      ArrowLeft: [-6, 0],
      ArrowRight: [6, 0],
      ArrowDown: [0, -5],
      ArrowUp: [0, 5],
    }[ev.key]
    if (k) aim(...k)
  })
  stage.onclick = (ev) => {
    if (!e.travel) return
    const ray = new T.Raycaster()
    ray.setFromCamera(
      {
        x: (2 * ev.clientX) / innerWidth - 1,
        y: 1 - (2 * ev.clientY) / innerHeight,
      },
      camera,
    )
    const hit = ray.intersectObject(e.travel.board)[0]
    if (hit) hit.object.userData.action(hit)
  }
  window.addEventListener('resize', e.resize)
  window.addEventListener('hashchange', () => {
    if (!e.busy && m.scenes.get(location.hash.slice(1))?.tour === e.scene.tour)
      e.go(location.hash.slice(1), 'map')
  })
}
