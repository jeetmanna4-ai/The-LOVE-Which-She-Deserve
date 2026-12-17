import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/** Fine, slow cosmic stardust drifting in the air — light motes only, never words. */
export default function ParticleSystem({ uniforms, count = 750 }) {
  const [geometry, material] = useMemo(() => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = 1.8 + Math.pow(Math.random(), 0.7) * 18
      pos.set([Math.cos(a) * r, -4 + Math.random() * 15, Math.sin(a) * r], i * 3)
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uDust: uniforms.uDust, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float seed; uniform float uTime, uDust, uPx; varying float vA; varying float vS;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + 4.0 + uTime * (0.04 + seed * 0.07), 15.0) - 4.0;
          p.x += sin(uTime * 0.21 + seed * 40.0) * 0.35;
          p.z += cos(uTime * 0.17 + seed * 23.0) * 0.35;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.1 + seed * 2.3) * uPx * (9.0 / max(1.0, -mv.z));
          float yFade = smoothstep(-4.0, -2.0, p.y) * smoothstep(11.0, 9.0, p.y);
          vA = uDust * (0.25 + 0.75 * pow(max(0.0, 0.5 + 0.5 * sin(uTime * (0.7 + seed) + seed * 60.0)), 2.0)) * yFade;
          vS = seed;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA; varying float vS;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vA * 0.5;
          vec3 c = vS < 0.33
            ? mix(vec3(0.68, 0.82, 1.0), vec3(1.0, 0.28, 0.32), vS * 3.0)
            : mix(vec3(1.0, 0.28, 0.32), vec3(1.0, 0.86, 0.64), (vS - 0.33) * 1.5);
          gl_FragColor = vec4(c * a, 1.0);
        }`,
    })
    return [g, m]
  }, [count, uniforms])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
