import { panelArt } from '../core/metal.js'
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
  const glyph = {
    lift: 'M3 21h18M5 21V7h14v14M12 7v14M8 4l2-2 2 2m2-2 2 2 2-2',
    map: 'M3 4h18v16H3zM10 4v9H3m7 7v-3m4-7h7m-5 0v5',
    explore: 'M3 5h6v6H3zM15 5h6v6h-6zM3 15h6v5H3zM15 15h6v5h-6z',
    arrow: 'M4 15l8-8 8 8',
    exit: 'M10 4H4v16h6M8 12h13l-4-4m4 4-4 4',
    vr: 'M5 5h14l3 4v8l-2 2h-5l-3-4-3 4H4l-2-2V9zM7 12h1m8 0h1',
    stairs: 'M3 19h6v-5h5V9h6V4',
    flight: 'M12 21V3M5 10l7-7 7 7',
    eye: 'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M4 3l16 18',
    show: 'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    door: 'M4 21h16M6 21V4h12v17M14 12h1',
    compare: 'M4 4h16v16H4zM12 2v20M6 9l3-3m-3 8 4-4m-4 8 4-4',
    compass:
      'M4 19V11a8 8 0 0 1 16 0v8M7 19V11a5 5 0 0 1 10 0v8M10 19V11a2 2 0 0 1 4 0v8',
  }
  $('symbol').innerHTML = icon(glyph.compass)
  $('hide').innerHTML = icon(glyph.eye)
  $('reveal').innerHTML = icon(glyph.show)
  function clean(on) {
    document.body.classList.toggle('clean', on)
    $('reveal').hidden = !on
  }
  $('hide').onclick = () => clean(true)
  $('reveal').onclick = () => clean(false)
  $('floors').innerHTML = icon(glyph.lift) + 'Pisos'
  $('map').innerHTML = icon(glyph.map) + 'Plano'
  $('paths').innerHTML = icon(glyph.explore) + 'Explorar'
  $('vr').innerHTML = icon(glyph.vr) + 'VR'
  $('return').innerHTML = icon(glyph.exit) + 'Salir'
  $('collapse').innerHTML = icon('M5 12h14')
  document.body.classList.toggle(
    'folded',
    sessionStorage.getItem('rv360:' + p.id + ':folded') === '1',
  )
  $('collapse').onclick = () => {
    document.body.classList.add('folded')
    sessionStorage.setItem('rv360:' + p.id + ':folded', '1')
    $('collapse').hidden = true
  }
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
    sheet.removeAttribute('aria-label')
    sheet.classList.remove('lift-panel', 'map-panel', 'paths-panel')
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
    popup('Recorridos de Venecia')
    const steps=button('Destinos desde aquí',()=>$('paths').click())
    steps.disabled=e.busy
    const grid=el('div',content)
    grid.className='grid tours'
    for(const t of p.tours){
      const a=el('a',grid,t.name)
      a.href='/recorridos/'+t.id+(location.search.includes('qa=1')?'?qa=1':'')
      if(t.id===e.scene.tour)a.setAttribute('aria-current','true')
    }
  }
  function anticipate(node, id, kind) {
    const on = () => e.predict(id, kind),
      off = () => e.predict(null)
    for (const k of ['pointerenter', 'focus', 'pointerdown'])
      node.addEventListener(k, on)
    for (const k of ['pointerleave', 'blur', 'pointercancel'])
      node.addEventListener(k, off)
    return node
  }
  function floors(shortcut = true) {
    popup('Elegir piso')
    sheet.classList.add('lift-panel')
    const art = panelArt(p, e.theme, e.scene)
    const { canvas, W, H, cells } = art
    const branded = e.theme.cabin?.panel === 'brand'
    sheet.style.setProperty('--lift-close', branded ? e.theme.paper : '#32291f')
    const logo = e.theme.liftLogo
    if (logo && !logo.complete)
      logo.addEventListener(
        'load',
        () => {
          if (canvas.isConnected) art.paint()
        },
        { once: true },
      )
    canvas.setAttribute('aria-hidden', 'true')
    content.append(canvas)
    sheet.style.setProperty('--proportion', W / H)
    const active = p.floors.find((f) =>
      [f.hall, f.landing].includes(e.scene.id),
    )
    sheet.setAttribute(
      'aria-label',
      e.theme.brand +
        ' · ' +
        (active ? 'Piso actual ' + active.code : 'Acceso directo') +
        ' · Elegir piso',
    )
    let highlighted
    function focus(f) {
      if (content.inert || highlighted === f) return
      highlighted = f
      e.predictFloor(f?.hall)
      art.paint(null, null, f)
    }
    for (const { x, y, f, caption } of cells) {
      const push = el('button', content)
      push.setAttribute(
        'aria-label',
        f.name + (caption !== f.name ? ' · ' + caption : ''),
      )
      push.title = push.getAttribute('aria-label')
      push.dataset.floor = f.hall
      push.style.left = (x / W) * 100 + '%'
      push.style.top = (y / H) * 100 + '%'
      if (f === active) {
        push.setAttribute('aria-current', 'true')
        push.disabled = true
      }
      if (f !== active) {
        push.onpointerenter = push.onfocus = () => focus(f)
        push.onpointerleave =
          push.onblur =
          push.onpointercancel =
            () => focus(null)
      }
      push.onclick = () => {
        if (content.inert || f === active) return
        art.paint(f)
        content.inert = true
        push.classList.add('chosen')
        const begin = () => {
          content.inert = false
          if (!sheet.open || !push.isConnected) return
          sheet.close()
          e.selectFloor(f.hall, shortcut)
        }
        if (e.reduced) begin()
        else setTimeout(begin, 145)
      }
    }
  }
  e.openFloors = floors
  sheet.addEventListener('close', () => {
    e.predict(null)
    content.inert = false
  })
  events.addEventListener('boarding', () => {
    document.body.classList.add('in-cabin')
  })
  events.addEventListener('floors', () => {
    if (!e.xr) floors(false)
  })
  $('floors').onclick = () => floors(true)
  $('paths').onclick = () => {
    popup('Desde ' + e.scene.name)
    sheet.classList.add('paths-panel')
    for (const a of e.actions()) {
      const b = button('', a.run)
      if (a.kind !== 'lift') anticipate(b, a.to)
      b.innerHTML = icon(
        a.kind === 'lift' ? glyph.lift : a.door ? glyph.door : glyph.arrow,
      )
      el('span', b, a.name)
      el('span', b, '→')
    }
    if (m.pins.has(e.scene.id))
      button('Ver todos los ambientes en el plano', () => e.openPlan())
    if (e.scene.tour === p.base && m.isLift && !m.floors.has(e.scene.id))
      button('Elegir piso', () => floors())
  }
  function plan(parent, mapped, mini) {
    const node = el('div', parent)
    node.className = 'plan'
    node.style.aspectRatio = mapped.width + '/' + mapped.height
    node.style.setProperty('--ratio', mapped.width / mapped.height)
    const image = new Image()
    node.dataset.plan = 'loading'
    node.setAttribute('aria-busy', 'true')
    node.inert = true
    image.onload = () => {
      node.style.backgroundImage = 'url("' + mapped.src + '")'
      node.dataset.plan = 'ready'
      node.removeAttribute('aria-busy')
      node.inert = false
    }
    image.onerror = () => {
      node.dataset.plan = 'error'
      node.removeAttribute('aria-busy')
    }
    image.src = mapped.src
    mapped.pins.forEach(([id, x, y], i) => {
      const current = id === e.scene.id
      const b = mini
        ? el('span', node, current ? '▲' : '')
        : button(String(i + 1), () => e.go(id, 'map'), current, node)
      if (!mini && !current) anticipate(b, id)
      if (mini) b.className = 'pin' + (current ? ' here' : '')
      b.style.left = x + '%'
      b.style.top = y + '%'
      b.title = m.scenes.get(id).name
      b.setAttribute('aria-label', b.title)
    })
  }
  e.openPlan = (map = m.pins.get(e.scene.id)) => {
    if (!map) return
    popup('Plano de referencia')
    sheet.classList.add('map-panel')
    const tabs = el('div', content)
    tabs.className = 'tabs'
    if (e.plans().length > 1)
      for (const level of e.plans())
        button(level.name, () => e.openPlan(level), map === level, tabs)
    plan(content, map, false)
    const grid = el('div', content)
    grid.className = 'grid'
    map.pins.forEach(([id], i) =>
      anticipate(
        button(
          i + 1 + ' · ' + m.scenes.get(id).name,
          () => e.go(id, 'map'),
          id === e.scene.id,
          grid,
        ),
        id,
      ),
    )
  }
  $('mini').onclick = $('map').onclick = () => {
    document.body.classList.remove('folded')
    sessionStorage.removeItem('rv360:' + p.id + ':folded')
    $('collapse').hidden = false
    e.openPlan()
  }
  $('compare').onclick = e.swap
  for (const ev of ['pointerenter', 'focus', 'pointerdown'])
    $('compare').addEventListener(ev, () => e.predict(e.scene?.id, 'swap'))
  for (const ev of ['pointerleave', 'blur', 'pointercancel'])
    $('compare').addEventListener(ev, () => e.predict(null))
  let markers = [],
    pin
  function sync() {
    const s = e.scene,
      t = m.tours.get(s.tour),
      map = m.pins.get(s.id)
    const entry = m.entries.get(s.id)
    const stop = m.floors.get(s.id)
    const target =
      entry?.hall ?? (stop?.landing !== s.id ? stop?.landing : null)
    $('return').hidden = !target
    $('return').innerHTML = entry
      ? icon(glyph.exit) + 'Salir'
      : icon(glyph.door) + 'Pasillo'
    $('return').onclick = () => target && e.go(target)
    $('title').textContent = entry ? 'Ingreso' : s.name
    $('collapse').hidden = !map || document.body.classList.contains('folded')
    $('mini').title = map?.name || ''
    $('section').textContent = t.name + (p.preview ? '  ·  Simulación 3D' : '')
    $('compare').hidden = !s.alternate
    $('compare').setAttribute(
      'aria-label',
      e.empty ? 'Ver amoblado' : 'Ver entregable',
    )
    $('compare').setAttribute('aria-pressed', String(e.empty))
    $('compare').innerHTML =
      icon(glyph.compare) + '<span>Amoblado</span><span>Entregable</span>'
    $('floors').hidden = !m.isLift || s.tour !== p.base
    $('map').hidden = $('mini').hidden = !map
    $('mini').replaceChildren()
    if (map) {
      el('span', $('mini'), e.plans().length > 1 ? map.name : t.name)
      plan($('mini'), map, true)
    }
    pin = $('mini').querySelector('.here')
    const url = new URL(location.href)
    url.pathname='/recorridos/'+t.id
    url.searchParams.delete('tourId')
    if (/^\/recorridos\/[\w-]+\/?$/.test(url.pathname)) {
      url.pathname = '/recorridos/' + t.id
      url.searchParams.delete('tour')
    } else url.searchParams.set('tour', t.id)
    if (url.searchParams.has('tourId')) url.searchParams.set('tourId', t.ficha)
    if (e.empty) url.searchParams.set('version', 'entregable')
    else url.searchParams.delete('version')
    url.hash = s.slug || s.id
    if (s.shared) $('section').textContent += ' · Vista compartida'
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
      if (a.kind !== 'lift') anticipate(b, a.to)
      b.dataset.to = a.to
      b.className = a.kind
      b.title = a.name
      b.setAttribute('aria-label', a.name)
      if (a.door) b.dataset.material = a.door.material
      if (a.kind === 'plate') b.dataset.brand = e.theme.brand
      if (a.kind !== 'plate') {
        b.innerHTML = icon(
          {
            lift: glyph.lift,
            exit: glyph.exit,
            puerta: glyph.door,
            escalera: glyph.stairs,
            flight: glyph.flight,
          }[a.kind] || glyph.arrow,
        )
        const text = el(
          'span',
          b,
          a.kind === 'lift' ? 'Ascensor' : a.kind === 'exit' ? 'Salir' : a.name,
        )
        text.className = 'dest'
        b.removeAttribute('title')
      }
      if (a.kind === 'plate')
        b.style.width = Math.max(78, a.door.span * 480) + 'px'
      return { b, dir: vector(a.at) }
    })
  }
  events.addEventListener('busy', () => {
    stage.dataset.ready = 'false'
    $('retry').hidden = true
    document.body.classList.toggle('changing', !!e.scene)
    $('compare').setAttribute('aria-busy', String(e.actionMode === 'swap'))
    spots.hidden = true
    document.querySelector('nav').inert = true
  })
  for (const name of ['ready', 'error'])
    events.addEventListener(name, () => {
      document.body.classList.remove('in-cabin', 'changing', 'starting')
      $('boot').hidden = true
      $('retry').hidden = name !== 'error'
      $('retry').onclick = () => e.retry?.()
      $('compare').removeAttribute('aria-busy')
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
        b.style.left = ((1+v.x)*innerWidth/2)+'px'
        b.style.top = ((1-v.y)*innerHeight/2)+'px'
      }
    }
  }
  const aim = (x, y) => {
    e.look = norm(e.look + x)
    e.pitch = T.MathUtils.clamp(e.pitch + y, -84, 84)
  }
  // Interpolar la entrada por tiempo, con el mismo recorrido angular en 60 y 120 Hz.
  let dx = 0,
    dy = 0,
    lastInput
  const flush = () => {
    dx = dy = 0
    lastInput = undefined
  }
  events.addEventListener('busy', flush)
  e.easeInput = (time) => {
    if (e.busy || e.xr) {
      flush()
      return
    }
    const dt = Math.min(50, Math.max(0, time - (lastInput ?? time - 16)))
    lastInput = time
    if (!dx && !dy) return
    const mix =
      e.reduced || Math.abs(dx) + Math.abs(dy) < 0.035
        ? 1
        : 1 - Math.exp(-dt / 32)
    aim(dx * mix, dy * mix)
    dx *= 1 - mix
    dy *= 1 - mix
  }
  let drag
  stage.onpointerdown = (ev) => {
    if (e.busy || ev.target.closest('button')) return
    stage.setPointerCapture(ev.pointerId)
    drag = ev
  }
  stage.onpointermove = (ev) => {
    if (e.travel) {
      const hit = boardHit(ev)
      e.travel.board.userData.hoverPoint(hit)
      return
    }
    if (!drag) return
    const scale = camera.fov / innerHeight
    dx += (drag.clientX - ev.clientX) * scale
    dy += (ev.clientY - drag.clientY) * scale
    // El dedo manda directamente. No dejar que el objetivo se aleje al soltar.
    if (ev.pointerType === 'touch' || e.reduced) {
      aim(dx, dy)
      flush()
    }
    drag = ev
  }
  stage.onpointerup =
    stage.onpointercancel =
    stage.onlostpointercapture =
      () => {
        if (drag && !e.busy) aim(dx, dy)
        flush()
        drag = null
      }
  stage.onwheel = (ev) => {
    if (e.travel || e.doorway) return
    e.zoom = T.MathUtils.clamp(e.zoom + ev.deltaY * 0.001, 0.5, 1.55)
    e.resize()
  }
  window.addEventListener('keydown', (ev) => {
    if (sheet.open || e.xr || e.travel || e.doorway) return
    if (ev.key === 'Escape') clean(false)
    const k = {
      ArrowLeft: [-6, 0],
      ArrowRight: [6, 0],
      ArrowDown: [0, -5],
      ArrowUp: [0, 5],
    }[ev.key]
    if (k) aim(...k)
  })
  stage.onpointerleave = () => e.travel?.board.userData.hoverPoint(null)
  function boardHit(ev) {
    if (!e.travel || e.travel.board.material.opacity < 0.95) return
    const ray = new T.Raycaster()
    ray.setFromCamera(
      {
        x: (2 * ev.clientX) / innerWidth - 1,
        y: 1 - (2 * ev.clientY) / innerHeight,
      },
      camera,
    )
    return ray.intersectObject(e.travel.board)[0]
  }
  stage.onclick = (ev) => {
    const hit = boardHit(ev)
    if (hit) hit.object.userData.action(hit)
  }
  window.addEventListener('resize', e.resize)
  window.addEventListener('hashchange', () => {
    if(e.busy||!e.scene)return
    const target=m.resolve(new URL(location.href))
    if(target.plan)e.openPlan(target.plan)
    else if(target.scene.tour===e.scene.tour)e.go(target.scene.id,'map')
  })
}
