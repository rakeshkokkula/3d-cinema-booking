import * as THREE from 'three'

// A made-up mass-hero trailer, drawn on a canvas every frame and shown on the screen.
// 0–4s: village sunrise "ఈ సంక్రాంతికి"   4–9s: hero walks out of the sun   9–14s: title card
const W = 1024, H = 436, LOOP = 14

const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const seg = (t, a, b) => clamp((t - a) / (b - a))

export function createTrailer() {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  const dust = Array.from({ length: 120 }, () => ({ x: Math.random() * W, y: H * 0.55 + Math.random() * H * 0.45, s: Math.random() * 2.4 + 0.6, v: Math.random() * 0.8 + 0.2 }))
  const out = { color: new THREE.Color(), level: 0 }
  let lastDraw = -1
  let cardUntil = -1, cardFrom = -1, now = 0
  // our own end card after the YouTube clip: "INTERVAL / విరామం"
  const showInterval = (secs = 7) => { cardFrom = now; cardUntil = now + secs }

  function village(t, k) {
    // sky
    const sky = g.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, `rgb(${20 + 60 * k},${18 + 30 * k},${50 + 10 * k})`)
    sky.addColorStop(0.62, `rgb(${120 + 120 * k},${60 + 70 * k},${50 + 20 * k})`)
    sky.addColorStop(1, '#1a0d0a')
    g.fillStyle = sky; g.fillRect(0, 0, W, H)
    // rising sun
    const sy = H * 0.78 - k * 110
    const sun = g.createRadialGradient(W / 2, sy, 0, W / 2, sy, 260)
    sun.addColorStop(0, 'rgba(255,240,190,1)'); sun.addColorStop(0.18, 'rgba(255,190,90,0.9)'); sun.addColorStop(1, 'rgba(255,120,40,0)')
    g.fillStyle = sun; g.fillRect(0, 0, W, H)
    // rays
    g.save(); g.translate(W / 2, sy); g.globalAlpha = 0.12 * k
    for (let i = 0; i < 18; i++) {
      g.rotate(Math.PI / 9 + Math.sin(t * 0.3) * 0.002)
      g.fillStyle = '#ffd89a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -40); g.lineTo(900, 40); g.fill()
    }
    g.restore()
    // horizon: temple gopuram, palms, huts
    g.fillStyle = '#120806'
    const gy = H * 0.8
    g.fillRect(0, gy, W, H - gy)
    const gx = 230
    for (let i = 0; i < 6; i++) { const w = 120 - i * 18; g.fillRect(gx - w / 2, gy - 20 - i * 22, w, 24) }
    g.beginPath(); g.arc(gx, gy - 150, 9, 0, Math.PI * 2); g.fill()
    for (const [px, ph] of [[760, 120], [830, 150], [900, 110], [90, 100]]) {
      g.fillRect(px - 3, gy - ph, 6, ph)
      for (let a = 0; a < 7; a++) {
        g.save(); g.translate(px, gy - ph); g.rotate(-Math.PI / 2 + (a - 3) * 0.45)
        g.beginPath(); g.ellipse(26, 0, 30, 6, 0, 0, Math.PI * 2); g.fill(); g.restore()
      }
    }
    for (const hx of [430, 520, 600]) { g.beginPath(); g.moveTo(hx - 34, gy); g.lineTo(hx - 34, gy - 24); g.lineTo(hx, gy - 52); g.lineTo(hx + 34, gy - 24); g.lineTo(hx + 34, gy); g.fill() }
    // kites in the morning sky (it is Sankranti, after all)
    for (let i = 0; i < 4; i++) {
      const kx = 140 + i * 230 + Math.sin(t * 0.8 + i) * 12, ky = 70 + (i % 2) * 40 + Math.cos(t + i) * 8
      g.save(); g.translate(kx, ky); g.rotate(Math.PI / 4 + Math.sin(t * 1.5 + i) * 0.1)
      g.fillStyle = ['#ff3b5c', '#ffd23f', '#3bd1ff', '#7cff6b'][i]; g.globalAlpha = 0.85 * k
      g.fillRect(-9, -9, 18, 18); g.restore()
    }
    g.globalAlpha = 1
  }

  function hero(cx, groundY, s, t) {
    const step = Math.sin(t * 5.2)
    g.fillStyle = '#0b0504'; g.strokeStyle = '#0b0504'; g.lineCap = 'round'
    // legs
    g.lineWidth = 15 * s
    for (const d of [1, -1]) {
      g.beginPath(); g.moveTo(cx + d * 8 * s, groundY - 92 * s); g.lineTo(cx + d * (10 + step * d * 9) * s, groundY - 4 * s); g.stroke()
    }
    // coat / lungi body with a flap
    const flap = Math.sin(t * 7) * 6 * s
    g.beginPath()
    g.moveTo(cx - 30 * s, groundY - 172 * s)
    g.lineTo(cx + 30 * s, groundY - 172 * s)
    g.lineTo(cx + 40 * s + flap, groundY - 78 * s)
    g.lineTo(cx - 40 * s - flap, groundY - 78 * s)
    g.closePath(); g.fill()
    // arms
    g.lineWidth = 12 * s
    for (const d of [1, -1]) {
      g.beginPath(); g.moveTo(cx + d * 28 * s, groundY - 166 * s); g.lineTo(cx + d * (38 - step * d * 4) * s, groundY - 98 * s); g.stroke()
    }
    // head
    g.beginPath(); g.arc(cx, groundY - 194 * s, 16 * s, 0, Math.PI * 2); g.fill()
    // towel on the shoulder, flapping in the wind
    g.beginPath()
    g.moveTo(cx + 18 * s, groundY - 174 * s)
    for (let i = 0; i <= 10; i++) {
      const u = i / 10
      g.lineTo(cx + (18 + u * 70) * s, groundY - (174 - u * 12 + Math.sin(t * 9 - u * 4) * 9 * u) * s)
    }
    for (let i = 10; i >= 0; i--) {
      const u = i / 10
      g.lineTo(cx + (18 + u * 70) * s, groundY - (164 - u * 12 + Math.sin(t * 9 - u * 4) * 9 * u) * s)
    }
    g.fill()
  }

  function teluguText(txt, y, size, alpha, color = '#fff') {
    g.globalAlpha = alpha
    g.font = `${size}px Mallanna, sans-serif`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 18
    g.fillStyle = color; g.fillText(txt, W / 2, y)
    g.shadowBlur = 0; g.globalAlpha = 1
  }

  function intervalCard(time) {
    const u = Math.min(1, (time - cardFrom) / 0.8)
    g.fillStyle = '#050304'; g.fillRect(0, 0, W, H)
    const glow = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.5)
    glow.addColorStop(0, 'rgba(120,60,10,0.45)'); glow.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = glow; g.fillRect(0, 0, W, H)
    g.globalAlpha = u
    g.textAlign = 'center'; g.textBaseline = 'middle'
    const gold = g.createLinearGradient(0, H * 0.3, 0, H * 0.6)
    gold.addColorStop(0, '#fff3c4'); gold.addColorStop(0.5, '#f2b33d'); gold.addColorStop(1, '#a8540f')
    g.shadowColor = 'rgba(255,150,40,0.8)'; g.shadowBlur = 30
    g.fillStyle = gold; g.font = '800 110px Inter, sans-serif'
    g.fillText('INTERVAL', W / 2, H * 0.42)
    g.shadowBlur = 0
    g.font = '52px Mallanna, sans-serif'; g.fillStyle = '#f4dfb0'
    g.fillText('విరామం', W / 2, H * 0.66)
    g.font = '500 18px Inter, sans-serif'; g.fillStyle = '#b9a58a'
    g.fillText('Samosa · Popcorn · Chai  —  15 minutes', W / 2, H * 0.84)
    g.globalAlpha = 1
  }

  function update(time) {
    now = time
    if (time < cardUntil) {
      out.level = 0.4; out.color.setRGB(0.95, 0.7, 0.35)
      if (time - lastDraw >= 1 / 30) { lastDraw = time; intervalCard(time); texture.needsUpdate = true }
      return out
    }
    const t = time % LOOP
    let col, lvl
    if (t < 4) {
      const k = ease(seg(t, 0, 3.6))
      lvl = 0.25 + 0.45 * k
      col = [0.55 + 0.4 * k, 0.4 + 0.25 * k, 0.4]
    } else if (t < 9) {
      lvl = 0.85; col = [1, 0.55, 0.28]
    } else {
      const f = 1 - seg(t, 9, 9.35)
      lvl = 0.45 + f * 0.55 - seg(t, 13.4, 14) * 0.4
      col = [0.95 + f * 0.05, 0.7 + f * 0.3, 0.3 + f * 0.7]
    }
    out.level = lvl; out.color.setRGB(...col)

    if (time - lastDraw < 1 / 30) return out
    lastDraw = time

    if (t < 4) {
      village(t, ease(seg(t, 0, 3.6)))
      teluguText('ఈ సంక్రాంతికి…', H * 0.42, 64, seg(t, 1.2, 2.0) * (1 - seg(t, 3.4, 4)))
      g.fillStyle = `rgba(0,0,0,${1 - seg(t, 0, 0.8)})`; g.fillRect(0, 0, W, H)
    } else if (t < 9) {
      const u = seg(t, 4, 9)
      const sky = g.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#5a1a10'); sky.addColorStop(0.6, '#e8622a'); sky.addColorStop(1, '#2a0f08')
      g.fillStyle = sky; g.fillRect(0, 0, W, H)
      const sun = g.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, 330)
      sun.addColorStop(0, 'rgba(255,250,215,1)'); sun.addColorStop(0.3, 'rgba(255,200,110,0.95)'); sun.addColorStop(1, 'rgba(255,110,30,0)')
      g.fillStyle = sun; g.fillRect(0, 0, W, H)
      g.fillStyle = '#1a0907'; g.fillRect(0, H * 0.84, W, H)
      hero(W / 2, H * 0.86 + u * 30, 0.75 + u * 0.75, time)
      // kicked-up dust
      for (const d of dust) {
        d.x += Math.sin(time + d.y) * 0.4 + d.v
        if (d.x > W) d.x = 0
        g.fillStyle = `rgba(255,200,140,${0.15 + d.s * 0.08})`
        g.beginPath(); g.arc(d.x, d.y, d.s, 0, Math.PI * 2); g.fill()
      }
      teluguText('వాడు వస్తున్నాడు…', H * 0.2, 58, seg(t, 5.6, 6.4) * (1 - seg(t, 8.5, 9)))
      // letterbox flicker at the cut
      g.fillStyle = `rgba(255,255,255,${seg(t, 8.8, 9) * 0.9})`; g.fillRect(0, 0, W, H)
    } else {
      const u = seg(t, 9, 14)
      g.fillStyle = '#050304'; g.fillRect(0, 0, W, H)
      const shake = (1 - seg(t, 9, 9.8)) * 10
      const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake
      // embers
      for (let i = 0; i < 70; i++) {
        const ex = (i * 97.3 + time * 30 * (1 + (i % 3))) % W
        const ey = H - ((i * 53.1 + time * 40 * (1 + (i % 4))) % H)
        g.fillStyle = `rgba(255,${120 + (i % 5) * 20},40,${0.3 + (i % 3) * 0.2})`
        g.fillRect(ex, ey, 2, 2)
      }
      g.save(); g.translate(sx, sy)
      const sz = 150 + u * 14
      g.font = `${sz}px Mallanna, sans-serif`
      g.textAlign = 'center'; g.textBaseline = 'middle'
      const gold = g.createLinearGradient(0, H * 0.25, 0, H * 0.65)
      gold.addColorStop(0, '#fff3c4'); gold.addColorStop(0.5, '#f2b33d'); gold.addColorStop(1, '#a8540f')
      g.shadowColor = 'rgba(255,140,30,0.9)'; g.shadowBlur = 40
      g.fillStyle = gold; g.fillText('ప్రళయం', W / 2, H * 0.43)
      g.shadowBlur = 0
      g.restore()
      g.globalAlpha = seg(t, 9.8, 10.6)
      g.font = '600 26px Inter, sans-serif'; g.fillStyle = '#e8c27a'; g.textAlign = 'center'
      g.fillText('P  R  A  L  A  Y  A  M', W / 2, H * 0.72)
      g.globalAlpha = seg(t, 10.8, 11.6)
      g.font = '500 18px Inter, sans-serif'; g.fillStyle = '#b9a58a'
      g.fillText('IN THEATRES  ·  JAN 14, 2027', W / 2, H * 0.84)
      g.globalAlpha = 1
      g.fillStyle = `rgba(255,255,255,${1 - seg(t, 9, 9.35)})`; g.fillRect(0, 0, W, H)
      g.fillStyle = `rgba(0,0,0,${seg(t, 13.4, 14)})`; g.fillRect(0, 0, W, H)
    }
    // film grain + vignette
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62)
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)')
    g.fillStyle = v; g.fillRect(0, 0, W, H)
    texture.needsUpdate = true
    return out
  }

  return { texture, update, showInterval }
}
