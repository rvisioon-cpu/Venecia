// Umbral temporal en coordenadas de la escena. No altera el visor ni sus ojos.
import * as T from '../vendor/three.js'
import { surface, horizontal, vertical, type, box, grain } from './metal.js'
import { dispose } from './media.js'

const textures = new WeakMap()
function finishes(t) {
  if (textures.has(t)) return textures.get(t)
  const wood = surface(768, 1536),
    metal = surface(256, 64),
    glass = surface(512, 1024)
  wood.fillStyle = horizontal(
    wood,
    768,
    '#28180e',
    t.wood,
    '#55321d',
    t.wood,
    '#3d251c',
  )
  wood.fillRect(0, 0, 768, 1536)
  wood.save()
  wood.translate(768, 0)
  wood.rotate(Math.PI / 2)
  grain(wood, 1536, 768, 0.18)
  wood.restore()
  for (let x = 0; x < 768; x += 96) {
    box(wood, x, 0, 2, 1536, 0, '#160a043b')
    box(wood, x + 2, 0, 1, 1536, 0, '#ffe3b837')
  }
  wood.fillStyle = vertical(
    wood,
    1536,
    '#180b03a0',
    '#ffdaa022',
    '#160b0010',
    '#180e0975',
  )
  wood.fillRect(0, 0, 768, 1536)
  metal.fillStyle = horizontal(
    metal,
    256,
    '#36281f',
    t.metal,
    '#fff4d5',
    t.metal,
    '#49372b',
    '#eed6ad',
    '#4c4238',
  )
  metal.fillRect(0, 0, 256, 64)
  glass.fillStyle = horizontal(
    glass,
    512,
    '#416466',
    '#abc4c6',
    '#446465',
    '#799398',
  )
  glass.fillRect(0, 0, 512, 1024)
  glass.save()
  glass.rotate(0.42)
  for (const [x, w] of [
    [264, 15],
    [292, 90],
    [710, 24],
  ])
    box(glass, x, -256, w, 1470, 0, '#edffff90')
  glass.restore()
  const walls = [-1, 1].map((n) => {
    const c = surface(640, 1024)
    if (n === -1) {
      c.translate(640, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = t.panel
    c.fillRect(0, 0, 640, 1024)
    c.fillStyle = gradientWall(c)
    c.fillRect(0, 0, 640, 1024)
    for (let i = 86; i < 640; i += 119) {
      box(c, i, 0, 2, 1024, 0, '#03010177')
      box(c, i + 2, 0, 1, 1024, 0, '#ffffff39')
    }
    grain(c, 640, 1024, 0.057, 1027)
    return c.canvas
  })
  function gradientWall(c) {
    const gradient = c.createLinearGradient(0, 0, 640, 0)
    for (const [pos, color] of [
      [0, '#040403a0'],
      [0.085, '#00000033'],
      [0.1, '#fff5ce97'],
      [0.11, '#fff2c94d'],
      [0.24, t.wood + '49'],
      [0.65, '#09050962'],
      [1, '#040305c9'],
    ])
      gradient.addColorStop(pos, color)
    return gradient
  }
  const result = {
    walls,
    wood: wood.canvas,
    metal: metal.canvas,
    glass: glass.canvas,
  }
  textures.set(t, result)
  return result
}
export function doorTransition(ctx, edge, bearing) {
  const { center, theme: t } = ctx,
    d = edge?.door
  if (!d || d.material === 'open' || d.animate === false || ctx.reduced)
    return null
  const exit = edge.kind === 'exit',
    glass = d.material === 'glass'
  const side = (d.hinge === 'right' ? 1 : -1) * (exit ? -1 : 1)
  const inward = (d.swing !== 'out') !== exit
  const w = d.width ?? 1.02,
    h = 2.32,
    eye = 1.4
  const root = new T.Group(),
    frame = new T.Group(),
    pivot = new T.Group()
  root.name = 'Umbral 3D'
  root.rotation.y = -bearing
  frame.position.y = h / 2 - eye
  root.add(frame)
  frame.add(pivot)
  pivot.name = 'Bisagra'
  pivot.position.x = (side * w) / 2
  const art = finishes(t),
    maps = new Map(),
    parts = []
  function block(g, name, x, y, z, width, height, depth, finish, opacity = 1) {
    const solid = typeof finish === 'string'
    if (!solid && !maps.has(finish)) {
      const map = new T.CanvasTexture(finish)
      map.colorSpace = T.SRGBColorSpace
      maps.set(finish, map)
    }
    const mat = new T.MeshBasicMaterial({
      ...(solid ? { color: finish } : { map: maps.get(finish) }),
      transparent: true,
      opacity: 0,
      depthWrite: opacity === 1,
      toneMapped: false,
    })
    const geo = new T.BoxGeometry(width, height, depth)
    const light = []
    for (let j = 0; j < 24; j++) {
      const a = [0.64, 0.45, 1, 0.32, 1, 0.68][Math.floor(j / 4)]
      light.push(a, a, a)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(light, 3))
    mat.vertexColors = true
    const m = new T.Mesh(geo, mat)
    m.name = name
    m.position.set(x, y, z)
    m.renderOrder = opacity < 1 ? 15 : 10
    g.add(m)
    parts.push([mat, opacity])
  }
  const trim = art.metal
  for (const n of [-1, 1]) {
    const x = n * (w / 2 + 0.038)
    block(frame, 'Jamba', x, 0, 0, 0.076, h + 0.14, 0.18, t.panel)
    block(frame, 'Perfil', x, 0, 0.095, 0.018, h + 0.105, 0.012, trim)
    block(
      frame,
      'Revestimiento',
      n * (w / 2 + 1.57),
      0,
      -0.06,
      3,
      5,
      0.12,
      art.walls[n === -1 ? 0 : 1],
    )
    for (let i = 0; i < 5; i++)
      block(
        frame,
        'Listón',
        n * (w / 2 + 0.128 + i * 0.046),
        0,
        0.012,
        0.035,
        4,
        0.032,
        glass ? trim : art.wood,
      )
    block(
      frame,
      'Luz vertical',
      n * (w / 2 + 0.37),
      0,
      0.005,
      0.008,
      4,
      0.01,
      t.paper,
    )
  }
  block(frame, 'Dintel', 0, h / 2 + 0.8, -0.065, w + 0.15, 1.6, 0.12, t.panel)
  block(frame, 'Marco', 0, h / 2 + 0.035, 0, w + 0.15, 0.07, 0.18, t.panel)
  block(
    frame,
    'Luz del marco',
    0,
    h / 2 + 0.031,
    0.095,
    w + 0.07,
    0.011,
    0.012,
    t.paper,
  )
  block(frame, 'Umbral', 0, -h / 2, 0, w, 0.017, 0.21, trim)
  const mid = (-side * w) / 2,
    end = -side * (w - 0.1)
  block(
    pivot,
    'Hoja',
    mid,
    0,
    0,
    w - 0.012,
    h - 0.01,
    0.048,
    glass ? art.glass : art.wood,
    glass ? 0.42 : 1,
  )
  for (const n of [-1, 1]) {
    block(
      pivot,
      'Canto',
      mid + n * (w / 2 - 0.023),
      0,
      0,
      0.033,
      h,
      0.056,
      glass ? t.panel : '#392417',
    )
    if (glass)
      block(
        pivot,
        'Travesaño',
        mid,
        n * (h / 2 - 0.02),
        0,
        w,
        0.04,
        0.056,
        t.panel,
      )
  }
  block(pivot, 'Cerradura', end, -0.12, 0.032, 0.092, 0.25, 0.02, t.panel)
  block(pivot, 'Roseta', end, -0.07, 0.064, 0.052, 0.052, 0.062, trim)
  const latch = new T.Group()
  latch.name = 'Eje de manija'
  latch.position.set(end, -0.07, 0)
  pivot.add(latch)
  block(latch, 'Manija', side * 0.073, 0, 0.098, 0.19, 0.03, 0.034, trim)
  const plaque = surface(640, 232)
  box(
    plaque,
    0,
    0,
    640,
    232,
    0,
    horizontal(plaque, 640, t.metal, '#ffedcc', t.metal),
  )
  box(
    plaque,
    7,
    7,
    626,
    218,
    0,
    vertical(plaque, 232, t.panel, '#111212', t.panel),
  )
  type(plaque, t.brand, 320, 59, '500 39px ' + t.font, t.paper, 570, 1.8)
  type(plaque, d.plate, 320, 151, '600 103px system-ui', t.accent, 540)
  block(pivot, 'Placa', mid, 0.46, 0.034, 0.39, 0.141, 0.018, plaque.canvas)
  center.add(root)
  const ease = T.MathUtils.smootherstep
  function update(progress) {
    latch.rotation.z =
      -side * 0.31 * (ease(progress, 0.08, 0.205) - ease(progress, 0.28, 0.48))
    const angle = ease(progress, 0.195, 0.83) * Math.PI * 0.493
    pivot.rotation.y = -side * (inward ? 1 : -1) * angle
    const approach = ctx.xr ? 0 : ease(progress, 0.36, 1)
    frame.position.z = -2.05 + approach * (inward ? 1.64 : 0.43)
    const alpha = ease(progress, 0, 0.19) * (1 - ease(progress, 0.69, 1))
    for (const [mat, k] of parts) mat.opacity = k * alpha
  }
  update(0)
  return { root, pivot, update, remove: () => dispose(root) }
}
