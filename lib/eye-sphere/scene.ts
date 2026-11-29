/**
 * Esfera 3D naranja con ojo blanco minimalista para el inicio de la landing.
 *
 * Portado del prototipo "Esfera 3D — Ojo Minimalista" (Three.js r128) a la versión moderna de
 * Three.js. Cambios respecto al original para integrarla en la página:
 * - El lienzo es transparente (se ve el fondo de la página) y vive dentro de un contenedor, no a
 *   pantalla completa.
 * - La mirada apunta hacia el cursor en relación con la posición de la esfera en la pantalla.
 * - La rueda del ratón solo hace zoom después de hacer clic en la esfera, para no secuestrar el
 *   scroll de la página.
 * - En pantallas táctiles el deslizamiento vertical sigue haciendo scroll.
 * - El bucle de animación se pausa cuando la esfera no está en pantalla.
 */

import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

// Las versiones modernas de Three.js usan luces físicas: multiplicar por PI conserva el aspecto
// que tenía el prototipo en r128.
const LIGHT_SCALE = Math.PI

const CONFIG = {
  sphereRadius: 2.0,
  brandOrangeHex: 0xff6a2b,
  // El encuadre se calcula según el tamaño del contenedor para que la esfera y su sombra quepan.
  cameraFov: 36,
  defaultTarget: new THREE.Vector3(0, -0.3, 0),
  frameHalfHeight: 2.6,
  frameHalfWidth: 2.75,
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
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.14,
    roughness: 0.25,
    metalness: 0,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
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

export interface EyeSphereOptions {
  followCursor: boolean
  autoRotate: boolean
  darkTheme: boolean
}

export interface EyeSphereHandle {
  setFollowCursor(value: boolean): void
  setAutoRotate(value: boolean): void
  setDarkTheme(value: boolean): void
  blink(): void
  resetView(): void
  dispose(): void
}

export function createEyeSphere(container: HTMLElement, options: EyeSphereOptions): EyeSphereHandle {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const state = {
    ...options,
    pointerX: 0,
    pointerY: 0,
    smoothLookX: 0,
    smoothLookY: 0,
    blinkProgress: 0,
    isBlinking: false,
    blinkPhase: 0,
    blinkDuration: 0.24,
    nextAutoBlinkTime: 2.8,
    pendingDoubleBlink: false,
    isResettingCamera: false,
    resetStartTime: 0,
    resetStartPos: new THREE.Vector3(),
    resetStartTarget: new THREE.Vector3(),
    visible: true,
  }

  const clock = new THREE.Clock()
  const scene = new THREE.Scene()

  const width = container.clientWidth || 1
  const height = container.clientHeight || 1
  const camera = new THREE.PerspectiveCamera(CONFIG.cameraFov, width / height, 0.1, 100)
  const defaultCameraPos = new THREE.Vector3()
  // Distancia mínima para que la escena quepa a lo alto y a lo ancho, con la leve elevación original.
  function computeDefaultCameraPos(aspect: number) {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(CONFIG.cameraFov / 2))
    const dist = Math.max(CONFIG.frameHalfHeight / tanHalf, CONFIG.frameHalfWidth / (tanHalf * aspect))
    defaultCameraPos.set(0, CONFIG.defaultTarget.y + 0.25 * (dist / 6.4), dist)
  }
  computeDefaultCameraPos(width / height)
  camera.position.copy(defaultCameraPos)
  let userMovedCamera = false

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
  renderer.setClearColor(0x000000, 0)
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  // PCFShadowMap respeta shadow.radius en Three.js moderno (PCFSoft lo ignora): sombra difusa.
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.domElement.style.display = "block"
  renderer.domElement.style.width = "100%"
  renderer.domElement.style.height = "100%"
  // Desvanece los bordes laterales para que la sombra no termine en un corte recto.
  const edgeMask = "linear-gradient(to right, transparent, #000 10%, #000 90%, transparent)"
  renderer.domElement.style.maskImage = edgeMask
  renderer.domElement.style.webkitMaskImage = edgeMask
  container.appendChild(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.enablePan = false
  controls.enableZoom = false // se activa al hacer clic en la esfera
  controls.minDistance = 3.6
  controls.maxDistance = 16
  controls.rotateSpeed = 0.75
  controls.zoomSpeed = 0.85
  controls.target.copy(CONFIG.defaultTarget)
  controls.addEventListener("start", () => {
    state.isResettingCamera = false
    userMovedCamera = true
  })
  // Deslizar en vertical sobre la esfera en el móvil sigue haciendo scroll de la página.
  renderer.domElement.style.touchAction = "pan-y"

  // --- Iluminación de estudio ---
  const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xe2d8c8, 0.78 * LIGHT_SCALE)
  hemiLight.position.set(0, 10, 0)
  scene.add(hemiLight)

  const keyLight = new THREE.DirectionalLight(0xfffbf2, 1.05 * LIGHT_SCALE)
  keyLight.position.set(4.5, 7.5, 6.0)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  keyLight.shadow.camera.near = 2
  keyLight.shadow.camera.far = 22
  const d = 4.2
  keyLight.shadow.camera.left = -d
  keyLight.shadow.camera.right = d
  keyLight.shadow.camera.top = d
  keyLight.shadow.camera.bottom = -d
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.radius = 10
  keyLight.shadow.blurSamples = 16
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight(0xffe9dc, 0.38 * LIGHT_SCALE)
  fillLight.position.set(-5.5, -1.5, 4.0)
  scene.add(fillLight)

  const rimLight = new THREE.DirectionalLight(0xfff5eb, 0.65 * LIGHT_SCALE)
  rimLight.position.set(-3.5, 4.5, -6.5)
  scene.add(rimLight)

  // --- Esfera y ojo ---
  const sphereGroup = new THREE.Group()
  scene.add(sphereGroup)

  const mainSphere = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.sphereRadius, 96, 96),
    new THREE.MeshPhysicalMaterial({
      color: CONFIG.brandOrangeHex,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.38,
      reflectivity: 0.45,
    }),
  )
  mainSphere.castShadow = true
  mainSphere.receiveShadow = true
  sphereGroup.add(mainSphere)

  const scleraMesh = createCurvedScleraMesh(72)
  sphereGroup.add(scleraMesh)

  const pupilGroup = new THREE.Group()
  sphereGroup.add(pupilGroup)
  const irisMesh = createCurvedDiscMesh(CONFIG.pupilRadius, 0.048, CONFIG.brandOrangeHex, 0.06, 48)
  const innerPupilMesh = createCurvedDiscMesh(CONFIG.pupilInnerRadius, 0.056, 0x1d1a18, 0, 40)
  const catchlightMesh = createCurvedDiscMesh(0.024, 0.063, 0xffffff, 0.35, 24)
  pupilGroup.add(irisMesh, innerPupilMesh, catchlightMesh)

  // --- Sombra suave en el suelo ---
  const shadowMat = new THREE.ShadowMaterial({ color: 0x2a1e17, opacity: 0.13 })
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), shadowMat)
  shadowPlane.rotation.x = -Math.PI / 2
  shadowPlane.position.y = -2.65
  shadowPlane.receiveShadow = true
  scene.add(shadowPlane)

  function applyTheme() {
    if (state.darkTheme) {
      hemiLight.intensity = 0.58 * LIGHT_SCALE
      hemiLight.groundColor.setHex(0x1e1e24)
      keyLight.intensity = 1.12 * LIGHT_SCALE
      rimLight.intensity = 1.05 * LIGHT_SCALE
      shadowMat.color.setHex(0x000000)
    } else {
      hemiLight.intensity = 0.78 * LIGHT_SCALE
      hemiLight.groundColor.setHex(0xe2d8c8)
      keyLight.intensity = 1.05 * LIGHT_SCALE
      rimLight.intensity = 0.65 * LIGHT_SCALE
      shadowMat.color.setHex(0x2a1e17)
    }
  }
  applyTheme()

  function triggerBlink(allowDouble = false) {
    if (state.isBlinking) return
    state.isBlinking = true
    state.blinkPhase = 0
    state.pendingDoubleBlink = allowDouble && Math.random() < 0.22
  }

  // --- Eventos ---
  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth
    const h = container.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    computeDefaultCameraPos(w / h)
    if (!userMovedCamera && !state.isResettingCamera) camera.position.copy(defaultCameraPos)
  })
  resizeObserver.observe(container)

  // La mirada apunta al cursor tomando como centro la propia esfera en la pantalla.
  const onPointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const rangeX = Math.max(window.innerWidth / 2, 1)
    const rangeY = Math.max(window.innerHeight / 2, 1)
    state.pointerX = THREE.MathUtils.clamp((e.clientX - cx) / rangeX, -1, 1)
    state.pointerY = THREE.MathUtils.clamp(-(e.clientY - cy) / rangeY, -1, 1)
  }
  const onMouseLeave = () => {
    state.pointerX = 0
    state.pointerY = 0
  }
  // El zoom con la rueda solo se activa tras hacer clic en la esfera y se desactiva al salir.
  const canvas = renderer.domElement
  const enableZoom = () => {
    controls.enableZoom = true
  }
  const disableZoom = () => {
    controls.enableZoom = false
  }
  window.addEventListener("pointermove", onPointerMove, { passive: true })
  document.addEventListener("mouseleave", onMouseLeave)
  canvas.addEventListener("pointerdown", enableZoom)
  canvas.addEventListener("pointerleave", disableZoom)

  const intersection = new IntersectionObserver(([entry]) => {
    state.visible = entry.isIntersecting
  })
  intersection.observe(container)

  // --- Bucle de animación ---
  let frameId = 0
  function animate() {
    frameId = requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    if (!state.visible) return
    const elapsed = clock.getElapsedTime()

    // 1. Flotación suave y modulación de la sombra
    const floatY = reducedMotion ? 0 : Math.sin(elapsed * 1.45) * 0.11
    sphereGroup.position.y = floatY
    const baseShadowOpacity = state.darkTheme ? 0.42 : 0.13
    shadowMat.opacity = baseShadowOpacity * (1 - floatY * 0.65)

    // 2. Rotación automática o seguimiento del cursor
    const targetLookX = state.followCursor ? state.pointerX : 0
    const targetLookY = state.followCursor ? state.pointerY : 0
    const lerpFactor = 1 - Math.exp(-7.5 * dt)
    state.smoothLookX += (targetLookX - state.smoothLookX) * lerpFactor
    state.smoothLookY += (targetLookY - state.smoothLookY) * lerpFactor

    if (state.autoRotate) {
      sphereGroup.rotation.y += 0.45 * dt
      sphereGroup.rotation.x += (0 - sphereGroup.rotation.x) * lerpFactor
    } else {
      // Si venía de girar, vuelve por el camino más corto en lugar de deshacer todas las vueltas.
      const twoPi = Math.PI * 2
      sphereGroup.rotation.y = ((((sphereGroup.rotation.y + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI
      const targetRotY = state.smoothLookX * 0.24
      const targetRotX = -state.smoothLookY * 0.16
      sphereGroup.rotation.y += (targetRotY - sphereGroup.rotation.y) * lerpFactor
      sphereGroup.rotation.x += (targetRotX - sphereGroup.rotation.x) * lerpFactor
    }

    // 3. Parpadeo periódico natural
    if (!state.isBlinking && elapsed >= state.nextAutoBlinkTime) {
      triggerBlink(true)
      state.nextAutoBlinkTime = elapsed + 3.0 + Math.random() * 3.5
    }
    if (state.isBlinking) {
      state.blinkPhase += dt / state.blinkDuration
      if (state.blinkPhase >= 1) {
        state.blinkPhase = 0
        state.blinkProgress = 0
        state.isBlinking = false
        if (state.pendingDoubleBlink) {
          state.pendingDoubleBlink = false
          state.nextAutoBlinkTime = elapsed + 0.14
        }
      } else if (state.blinkPhase < 0.45) {
        state.blinkProgress = state.blinkPhase / 0.45
      } else {
        state.blinkProgress = 1 - (state.blinkPhase - 0.45) / 0.55
      }
      updateCurvedSclera(scleraMesh, state.blinkProgress)
    }

    // 4. Pupila e iris dentro de la esclerótica
    const pupilLon = state.smoothLookX * CONFIG.pupilMaxOffsetLon
    const pupilLat = state.smoothLookY * CONFIG.pupilMaxOffsetLat
    const blinkEase = state.blinkProgress * state.blinkProgress * (3 - 2 * state.blinkProgress)
    const pupilOpenness = Math.max(0, 1 - blinkEase * 1.25)
    const showPupil = pupilOpenness > 0.04
    pupilGroup.visible = showPupil
    if (showPupil) {
      updateCurvedDisc(irisMesh, pupilLon, pupilLat, pupilOpenness)
      updateCurvedDisc(innerPupilMesh, pupilLon * 1.08, pupilLat * 1.08, pupilOpenness)
      updateCurvedDisc(catchlightMesh, pupilLon + 0.036, pupilLat + 0.036 * pupilOpenness, pupilOpenness)
    }

    // 5. Transición suave al restablecer la vista
    if (state.isResettingCamera) {
      const t = Math.min((elapsed - state.resetStartTime) / 0.65, 1)
      const easeOut = 1 - Math.pow(1 - t, 3)
      camera.position.lerpVectors(state.resetStartPos, defaultCameraPos, easeOut)
      controls.target.lerpVectors(state.resetStartTarget, CONFIG.defaultTarget, easeOut)
      if (t >= 1) {
        state.isResettingCamera = false
        userMovedCamera = false
      }
    }

    controls.update()
    renderer.render(scene, camera)
  }
  animate()

  return {
    setFollowCursor(value) {
      state.followCursor = value
    },
    setAutoRotate(value) {
      state.autoRotate = value
    },
    setDarkTheme(value) {
      state.darkTheme = value
      applyTheme()
    },
    blink() {
      triggerBlink(false)
    },
    resetView() {
      state.isResettingCamera = true
      state.resetStartTime = clock.getElapsedTime()
      state.resetStartPos.copy(camera.position)
      state.resetStartTarget.copy(controls.target)
    },
    dispose() {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      intersection.disconnect()
      window.removeEventListener("pointermove", onPointerMove)
      document.removeEventListener("mouseleave", onMouseLeave)
      canvas.removeEventListener("pointerdown", enableZoom)
      canvas.removeEventListener("pointerleave", disableZoom)
      controls.dispose()
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          const mat = obj.material as THREE.Material | THREE.Material[]
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
          else mat.dispose()
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
