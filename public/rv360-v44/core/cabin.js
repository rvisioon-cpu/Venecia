import * as T from '../vendor/three.js'
import { canvasMesh } from './canvas.js'
import { dispose } from './media.js'
import {
  surface,
  horizontal,
  vertical,
  box,
  grain,
  panelArt,
  liftBrand,
  type,
} from './metal.js'

const cache = new WeakMap()
// Texturas compartidas entre viajes. El movimiento de las hojas es geométrico.
export function finishes(t) {
  if (cache.has(t)) return cache.get(t)
  const textures = {}
  const steel = t.cabin?.finish === 'steel'
  for (const side of [-1, 1]) {
    const c = surface(512, 1280)
    const stops = [
      '#211e1b',
      '#504841',
      '#958572',
      '#afa18a',
      '#8d8070',
      '#715f4d',
      '#63564b',
      '#847664',
      '#756856',
      '#443b32',
      '#37312d',
    ]
    if (steel)
      stops.splice(
        0,
        stops.length,
        '#303638',
        '#899497',
        '#ccd1cf',
        '#f7f9f2',
        '#94a1a1',
        '#768186',
        '#bbc6c5',
        '#777f80',
        '#3c4849',
      )
    c.fillStyle = horizontal(
      c,
      512,
      ...(side === -1 ? stops : [...stops].reverse()),
    )
    c.fillRect(0, 0, 512, 1280)
    c.fillStyle = t.metal + '4a'
    c.fillRect(0, 0, 512, 1280)
    if (steel) {
      c.save()
      c.translate(512, 0)
      c.rotate(Math.PI / 2)
      grain(c, 1280, 512, 0.13, side + 13)
      c.restore()
    } else grain(c, 512, 1280, 0.12, side + 13)
    c.fillStyle = vertical(
      c,
      1280,
      '#130c08b8',
      '#fff0c619',
      '#fff7dc0f',
      '#130d0910',
      '#221c1540',
      '#130f0bd0',
    )
    c.fillRect(0, 0, 512, 1280)
    for (const x of [0, 507]) {
      box(c, x, 0, 5, 1280, 0, '#100d0a')
      box(c, x ? 504 : 5, 0, 2, 1280, 0, '#ffefceaa')
    }
    textures[side] = c.canvas
  }
  const c = surface(512, 1280)
  c.fillStyle = horizontal(
    c,
    512,
    '#261914',
    t.wood,
    '#402922',
    t.wood,
    '#301c16',
  )
  c.fillRect(0, 0, 512, 1280)
  c.save()
  c.translate(512, 0)
  c.rotate(Math.PI / 2)
  grain(c, 1280, 512, 0.22)
  c.restore()
  for (let x = 0; x < 512; x += 16) {
    box(c, x, 0, 4, 1280, 0, '#130d08ba')
    box(c, x + 4, 0, 1, 1280, 0, '#fff0cb55')
  }
  c.fillStyle = vertical(
    c,
    1280,
    '#ffe1a54a',
    '#230f0b3a',
    '#170c0844',
    '#150e0bd4',
  )
  c.fillRect(0, 0, 512, 1280)
  if (steel) {
    c.drawImage(textures[1], 0, 0)
    c.fillStyle = t.panel + '96'
    c.fillRect(0, 0, 512, 1280)
  }
  textures.wood = c.canvas
  const trim = surface(128, 256)
  trim.fillStyle = horizontal(
    trim,
    128,
    '#332314',
    '#ae8558',
    '#ffebc2',
    '#94714b',
    '#47331e',
    '#d8b481',
    '#5b452e',
  )
  trim.fillRect(0, 0, 128, 256)
  if (steel) {
    trim.fillStyle = horizontal(
      trim,
      128,
      '#404e55',
      '#e7fbff',
      '#82949a',
      '#455359',
      '#f1fafa',
      '#79898d',
    )
    trim.fillRect(0, 0, 128, 256)
  }
  textures.trim = trim.canvas
  const lamp = surface(128, 256)
  lamp.fillStyle = horizontal(
    lamp,
    128,
    '#55371f00',
    steel ? t.accent + '30' : '#ffaa4230',
    steel ? t.accent + '66' : '#ffdb8e66',
    '#fffbea',
    steel ? t.accent + '66' : '#ffdb8e66',
    steel ? t.accent + '30' : '#ffaa4230',
    '#55371f00',
  )
  lamp.fillRect(0, 0, 128, 256)
  textures.lamp = lamp.canvas
  const stone = surface(768, 768)
  stone.fillStyle = vertical(stone, 768, '#191815', '#443e37', '#27241f')
  stone.fillRect(0, 0, 768, 768)
  for (let i = 0; i < 9; i++) {
    box(stone, 96 * i, 0, 1.6, 768, 0, '#191511')
    box(stone, 0, 96 * i, 768, 1.6, 0, '#191511')
  }
  for (const [margin, stroke] of [
    [45, t.metal],
    [52, '#ffffff65'],
    [68, '#0005'],
  ]) {
    stone.strokeStyle = stroke
    stone.lineWidth = 3
    stone.strokeRect(margin, margin, 768 - 2 * margin, 768 - 2 * margin)
  }
  textures.stone = stone.canvas
  const roof = surface(768, 768)
  box(roof, 0, 0, 768, 768, 0, t.panel)
  for (let i = 0; i < 3; i++) {
    const a = 36 + i * 19
    box(
      roof,
      a,
      a,
      768 - 2 * a,
      768 - 2 * a,
      10,
      [t.metal, steel ? '#dffffb' : '#fff1cb', t.panel][i],
    )
  }
  roof.shadowBlur = 36
  roof.shadowColor = steel ? t.accent : '#ffddb5'
  for (const x of [136, 632])
    for (const y of [140, 384, 628])
      box(roof, x - 11, y - 30, 22, 60, 11, '#fffefa')
  textures.roof = roof.canvas
  cache.set(t, textures)
  return textures
}
export function cabin(ctx, from, to, bearing) {
  const { model, theme, center, sound, reduced } = ctx,
    floors = model.p.floors
  const a = floors.indexOf(model.floors.get(from)),
    b = floors.indexOf(model.floors.get(to))
  const g = new T.Group()
  g.rotation.y = -bearing
  center.add(g)
  const mat = finishes(theme)
  function wall(x, y, z, w, h, paint, order = 20, turn = 0, tilt = 0) {
    const m =
      typeof paint === 'string'
        ? new T.Mesh(
            new T.PlaneGeometry(w, h),
            new T.MeshBasicMaterial({
              color: paint,
              transparent: true,
              depthWrite: false,
              depthTest: false,
            }),
          )
        : canvasMesh(T, paint, w, h)
    m.material.side = T.DoubleSide
    m.rotation.set(tilt, turn, 0)
    m.position.set(x, y, z)
    m.renderOrder = order
    g.add(m)
    return m
  }
  const side = Math.PI / 2
  for (const n of [-1, 1]) {
    wall(n * 1.46, 0, 0, 3.2, 3.2, mat.wood, 20, side)
    for (const z of [-1.32, 0, 1.33])
      wall(n * 1.45, 0, z, 0.04, 3.2, mat.trim, 21, side)
    wall(n * 1.12, 0, -1.395, 0.81, 3.2, mat.wood, 23)
    wall(n * 0.715, 0, -1.39, 0.085, 3.2, '#1f1914', 24)
    wall(n * 0.725, 0, -1.386, 0.032, 3.2, mat.trim, 25)
    wall(n * 0.815, 0, -1.375, 0.18, 3.2, mat.lamp, 25)
    wall(
      n * 0.815,
      0,
      -1.37,
      0.011,
      3.2,
      theme.cabin?.finish === 'steel' ? theme.accent : '#fff6da',
      26,
    )
    wall(n * 1.385, 0, -1.387, 0.036, 3.2, mat.trim, 23)
  }
  wall(0, 0, 1.5, 3.2, 3.2, mat.wood, 20, Math.PI)
  wall(0, -1.5, 0, 3.2, 3.2, mat.stone, 20, 0, side)
  wall(0, 1.5, 0, 3.2, 3.2, mat.roof, 21, 0, side).name = 'Techo iluminado'
  // Una malla por paño agrupa el pasamanos y los seis elementos de anclaje.
  const palette = (
    theme.cabin?.finish === 'steel'
      ? [
          '#354344',
          '#97a7ab',
          '#fafefe',
          '#516167',
          '#96adaf',
          '#eefcff',
          '#4d5a5f',
        ]
      : [
          '#503824',
          '#c49160',
          '#fff5cf',
          '#986f4b',
          '#e2cba7',
          '#fff2ce',
          '#907657',
        ]
  ).map((c) => new T.Color(c))
  for (const n of [-1, 0, 1]) {
    const pos = [],
      colors = []
    function tube(axis, length, radius, x, z) {
      const geo = new T.CylinderGeometry(
        radius,
        radius,
        length,
        24,
      ).toNonIndexed()
      if (axis === 'x') geo.rotateZ(Math.PI / 2)
      else geo.rotateX(Math.PI / 2)
      const { position, normal } = geo.attributes
      for (let j = 0; j < position.count; j++) {
        const v = T.MathUtils.clamp(normal.getY(j) * 3 + 3, 0, 5.999)
        const k = Math.floor(v)
        const tone = palette[k].clone().lerp(palette[k + 1], v - k)
        colors.push(tone.r, tone.g, tone.b)
        pos.push(
          x + position.getX(j),
          -0.56 + position.getY(j),
          z + position.getZ(j),
        )
      }
      geo.dispose()
    }
    const plane = n ? 1.46 : 1.5
    for (const at of [-1.08, 0, 1.08]) {
      for (const [dist, len, r] of [
        [0.012, 0.024, 0.066],
        [0.069, 0.1, 0.024],
      ]) {
        tube(
          n ? 'x' : 'z',
          len,
          r,
          n ? n * (plane - dist) : at,
          n ? at : plane - dist,
        )
      }
    }
    tube(n ? 'z' : 'x', 2.51, 0.037, n * (plane - 0.12), n ? 0 : plane - 0.12)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const bar = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    bar.name = 'Pasamanos'
    bar.renderOrder = 26
    g.add(bar)
  }
  wall(0, 1.13, -1.393, 1.48, 0.95, mat.wood, 24)
  wall(0, 0.662, -1.38, 1.5, 0.042, '#1b1612', 25)
  wall(0, 0.692, -1.374, 1.5, 0.012, '#f5d4a2', 26)
  const wing = wall(1.7, 0, -1.38, 1.7, 3.2, mat.wood, 24)
  wing.visible = false
  const leaves = [-1, 1].map((n) =>
    wall(n * 1.1, 0, -1.42, 0.716, 3.2, mat[n], 22),
  )
  const indicator = surface(840, 180),
    screen = wall(0, 0.829, -1.36, 0.95, 0.204, indicator.canvas, 27)
  screen.name = 'Indicador de piso'
  const board = panelArt(model.p, theme, model.scenes.get(from), true)
  const { cells, W, H } = board
  const width = Math.min(0.535, (1.54 * W) / H)
  const keys = wall(1.093, 0, -1.35, width, (width * H) / W, board.canvas, 28)
  keys.name = 'Botonera en cabina'
  keys.userData.panel = board
  const plaque = surface(720, 410)
  const badge = wall(
    -1.095,
    0,
    -1.353,
    0.52,
    (0.52 * 410) / 720,
    plaque.canvas,
    28,
  )
  badge.name = 'Marca de cabina'
  function drawBadge() {
    box(plaque, 1, 1, 718, 408, 36, '#08080b')
    box(
      plaque,
      7,
      7,
      706,
      396,
      30,
      horizontal(
        plaque,
        720,
        theme.metal,
        '#fff9ec',
        theme.metal,
        '#fff7e4',
        theme.metal,
      ),
    )
    box(
      plaque,
      15,
      15,
      690,
      380,
      23,
      vertical(plaque, 410, theme.panel, '#141519', theme.panel),
    )
    box(plaque, 26, 26, 668, 358, 18, 'transparent', theme.paper + '58', 2)
    if (theme.liftLogo?.naturalWidth)
      liftBrand(plaque, theme, 360, 205, 592, 296, theme.paper)
    else {
      type(
        plaque,
        theme.symbol,
        360,
        145,
        '500 132px ' + theme.font,
        theme.accent,
        490,
        3,
      )
      box(plaque, 248, 236, 224, 2, 0, theme.metal)
      liftBrand(plaque, theme, 360, 305, 610, 116, theme.paper)
    }
    badge.material.map.needsUpdate = true
  }
  drawBadge()
  const halo = new T.Mesh(
    new T.RingGeometry(0.45, 0.5, 48),
    new T.MeshBasicMaterial({
      color: theme.accent,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  )
  halo.renderOrder = 29
  halo.visible = false
  keys.add(halo)
  halo.scale.set((width * 82) / W, (width * 82) / W, 1)
  let queued = null,
    prev = '',
    motor = false,
    arrival = null,
    opening = false
  const start = performance.now(),
    close = reduced ? 65 : 700,
    duration = reduced ? 30 : 840 + Math.min(1900, Math.abs(a - b) * 180)
  function paint() {
    board.paint(floors[b], model.floors.get(queued))
    keys.material.map.needsUpdate = true
  }
  function refresh() {
    drawBadge()
    paint()
  }
  if (theme.liftLogo && !theme.liftLogo.complete)
    theme.liftLogo.addEventListener('load', refresh, { once: true })
  function pick(hit) {
    if (!hit?.uv || keys.material.opacity < 0.95) return
    const x = hit.uv.x * W,
      y = (1 - hit.uv.y) * H
    return cells.find((cell) => Math.hypot(x - cell.x, y - cell.y) < 46)
  }
  keys.userData.hoverPoint = (hit) => {
    const cell = pick(hit)
    halo.visible = !!cell
    if (cell)
      halo.position.set(
        ((cell.x - W / 2) * width) / W,
        ((H / 2 - cell.y) * width) / W,
        0.001,
      )
  }
  keys.userData.action = (hit) => {
    const cell = pick(hit)
    if (!cell) return
    const id = cell.f.hall
    queued = id === queued || id === to ? null : id
    paint()
    ctx.events?.dispatchEvent(new Event('liftqueue'))
  }
  keys.userData.centers = Object.fromEntries(
    cells.map(({ f, x, y }) => [f.hall, [x / W, 1 - y / H]]),
  )
  function indicate(i, label) {
    const c = indicator
    screen.userData.floor = floors[i].code
    screen.userData.status = label
    box(
      c,
      0,
      0,
      840,
      180,
      14,
      horizontal(c, 840, '#7d674f', '#ffedca', '#a28365', '#e6c49a'),
    )
    box(
      c,
      5,
      5,
      830,
      170,
      12,
      horizontal(c, 840, theme.panel, '#070908', theme.panel),
    )
    c.save()
    c.shadowBlur = 14
    c.shadowColor = theme.accent + '88'
    type(c, floors[i].code, 155, 89, '400 99px system-ui', theme.accent, 130)
    if (label === 'DESTINO') {
      const sign = a < b ? 1 : -1
      c.beginPath()
      c.moveTo(34, 90 + 12 * sign)
      c.lineTo(54, 90 - 12 * sign)
      c.lineTo(74, 90 + 12 * sign)
      c.strokeStyle = theme.accent
      c.lineWidth = 7
      c.stroke()
    }
    c.restore()
    box(c, 245, 32, 2, 116, 1, '#ffffff44')
    type(c, label, 293, 52, '500 24px system-ui', theme.accent, 495, 5, 'left')
    type(
      c,
      floors[b].name,
      292,
      114,
      '500 49px system-ui',
      theme.paper,
      495,
      0,
      'left',
    )
    for (let j = 0; j < floors.length; j++)
      box(
        c,
        28 + (j * 784) / floors.length,
        158,
        Math.max(1, 784 / floors.length - 5),
        3,
        0,
        j === i ? theme.accent : '#ffffff33',
      )
    screen.material.map.needsUpdate = true
  }
  paint()
  sound.fx('slide')
  function tick(now, ready) {
    const t = now - start
    const smooth = T.MathUtils.smootherstep
    const progress = T.MathUtils.clamp((t - close) / duration, 0, 1)
    if (t >= close && !motor) {
      sound.fx('motor')
      motor = true
    }
    if (progress === 1 && ready && arrival === null) {
      arrival = now
      sound.fx('arrival')
    }
    const i =
      a +
      Math.sign(b - a) *
        Math.floor(
          (0.36 * progress + 0.64 * smooth(progress, 0, 1)) * Math.abs(b - a) +
            1e-6,
        )
    const label =
      arrival !== null ? 'LLEGADA' : progress === 1 ? 'PREPARANDO' : 'DESTINO'
    if (prev !== label + i) {
      prev = label + i
      indicate(i, label)
    }
    const offset = arrival === null ? -1 : now - arrival - (reduced ? 0 : 245)
    if (!opening && offset >= 0) {
      sound.fx('slide')
      opening = true
    }
    const open = smooth(offset, 0, reduced ? 90 : 815)
    const cover = smooth(t, 0, close)
    const envelope = smooth(t, 0, close * 0.58) * (1 - smooth(open, 0.64, 1))
    for (const m of g.children) m.material.opacity = envelope
    keys.material.opacity = cover * (1 - open)
    if (keys.material.opacity < 0.95) halo.visible = false
    leaves.forEach((leaf, i) => {
      leaf.material.opacity = reduced
        ? envelope
        : smooth(t, 0, 120) * (1 - smooth(open, 0.95, 1))
      leaf.position.x = (i ? 1 : -1) * (0.357 + 0.73 * (1 - cover + open))
    })
    // La proyección de los ojos de WebXR siempre la determina el visor.
    if (ctx.camera && !ctx.xr && !reduced) {
      const cam = ctx.camera,
        ratio = cam.aspect
      const narrow = ratio < 0.88
      const target = narrow
        ? 90
        : Math.max(
            76,
            Math.min(99, T.MathUtils.radToDeg(2 * Math.atan(1.08 / ratio))),
          )
      cam.fov = T.MathUtils.lerp(ctx.baseFov ?? cam.fov, target, envelope)
      cam.rotation.x = T.MathUtils.lerp(
        T.MathUtils.degToRad(ctx.pitch),
        0,
        envelope,
      )
      cam.updateProjectionMatrix()
      // En vertical la consola ocupa la pared derecha y el acceso queda a la izquierda.
      const span = Math.tan((target * Math.PI) / 360) * ratio
      g.scale.x = narrow ? span * 0.87 : 1
      const shift = narrow ? -0.68 * span : 0
      g.position.x = shift * Math.cos(bearing)
      g.position.z = shift * Math.sin(bearing)
      badge.visible = !narrow
      wing.visible = narrow
      for (const m of g.children)
        if (m.name === 'Pasamanos') m.visible = !narrow
      const w = narrow ? Math.min(1.21 * span, (2.05 * W) / H) : width
      keys.scale.set(w / width / g.scale.x, w / width, 1)
      keys.position.x = narrow ? 1.596 : 1.093
      screen.scale.set(narrow ? 1.2 : 1, narrow ? 1.2 * g.scale.x : 1, 1)
      screen.position.y = narrow ? 0.93 : 0.829
    }
    return { closed: t >= close, done: open === 1, queued }
  }
  tick(start, false)
  return {
    tick,
    board: keys,
    remove: () => {
      theme.liftLogo?.removeEventListener('load', refresh)
      dispose(g)
    },
  }
}
