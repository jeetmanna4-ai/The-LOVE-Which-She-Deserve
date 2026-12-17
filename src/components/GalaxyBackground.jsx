import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p, p.yxz + 19.19);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    mat3 m = mat3(
      0.80,  0.60, 0.00,
     -0.60,  0.80, 0.00,
      0.00,  0.00, 1.00
    );
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = m * p * 2.04 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  vec3 starColor(float t) {
    if (t < 0.25) return vec3(0.68, 0.82, 1.00); // O/B blue-white
    if (t < 0.60) return vec3(0.95, 0.96, 1.00); // A/F white
    if (t < 0.85) return vec3(1.00, 0.90, 0.72); // G warm gold
    return vec3(1.00, 0.74, 0.60);               // K/M amber-rose
  }

  float starLayer(vec3 d, float scale, float density, float sharpness, out vec3 tint) {
    vec3 p = d * scale;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    vec3 h = hash33(id);
    tint = starColor(h.y);
    if (h.x > density) return 0.0;
    vec3 offset = (h - 0.5) * 0.65;
    float dist = length(f - offset);
    float mag = pow(hash31(id + 7.13), 4.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + h.z * 2.8) + h.x * 90.0);
    float core = exp(-dist * dist * sharpness);
    float halo = exp(-dist * 7.0) * 0.18;
    return (core + halo) * (0.18 + mag * 1.4) * twinkle;
  }

  void main() {
    vec3 d = normalize(vDir);

    // Natural tilted Milky Way galactic plane sweeping behind the rose
    vec3 galZ = normalize(vec3(0.38, 0.80, -0.46));
    vec3 galX = normalize(cross(vec3(0.0, 1.0, 0.0), galZ));
    vec3 galY = cross(galZ, galX);
    vec3 g = vec3(dot(d, galX), dot(d, galY), dot(d, galZ));

    float lat = abs(g.z);

    // Multi-scale cosmic dust clouds & unresolved dense star-field grain along the Milky Way
    vec3 warp = vec3(
      fbm(g * 3.1 + vec3(1.4, 2.8, 0.5)),
      fbm(g * 3.1 + vec3(5.2, 1.3, 4.1)),
      fbm(g * 3.1 + vec3(2.7, 6.4, 2.2))
    );
    float cloud = fbm(g * 4.8 + warp * 1.55);
    float fineCloud = fbm(g * 12.0 - warp * 0.95);
    float starGrain = pow(clamp(fbm(g * 32.0 + warp * 1.8), 0.0, 1.0), 2.3);

    // Main Milky Way river & warm galactic core bulge centered naturally in the sky hemisphere
    float band = exp(-lat * lat * 20.0);
    float wideGlow = exp(-lat * lat * 4.6);
    vec3 coreWorld = normalize(vec3(-0.34, 0.16, -0.92));
    vec3 coreGal = normalize(vec3(dot(coreWorld, galX), dot(coreWorld, galY), 0.02));
    float coreDir = max(0.0, dot(g, coreGal));
    float bulge = pow(max(0.0, coreDir), 4.5) * exp(-lat * lat * 9.0);

    // Organic Great Rift dark interstellar dust lanes bisecting the plane
    float riftNoise = fbm(g * 5.2 + vec3(1.2, g.z * 6.0, 3.7) + warp * 1.4);
    float riftDetail = fbm(g * 14.0 - warp * 1.2);
    float rift = smoothstep(0.36, 0.72, riftNoise * 0.75 + riftDetail * 0.25) * exp(-lat * lat * 64.0);

    // Natural astronomical night sky palette: dark indigo space + silver-blue star clouds & warm amber core
    vec3 col = vec3(0.002, 0.003, 0.008);
    vec3 silverBlue = vec3(0.095, 0.155, 0.295);
    vec3 slateIndigo = vec3(0.055, 0.075, 0.175);
    vec3 hAlphaDust = vec3(0.155, 0.042, 0.058);
    vec3 coreAmber  = vec3(0.420, 0.330, 0.235);
    vec3 milkWhite  = vec3(0.700, 0.750, 0.880);

    float nebulaMask = smoothstep(0.34, 0.86, cloud * 0.70 + fineCloud * 0.35);
    col += wideGlow * mix(slateIndigo, silverBlue, fineCloud) * (0.065 + 0.13 * cloud);
    col += band * mix(silverBlue * 0.9, hAlphaDust, smoothstep(0.50, 0.84, fineCloud)) * nebulaMask * 0.17;
    col += band * milkWhite * starGrain * (0.22 + 0.34 * cloud);
    col += bulge * coreAmber * (0.20 + 0.26 * cloud);

    // Apply natural dark dust absorption lanes
    col *= 1.0 - rift * 0.88;

    // Subtle distant galaxy cluster in upper-left space
    vec3 sgDir = normalize(vec3(-0.62, 0.48, -0.62));
    vec3 sgU = normalize(cross(vec3(0.0, 1.0, 0.0), sgDir));
    vec3 sgV = cross(sgDir, sgU);
    vec2 sp = vec2(dot(d, sgU), dot(d, sgV));
    if (dot(d, sgDir) > 0.7) {
      vec2 ell = vec2(sp.x * 1.0 + sp.y * 0.4, sp.y * 2.1 - sp.x * 0.4) * 7.5;
      float sr = length(ell);
      float sa = atan(ell.y, ell.x + 1e-5);
      float arms = 0.5 + 0.5 * cos(sa * 2.0 - log(sr + 0.08) * 3.8 + fbm(vec3(ell * 2.0, 1.0)) * 1.6);
      float sCore = exp(-sr * sr * 9.0);
      float sDisc = exp(-sr * 2.8) * (0.35 + 0.65 * pow(max(0.0, arms), 1.8));
      col += sCore * vec3(0.95, 0.84, 0.70) * 0.16;
      col += sDisc * mix(vec3(0.45, 0.62, 0.95), vec3(0.84, 0.34, 0.38), exp(-sr * 2.0)) * 0.07;
    }

    // Crisp multi-scale pinpoint starfield concentrated naturally along the Milky Way
    vec3 t1, t2, t3, t4;
    float s1 = starLayer(d, 130.0, 0.16, 230.0, t1);
    float s2 = starLayer(d + 0.37, 250.0, 0.24 + band * 0.18, 300.0, t2);
    float s3 = starLayer(d + 0.71, 430.0, 0.30 + band * 0.26, 370.0, t3);
    float s4 = starLayer(d + 1.19, 640.0, 0.10 + band * 0.38, 430.0, t4);
    col += t1 * s1 * 0.78 + t2 * s2 * 0.48 + t3 * s3 * 0.30 + t4 * s4 * 0.20;

    gl_FragColor = vec4(col, 1.0);
  }
`

function blackbodyColor(seed) {
  if (seed < 0.24) return new THREE.Color('#a6c9ff') // hot blue-white
  if (seed < 0.58) return new THREE.Color('#f4f6ff') // crisp white
  if (seed < 0.84) return new THREE.Color('#ffe5b8') // warm gold
  return new THREE.Color('#ffc4b0')                  // soft rose-amber
}

/**
 * Real deep-space galaxy environment:
 *  - Procedural Milky Way sky dome with dust rifts, emission nebulae, distant spiral galaxy & pinpoint stars
 *  - 3D parallax starfield concentrated along the galactic plane for true depth when orbiting
 *  - Soft distant cosmic nebula wisps drifting in 3D space
 */
export default function GalaxyBackground({ uniforms, auto360 = true }) {
  const bgRef = useRef()
  const auto360Ref = useRef(auto360)
  auto360Ref.current = auto360
  const galSpinRef = useRef({
    t: 0, rx: 0, ry: 0, rz: 0,
    pA: Math.random() * 6.283, pB: Math.random() * 6.283, pC: Math.random() * 6.283,
  })
  useFrame(({ camera }, dt) => {
    if (!bgRef.current) return
    const safeDt = Math.min(dt, 0.05)
    const s = galSpinRef.current
    const textActive = THREE.MathUtils.clamp(
      uniforms.uSorry.value + uniforms.uLove.value + uniforms.uCustomA.value + uniforms.uCustomB.value,
      0,
      1
    )

    if (auto360Ref.current) {
      if (textActive > 0.01) {
        // Negative ry matches the rightward apparent galaxy sweep caused by +dTheta camera orbit in flower mode
        s.t += safeDt
        const omegaY = 0.28 + 0.14 * Math.sin(s.t * 0.24 + s.pA) + 0.08 * Math.cos(s.t * 0.41 + s.pB)
        const omegaX = 0.14 * Math.sin(s.t * 0.19 + s.pB)
        const omegaZ = 0.09 * Math.cos(s.t * 0.27 + s.pC)
        s.ry -= omegaY * safeDt * textActive
        s.rx = THREE.MathUtils.lerp(s.rx, omegaX * 2.2, 1 - Math.exp(-safeDt * 1.5))
        s.rz = THREE.MathUtils.lerp(s.rz, omegaZ * 2.0, 1 - Math.exp(-safeDt * 1.5))
      } else {
        s.ry -= safeDt * 0.003
        s.rx = THREE.MathUtils.lerp(s.rx, 0, 1 - Math.exp(-safeDt * 2.0))
        s.rz = THREE.MathUtils.lerp(s.rz, 0, 1 - Math.exp(-safeDt * 2.0))
      }
    }

    bgRef.current.position.copy(camera.position)
    bgRef.current.rotation.set(s.rx, s.ry, s.rz)
  })

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  }, [uniforms])

  const [starGeo, starMat] = useMemo(() => {
    const count = 3600
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const seed = new Float32Array(count)

    // Match the tilted galactic plane of the sky dome
    const galZ = new THREE.Vector3(0.38, 0.80, -0.46).normalize()
    const galX = new THREE.Vector3(0, 1, 0).cross(galZ).normalize()
    const galY = new THREE.Vector3().crossVectors(galZ, galX).normalize()
    const tmp = new THREE.Vector3()

    for (let i = 0; i < count; i++) {
      const inBand = Math.random() < 0.62
      const theta = Math.random() * Math.PI * 2
      const r = 28 + Math.pow(Math.random(), 0.7) * 105
      // Gaussian-like concentration near the galactic plane for band stars
      const lat = inBand
        ? (Math.random() + Math.random() + Math.random() - 1.5) * 0.28
        : Math.asin(Math.random() * 2 - 1)
      const cosL = Math.cos(lat)
      tmp
        .copy(galX).multiplyScalar(cosL * Math.cos(theta) * r)
        .addScaledVector(galY, cosL * Math.sin(theta) * r)
        .addScaledVector(galZ, Math.sin(lat) * r)
      pos.set([tmp.x, tmp.y, tmp.z], i * 3)

      const c = blackbodyColor(Math.random())
      col.set([c.r, c.g, c.b], i * 3)
      seed[i] = Math.random()
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))

    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uPx: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uPx;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vCol = color;
          vec4 mv = viewMatrix * vec4(position, 1.0);
          float mag = pow(seed, 2.2);
          gl_PointSize = clamp((1.1 + mag * 4.2) * uPx * (32.0 / max(1.0, -mv.z)), 1.0, 9.0);
          float twinkle = 0.65 + 0.35 * sin(uTime * (0.9 + seed * 2.4) + seed * 73.0);
          vAlpha = (0.18 + mag * 0.45) * twinkle;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = exp(-d * d * 42.0);
          float halo = smoothstep(0.5, 0.0, d) * 0.25;
          gl_FragColor = vec4(vCol * (core + halo) * vAlpha, 1.0);
        }
      `,
    })
    return [g, m]
  }, [uniforms])

  const [nebulaGeo, nebulaMat] = useMemo(() => {
    const count = 80
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const seed = new Float32Array(count)

    const galZ = new THREE.Vector3(0.38, 0.80, -0.46).normalize()
    const galX = new THREE.Vector3(0, 1, 0).cross(galZ).normalize()
    const galY = new THREE.Vector3().crossVectors(galZ, galX).normalize()
    const tmp = new THREE.Vector3()
    const palette = [
      new THREE.Color('#2a4b9e'),
      new THREE.Color('#5a2678'),
      new THREE.Color('#9e1c28'),
      new THREE.Color('#c88a64'),
    ]

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const r = 46 + Math.random() * 58
      const lat = (Math.random() + Math.random() - 1.0) * 0.24
      const cosL = Math.cos(lat)
      tmp
        .copy(galX).multiplyScalar(cosL * Math.cos(theta) * r)
        .addScaledVector(galY, cosL * Math.sin(theta) * r)
        .addScaledVector(galZ, Math.sin(lat) * r)
      pos.set([tmp.x, tmp.y, tmp.z], i * 3)

      const c = palette[Math.floor(Math.random() * palette.length)]
      col.set([c.r, c.g, c.b], i * 3)
      seed[i] = Math.random()
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))

    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uPx: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uPx;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vCol = color;
          vec3 p = position;
          p.x += sin(uTime * 0.04 + seed * 30.0) * 1.2;
          p.y += cos(uTime * 0.03 + seed * 20.0) * 1.2;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = (58.0 + seed * 95.0) * uPx * (34.0 / max(1.0, -mv.z));
          vAlpha = 0.002 + seed * 0.003;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = pow(max(0.0, smoothstep(0.5, 0.0, d)), 2.2);
          gl_FragColor = vec4(vCol * soft * vAlpha, 1.0);
        }
      `,
    })
    return [g, m]
  }, [uniforms])

  useEffect(() => {
    return () => {
      skyMaterial.dispose()
      starGeo.dispose()
      starMat.dispose()
      nebulaGeo.dispose()
      nebulaMat.dispose()
    }
  }, [skyMaterial, starGeo, starMat, nebulaGeo, nebulaMat])

  return (
    <group ref={bgRef}>
      <mesh material={skyMaterial} frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[300, 48, 32]} />
      </mesh>
      <points geometry={nebulaGeo} material={nebulaMat} frustumCulled={false} renderOrder={-9} />
      <points geometry={starGeo} material={starMat} frustumCulled={false} renderOrder={-8} />
    </group>
  )
}
