import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import gsap from 'gsap'
import TypographyFlower from './TypographyFlower'
import GalaxyBackground from './GalaxyBackground'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import { createGrowthTimeline, appendBlastToFlowerFlow } from '../animations/growthTimeline'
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

export default function Experience({ atlas, flower, playId, mode, customVer = 0, auto360, moveRef, zoomDirRef }) {
  const [free, setFree] = useState(false)
  const prevModeRef = useRef(mode)
  const prevCustomVerRef = useRef(customVer)
  const tlRef = useRef(null)
  const transitionTlRef = useRef(null)
  const subjectRef = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.24 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSepal: { value: 0 }, uSepalOpen: { value: 0 }, uSway: { value: 0 }, uDust: { value: 0 },
      uSorry: { value: 0 }, uLove: { value: 0 }, uCustomA: { value: 0 }, uCustomB: { value: 0 }, uBlast: { value: 0 }, uTextCarry: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase }, uHeadAxis: { value: flower.headAxis },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])

  useLayoutEffect(() => {
    setFree(false)
    uniforms.uBlast.value = 0
    uniforms.uTextCarry.value = 0
    transitionTlRef.current?.kill()
    const tl = createGrowthTimeline(uniforms, cam, { onComplete: () => setFree(true) })
    tlRef.current = tl
    // dev helpers: ?seek=12 jumps into the growth, &pause freezes it there
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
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
    prevModeRef.current = mode
    prevCustomVerRef.current = customVer

    const hasCommandSwitch = prev !== mode || (mode === 'custom' && prevVer !== customVer)
    if (!hasCommandSwitch) return

    transitionTlRef.current?.kill()
    const useSlotA = customVer % 2 === 1
    const toFlower = mode === 'flower'
    if (toFlower) tlRef.current?.kill()

    // Continuous gap-free particle blast -> bottom pool collection -> bottom-up flower growth
    const trans = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onComplete: () => { if (toFlower) setFree(true) },
    })
    transitionTlRef.current = trans

    trans.to(uniforms.uBlast, { value: 1, duration: 0.42, ease: 'sine.out' }, 0)

    const targetMorph = {
      uSorry: mode === 'sorry' ? 1 : 0,
      uLove: mode === 'love' ? 1 : 0,
      uCustomA: mode === 'custom' && useSlotA ? 1 : 0,
      uCustomB: mode === 'custom' && !useSlotA ? 1 : 0,
    }
    const morphStart = toFlower ? 0.16 : 0.18
    const morphDur = toFlower ? 1.55 : 0.68
    for (const [k, val] of Object.entries(targetMorph)) {
      trans.to(uniforms[k], { value: val, duration: morphDur, ease: 'sine.inOut' }, morphStart)
    }

    if (toFlower) {
      setFree(true)
      appendBlastToFlowerFlow(trans, uniforms)
    } else {
      uniforms.uTextCarry.value = 0
    }

    trans.to(uniforms.uBlast, { value: 0, duration: toFlower ? 1.5 : 1.15, ease: 'power2.inOut' }, 0.42)

    return () => {
      trans.kill()
    }
  }, [mode, customVer, uniforms])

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
      <ParticleSystem uniforms={uniforms} />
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
      <GalaxyBackground uniforms={uniforms} auto360={auto360} />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.34} radius={0.6} />
        <Vignette eskil={false} offset={0.28} darkness={0.52} />
      </EffectComposer>
    </>
  )
}
