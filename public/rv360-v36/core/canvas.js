export function canvasMesh(T, canvas, width, height) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  })
  return new T.Mesh(new T.PlaneGeometry(width, height), material)
}
