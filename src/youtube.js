import * as THREE from 'three'
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js'
import { SCREEN } from './hall.js'

// Plays an official YouTube upload on the theatre screen.
// The real YouTube player (an iframe) sits in 3D right behind the screen, and the WebGL
// screen becomes a see-through hole, so audience heads in front still draw over the video.
// Nothing is downloaded: it streams from YouTube through YouTube's own player.

const PX = 100 // CSS pixels per metre
// 16:9 player, as wide as the screen. A 2.39 scope picture inside it fills the screen height,
// and the letterbox bars fall outside the hole, so they are hidden.
const PW = SCREEN.w * PX, PH = Math.round(PW * 9 / 16)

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
  host.style.cssText = `width:${PW}px;height:${PH}px;background:#000;`
  const obj = new CSS3DObject(host)
  obj.position.set(0, SCREEN.y, SCREEN.z - 0.02)
  obj.scale.setScalar(1 / PX)
  obj.visible = false
  const cssScene = new THREE.Scene()
  cssScene.add(obj)

  const normalMat = screenMesh.material
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, fog: false })

  let player = null, active = false, onEnd = null, clip = null, muted = false
  const light = { color: new THREE.Color(1, 0.62, 0.38), level: 0.6 }

  function setActive(v) {
    active = v
    obj.visible = v
    host.style.display = v ? 'block' : 'none'
    screenMesh.material = v ? holeMat : normalMat
  }
  setActive(false)

  // Our own trailer is the backup: if YouTube can't load or doesn't start playing in time,
  // stop() hands the screen back to it and onEnd gets reason 'failed'.
  let watchdog = null, triedMuted = false, onAutoMuted = null
  const isRunning = () => {
    const st = player?.getPlayerState?.()
    return st === YT.PlayerState.PLAYING || st === YT.PlayerState.BUFFERING
  }
  // Browsers block autoplay WITH sound unless the click reaches the player directly, and the
  // published page's play command arrives through YouTube's loader. Muted playback is always
  // allowed, so: try with sound, then muted (the Mute button turns into "Unmute"), then give up.
  function tryMuted(reason) {
    if (!active || triedMuted || isRunning()) return
    triedMuted = true
    console.info('[yt] not started (' + reason + '), retrying muted')
    try { player.mute(); player.playVideo() } catch {}
    muted = true
    onAutoMuted?.()
  }
  // Fall back to our trailer only when YouTube really can't play. Buffering counts as progress
  // (seeking to the clip's start can take a while on a slow connection), up to 25 s in total.
  let playStart = 0
  const armWatchdog = (ms = 9000) => {
    clearTimeout(watchdog)
    watchdog = setTimeout(() => {
      if (!active) return
      const st = player?.getPlayerState?.()
      if (st === YT.PlayerState.PLAYING) return
      const waited = performance.now() - playStart
      if (st === YT.PlayerState.BUFFERING && waited < 25000) { armWatchdog(4000); return }
      if (!triedMuted && waited < 25000) { tryMuted('watchdog'); armWatchdog(7000); return }
      console.warn('[yt] giving up, state', st, 'after', Math.round(waited / 1000), 's')
      stop('failed')
    }, ms)
  }

  async function play(c, ended, opts = {}) {
    clip = c; onEnd = ended; onAutoMuted = opts.onAutoMuted; triedMuted = false
    // zoom the player so the clip's picture fills the screen edge to edge; the hole crops the rest
    obj.scale.setScalar((c.fit || 1) / PX)
    try {
      await Promise.race([loadAPI(), new Promise((_, rej) => setTimeout(() => rej(new Error('api timeout')), 8000))])
    } catch {
      onEnd = null; ended?.('failed'); return
    }
    setActive(true)
    playStart = performance.now()
    armWatchdog()
    // a fresh player every time: reusing one replays its old "ended" state straight away
    try { player?.destroy() } catch {}
    player = null
    host.innerHTML = ''
    const slotEl = document.createElement('div')
    host.appendChild(slotEl)
    const startedAt = performance.now()
    {
      player = new YT.Player(slotEl, {
        width: PW, height: PH, videoId: c.id,
        playerVars: { start: c.start, end: c.end, autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1 },
        events: {
          onReady: (e) => {
            muted ? e.target.mute() : e.target.unMute(); e.target.setVolume(100)
            // autoplay=1 already starts it; an extra playVideo() makes YouTube flash (and sometimes
            // leave) its pause indicator in the middle of the picture, so only nudge if it didn't start
            setTimeout(() => { if (active && !isRunning()) { try { e.target.playVideo() } catch {} } }, 700)
            setTimeout(() => tryMuted('no autoplay with sound'), 1800)
          },
          onStateChange: (e) => {
            console.info('[yt] state', e.data)
            if (e.data === YT.PlayerState.PLAYING) clearTimeout(watchdog)
            if (e.data === YT.PlayerState.ENDED && performance.now() - startedAt > 2500) stop('finished')
          },
          onError: (e) => { console.warn('[yt] error', e.data); stop('failed') },
        },
      })
    }
  }

  // reason: 'stopped' (user), 'finished' (reached the end time) or 'failed' (fell back)
  function stop(reason = 'stopped') {
    clearTimeout(watchdog)
    if (!active) return
    try { player?.pauseVideo() } catch {}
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
    css.domElement.style.transform = shiftPx ? `translateX(${-shiftPx}px)` : ''
    css.render(cssScene, camera)
  }
  const resize = () => css.setSize(innerWidth, innerHeight)

  // warm the API up early so the first click starts fast
  loadAPI()

  return { play, stop, isPlaying, togglePause, setMuted, render, resize, lightNow, get clip() { return clip } }
}
