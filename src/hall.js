import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Hall size (metres). The audience faces -z, the screen is at the front.
export const HALL = { w: 12.5, zFront: -18.2, zBack: 17.4, ceil: 13 }
export const SCREEN = { z: -17.4, y: 4.9, w: 15, h: 6.38 }

export const SECTIONS = [
  { id: 'second', name: 'Second Class', te: 'సెకండ్ క్లాస్', price: 110, color: '#8a44d8',
    rows: 'A – E', cam: { pos: [10.6, 5.2, -14.2], target: [0, 0.4, -5.5] } },
  { id: 'first', name: 'First Class', te: 'ఫస్ట్ క్లాస్', price: 150, color: '#c9283a',
    rows: 'F – N', cam: { pos: [-10.8, 7.2, -7.5], target: [0.5, 1.0, 2.2] } },
  { id: 'balcony', name: 'Balcony', te: 'బాల్కనీ', price: 175, color: '#3a5fd0',
    rows: 'P – U', cam: { pos: [10.8, 9.8, -3.5], target: [0, 5.8, 10] } },
  { id: 'box', name: 'Box', te: 'బాక్స్', price: 350, color: '#c9922e',
    rows: 'Recliners', cam: { pos: [-8.5, 11.6, 3.5], target: [0, 8.2, 15] } },
]

// ---------- textures made in code ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

function wallTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#2a1218'); grd.addColorStop(1, '#3a161e')
    g.fillStyle = grd; g.fillRect(0, 0, w, h)
    // fabric acoustic panels
    for (let x = 0; x < w; x += 128) {
      const pg = g.createLinearGradient(x, 0, x + 128, 0)
      pg.addColorStop(0, 'rgba(0,0,0,0.45)'); pg.addColorStop(0.08, 'rgba(255,255,255,0.03)')
      pg.addColorStop(0.5, 'rgba(255,255,255,0.06)'); pg.addColorStop(0.92, 'rgba(0,0,0,0.05)')
      pg.addColorStop(1, 'rgba(0,0,0,0.5)')
      g.fillStyle = pg; g.fillRect(x, 0, 128, h)
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,200'},${Math.random() * 0.05})`
      g.fillRect(Math.random() * w, Math.random() * h, 1, 2)
    }
  }, [12, 2])
}

function carpetTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3b0f19'; g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(214,160,70,0.18)'; g.lineWidth = 2
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
      g.beginPath(); g.moveTo(x + 32, y + 8); g.lineTo(x + 56, y + 32); g.lineTo(x + 32, y + 56); g.lineTo(x + 8, y + 32); g.closePath(); g.stroke()
    }
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`
      g.fillRect(Math.random() * w, Math.random() * h, 1, 1)
    }
  }, [12, 12])
}

function signTexture() {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#04150a'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#4dff8a'
    g.font = '800 40px Inter, sans-serif'; g.textAlign = 'center'
    g.fillText('EXIT', w / 2, 44)
    g.font = '30px Mallanna, sans-serif'
    g.fillText('నిష్క్రమణ', w / 2, 82)
  })
}

function dotTexture() {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64)
  })
}

// ---------- seat layout ----------
function layoutSeats() {
  const seats = []
  const add = (label, row, num, sec, x, y, z, box = false) => {
    const yaw = Math.atan2(x, -SCREEN.z + z) // turn each seat slightly toward the screen
    seats.push({ i: seats.length, label, row, num, sec, box, pos: new THREE.Vector3(x, y, z), yaw, booked: false })
  }
  // Stalls: rows A–N, 30 seats each with a centre aisle, gently curved toward the screen
  const stallRows = 'ABCDEFGHIJKLMN'
  for (let r = 0; r < stallRows.length; r++) {
    const sec = r < 5 ? 'second' : 'first'
    const z0 = -9.5 + r * 1.05 + (r >= 5 ? 0.9 : 0)
    const y = r * 0.17 + (r >= 5 ? 0.15 : 0)
    for (let i = 0; i < 30; i++) {
      const j = i % 15
      const x = i < 15 ? -10.0 + j * 0.62 : 1.32 + j * 0.62
      add(stallRows[r] + (i + 1), stallRows[r], i + 1, sec, x, y, z0 - x * x * 0.003)
    }
  }
  // Balcony: rows P–U, steep
  const balRows = 'PQRSTU'
  for (let r = 0; r < balRows.length; r++) {
    const z0 = 7.2 + r * 1.1, y = 4.8 + r * 0.42
    for (let i = 0; i < 28; i++) {
      const j = i % 14
      const x = i < 14 ? -9.4 + j * 0.62 : 1.34 + j * 0.62
      add(balRows[r] + (i + 1), balRows[r], i + 1, 'balcony', x, y, z0 - x * x * 0.003)
    }
  }
  // Box: 2 rows of 8 recliners at the very back
  const xs = [-5.1, -4.0, -2.9, -1.8, 1.8, 2.9, 4.0, 5.1]
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 8; i++) {
      const n = r * 8 + i + 1
      add('BOX ' + n, 'BOX', n, 'box', xs[i], 7.75 + r * 0.55, 14.2 + r * 1.55, true)
    }
  }
  return seats
}

export const BALCONY_FRONT_Z = 6.45
export const STALL_ROW_Z = (r) => -9.5 + r * 1.05 + (r >= 5 ? 0.9 : 0)

// ---------- build ----------
export function buildHall(screenTexture) {
  const group = new THREE.Group()
  const { w: W, zFront: ZF, zBack: ZB, ceil: CEIL } = HALL
  const L = ZB - ZF

  const M = {
    wall: new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.92 }),
    carpet: new THREE.MeshStandardMaterial({ map: carpetTexture(), roughness: 0.96 }),
    riser: new THREE.MeshStandardMaterial({ color: 0x24090f, roughness: 0.9 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0x0d0a12, roughness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0a0e, roughness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.85, roughness: 0.32 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1c1a21, metalness: 0.6, roughness: 0.45 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: 0x6a0b17, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(0xff5a6e), sheenRoughness: 0.45 }),
    sconce: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb062, emissiveIntensity: 2.4 }),
    strip: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc46a, emissiveIntensity: 1.8 }),
    aisle: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7fb6ff, emissiveIntensity: 2.2 }),
    exit: new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false }),
    head: new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.85 }),
  }
  // the house lights dim when you "sit down"
  const dimmable = [
    { mat: M.sconce, base: 2.4 }, { mat: M.strip, base: 1.8 }, { mat: M.aisle, base: 2.2, min: 0.6 },
  ]

  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m }
  // things mounted on a wall vanish with that wall when the camera looks in from outside it
  const wallItems = []
  const onWall = (obj, side) => { wallItems.push({ obj, side }); return obj }
  function cullWalls(cam) {
    for (const { obj, side } of wallItems) {
      obj.visible = side === 'left' ? cam.x > -W : side === 'right' ? cam.x < W : side === 'ceil' ? cam.y < CEIL : cam.z < ZB
    }
  }

  // shell: every surface faces inward so the camera can look in from outside (dollhouse view)
  const side = new THREE.PlaneGeometry(L, CEIL)
  mesh(side, M.wall, -W, CEIL / 2, (ZF + ZB) / 2).rotation.y = Math.PI / 2
  mesh(side, M.wall, W, CEIL / 2, (ZF + ZB) / 2).rotation.y = -Math.PI / 2
  const endWall = new THREE.PlaneGeometry(2 * W, CEIL)
  mesh(endWall, M.dark, 0, CEIL / 2, ZF)
  mesh(endWall, M.wall, 0, CEIL / 2, ZB).rotation.y = Math.PI
  mesh(new THREE.PlaneGeometry(2 * W, L), M.ceiling, 0, CEIL, (ZF + ZB) / 2).rotation.x = Math.PI / 2
  mesh(new THREE.PlaneGeometry(2 * W, L), M.carpet, 0, 0, (ZF + ZB) / 2).rotation.x = -Math.PI / 2

  // stage + screen
  mesh(new THREE.BoxGeometry(18, 1.0, 2.6), M.wood, 0, 0.5, -16.9)
  mesh(new THREE.BoxGeometry(18.2, 0.06, 0.08), M.strip, 0, 1.02, -15.6)
  mesh(new THREE.PlaneGeometry(SCREEN.w + 1.0, SCREEN.h + 0.9), M.dark, 0, SCREEN.y, SCREEN.z - 0.04)
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false, color: new THREE.Color(0.95, 0.95, 0.95) })
  const screen = mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat, 0, SCREEN.y, SCREEN.z)

  // curtains with folds
  const curtainGeo = new THREE.PlaneGeometry(3.4, 9.4, 64, 1)
  const cp = curtainGeo.attributes.position
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 7.5) * 0.12 + Math.sin(cp.getX(i) * 2.3) * 0.06)
  curtainGeo.computeVertexNormals()
  mesh(curtainGeo, M.velvet, -9.6, 4.9, -17.0)
  mesh(curtainGeo, M.velvet, 9.6, 4.9, -17.0)
  const valGeo = new THREE.PlaneGeometry(23, 1.7, 160, 1)
  const vp = valGeo.attributes.position
  for (let i = 0; i < vp.count; i++) vp.setZ(i, Math.sin(vp.getX(i) * 6) * 0.1)
  valGeo.computeVertexNormals()
  mesh(valGeo, M.velvet, 0, 9.35, -16.9)
  mesh(new THREE.BoxGeometry(23, 0.08, 0.1), M.gold, 0, 8.5, -16.8)
  mesh(new THREE.BoxGeometry(23, 0.05, 0.05), M.strip, 0, 10.22, -16.85)
  // proscenium pillars
  for (const s of [-1, 1]) {
    mesh(new THREE.BoxGeometry(1.4, 11, 0.7), M.wall, s * 11.8, 5.5, -16.8)
    mesh(new THREE.BoxGeometry(0.08, 10.4, 0.1), M.gold, s * 11.1, 5.5, -16.4)
  }

  // stall steps (merged)
  const steps = []
  for (let r = 0; r < 14; r++) {
    const z = STALL_ROW_Z(r)
    const y = r * 0.17 + (r >= 5 ? 0.15 : 0)
    const front = z - 0.75 - (r === 5 ? 0.9 : 0)
    const back = r === 13 ? BALCONY_FRONT_Z : STALL_ROW_Z(r + 1) - 0.75
    const g = new THREE.BoxGeometry(2 * W, y + 1, back - front)
    g.translate(0, (y - 1) / 2, (front + back) / 2)
    steps.push(g)
  }
  mesh(mergeGeometries(steps), M.carpet)

  // aisle step lights
  const aisleGeo = new THREE.BoxGeometry(0.16, 0.05, 0.05)
  const aisleLights = []
  for (let r = 0; r < 14; r++) {
    const z = STALL_ROW_Z(r) - 0.75, y = r * 0.17 + (r >= 5 ? 0.15 : 0)
    for (const x of [-1.1, 1.1, -10.6, 10.6]) aisleLights.push(aisleGeo.clone().translate(x, y + 0.04, z))
  }

  // under-balcony wall with doors + exit signs
  const fascia = mesh(new THREE.PlaneGeometry(2 * W, 5.0), M.wall, 0, 2.5, BALCONY_FRONT_Z - 0.02)
  fascia.rotation.y = Math.PI // face the screen
  for (const x of [-7.5, 7.5]) {
    mesh(new THREE.BoxGeometry(1.8, 2.4, 0.06), M.dark, x, 1.2 + 2.2 * 0.17, BALCONY_FRONT_Z - 0.06)
    const s = mesh(new THREE.PlaneGeometry(0.9, 0.34), M.exit, x, 3.2 + 2.2 * 0.17, BALCONY_FRONT_Z - 0.1)
    s.rotation.y = Math.PI
  }
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.PlaneGeometry(0.9, 0.34), M.exit, s * (W - 0.03), 3.4, -13)
    e.rotation.y = -s * Math.PI / 2
    onWall(e, s < 0 ? 'left' : 'right')
  }

  // balcony tiers
  const bal = []
  for (let r = 0; r < 6; r++) {
    const z = 7.2 + r * 1.1, y = 4.8 + r * 0.42
    const front = r === 0 ? BALCONY_FRONT_Z : z - 0.6
    const g = new THREE.BoxGeometry(2 * W, y - 4.0, z + 0.5 - front)
    g.translate(0, (y + 4.0) / 2, (front + z + 0.5) / 2)
    bal.push(g)
    for (const x of [-0.95, 0.95, -10.2, 10.2]) aisleLights.push(aisleGeo.clone().translate(x, y + 0.04, z - 0.6))
  }
  // box platforms (raised) behind a gold rail
  for (let r = 0; r < 2; r++) {
    const z = 14.2 + r * 1.55, y = 7.75 + r * 0.55
    const front = r === 0 ? 7.2 + 5 * 1.1 + 0.5 : 14.2 + 0.78
    const back = r === 1 ? ZB : 14.2 + 0.78
    const g = new THREE.BoxGeometry(2 * W, y - 4.0, back - front)
    g.translate(0, (y + 4.0) / 2, (front + back) / 2)
    bal.push(g)
  }
  mesh(mergeGeometries(bal), M.carpet)
  mesh(mergeGeometries(aisleLights), M.aisle)

  // balcony parapet + glowing trim
  mesh(new THREE.BoxGeometry(2 * W, 1.0, 0.28), M.wall, 0, 5.3, BALCONY_FRONT_Z)
  mesh(new THREE.BoxGeometry(2 * W, 0.07, 0.34), M.gold, 0, 5.82, BALCONY_FRONT_Z)
  mesh(new THREE.BoxGeometry(2 * W, 0.05, 0.05), M.strip, 0, 4.78, BALCONY_FRONT_Z - 0.16)
  // box rail
  mesh(new THREE.BoxGeometry(13, 0.06, 0.06), M.gold, 0, 8.3, 13.35)
  for (let x = -6.5; x <= 6.5; x += 1.3) mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), M.gold, x, 8.05, 13.35)
  mesh(new THREE.BoxGeometry(13, 0.04, 0.04), M.strip, 0, 7.82, 13.3)

  // projector ports on the back wall
  const port = mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ color: 0xfff2d8, toneMapped: false }), 0, 10.6, ZB - 0.02)
  port.rotation.y = Math.PI
  onWall(port, 'back')
  for (const x of [-1.4, 1.4]) { const p = mesh(new THREE.CircleGeometry(0.16, 24), M.dark, x, 10.6, ZB - 0.02); p.rotation.y = Math.PI }

  // wall sconces + ceiling coves
  const sconceGeo = new THREE.CylinderGeometry(0.16, 0.24, 0.7, 16, 1, true, 0, Math.PI)
  const lights = []
  for (const s of [-1, 1]) {
    for (const z of [-12, -6, 0, 9, 14.5]) {
      const y = z > 6 ? 9.6 : 5.8
      const m = mesh(sconceGeo, M.sconce, s * (W - 0.02), y, z)
      m.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2
      onWall(m, s < 0 ? 'left' : 'right')
    }
    onWall(mesh(new THREE.BoxGeometry(0.1, 0.06, L - 1), M.strip, s * (W - 0.3), CEIL - 0.6, (ZF + ZB) / 2), s < 0 ? 'left' : 'right')
  }
  for (const [x, y, z, int] of [[-9, 6, -9, 9], [9, 6, -9, 9], [-9, 6, 1, 9], [9, 6, 1, 9], [-8, 10, 11, 7], [8, 10, 11, 7], [0, 11.5, 15, 6]]) {
    const pl = new THREE.PointLight(0xffb36b, int, 16, 1.6)
    pl.position.set(x, y, z); group.add(pl)
    lights.push({ light: pl, base: int })
  }

  // ceiling "stars"
  const starGeo = new THREE.BufferGeometry()
  const sp = []
  for (let i = 0; i < 420; i++) sp.push((Math.random() * 2 - 1) * (W - 0.8), CEIL - 0.05, ZF + 3 + Math.random() * (L - 4))
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3))
  const dot = dotTexture()
  const starMat = new THREE.PointsMaterial({ size: 0.09, map: dot, color: 0xffe2b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  onWall(group.add(new THREE.Points(starGeo, starMat)).children.at(-1), 'ceil')

  // projector beam
  const portPos = new THREE.Vector3(0, 10.6, ZB - 0.1)
  const scrPos = new THREE.Vector3(0, SCREEN.y, SCREEN.z + 0.05)
  const len = portPos.distanceTo(scrPos)
  const beamGeo = new THREE.ConeGeometry(SCREEN.h / 2, len, 48, 1, true)
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(1, 0.9, 0.7) }, uOp: { value: 0.12 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOp; varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a = uOp * pow(e, 2.5) * (0.25 + 0.75 * vH);
      gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  })
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.position.copy(portPos).add(scrPos).multiplyScalar(0.5)
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), portPos.clone().sub(scrPos).normalize())
  beam.scale.x = SCREEN.w / SCREEN.h
  group.add(beam)

  // dust in the beam
  const DUST = 700
  const dustGeo = new THREE.BufferGeometry()
  const dp = new Float32Array(DUST * 3), seeds = []
  for (let i = 0; i < DUST; i++) {
    const t = Math.random(), a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random())
    seeds.push({ t, a, r, s: Math.random() * 10 })
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3))
  const dustMat = new THREE.PointsMaterial({ size: 0.05, map: dot, color: 0xffe9c8, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  group.add(dust)
  const tmp = new THREE.Vector3()
  function updateDust(time) {
    for (let i = 0; i < DUST; i++) {
      const d = seeds[i]
      const t = (d.t + time * 0.004) % 1
      tmp.lerpVectors(portPos, scrPos, t)
      const rad = d.r * t * 0.92
      dp[i * 3] = tmp.x + Math.cos(d.a + time * 0.05) * rad * SCREEN.w / 2 + Math.sin(time * 0.3 + d.s) * 0.08
      dp[i * 3 + 1] = tmp.y + Math.sin(d.a + time * 0.05) * rad * SCREEN.h / 2 + Math.cos(time * 0.25 + d.s) * 0.08
      dp[i * 3 + 2] = tmp.z
    }
    dustGeo.attributes.position.needsUpdate = true
  }

  // light spilling off the screen into the hall
  const screenLight = new THREE.RectAreaLight(0xffffff, 2, SCREEN.w, SCREEN.h)
  screenLight.position.set(0, SCREEN.y, SCREEN.z + 0.1)
  screenLight.lookAt(0, SCREEN.y, 0)
  group.add(screenLight)

  // ---------- seats ----------
  const seats = layoutSeats()
  const cushionGeo = mergeGeometries([
    new THREE.BoxGeometry(0.5, 0.11, 0.46).translate(0, 0.45, -0.02),
    new THREE.BoxGeometry(0.5, 0.62, 0.1).rotateX(0.14).translate(0, 0.81, 0.24),
  ])
  const frameGeo = mergeGeometries([
    new THREE.BoxGeometry(0.05, 0.56, 0.5).translate(-0.28, 0.28, 0.02),
    new THREE.BoxGeometry(0.05, 0.56, 0.5).translate(0.28, 0.28, 0.02),
    new THREE.BoxGeometry(0.08, 0.05, 0.5).translate(-0.28, 0.64, 0),
    new THREE.BoxGeometry(0.08, 0.05, 0.5).translate(0.28, 0.64, 0),
    new THREE.BoxGeometry(0.52, 0.68, 0.04).rotateX(0.14).translate(0, 0.81, 0.31),
  ])
  const cushionMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.78, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5 })
  const seatGlow = { value: 0.3 }
  cushionMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = seatGlow
    sh.fragmentShader = 'uniform float uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * uGlow;\n#endif')
  }
  const cushion = new THREE.InstancedMesh(cushionGeo, cushionMat, seats.length)
  const frame = new THREE.InstancedMesh(frameGeo, M.frame, seats.length)
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)
  for (const s of seats) {
    q.setFromAxisAngle(Y, s.yaw)
    sc.set(s.box ? 1.7 : 1, s.box ? 1.12 : 1, s.box ? 1.35 : 1)
    mat4.compose(s.pos, q, sc)
    s.matrix = mat4.clone()
    cushion.setMatrixAt(s.i, mat4); frame.setMatrixAt(s.i, mat4)
    cushion.setColorAt(s.i, new THREE.Color(1, 1, 1))
  }
  group.add(cushion, frame)

  // side tables between box recliners
  for (const s of seats.filter((s) => s.box && (s.num % 8 === 4 || s.num % 8 === 5))) {
    mesh(new THREE.BoxGeometry(0.3, 0.55, 0.4), M.wood, s.pos.x + (s.num % 8 === 4 ? 0.62 : -0.62), s.pos.y + 0.28, s.pos.z)
  }

  // audience heads for booked seats
  const headGeo = mergeGeometries([
    new THREE.SphereGeometry(0.105, 14, 10).scale(1, 1.15, 1.05).translate(0, 1.2, 0.12),
    new THREE.CapsuleGeometry(0.1, 0.26, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.97, 0.15),
  ])
  const heads = new THREE.InstancedMesh(headGeo, M.head, seats.length)
  heads.count = 0
  group.add(heads)
  const jitter = seats.map((s) => ({ x: (Math.sin(s.i * 12.9) * 0.5) * 0.06, sc: 0.92 + ((Math.sin(s.i * 78.2) + 1) / 2) * 0.16 }))
  // `near` = the seat you are sitting in: hide the heads right beside you
  function setHeads(near = null) {
    let n = 0
    const m = new THREE.Matrix4(), off = new THREE.Matrix4()
    for (const s of seats) {
      if (!s.booked) continue
      if (near && s.pos.distanceTo(near.pos) < 1.6) continue
      const j = jitter[s.i]
      off.makeScale(j.sc, j.sc, j.sc).setPosition(j.x, 0, 0)
      m.copy(s.matrix).multiply(off)
      heads.setMatrixAt(n++, m)
    }
    heads.count = n
    heads.instanceMatrix.needsUpdate = true
  }

  function setHouse(k) {
    for (const d of dimmable) d.mat.emissiveIntensity = d.base * Math.max(k, d.min ?? 0.15)
    for (const l of lights) l.light.intensity = l.base * k
  }

  // `air` 1 = dusty projector beam (overview), 0 = clean view (sitting in a seat, nothing over the picture)
  let air = 1
  function update(time, scr, clean = false, dt = 0.016) {
    air += ((clean ? 0 : 1) - air) * Math.min(1, dt * 3)
    dust.visible = air > 0.01
    if (dust.visible) updateDust(time)
    beamMat.uniforms.uColor.value.copy(scr.color)
    beamMat.uniforms.uOp.value = (0.05 + scr.level * 0.12) * (0.15 + 0.85 * air)
    dustMat.opacity = (0.35 + scr.level * 0.65) * air
    screenLight.color.copy(scr.color)
    screenLight.intensity = 0.6 + scr.level * 5
  }

  return { group, seats, cushion, heads, setHeads, setHouse, update, screen, cullWalls, seatGlow }
}

// where your eyes are when you sit in a seat
export function eyeOf(seat) {
  const local = new THREE.Vector3(0, seat.box ? 1.18 : 1.13, seat.box ? 0.22 : 0.1)
  local.applyAxisAngle(new THREE.Vector3(0, 1, 0), seat.yaw)
  return seat.pos.clone().add(local)
}
