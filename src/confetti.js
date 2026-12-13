// Paper confetti over the page, like papers thrown at the screen on the first day.
export function confetti(canvas, duration = 3200) {
  const g = canvas.getContext('2d')
  const dpr = Math.min(devicePixelRatio, 2)
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr
  g.scale(dpr, dpr)
  const colors = ['#ffd23f', '#ff3b5c', '#ffffff', '#3bd1ff', '#7cff6b', '#ff9f1c']
  const bits = Array.from({ length: 220 }, () => ({
    x: Math.random() * innerWidth,
    y: -20 - Math.random() * innerHeight * 0.6,
    w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
    vx: (Math.random() - 0.5) * 1.6, vy: 1.5 + Math.random() * 2.5,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.25,
    c: colors[(Math.random() * colors.length) | 0], p: Math.random() * 6,
  }))
  const start = performance.now()
  canvas.hidden = false
  function frame(now) {
    const t = now - start
    g.clearRect(0, 0, innerWidth, innerHeight)
    const fade = Math.min(1, (duration - t) / 600)
    for (const b of bits) {
      b.x += b.vx + Math.sin(t / 300 + b.p) * 0.8; b.y += b.vy; b.r += b.vr
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.abs(Math.cos(t / 200 + b.p)))
      g.globalAlpha = Math.max(0, fade); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h)
      g.restore()
    }
    if (t < duration) requestAnimationFrame(frame)
    else { g.clearRect(0, 0, innerWidth, innerHeight); canvas.hidden = true }
  }
  requestAnimationFrame(frame)
}
