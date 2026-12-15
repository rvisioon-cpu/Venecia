import { effects } from './effects.js'
export function sound(p, button, refresh) {
  const key = 'rv360:' + p.id + ':' + (p.preview ? 'demo' : 'media')
  let muted = sessionStorage.getItem(key + ':mute') === '1',
    done = sessionStorage.getItem(key + ':done') === '1'
  const track = p.voice
    ? new Audio(
        p.preview
          ? '/fixtures/prueba.m4a?' + p.id
          : '/showrooms/' + p.id + '/' + p.voice,
      )
    : null
  const fx = effects(() => !muted)
  function sync() {
    const label = muted
      ? 'Activar sonido'
      : done
        ? 'Repetir voz'
        : track?.paused
          ? 'Activar voz'
          : 'Silenciar'
    button.title = label
    button.setAttribute('aria-label', label)
    button.dataset.mode = muted ? 'off' : done ? 'repeat' : 'on'
    refresh()
  }
  function play() {
    if (!muted && !done && track?.paused && !track.ended)
      track.play().catch(sync)
  }
  function toggle() {
    if (done && !muted && track) {
      done = false
      sessionStorage.removeItem(key + ':done')
      track.currentTime = 0
    } else if (!muted && track?.paused && !done) {
      play()
      return
    } else muted = !muted
    sessionStorage.setItem(key + ':mute', Number(muted))
    if (track) track.muted = muted
    if (muted) {
      track?.pause()
      fx.stop()
    } else {
      fx.start()
      play()
    }
    sync()
  }
  if (track) {
    track.loop = false
    track.muted = muted
    track.volume = 0.82
    document.body.append(track)
    const saved = Number(sessionStorage.getItem(key + ':at'))
    if (!done && saved > 0) track.currentTime = saved
    track.onended = () => {
      done = true
      sessionStorage.setItem(key + ':done', '1')
      sync()
    }
    track.onplay = track.onpause = sync
    track.onerror = () => {
      button.title = 'Voz no disponible'
    }
  }
  for (const e of ['pointerdown', 'keydown', 'click'])
    document.addEventListener(
      e,
      (event) => {
        if (button.contains(event.target)) return
        fx.start()
        play()
      },
      true,
    )
  window.addEventListener('pagehide', () => {
    if (track) sessionStorage.setItem(key + ':at', String(track.currentTime))
    track?.pause()
    fx.stop()
  })
  button.onclick = toggle
  sync()
  return {
    track,
    toggle,
    play,
    fx: fx.fx,
    get audible() {
      return !muted
    },
    get done() {
      return done
    },
  }
}
