// Acabados dibujados localmente. El selector, la cabina y la Isla comparten la tecla.
export function surface(w, h, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  return c
}
export function gradient(g, ...colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
export const horizontal = (c, w, ...colors) =>
  gradient(c.createLinearGradient(0, 0, w, 0), ...colors)
export const vertical = (c, h, ...colors) =>
  gradient(c.createLinearGradient(0, 0, 0, h), ...colors)
export function box(c, x, y, w, h, r, fill, edge, sw = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (edge) {
    c.lineWidth = sw
    c.strokeStyle = edge
    c.stroke()
  }
}
export function disk(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
export function type(
  c,
  str,
  x,
  y,
  font,
  color,
  width,
  tracking = 0,
  align = 'center',
) {
  c.save()
  c.font = font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  if ('letterSpacing' in c) c.letterSpacing = tracking + 'px'
  c.fillText(str, x, y, width)
  c.restore()
}
export function grain(c, w, h, amount = 0.1, seed = 372) {
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  c.save()
  for (let j = 0; j < h * 4; j++) {
    c.fillStyle = rand() > 0.49 ? '#fffcf4' : '#110904'
    c.globalAlpha = amount * rand()
    c.fillRect(
      -w * 0.24 + rand() * w,
      j * 0.25,
      w * (0.06 + rand() * 0.85),
      0.38 + rand() * 0.32,
    )
  }
  c.restore()
}
export function bolt(c, x, y, r) {
  c.save()
  c.translate(x, y)
  c.rotate(x % 2 ? 0.6 : -0.7)
  disk(c, 0, 0.6, r + 1, '#ffeddc99')
  disk(c, 0, 0, r + 0.5, '#2c211b')
  disk(c, 0, 0, r, vertical(c, r, '#f6ead7', '#8f8071'))
  box(c, -r * 0.73, -r * 0.12, r * 1.46, r * 0.25, 0.2, '#382c26')
  c.restore()
}
export function keycap(c, x, y, r, code, t, lit = false, focus = false) {
  c.save()
  c.translate(x, y)
  c.scale(r / 40, r / 40)
  const diag = (...colors) =>
    gradient(c.createLinearGradient(-20, -33, 20, 33), ...colors)
  c.shadowColor = '#13090094'
  c.shadowBlur = 6
  c.shadowOffsetY = 4
  disk(c, 0, 0, 40, '#201a15')
  c.shadowColor = 'transparent'
  disk(
    c,
    0,
    0,
    39.3,
    diag('#4d4033', '#fcf4e2', '#594334', '#ffebbd', '#b3a48b'),
  )
  disk(c, 0, 0, 37.6, '#100f0e')
  if (lit || focus) {
    c.shadowColor = t.accent
    c.shadowOffsetY = 0
    c.shadowBlur = lit ? 15 : 8
  }
  disk(c, 0, 0, 35.8, lit || focus ? t.accent : '#5f5750')
  c.shadowBlur = 0
  disk(c, 0, 0, lit ? 32.7 : 34, '#171511')
  disk(c, 0, 0, 32, diag('#fffcf2', '#776555', '#3d342d', '#b5a791', '#f5e3c7'))
  const rings = [
    '#25231f',
    '#494744',
    '#353331',
    '#22211e',
    '#403e39',
    '#272623',
    '#1b1917',
    '#35322e',
    '#56534c',
    '#252320',
    '#191917',
    '#302e2a',
    '#25231f',
  ]
  disk(
    c,
    0,
    0,
    30.6,
    gradient(
      c.createConicGradient?.(-0.6, 0, 0) ||
        c.createLinearGradient(-32, 0, 32, 0),
      ...rings,
    ),
  )
  c.clip()
  if (lit || focus) {
    c.fillStyle = t.accent + (lit ? '26' : '0f')
    c.fillRect(-32, -32, 64, 64)
  }
  type(c, code, 0, 1.7, '500 27px system-ui', '#000b', 53)
  type(c, code, 0, 0.2, '500 27px system-ui', lit ? t.accent : t.paper, 53)
  c.restore()
}
export function floorCells(floors) {
  // Conservar el orden de recorrido del teclado. Las cotas altas ocupan las filas superiores.
  const rows = Math.ceil(floors.length / 3),
    bottom = floors.length - 3 * (rows - 1)
  return floors.map((f, i) => ({
    f,
    col: i < bottom ? i + (3 - bottom) / 2 : (i - bottom) % 3,
    row: i < bottom ? rows - 1 : rows - 2 - Math.floor((i - bottom) / 3),
  }))
}
// En edificios con cabina y pasillo separados, las placas viven en el pasillo.
export function floorCaption(p, f) {
  return (
    f.caption ||
    p.doors
      .filter((d) => d.hall === (f.landing ?? f.hall))
      .map((d) => d.plate)
      .join(' · ') ||
    f.name
  )
}
export function liftBrand(c, t, x, y, w, h, ink) {
  const logo = t.liftLogo
  if (logo?.naturalWidth && logo.naturalHeight) {
    const k = Math.min(w / logo.naturalWidth, h / logo.naturalHeight)
    const width = logo.naturalWidth * k,
      height = logo.naturalHeight * k
    c.drawImage(logo, x - width / 2, y - height / 2, width, height)
  } else
    type(
      c,
      t.brand,
      x,
      y,
      '500 ' + Math.round(h * 0.47) + 'px ' + t.font,
      ink,
      w,
      0.5,
    )
}
export function panelArt(p, t, scene, inCabin = false) {
  const cells = floorCells(p.floors),
    W = 372,
    H = 226 + Math.ceil(cells.length / 3) * 98
  const active = p.floors.find((f) => [f.hall, f.landing].includes(scene.id))
  const c = surface(W, H, inCabin ? 2 : 3),
    dark = t.cabin?.panel === 'brand'
  const ink = dark ? t.paper : '#31291f'
  const trim = horizontal(
    c,
    W,
    '#372e26',
    '#fff1db',
    t.metal,
    '#fffbed',
    '#564942',
    '#fff9eb',
    t.metal,
  )
  box(c, 1, 1, W - 2, H - 2, 20, '#120e0c')
  box(c, 3, 3, W - 6, H - 6, 18, trim)
  box(c, 6, 6, W - 12, H - 12, 16, '#1a1513')
  c.save()
  box(
    c,
    8,
    8,
    W - 16,
    H - 16,
    14,
    dark
      ? t.panel
      : horizontal(
          c,
          W,
          '#9f8a76',
          '#e5d6c2',
          '#fff5e3',
          '#d6c2a8',
          '#f2e6d3',
          '#a48d75',
        ),
    '#ffffff70',
  )
  c.clip()
  c.fillStyle = vertical(c, H, '#ffffff20', '#ffffff00', '#07070624')
  c.fillRect(0, 0, W, H)
  grain(c, W, H, dark ? 0.04 : 0.07)
  c.restore()
  for (const x of [28, W - 29]) bolt(c, x, H - 26, 4)
  for (const x of [61, 223]) box(c, x, H - 27, 88, 1, 0, ink + '66')
  type(c, t.symbol, 186, H - 26, '600 13px ' + t.font, ink, 51, 2)
  for (const cell of cells) {
    Object.assign(cell, {
      x: 82 + cell.col * 104,
      y: 219 + cell.row * 98,
      caption: floorCaption(p, cell.f),
    })
  }
  // El fondo metálico se conserva. Solo los cambios de selección redibujan el panel.
  const base = surface(W, H, inCabin ? 2 : 3)
  base.drawImage(c.canvas, 0, 0, W, H)
  const panel = { canvas: c.canvas, W, H, cells, paint }
  function paint(destination = null, queued = null, focus = null) {
    const target = queued || destination || focus || active
    const status = queued
      ? 'SIGUIENTE PARADA'
      : destination
        ? 'DESTINO'
        : focus
          ? 'IR A'
          : active
            ? 'PISO ACTUAL'
            : 'ACCESO DIRECTO'
    const caption = target ? floorCaption(p, target) : scene.name
    Object.assign(panel, { status, caption, code: target?.code })
    c.drawImage(base.canvas, 0, 0, W, H)
    liftBrand(c, t, 186, 40, 230, 50, ink)
    box(c, 24, 68, 324, 80, 10, trim)
    box(
      c,
      26,
      70,
      320,
      76,
      9,
      vertical(c, H, '#17191d', t.panel, '#08090b'),
      '#070709',
      2,
    )
    box(c, 110, 84, 1, 48, 0, '#ffffff50')
    type(c, target?.code || '↕', 68, 108, '500 37px system-ui', t.accent, 66)
    type(c, status, 128, 94, '650 12px system-ui', t.accent, 202, 1.25, 'left')
    type(c, caption, 128, 119, '500 19px system-ui', t.paper, 202, 0, 'left')
    type(
      c,
      inCabin ? 'OTRA PARADA' : 'SELECCIONA UN PISO',
      186,
      168,
      '650 11px system-ui',
      ink,
      194,
      1.5,
    )
    for (const x of [30, 287]) box(c, x, 168, 55, 1, 0, ink + '70')
    for (const { f, x, y, caption } of cells) {
      const lit = destination ? f === destination || f === queued : f === active
      keycap(c, x, y, 34, f.code, t, lit, f === focus)
      if (f === queued) disk(c, x + 34, y - 28, 4.5, t.accent)
      type(c, caption, x, y + 46, '600 13px system-ui', ink, 96)
    }
  }
  paint()
  return panel
}
