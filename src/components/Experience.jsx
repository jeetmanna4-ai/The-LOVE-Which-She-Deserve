import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import gsap from 'gsap'
import TypographyFlower from './TypographyFlower'
import GalaxyBackground from './GalaxyBackground'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'

function Lighting() {
  // galactic light: warm core key, cool astral blue fill, subtle rose nebula rim
  return (
    <>
      <ambientLight intensity={0.75} color="#b8c4ff" />
      <pointLight position={[6, 10, 6]} intensity={45} distance={40} color="#ffd8b8" />
      <spotLight position={[-8, -3, -7]} angle={0.7} penumbra={1} intensity={40} color="#6888ff" />
    </>
  )
}

export default function Experience({ atlas, flower, playId, mode, customVer = 0, auto360, isCompact = false, moveRef, zoomDirRef }) {
  const [free, setFree] = useState(false)
  const prevModeRef = useRef(mode)
  const prevCustomVerRef = useRef(customVer)
  const prevPlayIdRef = useRef(playId)
  const tlRef = useRef(null)
  const transitionTlRef = useRef(null)
  const subjectRef = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.24 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSepal: { value: 0 }, uSepalOpen: { value: 0 }, uSway: { value: 0 }, uDust: { value: 0 },
      uSorry: { value: 0 }, uLove: { value: 0 }, uCustomA: { value: 0 }, uCustomB: { value: 0 }, uBlast: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase }, uHeadAxis: { value: flower.headAxis },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])

  useLayoutEffect(() => {
    const isReplay = playId > 0
    setFree(isReplay)
    uniforms.uBlast.value = 0
    uniforms.uSorry.value = 0
    uniforms.uLove.value = 0
    uniforms.uCustomA.value = 0
    uniforms.uCustomB.value = 0
    transitionTlRef.current?.kill()
    const dustNow = uniforms.uDust.value
    const targetCam = isReplay ? {} : cam
    const tl = createGrowthTimeline(uniforms, targetCam, { onComplete: () => setFree(true) })
    if (isReplay) uniforms.uDust.value = dustNow
    tlRef.current = tl
    // Dev-only URL preview helpers (?seek=12&pause), disabled in production builds
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(window.location.search)
      const rawSeek = Number(q.get('seek'))
      if (Number.isFinite(rawSeek) && rawSeek > 0 && playId === 0) {
        tl.seek(Math.min(24, rawSeek))
        if (q.has('pause')) tl.pause()
      }
    }
    return () => {
      transitionTlRef.current?.kill()
      transitionTlRef.current = null
      tl.kill()
      tlRef.current = null
    }
  }, [uniforms, cam, playId])

  useEffect(() => {
    const prev = prevModeRef.current
    const prevVer = prevCustomVerRef.current
    const replayTriggered = prevPlayIdRef.current !== playId
    prevModeRef.current = mode
    prevCustomVerRef.current = customVer
    prevPlayIdRef.current = playId

    if (replayTriggered) return

    const hasCommandSwitch = prev !== mode || (mode === 'custom' && prevVer !== customVer)
    if (!hasCommandSwitch) return

    transitionTlRef.current?.kill()
    const useSlotA = customVer % 2 === 1

    const targetMorph = {
      uSorry: mode === 'sorry' ? 1 : 0,
      uLove: mode === 'love' ? 1 : 0,
      uCustomA: mode === 'custom' && useSlotA ? 1 : 0,
      uCustomB: mode === 'custom' && !useSlotA ? 1 : 0,
    }

    // Uniform blast -> reform transaction across every switch (slower realistic cadence when forming flower)
    const toFlower = mode === 'flower'
    const trans = gsap.timeline({ defaults: { overwrite: 'auto' } })
    transitionTlRef.current = trans

    if (toFlower) {
      setFree(true)
      tlRef.current?.kill()
      uniforms.uDust.value = 1
      uniforms.uGrow.value = 1
      uniforms.uBudScale.value = 1
      uniforms.uAssemble.value = 1
      uniforms.uLeaf.value = 1
      uniforms.uLeafOpen.value = 1
      uniforms.uSepal.value = 1
      uniforms.uSepalOpen.value = 0
      uniforms.uBloom.value = 0
      uniforms.uSway.value = 1
      trans.to(uniforms.uSepalOpen, { value: 1, duration: 2.6, ease: 'power1.out' }, 2.3)
      trans.to(uniforms.uBloom, { value: 1, duration: 5.4, ease: 'power1.out' }, 2.4)
    }

    trans.to(uniforms.uBlast, { value: 1, duration: toFlower ? 0.85 : 0.65, ease: 'power2.out' }, 0)
    for (const [k, val] of Object.entries(targetMorph)) {
      trans.to(uniforms[k], { value: val, duration: toFlower ? 2.1 : 1.15, ease: 'power2.inOut' }, toFlower ? 0.5 : 0.38)
    }
    trans.to(uniforms.uBlast, { value: 0, duration: toFlower ? 2.85 : 1.65, ease: 'power3.out' }, toFlower ? 0.9 : 0.68)

    return () => {
      trans.kill()
    }
  }, [mode, customVer, playId, uniforms])

  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.05)
  })

  return (
    <>
      <color attach="background" args={['#000003']} />
      <Lighting />
      <group ref={subjectRef}>
        <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      </group>
      <ParticleSystem uniforms={uniforms} count={isCompact ? 380 : 750} />
      <CameraController
        cam={cam}
        uniforms={uniforms}
        flower={flower}
        free={free}
        playId={playId}
        mode={mode}
        customVer={customVer}
        auto360={auto360}
        moveRef={moveRef}
        zoomDirRef={zoomDirRef}
        subjectRef={subjectRef}
      />
      <GalaxyBackground uniforms={uniforms} auto360={auto360} mode={mode} starCount={isCompact ? 2000 : 3600} />
      <EffectComposer multisampling={isCompact ? 0 : 4}>
        <Bloom mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.34} radius={0.6} />
        <Vignette eskil={false} offset={0.28} darkness={0.52} />
      </EffectComposer>
    </>
  )
}
