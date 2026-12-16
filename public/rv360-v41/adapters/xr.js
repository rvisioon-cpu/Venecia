import * as T from '../vendor/three.js'
import { canvasMesh } from '../core/canvas.js'
import { createMenu } from './isla.js'
import { vector } from '../core/engine.js'
import { dispose } from '../core/media.js'
export function xr(e, $) {
  const { model, renderer, world, room, center, theme, events } = e
  const button = $('vr')
  let active = false
  button.onclick = async () => {
    if (active || e.busy || !e.scene) return
    if (!navigator.xr || !isSecureContext) {
      e.notice('VR requiere un navegador compatible con WebXR en un visor.')
      return
    }
    active = true
    e.notice('')
    e.sound.play()
    let session
    try {
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'hand-tracking'],
      })
      renderer.xr.setReferenceSpaceType('local')
      await renderer.xr.setSession(session)
      start(session)
    } catch (error) {
      active = false
      e.notice('No se pudo iniciar VR · ' + error.name)
      if (session) await session.end().catch(() => {})
    }
  }
  function start(session) {
    const hands=trackedHands(T,world)
    const menu = createMenu(T, world, e.reduced, theme)
    const labels = new T.Group()
    room.add(labels)
    const reticle = new T.Mesh(
      new T.RingGeometry(0.009, 0.016, 32),
      new T.MeshBasicMaterial({
        color: theme.accent,
        depthTest: false,
        transparent: true,
        side: T.DoubleSide,
      }),
    )
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineBasicMaterial({
        color: theme.paper,
        transparent: true,
        opacity: 0.65,
        depthTest: false,
      }),
    )
    reticle.renderOrder = 55
    line.renderOrder = 54
    line.frustumCulled = false
    world.add(reticle, line)
    const ray = new T.Raycaster(),
      q = new T.Quaternion(),
      origin = new T.Vector3(),
      dir = new T.Vector3()
    let fromLift = false,
      currentHead,
      lastTime = 0,
      first = e.heading(),
      focus,
      held,
      dwellTime,
      captured,
      blockGaze = true
    function options() {
      const { scene, empty } = e
      return {
        key: scene.id,
        owner: scene.tour,
        empty,
        plans: e.plans(),
        audible: e.sound.audible,
        floors:
          scene.tour === model.p.base && model.isLift
            ? model.p.floors.map((f) => ({
                ...f,
                id: f.hall,
                active: f.hall === scene.id || f.landing === scene.id,
                caption:
                  model.p.doors
                    .filter((d) => d.hall === f.hall)
                    .map((d) => d.plate)
                    .join(' · ') || f.name,
              }))
            : null,
        swap: scene.alternate ? e.swap : null,
        selectFloor: (id) => {
          menu.close()
          e.selectFloor(id, !fromLift)
          fromLift = false
        },
        jump: (id) => {
          menu.close()
          e.go(id, 'map')
        },
        audio: e.sound.toggle,
        exit: () => session.end(),
      }
    }
    function toggle() {
      if (!currentHead || e.busy || menu.dragSource) return
      fromLift = false
      if (menu.mesh) menu.close()
      else menu.show(currentHead, options(), lastTime)
    }
    function floors() {
      if (!menu.mesh) toggle()
      fromLift = true
    }
    function refresh() {
      if (menu.mesh) menu.refresh(options())
    }
    function rebuild() {
      for (const item of [...labels.children]) dispose(item)
      for (const a of e.actions()) {
        const c = document.createElement('canvas'),
          plate = a.kind === 'plate',
          wide = plate || ['lift', 'exit'].includes(a.kind)
        c.width = wide ? 640 : 256
        c.height = 256
        const g = c.getContext('2d')
        g.fillStyle = plate ? theme.accent : theme.panel
        g.strokeStyle = theme.paper
        g.lineWidth = 9
        g.beginPath()
        g.roundRect(9, 9, c.width - 18, 238, plate ? 20 : 119)
        g.fill()
        g.stroke()
        g.fillStyle = plate ? theme.ink : theme.paper
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = wide ? '600 72px system-ui' : 'bold 155px system-ui'
        g.fillText(
          plate
            ? a.door.plate
            : a.kind === 'lift'
              ? '↕  Pisos'
              : a.kind === 'exit'
                ? '↩  Salir'
                : a.kind === 'flight'
                  ? '↑'
                  : '⌃',
          c.width / 2,
          132,
          c.width - 50,
        )
        const w = plate ? Math.max(0.48, a.door.span * 3.6) : wide ? 0.75 : 0.31
        const mesh = canvasMesh(T, c, w, (w * c.height) / c.width)
        mesh.position.copy(vector(a.at, 2.4))
        mesh.lookAt(0, 0, 0)
        mesh.renderOrder = 12
        mesh.name = a.name
        mesh.userData = { action: a.run, to: a.to }
        labels.add(mesh)
      }
      labels.visible = true
      blockGaze = true
      refresh()
    }
    function busy() {
      labels.visible = false
      menu.release()
      if (menu.mesh && e.travel) menu.close()
    }
    const hooks = {
      ready: rebuild,
      error: rebuild,
      busy,
      sound: refresh,
      floors,
    }
    for (const [name, fn] of Object.entries(hooks))
      events.addEventListener(name, fn)
    function aim(pose) {
      origin.copy(pose.transform.position)
      dir.set(0, 0, -1).applyQuaternion(q.copy(pose.transform.orientation))
      ray.set(origin, dir)
      if (e.travel?.board.material.opacity > 0.9)
        return ray.intersectObject(e.travel.board, false)[0]
      if (e.busy) return
      if (menu.mesh) {
        const hit = ray.intersectObject(menu.mesh, false)[0]
        if (menu.onPanel(hit)) return hit
      }
      return ray.intersectObjects(labels.children, false)[0]
    }
    function hitFor(event) {
      const pose = event.frame.getPose(
        event.inputSource.targetRaySpace,
        renderer.xr.getReferenceSpace(),
      )
      return pose && aim(pose)
    }
    const ignore = (s) => handRaised && s.hand && s.handedness === 'left'
    session.addEventListener('selectstart', (ev) => {
      const src = ev.inputSource
      captured = null
      if (
        !ignore(src) &&
        menu.mesh &&
        !e.busy &&
        menu.grab(src, hitFor(ev), lastTime)
      )
        captured = src
    })
    session.addEventListener('selectend', (ev) => {
      if (menu.dragSource === ev.inputSource) menu.release()
    })
    session.addEventListener('inputsourceschange', (ev) => {
      if (Array.from(ev.removed).includes(menu.dragSource)) menu.release()
    })
    session.addEventListener('visibilitychange', () => menu.release())
    session.addEventListener('squeeze',ev=>{if(!ev.inputSource?.hand)toggle()})
    session.addEventListener('select', (ev) => {
      if (
        captured === ev.inputSource ||
        menu.dragSource ||
        ignore(ev.inputSource)
      )
        return
      const hit = hitFor(ev)
      if (hit) hit.object.userData.action(hit)
      else if (!menu.mesh && !ev.inputSource.hand) toggle()
    })
    session.addEventListener(
      'end',
      () => {
        const yaw = e.heading()
        for (const [name, fn] of Object.entries(hooks))
          events.removeEventListener(name, fn)
        menu.close()
        hands.dispose()
        dispose(labels)
        dispose(reticle)
        dispose(line)
        e.xr = false
        e.xrFrame = null
        active = false
        center.position.set(0, 0, 0)
        e.look = yaw - T.MathUtils.radToDeg(room.rotation.y)
        e.resize()
      },
      { once: true },
    )
    let palmSince = null,
      lastPalmAt = -Infinity,
      palmUsed = false,
      handRaised = false
    const wrist = new T.Vector3(),
      pinky=new T.Vector3(),across=new T.Vector3(),along=new T.Vector3(),
      indexBase = new T.Vector3(),
      middleTip = new T.Vector3(),
      indexTip = new T.Vector3()
    const towardHead = new T.Vector3(),
      normal = new T.Vector3(),
      orientation = new T.Quaternion(),
      gaze = new T.Vector3()
    function joint(frame, hand, space, name, out) {
      const jointSpace = hand.get(name)
      const pose = jointSpace && frame.getJointPose(jointSpace, space)
      if (!pose) return false
      out.copy(pose.transform.position)
      if (name === 'wrist')
        normal
          .set(0, -1, 0)
          .applyQuaternion(orientation.copy(pose.transform.orientation))
      return true
    }
    function observePalm(time, frame, space, head) {
      const left = Array.from(session.inputSources).find(
        (source) => source.handedness === 'left' && source.hand,
      )
      const hand = left?.hand
      handRaised = false
      if (
        hand &&
        frame.getJointPose &&
        joint(frame, hand, space, 'wrist', wrist) &&
        (joint(frame,hand,space,'index-finger-phalanx-proximal',indexBase) ||
         joint(frame,hand,space,'middle-finger-phalanx-proximal',indexBase))
      ) {
        towardHead.copy(head.transform.position).sub(wrist)
        const distance=towardHead.length(), base=indexBase.distanceTo(wrist)
        towardHead.normalize()
        gaze.set(0,0,-1).applyQuaternion(head.transform.orientation)
        // Los nudillos permiten reconocer la palma aunque el reloj de la muñeca esté girado.
        if(joint(frame,hand,space,'pinky-finger-phalanx-proximal',pinky)){
          across.subVectors(pinky,wrist).cross(along.subVectors(indexBase,wrist))
          if(across.lengthSq()>1e-7)normal.copy(across).normalize()
        }
        const index=joint(frame,hand,space,'index-finger-tip',indexTip)
        const middle=joint(frame,hand,space,'middle-finger-tip',middleTip)
        const extended=(index||middle)&&(!index||indexTip.distanceTo(wrist)>1.16*base)&&
          (!middle||middleTip.distanceTo(wrist)>1.2*base)
        handRaised=base>.02 && distance>.14 && distance<1.05 &&
          gaze.dot(towardHead)<-.48 && normal.dot(towardHead)>(palmUsed?.10:.28) && extended
      }
      if (!handRaised) {
        if(time-lastPalmAt>85)palmSince=null
        if(time-lastPalmAt>400)palmUsed=false
        return
      }
      lastPalmAt = time
      if (palmUsed || e.busy || menu.dragSource) return
      palmSince ??= time
      if (time - palmSince >= 200) {
        palmUsed = true
        if(!menu.mesh)toggle()
      }
    }
    e.xr = true
    rebuild()
    e.xrFrame = (time, frame) => {
      const space = renderer.xr.getReferenceSpace(),
        head = frame.getViewerPose(space)
      if (!head) return false
      lastTime = time
      currentHead = head
      e.head.copy(head.transform.orientation)
      center.position.copy(head.transform.position)
      if (first != null) {
        room.rotation.y += T.MathUtils.degToRad(first - e.heading())
        first = null
      }
      hands(frame,space,session.inputSources)
      observePalm(time, frame, space, head)
      menu.update(time)
      world.updateMatrixWorld(true)
      let hit,
        tracked = false,
        best = -1,
        selected
      if (menu.dragSource) {
        const pose = frame.getPose(menu.dragSource.targetRaySpace, space)
        if (pose) {
          aim(pose)
          menu.move(ray.ray, head, time)
          hit = ray.intersectObject(menu.mesh, false)[0]
          tracked = true
        } else menu.release()
      } else {
        for (const src of session.inputSources) {
          if (ignore(src)) continue
          const pose = frame.getPose(src.targetRaySpace, space)
          if (!pose) continue
          const h = aim(pose),
            pointer = src.targetRayMode !== 'gaze'
          const score =
            (h?.object === menu.mesh && menu.mesh ? 6 : h ? 2 : 0) +
            Number(pointer)
          if (score > best) {
            best = score
            tracked = pointer
            selected = pose
          }
        }
        hit = aim(selected || head)
      }
      const obj = hit?.object
      if (focus !== obj) {
        focus?.userData.hoverPoint?.(null)
        if (focus?.parent === labels) focus.scale.setScalar(1)
        focus = obj
        if (focus?.parent === labels) focus.scale.setScalar(1.12)
      }
      obj?.userData.hoverPoint?.(hit)
      const onMenu = menu.mesh && obj === menu.mesh
      reticle.visible = !onMenu && (!e.busy || !!hit)
      reticle.position
        .copy(origin)
        .addScaledVector(dir, hit ? hit.distance - 0.018 : 2)
      reticle.quaternion.copy(e.head)
      line.visible = tracked && (!e.busy || !!hit)
      if (line.visible) line.geometry.setFromPoints([origin, reticle.position])
      const target = onMenu ? menu.at(hit) : obj
      if (
        tracked ||
        !target ||
        target.drag ||
        target.glyph === 'exit' ||
        handRaised ||
        e.busy
      ) {
        held = null
        blockGaze = false
      } else if (held !== target) {
        held = target
        dwellTime = blockGaze ? Infinity : time
        blockGaze = false
      } else if (time - dwellTime > 1500) {
        dwellTime = Infinity
        obj.userData.action(hit)
      }
      return true
    }
  }
}

export function pearlMesh(T,buffer,side){
 const bytes=new DataView(buffer),jsonEnd=20+bytes.getUint32(12,true);
 const asset=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonEnd-20)));
 const primitive=asset.meshes[0].primitives[0],geometry=new T.BufferGeometry();
 function attribute(index){
  const a=asset.accessors[index],view=asset.bufferViews[a.bufferView];
  const width={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],Type={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
  return new T.BufferAttribute(new Type(buffer,jsonEnd+8+(view.byteOffset||0)+(a.byteOffset||0),a.count*width),width);
 }
 for(const [standard,three] of Object.entries({POSITION:'position',NORMAL:'normal',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'})){
  geometry.setAttribute(three,attribute(primitive.attributes[standard]));
 }
 geometry.setIndex(attribute(primitive.indices));
 const skin=asset.skins[0],inverse=attribute(skin.inverseBindMatrices).array;
 const bones=skin.joints.map(id=>{const bone=new T.Bone();bone.name=asset.nodes[id].name;bone.matrixAutoUpdate=false;return bone});
 const material=new T.MeshStandardMaterial({color:0xe4e5e1,roughness:.48,metalness:0,transparent:true,opacity:.57,depthWrite:false});
 const mesh=new T.SkinnedMesh(geometry,material);
 mesh.name='Mano perla '+side;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=2;
 mesh.add(...bones);mesh.bind(new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().fromArray(inverse,16*i))),new T.Matrix4());
 return mesh;
}
export function trackedHands(T,world){
 const models=new Map(),abort=new AbortController();
 const group=new T.Group();world.add(group);group.add(new T.HemisphereLight(0xffffff,0x8b817b,1.9));
 for(const [x,y,z,intensity] of [[-2,3,3,2.2],[2,1,-1,2.4]]){
  const light=new T.DirectionalLight(0xfffaf2,intensity);light.position.set(x,y,z);group.add(light);
 }
 async function load(side,file){
  const url=new URL((location.hostname==='127.0.0.1'||location.hostname==='localhost'?'/':'/recorridos/visor/')+file,location.origin);
  for(let attempt=0;attempt<2&&!abort.signal.aborted;attempt++){
   try{
    const response=await fetch(url,{signal:abort.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.arrayBuffer();if(abort.signal.aborted)return;
    const mesh=pearlMesh(T,data,side);models.set(side,mesh);group.add(mesh);return;
   }catch(error){if(attempt===1&&!abort.signal.aborted)console.warn('Mano '+side,error)}
  }
 }
 load('left','perla-izquierda.glb');load('right','perla-derecha.glb');
 function update(frame,space,sources){
  for(const mesh of models.values())mesh.visible=false;
  if(!frame.getJointPose)return;
  for(const source of sources){
   const mesh=models.get(source.handedness);if(!source.hand||!mesh)continue;
   let tracked=true;
   for(const bone of mesh.skeleton.bones){
    const joint=source.hand.get(bone.name),pose=joint&&frame.getJointPose(joint,space);
    if(!pose?.transform.matrix){tracked=false;break}
    bone.matrix.fromArray(pose.transform.matrix);bone.matrixWorldNeedsUpdate=true;
   }
   mesh.visible=tracked;
  }
 }
 update.dispose=()=>{abort.abort();group.removeFromParent();for(const mesh of models.values()){mesh.geometry.dispose();mesh.material.dispose();mesh.skeleton.dispose()}};
 return update;
}
