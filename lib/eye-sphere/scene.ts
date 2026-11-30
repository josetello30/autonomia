/**
 * Esfera 3D del inicio: sensor óptico azul medianoche con malla cian de escaneo y un ojo-lente.
 *
 * El movimiento imita al cubo del logo de IMAX (src/components/logo-cube.jsx): gira sola de forma
 * continua, se puede arrastrar para girarla 360° con inercia, se inclina y se desplaza siguiendo al
 * mouse, flota suavemente y proyecta una sombra difusa (textura con degradado radial) que la acompaña.
 * Como el cubo lleva una "I" por delante y por detrás, la esfera lleva un ojo en cada lado para que
 * siempre se vea uno al girar. Los ojos parpadean solos y las pupilas miran hacia el mouse.
 */

import * as THREE from "three"

// Las versiones modernas de Three.js usan luces físicas: multiplicar por PI conserva el aspecto
// que tenía el prototipo en r128.
const LIGHT_SCALE = Math.PI

const CONFIG = {
  sphereRadius: 2.0,
  bodyHex: 0x0d1a33,
  cyanHex: 0x38bdf8,
  irisHex: 0x0ea5e9,
  eyeMaxLon: 0.46,
  eyeMaxLatOpen: 0.27,
  eyeMaxLatClosed: 0.022,
  pupilRadius: 0.145,
  pupilInnerRadius: 0.072,
  pupilMaxOffsetLon: 0.15,
  pupilMaxOffsetLat: 0.075,
}

interface RingDef {
  radial: number
  dr: number
}

function sphericalToCartesian(lon: number, lat: number, radius: number) {
  const cosLat = Math.cos(lat)
  return {
    x: radius * cosLat * Math.sin(lon),
    y: radius * Math.sin(lat),
    z: radius * cosLat * Math.cos(lon),
  }
}

/** Contorno de ojo almendrado y redondeado en coordenadas angulares. */
function getAlmondPoint(t: number, lonScale: number, latScale: number) {
  const c = Math.cos(t)
  const s = Math.sin(t)
  const absS = Math.abs(s)
  const shapedY = Math.sign(s) * (0.34 * absS + 0.66 * Math.pow(absS, 1.48))
  return { lon: lonScale * c, lat: latScale * shapedY }
}

/** Malla de anillos concéntricos (centro + N anillos) reutilizada por la esclerótica y los discos. */
function buildRingGeometry(segments: number, ringDefs: RingDef[], extra: Record<string, unknown> = {}) {
  const totalVertices = 1 + ringDefs.length * segments
  const positions = new Float32Array(totalVertices * 3)
  const indices: number[] = []

  for (let i = 0; i < segments; i++) {
    indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  }
  for (let r = 0; r < ringDefs.length - 1; r++) {
    const ringStart = 1 + r * segments
    const nextRingStart = 1 + (r + 1) * segments
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments
      const a = ringStart + i
      const b = ringStart + next
      const c = nextRingStart + i
      const d = nextRingStart + next
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.userData = { segments, ringDefs, ...extra }
  return geometry
}

function updateCurvedSclera(mesh: THREE.Mesh, blinkProgress: number) {
  const geom = mesh.geometry
  const posAttr = geom.attributes.position as THREE.BufferAttribute
  const { segments, ringDefs } = geom.userData as { segments: number; ringDefs: RingDef[] }
  const R = CONFIG.sphereRadius

  const ease = blinkProgress * blinkProgress * (3 - 2 * blinkProgress)
  const currentLat = THREE.MathUtils.lerp(CONFIG.eyeMaxLatOpen, CONFIG.eyeMaxLatClosed, ease)
  const currentLon = CONFIG.eyeMaxLon * (1 + 0.04 * ease)

  posAttr.setXYZ(0, 0, 0, R + ringDefs[0].dr)
  let idx = 1
  for (const { radial, dr } of ringDefs) {
    const radius = R + dr
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2
      const pt = getAlmondPoint(t, currentLon * radial, currentLat * radial)
      const p = sphericalToCartesian(pt.lon, pt.lat, radius)
      posAttr.setXYZ(idx++, p.x, p.y, p.z)
    }
  }
  posAttr.needsUpdate = true
  geom.computeVertexNormals()
}

function createCurvedScleraMesh(segments = 72) {
  const ringDefs: RingDef[] = [
    { radial: 0.35, dr: 0.036 },
    { radial: 0.72, dr: 0.036 },
    { radial: 0.94, dr: 0.033 },
    { radial: 1.0, dr: 0.02 },
    { radial: 1.01, dr: -0.025 },
  ]
  const geometry = buildRingGeometry(segments, ringDefs)
  const material = new THREE.MeshStandardMaterial({
    color: 0xe6f6ff,
    emissive: 0xbfe9ff,
    emissiveIntensity: 0.22,
    roughness: 0.25,
    metalness: 0,
  })
  const mesh = new THREE.Mesh(geometry, material)
  updateCurvedSclera(mesh, 0)
  return mesh
}

function updateCurvedDisc(mesh: THREE.Mesh, centerLon: number, centerLat: number, verticalScale: number) {
  const geom = mesh.geometry
  const posAttr = geom.attributes.position as THREE.BufferAttribute
  const { segments, ringDefs, angularRadius } = geom.userData as {
    segments: number
    ringDefs: RingDef[]
    angularRadius: number
  }
  const R = CONFIG.sphereRadius
  const safeV = Math.max(0.001, verticalScale)

  const c = sphericalToCartesian(centerLon, centerLat, R + ringDefs[0].dr)
  posAttr.setXYZ(0, c.x, c.y, c.z)
  let idx = 1
  for (const { radial, dr } of ringDefs) {
    const radius = R + dr
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2
      const lon = centerLon + Math.cos(t) * angularRadius * radial
      const lat = centerLat + Math.sin(t) * angularRadius * radial * safeV
      const p = sphericalToCartesian(lon, lat, radius)
      posAttr.setXYZ(idx++, p.x, p.y, p.z)
    }
  }
  posAttr.needsUpdate = true
  geom.computeVertexNormals()
}

function createCurvedDiscMesh(
  angularRadius: number,
  radialOffset: number,
  colorHex: number,
  emissiveIntensity = 0,
  segments = 48,
) {
  const ringDefs: RingDef[] = [
    { radial: 0.65, dr: radialOffset },
    { radial: 0.96, dr: radialOffset - 0.002 },
    { radial: 1.0, dr: radialOffset - 0.012 },
  ]
  const geometry = buildRingGeometry(segments, ringDefs, { angularRadius })
  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity,
    roughness: 0.32,
    metalness: 0.02,
  })
  const mesh = new THREE.Mesh(geometry, material)
  updateCurvedDisc(mesh, 0, 0, 1)
  return mesh
}


/** Halo difuso bajo la esfera, en cian tenue sobre el fondo azul medianoche. */
function createSoftShadowTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")!
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 115)
  grad.addColorStop(0, "rgba(56, 189, 248, 0.22)")
  grad.addColorStop(0.55, "rgba(14, 165, 233, 0.07)")
  grad.addColorStop(1, "rgba(6, 9, 19, 0)")
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

interface Eye {
  group: THREE.Group
  sclera: THREE.Mesh
  pupil: THREE.Group
  iris: THREE.Mesh
  inner: THREE.Mesh
  catchlight: THREE.Mesh
}

function createEye(): Eye {
  const group = new THREE.Group()
  const sclera = createCurvedScleraMesh(72)
  const pupil = new THREE.Group()
  const iris = createCurvedDiscMesh(CONFIG.pupilRadius, 0.048, CONFIG.irisHex, 0.55, 48)
  const inner = createCurvedDiscMesh(CONFIG.pupilInnerRadius, 0.056, 0x020617, 0, 40)
  const catchlight = createCurvedDiscMesh(0.024, 0.063, 0xffffff, 0.35, 24)
  pupil.add(iris, inner, catchlight)
  group.add(sclera, pupil)
  return { group, sclera, pupil, iris, inner, catchlight }
}

export interface EyeSphereHandle {
  dispose(): void
}

export function createEyeSphere(container: HTMLElement): EyeSphereHandle {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(0, 0, 7.6)

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const canvas = renderer.domElement
  canvas.style.display = "block"
  canvas.style.width = "100%"
  canvas.style.height = "100%"
  canvas.style.cursor = "grab"
  canvas.style.touchAction = "pan-y"
  canvas.setAttribute("aria-hidden", "true")
  container.appendChild(canvas)

  // Luces de estudio del prototipo original.
  const L = LIGHT_SCALE
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0b1222, 0.55 * L)
  hemiLight.position.set(0, 10, 0)
  const keyLight = new THREE.DirectionalLight(0xf0f9ff, 1.1 * L)
  keyLight.position.set(4.5, 7.5, 6.0)
  const fillLight = new THREE.DirectionalLight(0x3b82f6, 0.35 * L)
  fillLight.position.set(-5.5, -1.5, 4.0)
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4 * L)
  rimLight.position.set(-3.5, 4.5, -6.5)
  scene.add(hemiLight, keyLight, fillLight, rimLight)

  // pivot: posición y giro (como el cubo). La esfera se escala para ocupar lo mismo que el cubo.
  const pivot = new THREE.Group()
  scene.add(pivot)
  const body = new THREE.Group()
  body.scale.setScalar(0.78)
  pivot.add(body)

  body.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(CONFIG.sphereRadius, 96, 96),
      new THREE.MeshPhysicalMaterial({
        color: CONFIG.bodyHex,
        roughness: 0.28,
        metalness: 0.35,
        clearcoat: 0.8,
        clearcoatRoughness: 0.18,
        reflectivity: 0.6,
      }),
    ),
  )

  // Un ojo delante y otro detrás, para que al girar siempre se vea uno.
  const frontEye = createEye()
  const backEye = createEye()
  backEye.group.rotation.y = Math.PI
  body.add(frontEye.group, backEye.group)
  const eyes = [frontEye, backEye]

  // Malla de escaneo: meridianos y paralelos cian, finos, apenas por encima de la superficie.
  const gridMat = new THREE.LineBasicMaterial({ color: CONFIG.cyanHex, transparent: true, opacity: 0.2 })
  const gridGeo = new THREE.WireframeGeometry(new THREE.SphereGeometry(CONFIG.sphereRadius * 1.012, 24, 14))
  body.add(new THREE.LineSegments(gridGeo, gridMat))

  // Anillo de escaneo que recorre la esfera de arriba abajo (quieto con movimiento reducido).
  const scanMat = new THREE.MeshBasicMaterial({ color: CONFIG.cyanHex, transparent: true, opacity: 0.6 })
  const scan = new THREE.Mesh(new THREE.TorusGeometry(1, 0.01, 6, 120), scanMat)
  scan.rotation.x = Math.PI / 2
  scene.add(scan)

  const shadowTex = createSoftShadowTexture()
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), shadowMat)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -2.05
  scene.add(shadow)

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  }
  resize()
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container)

  // Interacción igual que el cubo: sigue al mouse y se arrastra para girarla 360° con inercia.
  let baseRotX = 0.16
  let baseRotY = -0.34
  const mouse = { x: 0, y: 0 }
  const smooth = { x: 0, y: 0 }
  const velocity = { x: 0, y: 0 }
  const prev = { x: 0, y: 0 }
  let dragging = false

  const onMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect()
    mouse.x = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
    mouse.y = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
    if (!dragging) return
    velocity.x = (e.clientX - prev.x) * 0.009
    velocity.y = (e.clientY - prev.y) * 0.009
    baseRotY += velocity.x
    baseRotX += velocity.y
    prev.x = e.clientX
    prev.y = e.clientY
  }
  const onDown = (e: PointerEvent) => {
    dragging = true
    prev.x = e.clientX
    prev.y = e.clientY
    velocity.x = 0
    velocity.y = 0
    canvas.style.cursor = "grabbing"
  }
  const onUp = () => {
    dragging = false
    canvas.style.cursor = "grab"
  }
  window.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerdown", onDown)
  window.addEventListener("pointerup", onUp)
  window.addEventListener("pointercancel", onUp)

  let visible = true
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
  })
  visibilityObserver.observe(container)

  // Parpadeo natural automático (a veces doble).
  const blink = { progress: 0, phase: 0, active: false, next: 2.8, double: false, duration: 0.24 }

  let frame = 0
  const start = performance.now() / 1000
  let last = start
  const animate = () => {
    frame = requestAnimationFrame(animate)
    const now = performance.now() / 1000
    const dt = Math.min(now - last, 0.1)
    last = now
    if (!visible) return
    const elapsed = now - start

    if (!dragging) {
      baseRotY += velocity.x
      baseRotX += velocity.y
      velocity.x *= 0.92
      velocity.y *= 0.92
      if (!reduceMotion) baseRotY += dt * 0.35
    }

    smooth.x += (mouse.x - smooth.x) * 0.08
    smooth.y += (mouse.y - smooth.y) * 0.08

    pivot.rotation.y += (baseRotY + smooth.x * 0.55 - pivot.rotation.y) * 0.14
    pivot.rotation.x += (baseRotX + smooth.y * 0.42 - pivot.rotation.x) * 0.14

    const float = reduceMotion ? 0 : Math.sin(now * 2) * 0.06
    pivot.position.x += (smooth.x * 0.42 - pivot.position.x) * 0.08
    pivot.position.y += (-smooth.y * 0.32 + float - pivot.position.y) * 0.08

    shadow.position.x = pivot.position.x

    // Anillo de escaneo: barre la esfera de arriba abajo; con movimiento reducido queda en el ecuador.
    const R = CONFIG.sphereRadius * 0.78 * 1.03
    const lat = reduceMotion ? 0 : Math.sin(elapsed * 0.9) * 1.25
    const ringR = Math.max(0.05, R * Math.cos(lat))
    scan.scale.set(ringR, ringR, ringR)
    scan.position.set(pivot.position.x, pivot.position.y + R * Math.sin(lat), pivot.position.z)
    scanMat.opacity = 0.25 + 0.45 * Math.cos(lat)
    const scale = 1 - pivot.position.y * 0.08
    shadow.scale.set(scale, scale, 1)

    // Parpadeo
    if (!blink.active && elapsed >= blink.next) {
      blink.active = true
      blink.phase = 0
      blink.double = Math.random() < 0.22
      blink.next = elapsed + 3.0 + Math.random() * 3.5
    }
    if (blink.active) {
      blink.phase += dt / blink.duration
      if (blink.phase >= 1) {
        blink.active = false
        blink.progress = 0
        if (blink.double) {
          blink.double = false
          blink.next = elapsed + 0.14
        }
      } else {
        blink.progress = blink.phase < 0.45 ? blink.phase / 0.45 : 1 - (blink.phase - 0.45) / 0.55
      }
      for (const eye of eyes) updateCurvedSclera(eye.sclera, blink.progress)
    }

    // Pupilas hacia el mouse, encogiéndose al cerrar los párpados.
    const pupilLon = smooth.x * CONFIG.pupilMaxOffsetLon
    const pupilLat = -smooth.y * CONFIG.pupilMaxOffsetLat
    const ease = blink.progress * blink.progress * (3 - 2 * blink.progress)
    const openness = Math.max(0, 1 - ease * 1.25)
    for (const eye of eyes) {
      eye.pupil.visible = openness > 0.04
      if (!eye.pupil.visible) continue
      updateCurvedDisc(eye.iris, pupilLon, pupilLat, openness)
      updateCurvedDisc(eye.inner, pupilLon * 1.08, pupilLat * 1.08, openness)
      updateCurvedDisc(eye.catchlight, pupilLon + 0.036, pupilLat + 0.036 * openness, openness)
    }

    renderer.render(scene, camera)
  }
  animate()

  return {
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      window.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          ;(obj.material as THREE.Material).dispose()
        }
      })
      shadowTex.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
