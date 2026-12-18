import * as T from '../vendor/three.js'
import { norm } from './model.js'
import { panoramaTransition } from './fade.js'
import { loader, dispose } from './media.js'
import { doorTransition } from './door.js'
import { cabin } from './cabin.js'
import { sound } from './audio.js'
import { planImage } from './plans.js'
const rad = T.MathUtils.degToRad,
  deg = T.MathUtils.radToDeg
export const vector = ([yaw, pitch], r = 1) =>
  new T.Vector3().setFromSphericalCoords(r, rad(90 - pitch), rad(180 - yaw))
export function engine(model, theme, canvas, audioButton, notice) {
  const world = new T.Scene(),
    center = new T.Group(),
    room = new T.Group()
  world.add(center)
  center.add(room)
  const camera = new T.PerspectiveCamera(74, 1, 0.03, 100)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  })
  renderer.xr.enabled = true
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const softness = { value: 0 },
    fade = panoramaTransition(center, dispose, reduced, softness)
  const callbacks = [],
    head = new T.Quaternion()
  const media = loader(
    model,
    renderer,
    softness,
    () => new Promise((ok) => callbacks.push(ok)),
  )
  const events = new EventTarget(),
    emit = (type) => events.dispatchEvent(new Event(type))
  const log = []
  const e = {
    model,
    theme,
    renderer,
    camera,
    world,
    center,
    room,
    reduced,
    media,
    head,
    events,
    log,
    notice,
    softness,
    busy: false,
    empty: false,
    scene: null,
    cube: null,
    travel: null,
    doorway: null,
    xr: false,
    look: 0,
    pitch: 0,
    zoom: 1,
    go,
    swap: () => go(e.scene.id, 'swap'),
    actions,
    selectFloor,
    predict,
    predictFloor,
    resize,
    frame,
    heading,
    plans: () => model.p.plans.filter((m) => m.tour === e.scene.tour),
  }
  for (const m of model.p.plans) m.src = planImage(model.p, m)
  e.sound = sound(model.p, audioButton, () => emit('sound'))
  function heading() {
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(head)
    return norm(deg(room.rotation.y + Math.atan2(forward.x, -forward.z)))
  }
  function resize() {
    if (e.xr) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    const v = e.scene?.verticalFov
    const fov = e.fitDoors
      ? 128
      : v
        ? deg(2 * Math.atan(Math.tan(rad(v / 2)) * camera.aspect))
        : 90
    camera.fov = T.MathUtils.clamp(
      deg(
        2 *
          Math.atan(
            Math.tan(rad(T.MathUtils.clamp(fov, 77, 133) / 2)) / camera.aspect,
          ),
      ) * e.zoom,
      32,
      110,
    )
    e.baseFov = camera.fov
    camera.updateProjectionMatrix()
  }
  function actions() {
    const result = [],
      seen = new Set()
    for (const l of model.edges(e.scene.id, e.empty).values()) {
      if (l.kind === 'lift' && seen.has('lift')) continue
      seen.add(l.kind)
      const name =
        l.kind === 'lift'
          ? 'Elegir piso'
          : l.kind === 'exit'
            ? 'Salir al rellano'
            : l.kind === 'plate'
              ? 'Entrar a ' + l.door.name
              : model.scenes.get(l.to).name
      result.push({
        ...l,
        at: l.marker ?? l.at,
        name,
        run: () => (l.kind === 'lift' ? emit('floors') : go(l.to)),
      })
    }
    return result
  }
  async function selectFloor(to, shortcut = true) {
    if (e.scene.tour !== model.p.base || !model.floors.has(to) || !model.isLift)
      return
    const stop = model.floors.get(to)
    const origin =
      model.landings.get(e.scene.id) || model.floors.get(e.scene.id)
    if (!origin) return go(stop.landing ?? to, 'direct')
    if (origin === stop || e.busy) return
    if (e.scene.id !== origin.hall && !(await go(origin.hall))) return false
    return go(to, shortcut ? 'shortcut' : 'lift')
  }
  let pointed = null,
    lastLook = -Infinity
  function predict(id, kind = 'scene') {
    if (e.busy || !e.scene) return
    pointed = id || null
    media.predict(id, kind)
  }
  function predictFloor(id) {
    if (!e.scene || !id) return predict(null)
    const stop = model.floors.get(id)
    const origin =
      model.landings.get(e.scene.id) || model.floors.get(e.scene.id)
    if (!stop || origin === stop) return predict(null)
    predict(origin ? stop.hall : (stop.landing ?? stop.hall), 'floor')
  }
  const gaze = new T.Vector3()
  function lookAhead(time) {
    if (e.busy || !e.scene || pointed || time - lastLook < 120) return
    lastLook = time
    gaze.set(0, 0, -1).applyQuaternion(head)
    let best = 0.972,
      pick
    for (const link of model.edges(e.scene.id, e.empty).values()) {
      if (link.kind === 'lift') continue
      const score = gaze.dot(
        vector(link.marker ?? link.at).applyQuaternion(room.quaternion),
      )
      if (score > best) {
        best = score
        pick = link.to
      }
    }
    media.predict(pick, 'look')
  }
  function frame(time, xrFrame) {
    if (e.xr) {
      if (!xrFrame || !e.xrFrame?.(time, xrFrame)) return
    } else {
      e.easeInput?.(time)
      camera.rotation.set(rad(e.pitch), -rad(e.look), 0, 'YXZ')
      head.copy(camera.quaternion)
      camera.position.set(0, 0, 0)
      center.position.set(0, 0, 0)
    }
    for (const resolve of callbacks.splice(0)) resolve()
    fade.update(time, head)
    if (e.travel) {
      const t = e.travel.tick(performance.now(), !!e.travel.mount)
      if (t.closed && e.travel.mount && !e.travel.mounted) {
        e.travel.mount()
        e.travel.mounted = true
      }
      if (t.done) {
        const travel = e.travel
        travel.remove()
        e.travel = null
        travel.finish()
        if (t.queued) selectFloor(t.queued)
      }
    }
    lookAhead(time)
    if (!e.xr) e.webFrame?.()
    renderer.render(world, camera)
  }
  async function go(id, mode = 'walk', startEmpty = false) {
    const old = e.scene,
      s = model.scenes.get(id),
      from = old?.id,
      swap = mode === 'swap'
    if (
      e.busy ||
      !s ||
      (swap && (!s.alternate || id !== from)) ||
      (!swap && id === from)
    )
      return
    const edge = old && model.edges(from, e.empty).get(id)
    if (old && !swap && !edge && mode !== 'map' && mode !== 'direct') return
    if (mode === 'map' && old.tour !== s.tour) return
    const lift = edge?.kind === 'lift',
      direct = mode === 'direct'
    if (
      direct &&
      (!model.isLift ||
        !model.landings.has(id) ||
        old.tour !== model.p.base ||
        model.floors.has(from) ||
        model.landings.has(from))
    )
      return
    const empty =
      !!(s.alternate || s.shared) &&
      (old ? (swap ? !e.empty : e.empty) : startEmpty)
    pointed = null
    e.busy = true
    notice('')
    e.actionMode = swap ? 'swap' : lift ? 'lift' : edge?.door ? 'door' : mode
    emit('busy')
    const begun = performance.now(),
      before = e.cube
    const bearing =
      mode === 'shortcut'
        ? rad(heading()) - room.rotation.y
        : edge
          ? rad(edge.at[0]) - room.rotation.y
          : 0
    const direction =
      edge && !lift && !swap
        ? new T.Vector3(Math.sin(bearing), 0, -Math.cos(bearing))
        : null
    if (lift) {
      e.travel = cabin(e, from, id, e.xr ? bearing : rad(e.look))
      emit('boarding')
    }

    const timeout = setTimeout(() => {
      if (!e.xr && !lift) notice('Preparando vista…')
    }, 550)
    let next
    try {
      next = await media.load(s, empty && !s.shared)
    } catch (error) {
      clearTimeout(timeout)
      if (e.travel) resize()
      e.travel?.remove()
      e.travel = null
      e.busy = false
      e.retry = () => go(id, mode, startEmpty)
      media.stop()
      notice(error.message)
      emit('error')
      return false
    }
    clearTimeout(timeout)
    notice('')
    const ready = performance.now()
    function mount() {
      if (lift) dispose(before)
      room.add(next)
      e.cube = next
      if (!old) {
        room.rotation.y = rad(s.view[0])
        e.pitch = s.view[1]
      } else if (mode === 'map' && s.mapView && !e.xr) {
        room.rotation.y += rad(norm(s.mapView[0] - heading()))
        e.pitch = s.mapView[1]
        e.zoom = 1
      } else if (direct) {
        room.rotation.y += rad(norm(model.landing(id) - heading()))
        e.pitch = 0
      } else if (mode === 'shortcut') {
        room.rotation.y = rad(model.floors.get(id).lift[0]) - bearing
        e.pitch = 0
      } else if (e.doorway && !e.xr) {
        // Mantener el paso centrado aun si se eligió una placa lateral o Salir por menú.
        room.rotation.y = rad(
          model.edges(id, empty).get(from).at[0] + 180 - e.look,
        )
        e.pitch = T.MathUtils.clamp(e.pitch, -12, 8)
      } else if (!swap) {
        room.rotation.y += rad(model.shift(from, id, e.empty))
        if (old.axis != null && s.axis != null && old.aerial !== s.aerial)
          e.pitch = s.view[1]
      }
      e.scene = s
      e.empty = empty
      if (!swap) {
        e.fitDoors =
          direct && model.p.doors.filter((d) => d.hall === id).length > 1
        if (direct) e.zoom = 1
        resize()
      }
      emit('mount')
    }
    return new Promise((resolve) => {
      const finish = () => {
        e.doorway = null
        e.busy = false
        log.push({
          id,
          from,
          mode: edge?.kind || mode,
          empty,
          load: ready - begun,
          animation: performance.now() - ready,
          total: performance.now() - begun,
        })
        if (log.length > 500) log.shift()
        emit('ready')
        media.hint(s, empty, from)
        resolve(true)
      }
      if (lift) {
        Object.assign(e.travel, { mount, finish })
        return
      }
      if (edge?.door && edge.door.material !== 'open') {
        e.doorway = doorTransition(e, edge, e.xr ? bearing : rad(e.look))
        e.sound.fx('door')
      }
      const startFov = camera.fov,
        startAspect = camera.aspect,
        startPitch = e.pitch
      const view =
        before && !swap && !e.xr && !reduced
          ? (k) => {
              if (e.xr || camera.aspect !== startAspect) return
              camera.fov = T.MathUtils.lerp(startFov, e.baseFov, k)
              camera.rotation.x = rad(T.MathUtils.lerp(startPitch, e.pitch, k))
              camera.updateProjectionMatrix()
            }
          : null
      fade.begin(
        before,
        room,
        finish,
        direction,
        swap ? next : null,
        direct,
        Boolean(edge?.door),
        { view, door: e.doorway, xr: e.xr, distance: edge?.distance },
      )
      mount()
    })
  }
  resize()
  renderer.setAnimationLoop(frame)
  return e
}
