import './style.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/800.css'
import '@fontsource/mallanna'
import '@fontsource/yatra-one'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { buildHall, SECTIONS, SCREEN, eyeOf } from './hall.js'
import { createTrailer } from './screen.js'
import * as sfx from './audio.js'
import { confetti } from './confetti.js'
import { createYouTubeScreen } from './youtube.js'

const $ = (s) => document.querySelector(s)
const SEC = Object.fromEntries(SECTIONS.map((s) => [s.id, s]))
const FEE = 15
const MAX_SEATS = 8

// ---------- renderer / scene ----------
const canvas = $('#scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
RectAreaLightUniformsLib.init()

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x07050a)
scene.fog = new THREE.Fog(0x07050a, 45, 90)
scene.add(new THREE.AmbientLight(0x6a5878, 0.5))
const hemi = new THREE.HemisphereLight(0x8a7090, 0x1a0a0e, 0.5)
scene.add(hemi)

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.05, 200)
const OVERVIEW = { pos: new THREE.Vector3(19, 22, 29), target: new THREE.Vector3(0, 2.4, -1.5), fov: 48 }
camera.position.copy(OVERVIEW.pos)

const controls = new OrbitControls(camera, canvas)
controls.target.copy(OVERVIEW.target)
controls.enableDamping = true
controls.dampingFactor = 0.07
controls.minDistance = 4
controls.maxDistance = 60
controls.maxPolarAngle = 1.45
controls.autoRotate = true
controls.autoRotateSpeed = 0.35
controls.addEventListener('start', () => { controls.autoRotate = false })

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.82)
composer.addPass(bloom)
composer.addPass(new OutputPass())

const trailer = createTrailer()
const hall = buildHall(trailer.texture)
scene.add(hall.group)
const { seats, cushion } = hall

// ---------- YouTube on the screen (our own trailer stays the default and the backup) ----------
const qs = new URLSearchParams(location.search)
const CLIP = qs.get('yt')
  ? { id: qs.get('yt'), start: +qs.get('start') || 0, end: +qs.get('end') || undefined, fit: +qs.get('fit') || 1, title: 'YouTube video', credit: 'YouTube' }
  : { id: '7zEqrXp83e0', start: 439, end: 554.9, fit: 1.1, title: 'Salaar · Epic Interval Scene', credit: 'Hombale Films · official YouTube channel' }
const yt = createYouTubeScreen(camera, hall.screen)
function setYtUI(playing) {
  $('#ytBtn').textContent = playing ? '■ Stop video' : `▶ ${CLIP.title.split(' · ')[0]} interval`
  $('#nowPlaying').hidden = !playing
}
function playClip() {
  if (yt.isPlaying()) { yt.stop(); return }
  $('#nowPlaying').innerHTML = `<b>Now playing</b> ${CLIP.title}<small>${CLIP.credit} · streamed via YouTube</small>`
  setYtUI(true)
  // straight from the click, no await: the browser then allows sound
  yt.play(CLIP, (reason) => {
    setYtUI(false)
    if (reason === 'notready') toast('YouTube inka load avthondi, okka second lo malli click cheyyandi')
    if (reason === 'failed') toast('YouTube load avvaledu, mana trailer play avthondi')
    if (reason === 'finished') { trailer.showInterval(7); toast('INTERVAL! Samosa time'); sfx.whistle() }
  })
}
yt.prepare(CLIP)

// ---------- state ----------
const SHOWS = [
  { name: 'Morning', time: '11:00 AM', occ: 0.3 },
  { name: 'Matinee', time: '2:30 PM', occ: 0.48 },
  { name: 'First Show', time: '6:30 PM', occ: 0.7 },
  { name: 'Second Show', time: '9:45 PM', occ: 0.84 },
]
const DAY_FACTOR = [1.05, 0.8, 0.86, 1.0]
const today = new Date()
const DATES = [0, 1, 2, 3].map((i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i))
const userBooked = new Map() // "date-show" -> Set of seat indices

const state = { mode: 'overview', section: null, dateIdx: 0, showIdx: 2, selected: [], hover: -1, seatView: -1 }

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const showKey = () => `${state.dateIdx}-${state.showIdx}`

// people book in little groups, the centre fills first
function generateBooked() {
  const rnd = mulberry32(9001 + state.dateIdx * 17 + state.showIdx * 131)
  const occ = SHOWS[state.showIdx].occ * DAY_FACTOR[state.dateIdx]
  const secF = { second: 0.8, first: 1.05, balcony: 1.12, box: 0.7 }
  let run = 0, prev = null
  for (const s of seats) {
    const sameBlock = prev && prev.row === s.row && (s.box || (prev.pos.x < 0) === (s.pos.x < 0))
    if (!sameBlock) run = 0
    const centre = 1 - Math.min(1, Math.abs(s.pos.x) / 10.5)
    const p = Math.min(0.97, occ * secF[s.sec] * (0.55 + 0.9 * centre))
    if (run > 0) { s.booked = rnd() < 0.93; run-- }
    else if (rnd() < p / 2.4) { s.booked = true; run = 1 + Math.floor(rnd() * 3) }
    else s.booked = false
    prev = s
  }
  for (const i of userBooked.get(showKey()) ?? []) seats[i].booked = true
  hall.setHeads()
}

// ---------- seat colours ----------
const C = {
  sel: new THREE.Color('#36e08a'),
  booked: new THREE.Color('#2e2a34'),
  sec: Object.fromEntries(SECTIONS.map((s) => [s.id, new THREE.Color(s.color)])),
}
const tmpC = new THREE.Color()
function paintSeats() {
  for (const s of seats) {
    if (state.selected.includes(s.i)) tmpC.copy(C.sel)
    else if (s.booked) tmpC.copy(C.booked)
    else {
      tmpC.copy(C.sec[s.sec])
      if (state.hover === s.i) tmpC.lerp(new THREE.Color(1, 1, 1), 0.45)
      if (state.mode !== 'overview' && state.section && s.sec !== state.section) tmpC.multiplyScalar(0.32)
    }
    cushion.setColorAt(s.i, tmpC)
  }
  cushion.instanceColor.needsUpdate = true
}

// ---------- camera flights ----------
let flight = null
const SCREEN_TARGET = new THREE.Vector3(0, SCREEN.y - 0.2, SCREEN.z)
function fly(pos, target, { dur = 1.7, fov = camera.fov, lift = 0 } = {}) {
  flight = { p0: camera.position.clone(), t0: currentTarget.clone(), p1: pos.clone(), t1: target.clone(), f0: camera.fov, f1: fov, dur, lift, start: clock.getElapsedTime() }
  controls.enabled = false
}
const currentTarget = OVERVIEW.target.clone()
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function stepFlight(time) {
  if (!flight) return
  const k = Math.min(1, (time - flight.start) / flight.dur)
  const e = easeIO(k)
  camera.position.lerpVectors(flight.p0, flight.p1, e)
  camera.position.y += Math.sin(Math.PI * e) * flight.lift
  currentTarget.lerpVectors(flight.t0, flight.t1, e)
  camera.fov = flight.f0 + (flight.f1 - flight.f0) * e
  camera.updateProjectionMatrix()
  camera.lookAt(currentTarget)
  if (k >= 1) {
    flight = null
    if (state.mode !== 'seat') { controls.target.copy(currentTarget); controls.enabled = true; controls.update() }
  }
}

// ---------- modes ----------
let houseTarget = 1, house = 1
function goOverview() {
  state.mode = 'overview'; state.section = null; state.seatView = -1
  hall.setHeads()
  houseTarget = 1
  fly(OVERVIEW.pos, OVERVIEW.target, { dur: 1.8, fov: OVERVIEW.fov })
  sfx.whoosh(1.6)
  refreshUI()
}
function goSection(id) {
  state.mode = 'section'; state.section = id; state.seatView = -1
  hall.setHeads()
  houseTarget = 1
  const c = SEC[id].cam
  fly(new THREE.Vector3(...c.pos), new THREE.Vector3(...c.target), { dur: 1.6, fov: 46 })
  controls.autoRotate = false
  sfx.whoosh(1.4)
  refreshUI()
}
function goSeat(i, { lift = 1.2, dur = 2.0 } = {}) {
  const s = seats[i]
  state.mode = 'seat'; state.section = s.sec; state.seatView = i
  hall.setHeads(s)
  houseTarget = 0.28
  look.x = look.y = look.tx = look.ty = 0
  fly(eyeOf(s), SCREEN_TARGET, { dur, fov: s.box ? 44 : 54, lift })
  controls.autoRotate = false
  sfx.whoosh(dur)
  refreshUI()
}

// ---------- selection ----------
function toggleSeat(i) {
  const s = seats[i]
  if (s.booked) { toast(`${s.label} already book ayyindi`); sfx.nope(); return }
  const at = state.selected.indexOf(i)
  if (at >= 0) { state.selected.splice(at, 1); sfx.unpop() }
  else {
    if (state.selected.length && seats[state.selected[0]].sec !== s.sec) state.selected = [] // one section per booking
    if (state.selected.length >= MAX_SEATS) { toast(`Okesari ${MAX_SEATS} seats varake`); sfx.nope(); return }
    state.selected.push(i); sfx.pop()
    // the first seat you pick: sit in it straight away
    if (state.selected.length === 1) setTimeout(() => { if (state.selected.includes(i) && state.mode === 'section') goSeat(i) }, 350)
  }
  refreshUI()
}

function upgradeToBox() {
  const n = Math.max(1, state.selected.length)
  // best free run of n recliners, middle first
  const box = seats.filter((s) => s.box)
  const order = [3, 4, 2, 5, 1, 6, 0, 7]
  let pick = null
  for (const row of [0, 1]) {
    const rowSeats = box.slice(row * 8, row * 8 + 8)
    for (const start of order) {
      const run = []
      for (let k = 0; k < n; k++) {
        const s = rowSeats[start + k]
        if (!s || s.booked) break
        run.push(s.i)
      }
      if (run.length === n) { pick = run; break }
    }
    if (pick) break
  }
  if (!pick) {
    const free = box.filter((s) => !s.booked).slice(0, n).map((s) => s.i)
    if (free.length < n) { toast('Box full ayyindi, sorry!'); sfx.nope(); return }
    pick = free
  }
  state.selected = pick
  sfx.pop()
  goSeat(pick[0], { lift: 3.5, dur: 2.6 })
}

function book() {
  if (!state.selected.length) return
  const key = showKey()
  if (!userBooked.has(key)) userBooked.set(key, new Set())
  const sec = SEC[seats[state.selected[0]].sec]
  const labels = state.selected.map((i) => seats[i].label)
  const total = state.selected.length * (sec.price + FEE)
  for (const i of state.selected) { seats[i].booked = true; userBooked.get(key).add(i) }
  hall.setHeads()
  $('#tDate').textContent = DATES[state.dateIdx].toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  $('#tShow').textContent = `${SHOWS[state.showIdx].name} · ${SHOWS[state.showIdx].time}`
  $('#tSec').textContent = sec.name
  $('#tTotal').textContent = `₹${total}`
  $('#tSeats').textContent = labels.join(', ')
  state.selected = []
  $('#ticket').hidden = false
  confetti($('#confetti'))
  sfx.whistle()
  refreshUI()
}

// ---------- UI ----------
function renderStatic() {
  $('#dates').innerHTML = DATES.map((d, i) => `<button class="chip" data-date="${i}"><small>${i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}</small>${d.getDate()} ${d.toLocaleDateString('en-IN', { month: 'short' })}</button>`).join('')
  $('#shows').innerHTML = SHOWS.map((s, i) => `<button class="chip" data-show="${i}"><b>${s.time}</b><small>${s.name}<em data-fast="${i}"></em></small></button>`).join('')
  $('#sections').innerHTML = SECTIONS.map((s) => `<button class="sec" data-sec="${s.id}" style="--c:${s.color}"><i></i><span><b>${s.name}</b><small><span class="te">${s.te}</span> · ${s.rows}</small></span><span class="price">₹${s.price}<small data-left="${s.id}"></small></span></button>`).join('')
}

function refreshUI() {
  document.querySelectorAll('[data-date]').forEach((b) => b.classList.toggle('on', +b.dataset.date === state.dateIdx))
  document.querySelectorAll('[data-show]').forEach((b) => b.classList.toggle('on', +b.dataset.show === state.showIdx))
  document.querySelectorAll('[data-fast]').forEach((e) => { e.textContent = SHOWS[+e.dataset.fast].occ * DAY_FACTOR[state.dateIdx] > 0.8 ? 'Fast filling' : '' })
  document.querySelectorAll('[data-sec]').forEach((b) => b.classList.toggle('on', b.dataset.sec === state.section))
  for (const s of SECTIONS) {
    const all = seats.filter((x) => x.sec === s.id)
    const left = all.filter((x) => !x.booked).length
    const el = document.querySelector(`[data-left="${s.id}"]`)
    el.textContent = left === 0 ? 'Housefull' : `${left} left`
    el.classList.toggle('low', left / all.length < 0.2)
  }

  const n = state.selected.length
  const cartOpen = n > 0 && state.mode !== 'overview'
  $('#cart').hidden = !cartOpen
  document.body.classList.toggle('cart-open', cartOpen)
  if (n) {
    const sec = SEC[seats[state.selected[0]].sec]
    $('#seatChips').innerHTML = state.selected.map((i) => `<span>${seats[i].label}</span>`).join('')
    $('#lineTickets').textContent = `${n} × ${sec.name} (₹${sec.price})`
    $('#sumTickets').textContent = `₹${n * sec.price}`
    $('#sumFee').textContent = `₹${n * FEE}`
    $('#sumTotal').textContent = `₹${n * (sec.price + FEE)}`
    $('#bookBtn').textContent = `Book ${n} seat${n > 1 ? 's' : ''} · ₹${n * (sec.price + FEE)}`
  }
  $('#viewBtn').textContent = state.mode === 'seat' ? 'Inka seats add cheyyandi' : 'Ee seat nunchi chudandi'

  const seated = state.mode === 'seat'
  document.body.classList.toggle('seated', seated)
  $('#seatbar').hidden = !seated
  if (seated) {
    const s = seats[state.seatView]
    $('#whereLabel').textContent = `${s.label} · ${SEC[s.sec].name}`
    const [stars, words] = seatVerdict(s)
    $('#stars').textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars)
    $('#verdict').textContent = words
  }
  const canUpgrade = seated && n > 0 && seats[state.selected[0]].sec !== 'box'
  $('#upgrade').hidden = !canUpgrade
  if (canUpgrade) {
    const extra = SEC.box.price - SEC[seats[state.selected[0]].sec].price
    $('#upPrice').textContent = `+₹${extra} per seat · ${n} seat${n > 1 ? 's' : ''} = +₹${extra * n}`
  }
  $('#hint').textContent = state.mode === 'overview' ? 'Section click cheyyandi · drag chesi hall chudandi' : 'Seat click cheyyandi · mee seat nunchi view chupistham'
  paintSeats()
}

// how good is the view from this seat?
function seatVerdict(s) {
  const eye = eyeOf(s)
  const d = eye.distanceTo(SCREEN_TARGET)
  const angle = Math.abs(Math.atan2(eye.x, d))
  if (s.box) return [5, 'VIP view, recliner lo relax']
  if (d < 10) return [2, 'Mundu row: medaki noppi guarantee']
  if (angle > 0.3) return [3, 'Side angle, konchem tilt avvali']
  if (d > 27) return [4, 'Dooram, kani full screen kanipisthundi']
  if (angle < 0.12 && d > 13 && d < 24) return [5, 'Perfect seat! Center lo unnaru']
  return [4, 'Manchi view']
}

let toastTimer
function toast(msg) {
  const t = $('#toast')
  t.textContent = msg; t.classList.add('show')
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2000)
}

renderStatic()
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-date]'), sh = e.target.closest('[data-show]'), sc = e.target.closest('[data-sec]')
  if (d || sh) {
    if (d) state.dateIdx = +d.dataset.date
    if (sh) state.showIdx = +sh.dataset.show
    state.selected = []
    generateBooked()
    sfx.tick()
    if (state.mode === 'seat') goSection(state.section)
    refreshUI()
  }
  if (sc) goSection(sc.dataset.sec)
})
$('#viewBtn').onclick = () => {
  if (state.mode === 'seat') goSection(state.section)
  else if (state.selected.length) goSeat(state.selected[state.selected.length - 1])
}
$('#bookBtn').onclick = book
$('#backBtn').onclick = () => goSection(state.section)
$('#upBtn').onclick = upgradeToBox
$('#overviewBtn').onclick = goOverview
$('#ytBtn').onclick = playClip
setYtUI(false)
$('#doneBtn').onclick = () => { $('#ticket').hidden = true; goOverview() }
// one mute for everything: the YouTube clip and our own sounds
function setMuteUI(m) {
  $('#soundBtn').textContent = m ? 'Unmute' : 'Mute'
  $('#soundBtn').classList.toggle('muted', m)
}
function toggleMute() {
  const m = !sfx.isMuted()
  sfx.setMuted(m); yt.setMuted(m)
  setMuteUI(m)
  toast(m ? 'Sound off' : 'Sound on')
}
$('#soundBtn').onclick = toggleMute
addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { toggleMute(); return }
  if (e.key !== 'Escape') return
  if (!$('#ticket').hidden) { $('#ticket').hidden = true; return }
  if (state.mode === 'seat') goSection(state.section)
  else if (state.mode === 'section') goOverview()
})

// ---------- picking ----------
const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const tip = $('#tip')
let down = null
const look = { x: 0, y: 0, tx: 0, ty: 0 }

function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  const hit = ray.intersectObject(cushion, false)[0]
  return hit ? hit.instanceId : -1
}

canvas.addEventListener('pointermove', (e) => {
  if (state.mode === 'seat') {
    look.tx = ((e.clientX / innerWidth) * 2 - 1) * 0.35
    look.ty = -((e.clientY / innerHeight) * 2 - 1) * 0.16
    tip.hidden = true
    return
  }
  if (flight || e.buttons) { tip.hidden = true; return }
  const i = pick(e)
  if (i !== state.hover) {
    state.hover = i
    if (i >= 0) sfx.tick()
    paintSeats()
  }
  canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'
  if (i >= 0) {
    const s = seats[i], sec = SEC[s.sec]
    tip.innerHTML = s.booked ? `<b>${s.label}</b><span class="x">Booked</span>` : `<b>${s.label}</b>${sec.name} · ₹${sec.price}`
    tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'
    tip.hidden = false
  } else tip.hidden = true
})
canvas.addEventListener('pointerleave', () => { tip.hidden = true; state.hover = -1; paintSeats() })
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY } })
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || flight) return
  down = null
  if (state.mode === 'seat') return
  const i = pick(e)
  if (i < 0) return
  const s = seats[i]
  if (state.mode === 'overview' || s.sec !== state.section) { goSection(s.sec); return }
  toggleSeat(i)
})

// ---------- loop ----------
const clock = new THREE.Clock()
const lookTarget = new THREE.Vector3()
let viewShift = 0
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  const time = clock.getElapsedTime()

  const scr = yt.isPlaying() ? yt.lightNow(time) : trailer.update(time)
  hall.update(time, scr, state.mode === 'seat', dt)
  house += (houseTarget - house) * Math.min(1, dt * 1.6)
  hall.setHouse(house)
  hemi.intensity = 0.15 + 0.35 * house
  hall.seatGlow.value = 0.06 + (state.mode === 'overview' ? 0.5 : 0.32) * house
  hall.cullWalls(camera.position)
  // keep the hall centred in the space beside the panel
  const shiftTarget = state.mode !== 'seat' && innerWidth > 760 ? -Math.min(170, innerWidth * 0.2) : 0
  viewShift += (shiftTarget - viewShift) * Math.min(1, dt * 3)
  if (Math.abs(viewShift) > 0.5) camera.setViewOffset(innerWidth, innerHeight, viewShift, 0, innerWidth, innerHeight)
  else camera.clearViewOffset()

  if (flight) stepFlight(time)
  else if (state.mode === 'seat') {
    // gently look around from your seat
    look.x += (look.tx - look.x) * Math.min(1, dt * 3)
    look.y += (look.ty - look.y) * Math.min(1, dt * 3)
    const eye = camera.position
    const dir = SCREEN_TARGET.clone().sub(eye)
    const dist = dir.length()
    const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize()
    lookTarget.copy(SCREEN_TARGET).addScaledVector(right, look.x * dist).addScaledVector(camera.up, look.y * dist)
    camera.lookAt(lookTarget)
  } else {
    controls.update()
    currentTarget.copy(controls.target)
  }

  composer.render()
  yt.render(viewShift)
  requestAnimationFrame(frame)
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(innerWidth, innerHeight)
  yt.resize()
})

generateBooked()
refreshUI()
camera.lookAt(OVERVIEW.target)
// draw the trailer once fonts are in, then reveal
requestAnimationFrame(frame)
const reveal = () => $('#loader').classList.add('gone')
Promise.race([
  Promise.all(['64px Mallanna', '800 40px Inter'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 1500)),
]).finally(() => setTimeout(reveal, 250))

// hooks for scripted reel capture
window.__theatre = {
  overview: goOverview,
  section: goSection,
  seat: (label) => { const s = seats.find((x) => x.label === label); if (s) { if (!state.selected.includes(s.i)) { if (s.booked) s.booked = false; state.selected.push(s.i) } refreshUI(); goSeat(s.i) } },
  select: (label) => { const s = seats.find((x) => x.label === label); if (s) toggleSeat(s.i) },
  upgrade: upgradeToBox,
  book,
  show: (i) => { state.showIdx = i; state.selected = []; generateBooked(); refreshUI() },
  state,
  play: playClip,
  stopVideo: () => yt.stop(),
  ytTime: () => yt.time(),
  mute: toggleMute,
  _debug: { scene, camera, THREE },
}
