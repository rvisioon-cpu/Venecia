import * as T from '../vendor/three.js'
import { canvasMesh } from './canvas.js'
import { dispose } from './media.js'
export function cabin(ctx, from, to, bearing) {
  const { model, theme, center, sound, reduced } = ctx
  const g = new T.Group(),
    floors = model.p.floors
  const a = floors.indexOf(model.floors.get(from)),
    b = floors.indexOf(model.floors.get(to))
  g.rotation.y = -bearing
  center.add(g)
  const wall = (x, y, z, w, h, turn = 0, tilt = 0, color = theme.metal) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: T.DoubleSide,
      }),
    )
    m.rotation.set(tilt, turn, 0)
    m.position.set(x, y, z)
    m.renderOrder = 20
    g.add(m)
    return m
  }
  for (const n of [-1, 1]) {
    wall(n * 1.46, 0, 0, 3.2, 3.2, Math.PI / 2)
    wall(
      0,
      n * 1.5,
      0,
      3.2,
      3.2,
      0,
      Math.PI / 2,
      n > 0 ? theme.paper : theme.panel,
    )
    wall(n * 1.16, 0, -1.39, 0.77, 3.2).renderOrder = 23
  }
  wall(0, 0, 1.5, 3.2, 3.2)
  const leaves = [-1, 1].map((n) =>
    wall(n * 1.2, 0, -1.42, 0.807, 3.2, 0, 0, theme.panel),
  )
  function screen(w, h, x, y, z, width, name) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const mesh = canvasMesh(T, c, width, (width * h) / w)
    mesh.position.set(x, y, z)
    mesh.renderOrder = 26
    mesh.name = name
    g.add(mesh)
    return { mesh, c: c.getContext('2d') }
  }
  const indicator = screen(640, 140, 0, 0.69, -1.35, 0.76, 'Indicador de piso')
  const rows = Math.ceil(floors.length / 3),
    board = screen(432, rows * 130, 1.045, 0, -1.32, 0.49, 'Botonera en cabina')
  let queued = null,
    prev = -1,
    motor = false,
    arrived = false,
    start = performance.now(),
    opening
  function draw(panel, text, x, y, size, fg, bg, w, h) {
    const { c, mesh } = panel
    c.fillStyle = bg
    c.fillRect(x, y, w, h)
    c.fillStyle = fg
    c.font = '600 ' + size + 'px system-ui'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x + w / 2, y + h / 2, w - 12)
    mesh.material.map.needsUpdate = true
  }
  function paint() {
    floors.forEach((f, i) => {
      const active = f.hall === queued || i === b
      draw(
        board,
        f.code,
        (i % 3) * 144,
        Math.floor(i / 3) * 130,
        53,
        active ? theme.ink : theme.paper,
        active ? theme.accent : theme.panel,
        138,
        124,
      )
    })
  }
  board.mesh.userData.action = (hit) => {
    const f =
      floors[Math.floor((1 - hit.uv.y) * rows) * 3 + Math.floor(hit.uv.x * 3)]
    if (f) {
      queued = f.hall === queued || f.hall === to ? null : f.hall
      paint()
    }
  }
  paint()
  sound.fx('slide')
  const close = reduced ? 65 : 490,
    duration = reduced ? 30 : 670 + Math.abs(a - b) * 151
  function tick(now, ready) {
    const t = now - start,
      progress = Math.min(1, Math.max(0, (t - close) / duration))
    if (t >= close && !motor) {
      sound.fx('motor')
      motor = true
    }
    const i = a + Math.sign(b - a) * Math.floor(progress * Math.abs(b - a))
    if (prev !== i) {
      draw(
        indicator,
        (i === b ? '' : a < b ? '↑  ' : '↓  ') +
          floors[i].code +
          '   ' +
          floors[i].name,
        0,
        0,
        62,
        theme.accent,
        theme.panel,
        640,
        140,
      )
      prev = i
    }
    if (ready && progress === 1 && !arrived) {
      opening = now
      arrived = true
      sound.fx('arrival')
      sound.fx('slide')
    }
    const open = arrived
      ? T.MathUtils.smootherstep(now - opening, 0, reduced ? 90 : 580)
      : 0
    const covered = T.MathUtils.smootherstep(t, 0, close)
    for (const m of g.children) m.material.opacity = covered * (1 - open)
    leaves.forEach(
      (leaf, k) =>
        (leaf.position.x = (k ? 1 : -1) * (0.403 + 0.8 * (1 - covered + open))),
    )
    return { closed: covered === 1, done: open === 1, queued }
  }
  // La cabina se crea entre fotogramas. Aún está abierta y no recibe rayos.
  tick(start, false)
  return { tick, board: board.mesh, remove: () => dispose(g) }
}
