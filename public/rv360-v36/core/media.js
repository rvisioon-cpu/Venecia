import * as T from '../vendor/three.js'
import { applyGrade } from './fade.js'
const faces = [
  ['f', 0, 0, -1, 0, 0],
  ['r', 1, 0, 0, 0, -90],
  ['b', 0, 0, 1, 0, 180],
  ['l', -1, 0, 0, 0, 90],
  ['u', 0, 1, 0, 90, 0],
  ['d', 0, -1, 0, -90, 0],
]
const rad = T.MathUtils.degToRad
export function dispose(group) {
  group.removeFromParent()
  group.traverse((o) => {
    o.geometry?.dispose()
    o.material?.map?.dispose()
    o.material?.dispose()
  })
}
export function loader(model, renderer, softness, frame) {
  const { p } = model,
    base = '/showrooms/' + p.id + '/'
  const cache = new Map(),
    limit = (matchMedia('(max-width:820px)').matches ? 16 : 28) * 1048576
  let used = 0,
    generation = 0
  function get(url, priority = 'high') {
    let item = cache.get(url)
    if (item) {
      cache.delete(url)
      cache.set(url, item)
      return item.promise
    }
    item = {}
    cache.set(url, item)
    item.promise = fetch(url, { priority, signal: AbortSignal.timeout(22000) })
      .then(async (res) => {
        if (!res.ok) throw Error('Falta ' + url)
        const buf = await res.arrayBuffer()
        item.bytes = buf.byteLength
        used += item.bytes
        for (const [k, old] of cache) {
          if (used <= limit) break
          if (old.bytes) {
            cache.delete(k)
            used -= old.bytes
          }
        }
        return buf
      })
      .catch((err) => {
        cache.delete(url)
        throw err
      })
    return item.promise
  }
  function source(s, empty) {
    const m = (empty && s.alternate) || s.media
    const test =
      s.axis != null
        ? 'street'
        : model.floors.has(s.id)
          ? 'hall'
          : empty
            ? 'empty'
            : 'room'
    const paths = faces.map(([f]) =>
      p.preview
        ? '/fixtures/' + test + '-' + f + '.webp?' + p.id
        : base + m.faces.replace('{face}', f),
    )
    const zone =
      !p.preview &&
      m.zone &&
      window.OffscreenCanvas &&
      window.Worker &&
      window.createImageBitmap
        ? p.zones[m.zone]
        : null
    const parts = zone
      ? [...new Set(zone.codes)].map((code) => [
          code,
          base + zone.path + parseInt(code, 36) + '.bin',
        ])
      : []
    return { side: p.preview ? 2600 : m.side, paths, zone, parts }
  }
  async function assemble({ zone, parts }) {
    const worker = new Worker(new URL('./tiles.js', import.meta.url))
    let timer
    try {
      return await new Promise((ok, fail) => {
        timer = setTimeout(() => fail(Error('Tiempo de teselas')), 24000)
        worker.onerror = worker.onmessageerror = fail
        worker.onmessage = ({ data }) =>
          data.images ? ok(data.images) : fail(Error('Paquete inválido'))
        worker.postMessage({ id: 1, codes: zone.codes })
        for (const [code, url] of parts)
          get(url)
            .then((buf) => worker.postMessage({ id: 1, code, buf }))
            .catch(fail)
      })
    } finally {
      clearTimeout(timer)
      worker.terminate()
    }
  }
  async function decode(url) {
    const blob = new Blob([await get(url)])
    if (window.createImageBitmap)
      return createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
    const img = new Image()
    img.src = URL.createObjectURL(blob)
    try {
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(img.src)
    }
  }
  async function load(s, empty) {
    generation++
    const src = source(s, empty)
    if (src.side > renderer.capabilities.maxTextureSize)
      throw Error('El dispositivo no admite la resolución nativa')
    let images
    if (src.zone)
      try {
        images = await assemble(src)
      } catch {
        console.warn('Se usarán las caras completas')
      }
    if (!images) {
      const results = await Promise.allSettled(src.paths.map(decode))
      images = results.map((r) => r.value)
    }
    if (
      images.some((img) => img?.width !== src.side || img.height !== src.side)
    ) {
      images.forEach((i) => i?.close?.())
      throw Error('Faltan caras o difieren las dimensiones · ' + s.id)
    }
    const group = new T.Group()
    group.userData = { key: s.id, variant: empty }
    try {
      for (const [i, [, x, y, z, rx, ry]] of faces.entries()) {
        const img = images[i],
          map = new T.Texture(img)
        if (img.close) {
          map.flipY = false
          map.repeat.y = -1
          map.offset.y = 1
          map.addEventListener('dispose', () => img.close())
        }
        map.anisotropy = Math.min(
          2,
          renderer.capabilities.getMaxAnisotropy() || 1,
        )
        map.needsUpdate = true
        const mesh = new T.Mesh(
          new T.PlaneGeometry(40.02, 40.02),
          new T.MeshBasicMaterial({ map }),
        )
        mesh.position.set(x * 20, y * 20, z * 20)
        mesh.rotation.set(rad(rx), rad(ry), 0)
        mesh.frustumCulled = false
        applyGrade(mesh, softness)
        group.add(mesh)
        await frame()
        renderer.initTexture(map)
      }
      return group
    } catch (err) {
      dispose(group)
      images.forEach((i) => i.close?.())
      throw err
    }
  }
  async function hint(s, empty, prev) {
    if (
      navigator.connection?.saveData ||
      /2g/.test(navigator.connection?.effectiveType)
    )
      return
    const token = ++generation
    const next = [...model.edges(s.id, empty).values()].filter(
      (l) => l.kind !== 'lift' && l.to !== prev,
    )
    const first = model.scenes.get(s.prefer || next[0]?.to)
    const batch = []
    if (first) batch.push(source(first, empty && !!first.alternate))
    if (s.alternate) batch.push(source(s, !empty))
    const paths = batch.flatMap((b) =>
      b.zone ? b.parts.map((x) => x[1]) : b.paths,
    )
    for (let i = 0; i < paths.length && token === generation; i += 4)
      await Promise.allSettled(paths.slice(i, i + 4).map((u) => get(u, 'low')))
  }
  return {
    load,
    hint,
    source,
    get bytes() {
      return used
    },
  }
}
