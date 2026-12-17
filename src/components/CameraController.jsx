import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { STEM } from '../utils/petalCoordinates'

const DEG = Math.PI / 180

function stepRandom360(s, dt, currentPhi) {
  s.t += dt
  const omegaTheta = 0.28 + 0.14 * Math.sin(s.t * 0.23 + s.pA) + 0.08 * Math.cos(s.t * 0.39 + s.pB)
  const targetPhi = 1.24 + 0.26 * Math.sin(s.t * 0.19 + s.pB) + 0.12 * Math.cos(s.t * 0.31 + s.pC)
  return {
    dTheta: omegaTheta * dt,
    nextPhi: THREE.MathUtils.lerp(currentPhi, targetPhi, 1 - Math.exp(-dt * 1.4)),
  }
}

/**
 * Full 3D camera freedom (mouse drag to rotate any angle, right-drag/pan to move, unlimited scroll zoom),
 * default-on continuous pause-free random 360° movement toggled by the center 360° button,
 * center/D-pad zoom & directional movement, and smooth full reset on mode switch.
 */
export default function CameraController({ cam, uniforms, flower, free, playId, mode, customVer = 0, auto360 = true, moveRef, zoomDirRef, subjectRef }) {
  const { camera, gl, size } = useThree()
  const controls = useRef()
  const target = useRef(new THREE.Vector3(0, 1, 0))
  const curve = useMemo(() => new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const offset = useMemo(() => new THREE.Vector3(), [])
  const spherical = useMemo(() => new THREE.Spherical(), [])
  const camRight = useMemo(() => new THREE.Vector3(), [])
  const camUp = useMemo(() => new THREE.Vector3(), [])
  const smoothMove = useMemo(() => new THREE.Vector2(), [])
  const [userControlled, setUserControlled] = useState(false)
  const resetTimerRef = useRef(0)
  const draggingRef = useRef(false)
  const prevModeRef = useRef(mode)
  const prevCustomVerRef = useRef(customVer)
  const isPausedView = useMemo(
    () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('pause'),
    []
  )
  const spinRef = useRef({ t: 0, az: 24 * DEG, phi: 75 * DEG, pA: Math.random() * 6.283, pB: Math.random() * 6.283, pC: Math.random() * 6.283 })

  const view = useMemo(() => {
    if (!import.meta.env.DEV) return null
    const raw = new URLSearchParams(window.location.search).get('view')
    if (!raw) return null
    const nums = raw.split(',').map(Number)
    return nums.length === 4 && nums.every(Number.isFinite) && nums[0] >= 0.5 ? nums : null
  }, [])

  // Reset flower position/offset on explicit replay (↺ or R) while preserving the live galaxy & camera angle
  useEffect(() => {
    if (moveRef?.current) {
      moveRef.current.x = 0
      moveRef.current.y = 0
    }
    smoothMove.set(0, 0)
    if (subjectRef?.current) subjectRef.current.position.set(0, 0, 0)

    if (playId === 0) {
      setUserControlled(false)
      resetTimerRef.current = 0
      spinRef.current = { t: 0, az: 24 * DEG, phi: 75 * DEG, pA: Math.random() * 6.283, pB: Math.random() * 6.283, pC: Math.random() * 6.283 }
    } else {
      setUserControlled(true)
      resetTimerRef.current = 1.4
    }
  }, [playId, moveRef, subjectRef, smoothMove])

  // Always reset zoom, angle, target, and screen offset smoothly when switching between Flower / Sorry / Love You / Custom Text
  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode
    const verChanged = prevCustomVerRef.current !== customVer
    if (modeChanged || (mode === 'custom' && verChanged)) {
      prevModeRef.current = mode
      prevCustomVerRef.current = customVer
      resetTimerRef.current = mode === 'flower' ? 2.6 : 2.2
      setUserControlled(true)
      if (moveRef?.current) {
        moveRef.current.x = 0
        moveRef.current.y = 0
      }
    } else {
      prevCustomVerRef.current = customVer
    }
  }, [mode, customVer, moveRef])

  // Cancel automatic reset immediately if user scrolls manually
  useEffect(() => {
    const el = gl.domElement
    const onWheel = () => {
      resetTimerRef.current = 0
      setUserControlled((prev) => (prev ? prev : true))
    }
    el.addEventListener('wheel', onWheel, { passive: true })
    return () => el.removeEventListener('wheel', onWheel)
  }, [gl])

  useFrame((_, dt) => {
    const safeDt = Math.min(dt, 0.05)

    // Smoothly apply gentle directional movement (Up / Down / Left / Right) to the flower & text only
    if (moveRef?.current && subjectRef?.current) {
      const m = moveRef.current
      if (m.vx) m.x = THREE.MathUtils.clamp(m.x + m.vx * safeDt * 1.15, -8, 8)
      if (m.vy) m.y = THREE.MathUtils.clamp(m.y + m.vy * safeDt * 1.15, -6, 6)
      smoothMove.lerp(tmp.set(m.x, m.y), 1 - Math.exp(-safeDt * 8.0))
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
      subjectRef.current.position
        .set(0, 0, 0)
        .addScaledVector(camRight, smoothMove.x)
        .addScaledVector(camUp, smoothMove.y)
    }

    // Apply fine gentle button zoom-in / zoom-out
    const zDir = zoomDirRef?.current || 0
    if (zDir !== 0 && controls.current) {
      resetTimerRef.current = 0
      if (!userControlled) setUserControlled(true)
      offset.copy(camera.position).sub(controls.current.target)
      spherical.setFromVector3(offset)
      spherical.radius = Math.max(0.01, spherical.radius * Math.exp(zDir * safeDt * 0.7))
      offset.setFromSpherical(spherical)
      camera.position.copy(controls.current.target).add(offset)
    }

    if ((free || userControlled || resetTimerRef.current > 0) && !view) {
      if (!draggingRef.current && controls.current) {
        offset.copy(camera.position).sub(controls.current.target)
        spherical.setFromVector3(offset)

        // Smooth reset of zoom, elevation, and framing whenever switching modes (auto zoom-in at proper aspect ratio for text modes)
        if (resetTimerRef.current > 0) {
          resetTimerRef.current = Math.max(0, resetTimerRef.current - safeDt)
          const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
          const halfFovTan = Math.tan(19 * DEG) // matches Canvas fov = 38°
          let stdDist
          let stdTargetX = 0
          let stdTargetY = 3.55
          if (mode === 'flower') {
            stdDist = 13.4 / Math.min(1, aspect * 0.95)
          } else {
            const customSlot = customVer % 2 === 1 ? flower?.custom?.a : flower?.custom?.b
            const bounds =
              mode === 'sorry'
                ? flower?.sorryBounds
                : mode === 'love'
                  ? flower?.love?.bounds
                  : customSlot?.bounds
            const b = bounds || { centerX: 0, centerY: 4.7, width: 6.1, height: 2.3 }
            const fillW = aspect < 1 ? 0.86 : 0.76
            const fillH = aspect < 1 ? 0.56 : 0.60
            const distW = (b.width * 0.5) / (fillW * halfFovTan * aspect)
            const distH = (b.height * 0.5) / (fillH * halfFovTan)
            stdDist = THREE.MathUtils.clamp(Math.max(distW, distH), 3.4, 26)
            stdTargetX = b.centerX
            stdTargetY = b.centerY - 0.12
          }
          const stdPhi = 83 * DEG
          const stdTheta = 10 * DEG
          const k = 1 - Math.exp(-safeDt * (mode === 'flower' ? 2.6 : 3.4))

          tmp.set(stdTargetX, stdTargetY, 0)
          controls.current.target.lerp(tmp, k)
          spherical.radius = THREE.MathUtils.lerp(spherical.radius, stdDist, k)
          if (mode !== 'flower') {
            spherical.phi = THREE.MathUtils.lerp(spherical.phi, stdPhi, k)
            const dTheta = Math.atan2(Math.sin(stdTheta - spherical.theta), Math.cos(stdTheta - spherical.theta))
            spherical.theta += dTheta * k
          }
          const doneTarget = controls.current.target.distanceTo(tmp) < 0.03
          const doneDist = Math.abs(spherical.radius - stdDist) < 0.05
          const donePhi = mode === 'flower' || Math.abs(spherical.phi - stdPhi) < 0.015
          const doneTheta = mode === 'flower' || Math.abs(Math.atan2(Math.sin(stdTheta - spherical.theta), Math.cos(stdTheta - spherical.theta))) < 0.02
          if (doneTarget && doneDist && donePhi && doneTheta) resetTimerRef.current = 0
        }
        // Continuous pause-free 360° movement around the flower (never changes or pauses camera angle on text-to-flower transition)
        if ((free || userControlled) && auto360 && mode === 'flower') {
          const step = stepRandom360(spinRef.current, safeDt, spherical.phi)
          spherical.theta += step.dTheta
          spherical.phi = step.nextPhi
        }

        offset.setFromSpherical(spherical)
        camera.position.copy(controls.current.target).add(offset)
        camera.lookAt(controls.current.target)
      }
      if (free || userControlled) return
    }

    if (view) {
      Object.assign(cam, { radius: view[0], az: view[1], el: view[2], ty: view[3], follow: 0 })
      spinRef.current.az = cam.az * DEG
      spinRef.current.phi = (90 - cam.el) * DEG
    } else if (auto360 && !isPausedView && mode === 'flower') {
      const step = stepRandom360(spinRef.current, safeDt, spinRef.current.phi)
      spinRef.current.az += step.dTheta
      spinRef.current.phi = step.nextPhi
    }
    curve.getPoint(uniforms.uGrow.value, tmp)
    tmp.y += 0.3 + 0.5 * uniforms.uBudScale.value
    const fixed = new THREE.Vector3(0, cam.ty, 0)
    target.current.copy(fixed).lerp(tmp, cam.follow)
    const aspect = size.width / size.height
    const r = cam.radius / Math.min(1, aspect * 0.95)
    const az = spinRef.current.az
    const el = Math.PI * 0.5 - spinRef.current.phi
    camera.position.set(
      target.current.x + r * Math.cos(el) * Math.sin(az),
      target.current.y + r * Math.sin(el),
      target.current.z + r * Math.cos(el) * Math.cos(az)
    )
    if (controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    } else {
      camera.lookAt(target.current)
    }
  })

  return (
    <OrbitControls
      ref={controls}
      enabled={!view}
      enableRotate
      enableZoom
      enablePan
      screenSpacePanning
      enableDamping
      dampingFactor={0.06}
      autoRotate={false}
      minDistance={0.01}
      maxDistance={Infinity}
      minPolarAngle={0.01}
      maxPolarAngle={Math.PI - 0.01}
      onStart={() => {
        draggingRef.current = true
        resetTimerRef.current = 0
        if (!userControlled) setUserControlled(true)
      }}
      onEnd={() => {
        draggingRef.current = false
      }}
    />
  )
}
