// Invisible positioning guides for the peony-rose. Nothing here is ever rendered:
// every surface below only tells sentences where to stand.
import * as THREE from 'three'
import { v3, COMP, rng32, Picker, lerpColor, layLine, pushWord, pack } from './typographyPlacement'
import { buildSorryTargets, buildLoveTargets, createCustomTexturePair } from './sorryTargets'

const DEG = Math.PI / 180
const GOLDEN = 137.50776 * DEG
const clamp = THREE.MathUtils.clamp
const smooth = THREE.MathUtils.smoothstep

const PAL = {
  petal: [[0, '#360108'], [0.22, '#6e0513'], [0.48, '#a60c1f'], [0.74, '#d9182e'], [0.92, '#f22c40'], [1, '#ff5966']],
  innerPetal: [[0, '#2a0106'], [0.4, '#5e0410'], [0.75, '#96091c'], [1, '#cc142a']],
  edge: [[0, '#c41628'], [0.55, '#eb3042'], [1, '#ff6872']],
  centre: [[0, '#fff6c4'], [0.5, '#ffda6e'], [1, '#e89b52']],
  stem: [[0, '#0f4228'], [0.5, '#1e7849'], [1, '#4fb879']],
  leaf: [[0, '#124a2d'], [0.45, '#2b8f58'], [1, '#84d498']],
  sepal: [[0, '#144d2f'], [1, '#75c489']],
}

/** Stem guide: a gently S-curved cubic from the mirror floor up to the receptacle. */
export const STEM = {
  P0: v3(0, 0, 0),
  P1: v3(1.0, 1.85, -0.5),
  P2: v3(-0.82, 3.65, 0.45),
  P3: v3(0.05, 5.4, 0.12),
}

export function buildFlower(entries, { seed = 11, density = 1 } = {}) {
  const rnd = rng32(seed)
  const ctx = { rnd, picker: new Picker(entries, rnd), out: [] }
  const sp = (x) => x / Math.sqrt(density) // line spacing scales with density

  const stemCurve = new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3)
  const headBase = STEM.P3.clone()
  const axis = STEM.P3.clone().sub(STEM.P2).normalize().lerp(v3(0, 1, 0), 0.55).normalize()
  const headQ = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), axis)
  const headM = new THREE.Matrix4().compose(headBase, headQ, v3(1, 1, 1))
  const toWorld = (p) => p.applyMatrix4(headM)
  const sway = (P) => clamp(P.y / headBase.y, 0, 1.3)

  /* ------------------------------------------------ stem ---- */
  // parallel-transported frames along the *parametric* t, matching bez(t) in the shader
  const SEG = 300
  const frames = { normals: [], binormals: [] }
  {
    let Nn = v3(1, 0, 0)
    for (let i = 0; i <= SEG; i++) {
      const T = stemCurve.getTangent(i / SEG).normalize()
      Nn = Nn.clone().addScaledVector(T, -Nn.dot(T)).normalize()
      frames.normals.push(Nn)
      frames.binormals.push(T.clone().cross(Nn).normalize())
    }
  }
  const stemR = (t) => 0.105 + 0.055 * Math.pow(1 - t, 1.4) + 0.06 * Math.pow(1 - smooth(t, 0, 0.05), 2)
  const stemS = (rScale) => (t, ang) => {
    const tt = clamp(t, 0, 1)
    const C = stemCurve.getPoint(tt)
    const i = Math.round(tt * SEG)
    const r = stemR(tt) * rScale
    return C.addScaledVector(frames.normals[i], Math.cos(ang) * r).addScaledVector(frames.binormals[i], Math.sin(ang) * r)
  }
  for (const L of [{ n: 11, r: 1, tw: 1.5, c: 1 }, { n: 7, r: 0.7, tw: -1.15, c: 0.6 }]) {
    const S = stemS(L.r)
    for (let s = 0; s < L.n; s++) {
      const a0 = (s / L.n) * Math.PI * 2 + rnd() * 0.25
      layLine(ctx, {
        S, line: (t) => [t, a0 + L.tw * Math.PI * 2 * t],
        next: (t) => [t, a0 + (Math.PI * 2) / L.n + L.tw * Math.PI * 2 * t],
        t0: 0.008, t1: 0.935, fill: 1.3, minH: 0.008, maxH: 0.048, gap: 0.05, maxAspect: 4.2,
        decorate: (w) => {
          const c = lerpColor(PAL.stem, w.tc + (rnd() - 0.5) * 0.18).multiplyScalar(L.c)
          Object.assign(w, { comp: COMP.STEM, color: c, delay: w.tc * 0.96, hinge: w.pose[1].P.clone(), sway: sway(w.pose[1].P), _outer: L.r === 1, _center: stemCurve.getPoint(w.tc) })
        },
      })
    }
  }
  // Compact, densely lettered rose calyx cup growing cleanly with bud & stem, hugging calyx silhouette
  {
    const stemJoin = stemCurve.getPoint(0.92)
    const rNeck = stemR(0.92), rRim = 0.39
    const localJoin = stemJoin.clone().applyMatrix4(headM.clone().invert())
    const S = (s, ang) => {
      const u = clamp(s, 0, 1)
      const flare = Math.pow(Math.sin(u * Math.PI * 0.58), 0.72)
      const r = rNeck + (rRim - rNeck) * flare
      const cx = localJoin.x * (1 - u), cz = localJoin.z * (1 - u)
      const y = localJoin.y * (1 - u) - 0.05 * u
      return toWorld(v3(cx + r * Math.cos(ang), y, cz + r * Math.sin(ang)))
    }
    const NC = 18
    for (let s = 0; s < NC; s++) {
      const ang0 = (s / NC) * Math.PI * 2 + rnd() * 0.15
      layLine(ctx, {
        S,
        line: (t) => [t, ang0 + 1.05 * Math.PI * 2 * t],
        next: (t) => [t, ang0 + (Math.PI * 2) / NC + 1.05 * Math.PI * 2 * t],
        t0: 0.01, t1: 0.99, fill: 1.5, minH: 0.007, maxH: 0.048, gap: 0.04, maxAspect: 4.0,
        decorate: (w) => {
          const c = lerpColor(PAL.stem, 0.38 + w.tc * 0.62 + (rnd() - 0.5) * 0.1).multiplyScalar(0.76 + 0.24 * w.tc)
          Object.assign(w, {
            comp: COMP.CALYX, color: c, delay: clamp(0.08 + w.tc * 0.68, 0, 1),
            hinge: w.pose[1].P.clone(), sway: sway(w.pose[1].P),
          })
        },
      })
    }
  }

  /* ------------------------------------------------ leaves ---- */
  const leaves = [
    { t: 0.24, az: 205, L: 1.94, W: 0.54, elev: [76, 36], droop: [6, 32], fold: [1.0, 0.28], twist: 0.22 },
    { t: 0.43, az: 28, L: 1.94, W: 0.54, elev: [76, 36], droop: [6, 32], fold: [1.0, 0.28], twist: -0.22 },
    { t: 0.62, az: 118, L: 1.94, W: 0.54, elev: [76, 36], droop: [6, 32], fold: [1.0, 0.28], twist: 0.22 },
  ]
  leaves.forEach((lf, li) => {
    const base = stemCurve.getPoint(lf.t)
    const D = v3(Math.cos(lf.az * DEG), 0, Math.sin(lf.az * DEG))
    base.addScaledVector(D, stemR(lf.t) * 0.92)
    const up = v3(0, 1, 0), Lt = D.clone().cross(up).normalize()
    const N = 72
    const mid = [0, 1].map((pose) => {
      const arr = []
      let x = 0, y = 0
      for (let i = 0; i <= N; i++) {
        const e = (lf.elev[pose] - lf.droop[pose] * Math.pow(i / N, 1.35)) * DEG
        arr.push([x, y, e])
        x += (Math.cos(e) * lf.L) / N
        y += (Math.sin(e) * lf.L) / N
      }
      return arr
    })
    const shape = (u) => {
      const x = clamp(u, 0, 1)
      return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(x, 0.58))), 0.82)
    }
    const S = (u, v, pose) => {
      const f = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i
      const A = mid[pose][i], B = mid[pose][i + 1]
      const x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k, e = A[2] + (B[2] - A[2]) * k
      const nUp = D.clone().multiplyScalar(-Math.sin(e)).addScaledVector(up, Math.cos(e))
      const tw = lf.twist * u
      const lat = Lt.clone().multiplyScalar(Math.cos(tw)).addScaledVector(nUp, Math.sin(tw))
      const nn = Lt.clone().multiplyScalar(-Math.sin(tw)).addScaledVector(nUp, Math.cos(tw))
      const w = lf.W * shape(u) * (pose === 0 ? 0.38 : 1)
      const cup = lf.fold[pose] * Math.pow(Math.abs(v), 1.35) * w * 0.85
      const wave = 0.025 * lf.W * Math.sin(u * 10 + v * 2.5) * v * v
      return base.clone().addScaledVector(D, x).addScaledVector(up, y).addScaledVector(lat, v * w).addScaledVector(nn, cup + wave)
    }
    const hinge = S(0, 0, 1)
    const deco = (kind) => (w) => {
      const [u, v] = w.ab
      const tone = kind === 'rib' ? 0.94 : kind === 'edge' ? 0.88 : 0.22 + u * 0.52 + (1 - Math.abs(v)) * 0.22
      const c = lerpColor(PAL.leaf, tone + (rnd() - 0.5) * 0.08)
      if (kind === 'rib') c.multiplyScalar(1.12)
      Object.assign(w, {
        comp: COMP.LEAF, color: c, hinge, sway: sway(hinge),
        delay: clamp(li * 0.34 + u * 0.24 + Math.abs(v) * 0.05 + rnd() * 0.03, 0, 1), open: clamp(li * 0.32, 0, 1),
      })
    }
    // Central midrib running cleanly from stem attachment to tip
    layLine(ctx, {
      S, line: (t) => [t, 0], t0: 0.02, t1: 0.945,
      hScale: (t) => 0.04 * (1 - 0.52 * t) + 0.008 * Math.sin(Math.PI * t),
      minH: 0.007, gap: 0.05, maxAspect: 5.5, decorate: deco('rib'),
    })
    // Dense longitudinal sentence strips (front + shaded back sheet) filling 100% of the leaf blade strictly inside border
    const KL = Math.round(clamp((2 * lf.W) / sp(0.045), 10, 26))
    for (const sheet of [0, 1]) {
      const off = -0.012 * lf.W
      const Ss = sheet
        ? (u, v, pose) => {
          const p = S(u, v, pose)
          const n = S(u + 1e-3, v, pose).sub(S(u - 1e-3, v, pose)).cross(S(u, v + 1e-3, pose).sub(S(u, v - 1e-3, pose))).normalize()
          return p.addScaledVector(n, off)
        }
        : S
      for (let j = 0; j < KL; j++) {
        const v0 = (-1 + ((j + 0.5 + sheet * 0.5) * 2) / KL) * 0.84
        if (Math.abs(v0) >= 0.85) continue
        const dv = v0 > 0.65 ? (-2 / KL) * 0.84 : (2 / KL) * 0.84
        layLine(ctx, {
          S: Ss, line: (t) => [t, v0], next: (t) => [t, v0 + dv],
          t0: 0.05, t1: 0.935, fill: 1.32, minH: 0.006, maxH: 0.068, gap: 0.05, maxAspect: 6.5,
          decorate: (w) => {
            deco('vein')(w)
            if (sheet) w.color.multiplyScalar(0.58)
          },
        })
      }
    }
    // Inset, short-phrase leaf contour so zero text ever protrudes past the stem base, sides, or tip
    for (const side of [-1, 1]) {
      layLine(ctx, {
        S,
        line: (t) => [t, side * 0.9],
        t0: 0.075, t1: 0.94,
        hScale: (t) => 0.022 * (0.65 + 0.35 * Math.sin(Math.PI * t)),
        minH: 0.006, gap: 0.04, maxAspect: 4.5, decorate: deco('edge'),
      })
    }
  })

  /* ------------------------------------------------ head: shared petal guide ---- */
  // Rose petal outline: narrow claw at the base, broad rounded top without sharp tip pinch.
  const petalShape = (u) => {
    const t = clamp(u, 0, 1)
    const x = 2 * Math.pow(t, 1.22) - 1
    return 0.08 + 0.92 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 2.3)))
  }
  const sepalShape = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.55))), 1.1)

  function petalGuide(P) {
    const N = 64
    const er = v3(Math.cos(P.theta), 0, Math.sin(P.theta))
    const cl = [0, 1].map((pose) => {
      const phi = P.phi[pose] * DEG, bend = P.bend[pose] * DEG
      const arr = []
      let rho = 0, y = 0
      for (let k = 0; k <= N; k++) {
        const a = phi + bend * Math.pow(k / N, 1.45)
        arr.push([rho, y, a])
        rho += (Math.sin(a) * P.L) / N
        y += (Math.cos(a) * P.L) / N
      }
      return arr
    })
    const up = v3(0, 1, 0)
    return (u, v, pose) => {
      const f = clamp(u, 0, 1) * N, k = Math.min(N - 1, Math.floor(f)), q = f - k
      const A = cl[pose][k], B = cl[pose][k + 1]
      const rho = P.r0 + A[0] + (B[0] - A[0]) * q, y = A[1] + (B[1] - A[1]) * q, a = A[2] + (B[2] - A[2]) * q
      const w = P.W * P.shape(u)
      const s = v * w
      // wrap the petal smoothly around the flower's axis without pinching inner petals
      const Rw = Math.max(rho, 0.16) / Math.max(P.wrap[pose], 0.08)
      const al = clamp(s / Rw, -2.15, 2.15)
      const c = er.clone().multiplyScalar(rho - Rw)
      const ea = v3(Math.cos(P.theta + al), 0, Math.sin(P.theta + al))
      const nin = ea.clone().multiplyScalar(-Math.cos(a)).addScaledVector(up, Math.sin(a))
      const cup = P.cup[pose] * w * v * v * (0.35 + 0.65 * u)
      const roll = P.roll[pose] * w * (smooth(u, 0.5, 1) * Math.pow(Math.abs(v), 2.2) + 0.32 * smooth(u, 0.82, 1))
      const ruffle = 0.032 * P.W * Math.sin(u * 10 + v * 3.5 + P.seed) * v * v * u
      return toWorld(c.addScaledVector(ea, Rw).addScaledVector(up, y + P.lift).addScaledVector(nin, cup - roll + ruffle))
    }
  }

  const TINTS = [new THREE.Color('#7a0312'), new THREE.Color('#b80c20'), new THREE.Color('#dc1c30'), new THREE.Color('#9c071b')]
  function drawPetal(P, comp, palette, k, dBase, openDelay) {
    const S = petalGuide(P)
    // each petal gets its own velvet rose-red nuance: deep crimson, ruby, scarlet, or carmine
    const tint = TINTS[Math.floor(rnd() * TINTS.length)], tintAmt = comp === COMP.PETAL ? 0.14 + rnd() * 0.22 : 0
    const hinge = S(0, 0, 1)
    const K = Math.round(clamp((2 * P.W) / sp(0.08), 5, 32))
    const sheets = k > 0.35 || comp === COMP.SEPAL ? [0, 1] : [0]
    for (const sheet of sheets) {
      const off = -0.022 * P.W
      const Ss = sheet
        ? (u, v, pose) => {
          const p = S(u, v, pose)
          const n = S(u + 1e-3, v, pose).sub(S(u - 1e-3, v, pose)).cross(S(u, v + 1e-3, pose).sub(S(u, v - 1e-3, pose))).normalize()
          return p.addScaledVector(n, off)
        }
        : S
      for (let j = 0; j < K; j++) {
        const v0 = (-1 + ((j + 0.5 + sheet * 0.5) * 2) / K) * 0.84
        if (v0 >= 0.845) continue
        const dv = v0 > 0.66 ? (-2 / K) * 0.84 : (2 / K) * 0.84
        layLine(ctx, {
          S: Ss, line: (t) => [t, v0], next: (t) => [t, v0 + dv], t0: 0.04, t1: 0.955,
          fill: 1.15, minH: 0.01, maxH: 0.11, gap: 0.12, maxAspect: 7.0,
          decorate: (w) => {
            const u = w.tc
            const tone = 0.06 + u * 0.78 + Math.abs(v0) * 0.08 + (rnd() - 0.5) * 0.12
            const c = lerpColor(palette, tone)
            c.lerp(tint, tintAmt).multiplyScalar((0.55 + 0.45 * smooth(u, 0, 0.55)) * (sheet ? 0.55 : 1))
            Object.assign(w, { comp, color: c, hinge, delay: clamp(dBase + u * 0.06 + rnd() * 0.04, 0, 1), open: openDelay, sway: 1, aux: k })
          },
        })
      }
    }
    // Inset, short-phrase petal silhouette so text hugs the rounded curve with zero edge overhang
    for (const side of [-1, 1]) {
      layLine(ctx, {
        S, line: (t) => [t, side * 0.9], t0: 0.055, t1: 0.96,
        hScale: (t) => (comp === COMP.SEPAL ? 0.03 : (0.022 + 0.016 * k) * (0.65 + 0.35 * Math.sin(Math.PI * t))),
        minH: 0.006, gap: 0.04, maxAspect: 4.8,
        decorate: (w) => {
          const c = comp === COMP.SEPAL ? lerpColor(PAL.sepal, 0.9) : lerpColor(PAL.edge, rnd() * 0.7 + 0.3 * w.tc).lerp(tint, tintAmt).multiplyScalar(0.62 + 0.18 * k)
          Object.assign(w, { comp, color: c, hinge, delay: clamp(dBase + 0.03 + w.tc * 0.05, 0, 1), open: openDelay, sway: 1, aux: k })
        },
      })
    }
  }

  /* ------------------------------------------------ sepals: all 5 at the top match stem leaves (L=1.94, W=0.54) & bloom together ---- */
  for (let i = 0; i < 5; i++) {
    drawPetal({
      theta: (i / 5) * Math.PI * 2 + 0.3, r0: 0.40, L: 1.94, W: 0.54, lift: -0.05, seed: rnd() * 6, shape: sepalShape,
      phi: [41, 114 + rnd() * 5], bend: [-64, 24], wrap: [0.92, 0.22], cup: [0.30, 0.28], roll: [0, 0],
    }, COMP.SEPAL, PAL.sepal, 0.5, 0.08, 0)
  }

  /* ------------------------------------------------ petals: phyllotaxis, inner -> outer ---- */
  const NP = 72
  for (let i = 0; i < NP; i++) {
    const k = i / (NP - 1)
    const j = () => (rnd() - 0.5)
    drawPetal({
      theta: i * GOLDEN + j() * 0.1,
      r0: 0.18 + 0.20 * k,
      L: (0.52 + 1.82 * Math.pow(k, 0.75)) * (0.94 + rnd() * 0.12),
      W: (0.34 + 0.92 * Math.pow(k, 0.62)) * (0.93 + rnd() * 0.14),
      lift: 0.16 * (1 - k) - 0.04,
      seed: rnd() * 6,
      shape: petalShape,
      phi: [4 + 31 * k, 7 + 96 * Math.pow(k, 1.28) + j() * 4],
      bend: [-(8 + 54 * Math.pow(k, 1.2)), -12 + 40 * k + j() * 3],
      wrap: [0.95, Math.max(0.14, 0.9 - 0.76 * k)],
      cup: [0.95, 0.9 - 0.46 * k],
      roll: [0, 0.26 * k],
    }, COMP.PETAL, k < 0.3 ? PAL.innerPetal : PAL.petal, k,
      (1 - k) * 0.66, clamp((1 - k) * 0.72 + rnd() * 0.05, 0, 1))
  }

  /* ------------------------------------------------ spiral centre ---- */
  const domes = [
    { R: 0.34, hgt: 0.22, lift: 0.2, arms: 5, turns: 3.6, dir: 1 },
    { R: 0.22, hgt: 0.17, lift: 0.3, arms: 4, turns: 2.6, dir: -1 },
  ]
  domes.forEach((d, di) => {
    const dome = (r) => d.hgt * Math.pow(Math.max(0, 1 - (r / d.R) ** 2), 0.7)
    const S = (r, ang) => toWorld(v3(r * Math.cos(ang), d.lift + dome(r), r * Math.sin(ang)))
    for (let a = 0; a < d.arms; a++) {
      const a0 = (a / d.arms) * Math.PI * 2 + di
      layLine(ctx, {
        S,
        line: (t) => [d.R * t, a0 + d.dir * d.turns * Math.PI * 2 * t],
        next: (t) => [d.R * t, a0 + (d.dir * Math.PI * 2) / d.arms + d.dir * d.turns * Math.PI * 2 * t],
        t0: 0.06, t1: 0.99, fill: 1.4, minH: 0.006, maxH: 0.055,
        hScale: (t) => 0.55 + 0.45 * t, // sentences shrink toward the heart of the spiral
        decorate: (w) => {
          const t = w.ab[0] / d.R
          const c = lerpColor(PAL.centre, t * 0.9 + (rnd() - 0.5) * 0.12).multiplyScalar(0.88 + 0.18 * t)
          Object.assign(w, { comp: COMP.CENTRE, color: c, hinge: w.pose[1].P.clone(), delay: clamp(0.38 - t * 0.1 - di * 0.02 + rnd() * 0.02, 0, 1), sway: 1 })
        },
      })
    }
  })

  const attributes = pack(ctx.out, rnd)
  const sorry = buildSorryTargets(ctx.out.length, seed + 66)
  const love = buildLoveTargets(ctx.out.length, seed + 109)
  const custom = createCustomTexturePair(love.size)
  for (let i = 0; i < ctx.out.length; i++) {
    const i4 = i * 4 + 3
    const i3 = i * 3
    attributes.iPos0[i4] = sorry.positions[i3]
    attributes.iPos1[i4] = sorry.positions[i3 + 1]
    attributes.iHinge[i4] = sorry.positions[i3 + 2]
    attributes.iTan0[i4] = sorry.colors[i3]
    attributes.iTan1[i4] = sorry.colors[i3 + 1]
    attributes.iNrm0[i4] = sorry.colors[i3 + 2]
    attributes.iNrm1[i4] = ((i % love.size) + 0.5) / love.size
    attributes.iMeta[i4] = (Math.floor(i / love.size) + 0.5) / love.size
  }
  const langs = new Set(ctx.out.map((w) => w.ph.lang))

  return {
    attributes,
    count: ctx.out.length,
    languages: langs.size,
    headBase,
    headAxis: axis,
    sorryBounds: sorry.bounds,
    love,
    custom,
  }
}
