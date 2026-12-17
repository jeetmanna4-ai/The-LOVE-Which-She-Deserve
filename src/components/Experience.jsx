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

export default function Experience({ atlas, flower, playId, mode, customVer = 0, auto360, moveRef, zoomDirRef }) {
  const [free, setFree] = useState(false)
  const prevModeRef = useRef(mode)
  const tlRef = useRef(null)
  const subjectRef = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.24 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSepal: { value: 0 }, uSepalOpen: { value: 0 }, uSway: { value: 0 }, uDust: { value: 0 },
      uSorry: { value: 0 }, uLove: { value: 0 }, uCustomA: { value: 0 }, uCustomB: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase }, uHeadAxis: { value: flower.headAxis },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])

  useLayoutEffect(() => {
    setFree(false)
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
      tl.kill()
      tlRef.current = null
    }
  }, [uniforms, cam, playId])

  useEffect(() => {
    const prev = prevModeRef.current
    prevModeRef.current = mode

    // Real-time snappy smooth crossfade matching Sorry <-> Love You for every mode and consecutive custom text
    const useSlotA = customVer % 2 === 1
    gsap.to(uniforms.uSorry, {
      value: mode === 'sorry' ? 1 : 0,
      duration: 0.85,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    gsap.to(uniforms.uLove, {
      value: mode === 'love' ? 1 : 0,
      duration: 0.85,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    gsap.to(uniforms.uCustomA, {
      value: mode === 'custom' && useSlotA ? 1 : 0,
      duration: 0.85,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    gsap.to(uniforms.uCustomB, {
      value: mode === 'custom' && !useSlotA ? 1 : 0,
      duration: 0.85,
      ease: 'power2.out',
      overwrite: 'auto',
    })

    // When switching back from "sorry", "i love you", or custom text to "flower", smoothly replay the flower growth animation
    if (mode === 'flower' && prev !== 'flower') {
      setFree(true)
      tlRef.current?.kill()
      const dustNow = uniforms.uDust.value
      const dummyCam = {}
      const tl = createGrowthTimeline(uniforms, dummyCam, { onComplete: () => setFree(true) })
      uniforms.uDust.value = dustNow
      tl.play(0)
      tlRef.current = tl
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
