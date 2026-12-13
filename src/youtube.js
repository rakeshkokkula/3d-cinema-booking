import * as THREE from 'three'
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js'
import { SCREEN } from './hall.js'

// Plays an official YouTube upload on the theatre screen.
// The real YouTube player (an iframe) sits in 3D right behind the screen, and the WebGL
// screen becomes a see-through hole, so audience heads in front still draw over the video.
// Nothing is downloaded: it streams from YouTube through YouTube's own player.

// A 1280x720 player (YouTube then streams 720p: lighter, fewer stalls than 1080p), scaled up to
// the screen's width. A scope picture inside it fills the screen height; the letterbox bars fall
// outside the see-through hole, so they are hidden.
const PW = 1280, PH = 720
const M_PER_PX = SCREEN.w / PW

let apiPromise = null
function loadAPI() {
  if (window.YT?.Player) return Promise.resolve()
  if (!apiPromise) apiPromise = new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); res() }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(s)
  })
  return apiPromise
}

export function createYouTubeScreen(camera, screenMesh) {
  const css = new CSS3DRenderer()
  css.setSize(innerWidth, innerHeight)
  css.domElement.id = 'css3d'
  document.body.prepend(css.domElement) // painted behind the WebGL canvas

  const host = document.createElement('div')
  host.style.cssText = `width:${PW}px;height:${PH}px;background:#000;will-change:transform;backface-visibility:hidden;`
  const obj = new CSS3DObject(host)
  obj.position.set(0, SCREEN.y, SCREEN.z - 0.02)
  obj.scale.setScalar(M_PER_PX)
  const cssScene = new THREE.Scene()
  cssScene.add(obj)

  const normalMat = screenMesh.material
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, fog: false })

  let player = null, ready = false, readyId = null, active = false, onEnd = null, clip = null, muted = false
  const light = { color: new THREE.Color(1, 0.62, 0.38), level: 0.6 }

  // The player stays in the page all the time, hidden behind the (opaque) WebGL screen.
  // "Active" only turns the screen into a see-through hole.
  function setActive(v) {
    active = v
    screenMesh.material = v ? holeMat : normalMat
  }

  // Load the player ahead of time, paused at the clip's start. Then the button's click calls
  // playVideo() directly, and browsers always allow sound for a real click: no autoplay needed.
  async function prepare(c) {
    clip = c
    obj.scale.setScalar((c.fit || 1) * M_PER_PX)
    await loadAPI()
    if (player && readyId === c.id) return
    try { player?.destroy() } catch {}
    ready = false
    host.innerHTML = ''
    const slotEl = document.createElement('div')
    host.appendChild(slotEl)
    css.render(cssScene, camera) // puts the host into the page so YouTube can build its iframe
    player = new YT.Player(slotEl, {
      width: PW, height: PH, videoId: c.id,
      playerVars: { start: c.start, autoplay: 0, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1 },
      events: {
        onReady: () => { ready = true; readyId = c.id; console.info('[yt] ready'); warmUp() },
        onStateChange: (e) => {
          console.info('[yt] state', e.data)
          if (e.data === YT.PlayerState.PLAYING) {
            clearTimeout(watchdog)
            if (warming) { clearTimeout(warmTimer); warmTimer = setTimeout(endWarmUp, 4000) }
          }
        },
        onError: (e) => { console.warn('[yt] error', e.data); stop('failed') },
      },
    })
  }

  // Warm-up: right after loading, play the clip start muted for a few seconds behind the opaque
  // screen (muted playback needs no click), then pause and rewind. YouTube keeps that buffer, so the
  // real click starts at once instead of loading. Never runs while the clip is on screen.
  let warming = false, warmTimer = null
  function warmUp() {
    if (active || !player) return
    warming = true
    try { player.mute(); player.seekTo(clip.start, true); player.playVideo() } catch { warming = false }
    warmTimer = setTimeout(endWarmUp, 12000) // give up quietly on a slow line
  }
  function endWarmUp() {
    clearTimeout(warmTimer)
    if (!warming) return
    warming = false
    if (active) return
    try { player.pauseVideo(); player.seekTo(clip.start, true); muted ? player.mute() : player.unMute() } catch {}
    console.info('[yt] warmed up')
  }

  // Our own trailer is the backup: if YouTube can't play, stop() hands the screen back to it.
  // Buffering counts as progress (seeking to the clip start can be slow), up to 25 s in total.
  let watchdog = null, playStart = 0
  const armWatchdog = (ms = 9000) => {
    clearTimeout(watchdog)
    watchdog = setTimeout(() => {
      if (!active) return
      const st = player?.getPlayerState?.()
      if (st === YT.PlayerState.PLAYING) return
      const waited = performance.now() - playStart
      if (st === YT.PlayerState.BUFFERING && waited < 25000) { armWatchdog(4000); return }
      console.warn('[yt] giving up, state', st, 'after', Math.round(waited / 1000), 's')
      stop('failed')
    }, ms)
  }

  // Must be called straight from the click handler (no await before it) so the click counts.
  function play(c, ended) {
    onEnd = ended
    if (!ready || readyId !== c.id) {
      // not loaded yet (very slow network or a new video): load it, ask for one more click
      prepare(c)
      onEnd = null
      ended?.('notready')
      return
    }
    clip = c
    warming = false; clearTimeout(warmTimer)
    obj.scale.setScalar((c.fit || 1) * M_PER_PX)
    setActive(true)
    playStart = performance.now()
    armWatchdog()
    muted ? player.mute() : player.unMute()
    player.setVolume(100)
    player.seekTo(c.start, true)
    player.playVideo()
  }

  // reason: 'stopped' (user), 'finished' (reached the end time) or 'failed' (fell back)
  function stop(reason = 'stopped') {
    clearTimeout(watchdog)
    if (!active) return
    try { player?.pauseVideo(); player?.seekTo(clip.start, true) } catch {}
    setActive(false)
    const cb = onEnd; onEnd = null
    cb?.(reason)
  }

  const isPlaying = () => active
  const togglePause = () => {
    if (!player || !active) return false
    const s = player.getPlayerState()
    if (s === YT.PlayerState.PLAYING) { player.pauseVideo(); return true }
    player.playVideo(); return false
  }
  const setMuted = (m) => { muted = m; try { if (player) m ? player.mute() : player.unMute() } catch {} }

  // the screen's glow on the hall: we cannot read the video's pixels, so flicker a warm light
  function lightNow(time) {
    light.level = 0.55 + 0.2 * Math.sin(time * 2.3) * Math.sin(time * 0.7 + 1) + 0.08 * Math.sin(time * 9.1)
    return light
  }

  function render(shiftPx) {
    if (!active) return
    // our own end check: works the same on every replay
    if (clip?.end && player?.getCurrentTime?.() >= clip.end) { stop('finished'); return }
    css.render(cssScene, camera)
  }
  const resize = () => css.setSize(innerWidth, innerHeight)

  const time = () => { try { return player?.getCurrentTime?.() } catch { return null } }

  return { time, prepare, play, stop, isPlaying, togglePause, setMuted, render, resize, lightNow, get clip() { return clip } }
}
