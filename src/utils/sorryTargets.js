import * as THREE from 'three'
import { rng32 } from './typographyPlacement'

function drawFallbackPleadingEmoji(ctx, cx, cy, r) {
  const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r)
  grad.addColorStop(0, '#ecc862')
  grad.addColorStop(0.7, '#d99e32')
  grad.addColorStop(1, '#b5721c')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(220, 95, 120, 0.42)'
  ctx.beginPath()
  ctx.arc(cx - r * 0.52, cy + r * 0.18, r * 0.17, 0, Math.PI * 2)
  ctx.arc(cx + r * 0.52, cy + r * 0.18, r * 0.17, 0, Math.PI * 2)
  ctx.fill()

  for (const s of [-1, 1]) {
    const ex = cx + s * r * 0.34
    const ey = cy - r * 0.06
    ctx.fillStyle = '#140c12'
    ctx.beginPath()
    ctx.ellipse(ex, ey, r * 0.21, r * 0.25, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#dcd4dc'
    ctx.beginPath()
    ctx.arc(ex - r * 0.06, ey - r * 0.08, r * 0.085, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(ex + r * 0.06, ey + r * 0.08, r * 0.04, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.strokeStyle = '#4f2a0d'
  ctx.lineWidth = r * 0.085
  ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * r * 0.16, cy - r * 0.44)
    ctx.quadraticCurveTo(cx + s * r * 0.36, cy - r * 0.38, cx + s * r * 0.52, cy - r * 0.28)
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.moveTo(cx - r * 0.18, cy + r * 0.46)
  ctx.quadraticCurveTo(cx, cy + r * 0.34, cx + r * 0.18, cy + r * 0.46)
  ctx.stroke()
}

function drawGlossyRedHeart(ctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)

  const drawHeart = () => {
    ctx.beginPath()
    ctx.moveTo(0, r * 0.88)
    ctx.bezierCurveTo(-r * 1.18, r * 0.22, -r * 1.08, -r * 0.74, -r * 0.46, -r * 0.8)
    ctx.bezierCurveTo(-r * 0.12, -r * 0.82, 0, -r * 0.48, 0, -r * 0.4)
    ctx.bezierCurveTo(0, -r * 0.48, r * 0.12, -r * 0.82, r * 0.46, -r * 0.8)
    ctx.bezierCurveTo(r * 1.08, -r * 0.74, r * 1.18, r * 0.22, 0, r * 0.88)
    ctx.closePath()
  }

  const hg = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.08, 0, 0, r * 1.15)
  hg.addColorStop(0, '#ff737a')
  hg.addColorStop(0.35, '#e01828')
  hg.addColorStop(0.78, '#b50a18')
  hg.addColorStop(1, '#78030c')
  ctx.fillStyle = hg
  drawHeart()
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 195, 200, 0.42)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.42, -r * 0.34, r * 0.2, r * 0.12, -0.55, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/**
 * Sample pixels in clean scanline order and compute 2D silhouette edge + top-left bevel factor
 * so 3D extrusion builds crisp solid walls around every bold letter and emoji.
 */
function sampleRegion(data, W, H, x0, y0, x1, y1, erodeX = 0) {
  const pts = []
  const step = 2
  const alphaAt = (px, py) => {
    if (px < 0 || px >= W || py < 0 || py >= H) return 0
    return data[(py * W + px) * 4 + 3]
  }
  for (let y = y0; y < y1; y += step) {
    for (let x = x0 + erodeX; x < x1 - erodeX; x += step) {
      const idx = (y * W + x) * 4
      if (data[idx + 3] <= 120) continue
      if (erodeX > 0) {
        const lIdx = (y * W + (x - erodeX)) * 4
        const rIdx = (y * W + (x + erodeX)) * 4
        if (data[lIdx + 3] <= 90 || data[rIdx + 3] <= 90) continue
      }
      const nearEmpty =
        alphaAt(x - 4, y) < 110 ||
        alphaAt(x + 4, y) < 110 ||
        alphaAt(x, y - 4) < 110 ||
        alphaAt(x, y + 4) < 110
      const midRim =
        nearEmpty ||
        alphaAt(x - 7, y) < 110 ||
        alphaAt(x + 7, y) < 110 ||
        alphaAt(x, y - 7) < 110 ||
        alphaAt(x, y + 7) < 110
      const rim = nearEmpty ? 1.0 : midRim ? 0.55 : 0.0
      // Top-left bevel illumination: positive when upper-left neighbor is outside & lower-right is inside
      const bevel = ((alphaAt(x + 3, y + 3) - alphaAt(x - 3, y - 3)) / 255)
      pts.push([x, y, data[idx] / 255, data[idx + 1] / 255, data[idx + 2] / 255, rim, bevel])
    }
  }
  return pts
}

function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const sr = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
let _sharedCanvas = null

function getScratchCanvas(W, H) {
  if (!_sharedCanvas) _sharedCanvas = document.createElement('canvas')
  if (_sharedCanvas.width !== W) _sharedCanvas.width = W
  if (_sharedCanvas.height !== H) _sharedCanvas.height = H
  return _sharedCanvas
}

function renderPhraseAndEmoji(count, { phrase, lines, emoji, fontSize, emojiX, maxTextW = 720, emojiR = 104, textShare, seed, gradientStops, fallbackFn, forceVectorEmoji = false, boldTrack = 0.09 }) {
  const W = 1280
  const H = 520
  const canvas = getScratchCanvas(W, H)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.clearRect(0, 0, W, H)

  const hasText = Boolean((lines && lines.length) || (phrase && phrase.length))
  const hasEmoji = Boolean(emoji && emoji.length)
  const effectiveShare = !hasText && hasEmoji ? 0 : !hasEmoji && hasText ? 1 : textShare
  const splitX = !hasText ? 16 : !hasEmoji ? W - 16 : Math.max(820, maxTextW + 72)

  const textGrad = ctx.createLinearGradient(36, 70, 36 + maxTextW, H - 70)
  gradientStops.forEach(([stop, col]) => textGrad.addColorStop(stop, col))
  ctx.fillStyle = textGrad
  ctx.textBaseline = 'middle'

  let minPx = fontSize || 160
  if (hasText) {
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = textGrad
    const cx = hasEmoji ? 42 + maxTextW * 0.5 : W * 0.5
    const drawLines = lines && lines.length ? lines : [{ text: phrase, size: fontSize }]
    const countL = drawLines.length
    const yStart = countL === 1 ? H * 0.51 : countL === 2 ? H * 0.32 : countL === 3 ? H * 0.22 : H * 0.17
    const yStep = countL === 1 ? 0 : countL === 2 ? H * 0.36 : countL === 3 ? H * 0.28 : H * 0.22

    drawLines.forEach((ln, idx) => {
      let px = ln.size || fontSize
      for (let i = 0; i < 10; i++) {
        ctx.font = `900 ${px}px "Segoe UI", "Arial Black", "Cormorant Garamond", system-ui, sans-serif`
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(px * boldTrack)}px`
        if (ctx.measureText(ln.text).width <= maxTextW) break
        px *= 0.90
      }
      minPx = Math.min(minPx, px)
      ctx.lineWidth = Math.max(3.5, px * 0.055)
      ctx.strokeText(ln.text, cx, yStart + idx * yStep)
      ctx.fillText(ln.text, cx, yStart + idx * yStep)
    })
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'

  const ey = H / 2 + 6
  const ex = hasText ? emojiX : W * 0.5
  let emojiPts = []
  if (hasEmoji) {
    const emojiZoneW = W - splitX - 28
    if (!forceVectorEmoji) {
      let ePx = hasText ? 195 : 270
      for (let i = 0; i < 8; i++) {
        ctx.font = `${ePx}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`
        if (ctx.measureText(emoji).width <= emojiZoneW) break
        ePx *= 0.88
      }
      ctx.textAlign = 'center'
      ctx.fillText(emoji, ex, ey)
    }

    let img = ctx.getImageData(0, 0, W, H)
    emojiPts = sampleRegion(img.data, W, H, splitX + 5, 20, W - 12, H - 20, 1)

    let hasColor = false
    for (let i = 0; i < emojiPts.length; i++) {
      const [, , r, g, b] = emojiPts[i]
      if (Math.abs(r - b) > 0.14 || Math.abs(g - b) > 0.14) { hasColor = true; break }
    }
    if ((forceVectorEmoji || !hasColor || emojiPts.length < 220) && fallbackFn) {
      ctx.clearRect(splitX, 0, W - splitX, H)
      fallbackFn(ctx, ex, ey - 4, emojiR)
      img = ctx.getImageData(0, 0, W, H)
      emojiPts = sampleRegion(img.data, W, H, splitX + 5, 20, W - 12, H - 20, 1)
    }
  }

  let textPts = []
  if (hasText) {
    const img = ctx.getImageData(0, 0, W, H)
    const erode = minPx >= 135 ? 1 : 0
    textPts = sampleRegion(img.data, W, H, 16, 20, splitX, H - 20, erode)
    if (textPts.length < 380) {
      textPts = sampleRegion(img.data, W, H, 16, 20, splitX, H - 20, 0)
    }
  }

  const rnd = rng32(seed)
  const textQuota = hasEmoji ? Math.floor(count * effectiveShare) : count
  const emojiQuota = count - textQuota

  // Distribute uniformly across every letter in sequential scanline coverage, then shuffle assignment order
  const buildSlots = (pool, quota) => {
    const out = []
    if (!pool.length) return out
    for (let i = 0; i < quota; i++) {
      out.push(pool[Math.floor((i / quota) * pool.length)])
    }
    return out
  }

  const primaryPool = textPts.length ? textPts : emojiPts
  const secondaryPool = emojiPts.length ? emojiPts : textPts
  if (!primaryPool.length) return { positions: new Float32Array(count * 3), colors: new Float32Array(count * 3), empty: true }
  const textSlots = shuffle(buildSlots(primaryPool, textQuota), rnd)
  const emojiSlots = shuffle(buildSlots(secondaryPool, emojiQuota), rnd)

  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)

  const scaleX = 6.9 / W
  const scaleY = 2.95 / H
  const centerY = 4.7
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity

  const zFront = 0.24
  const zBack = -0.32

  for (let i = 0; i < count; i++) {
    const pt = i < textQuota ? textSlots[i] : emojiSlots[i - textQuota]
    if (!pt) continue
    const rim = pt[5] ?? 0
    const bevel = pt[6] ?? 0
    const layer = rnd()

    // Build genuine 3D extruded volume: front bevel face, dense silhouette side walls, and solid back
    let wz
    if (rim > 0.75) {
      // Edge silhouette particles extrude deeply from back to front to form solid 3D letter walls
      wz = layer < 0.24 ? zFront - layer * 0.08 : zBack + ((layer - 0.24) / 0.76) * (zFront - zBack)
    } else if (rim > 0.3) {
      wz = layer < 0.56 ? zFront - (rnd() * 0.06) : zBack + rnd() * (zFront - zBack - 0.06)
    } else {
      wz = layer < 0.74 ? zFront - rnd() * 0.07 : zBack + rnd() * 0.08
    }

    const zNorm = (wz - zBack) / (zFront - zBack) // 0 = deep back, 1 = front face
    // 3D depth shading + top-left bevel specular highlight
    const depthShade = zNorm < 0.78 ? 0.32 + 0.48 * (zNorm / 0.78) : 1.0 + bevel * 0.24
    const wx = (pt[0] - W * 0.5) * scaleX + (rnd() - 0.5) * 0.005
    const wy = centerY + (H * 0.5 - pt[1]) * scaleY + (rnd() - 0.5) * 0.005
    positions.set([wx, wy, wz], i * 3)
    const cr = Math.min(1, sr(pt[2]) * depthShade + (zNorm > 0.88 && bevel > 0.12 ? 0.12 * bevel : 0))
    const cg = Math.min(1, sr(pt[3]) * depthShade + (zNorm > 0.88 && bevel > 0.12 ? 0.05 * bevel : 0))
    const cb = Math.min(1, sr(pt[4]) * depthShade + (zNorm > 0.88 && bevel > 0.12 ? 0.06 * bevel : 0))
    colors.set([cr, cg, cb], i * 3)
    if (wx < minX) minX = wx
    if (wx > maxX) maxX = wx
    if (wy < minY) minY = wy
    if (wy > maxY) maxY = wy
  }

  const valid = Number.isFinite(minX) && Number.isFinite(minY)
  const bounds = valid
    ? {
        centerX: (minX + maxX) * 0.5,
        centerY: (minY + maxY) * 0.5,
        width: Math.max(0.9, maxX - minX),
        height: Math.max(0.6, maxY - minY),
      }
    : { centerX: 0, centerY, width: 6.2, height: 2.3 }

  return { positions, colors, bounds }
}

/** Generates 3D particle positions and colors spelling "SORRY MAMMAM 🥺" with crisp sequential letters and balanced brightness. */
export function buildSorryTargets(count, seed = 77) {
  return renderPhraseAndEmoji(count, {
    lines: [{ text: 'SORRY', size: 162 }, { text: 'MAMMAM', size: 138 }],
    emoji: '🥺',
    emojiX: 1055,
    maxTextW: 760,
    emojiR: 112,
    textShare: 0.72,
    seed,
    gradientStops: [[0, '#780514'], [0.35, '#b80f24'], [0.68, '#df1a30'], [1, '#f53144']],
    fallbackFn: drawFallbackPleadingEmoji,
    forceVectorEmoji: true,
  })
}

/** Generates 3D particle positions and colors spelling "Love you ❤️" plus Float DataTextures for GPU lookup. */
export function buildLoveTargets(count, seed = 109) {
  const { positions, colors, bounds } = renderPhraseAndEmoji(count, {
    phrase: 'Love you',
    emoji: '❤️',
    fontSize: 174,
    maxTextW: 760,
    emojiX: 1055,
    emojiR: 108,
    textShare: 0.72,
    seed,
    gradientStops: [[0, '#780514'], [0.35, '#b80f24'], [0.68, '#df1a30'], [1, '#f53144']],
    fallbackFn: drawGlossyRedHeart,
    forceVectorEmoji: true,
  })

  const size = 256
  const posData = new Float32Array(size * size * 4)
  const colData = new Float32Array(size * size * 4)
  for (let i = 0; i < count; i++) {
    const i4 = i * 4
    const i3 = i * 3
    posData[i4] = positions[i3]
    posData[i4 + 1] = positions[i3 + 1]
    posData[i4 + 2] = positions[i3 + 2]
    posData[i4 + 3] = 1
    colData[i4] = colors[i3]
    colData[i4 + 1] = colors[i3 + 1]
    colData[i4 + 2] = colors[i3 + 2]
    colData[i4 + 3] = 1
  }

  const makeTex = (buf) => {
    const t = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat, THREE.FloatType)
    t.minFilter = THREE.NearestFilter
    t.magFilter = THREE.NearestFilter
    t.generateMipmaps = false
    t.needsUpdate = true
    return t
  }

  return { size, posTex: makeTex(posData), colTex: makeTex(colData), bounds }
}

/** Allocates dual ping-pong GPU texture slots so consecutive custom texts morph cleanly like Sorry <-> Love You. */
export function createCustomTexturePair(size = 256) {
  const makeSlot = () => {
    const makeTex = () => {
      const t = new THREE.DataTexture(new Float32Array(size * size * 4), size, size, THREE.RGBAFormat, THREE.FloatType)
      t.minFilter = THREE.NearestFilter
      t.magFilter = THREE.NearestFilter
      t.generateMipmaps = false
      t.needsUpdate = true
      return t
    }
    return { posTex: makeTex(), colTex: makeTex() }
  }
  return { size, a: makeSlot(), b: makeSlot() }
}

/** Parses arbitrary user search text (auto-uppercased) + any emojis and updates the GPU DataTextures cleanly. */
export function updateCustomTargets(customSlot, count, rawInput, seed = 211) {
  const safeInput = String(rawInput ?? '').replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 80)
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter
    ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(safeInput), (s) => s.segment)
    : Array.from(safeInput)

  const emojiRe = /\p{Extended_Pictographic}/u
  const emojis = []
  const textChars = []
  for (const g of seg) {
    if (emojiRe.test(g)) emojis.push(g)
    else textChars.push(g.toUpperCase())
  }

  // Double spaces ("  ") act as explicit line breaks putting the following text on the line below
  const cleanText = textChars.join('').trim()
  const emojiStr = emojis.slice(0, 3).join('')

  const maxPerLine = emojiStr ? 12 : 16
  const manualParts = cleanText ? cleanText.split(/\s{2,}/) : []
  const wrapped = []
  for (const part of manualParts) {
    const words = part.trim().split(/\s+/).filter(Boolean)
    if (!words.length) continue
    let startedPart = false
    for (const w of words) {
      const cur = wrapped[wrapped.length - 1]
      if (!startedPart || !cur || (cur.length + 1 + w.length > maxPerLine && wrapped.length < 4)) {
        if (wrapped.length < 4) {
          wrapped.push(w)
          startedPart = true
        } else {
          wrapped[wrapped.length - 1] = `${cur} ${w}`
        }
      } else {
        wrapped[wrapped.length - 1] = `${cur} ${w}`
      }
    }
  }

  const lineSize = wrapped.length <= 1 ? 184 : wrapped.length === 2 ? 150 : wrapped.length === 3 ? 114 : 92
  const lines = wrapped.map((t) => ({ text: t, size: lineSize }))
  const fallbackFn = /🥺/.test(emojiStr) ? drawFallbackPleadingEmoji : drawGlossyRedHeart

  const res = renderPhraseAndEmoji(count, {
    lines,
    emoji: emojiStr,
    fontSize: lineSize,
    maxTextW: emojiStr ? 760 : 1120,
    emojiX: 1055,
    emojiR: wrapped.length ? 112 : 165,
    textShare: emojiStr ? 0.72 : 1,
    seed,
    gradientStops: [[0, '#780514'], [0.35, '#b80f24'], [0.68, '#df1a30'], [1, '#f53144']],
    fallbackFn,
    forceVectorEmoji: emojiStr === '❤️' || emojiStr === '♥️' || emojiStr === '🥺',
    boldTrack: 0.11,
  })
  if (res.empty) return
  const { positions, colors, bounds } = res
  customSlot.bounds = bounds

  const posBuf = customSlot.posTex.image.data
  const colBuf = customSlot.colTex.image.data
  for (let i = 0; i < count; i++) {
    const i4 = i * 4
    const i3 = i * 3
    posBuf[i4] = positions[i3]
    posBuf[i4 + 1] = positions[i3 + 1]
    posBuf[i4 + 2] = positions[i3 + 2]
    posBuf[i4 + 3] = 1
    colBuf[i4] = colors[i3]
    colBuf[i4 + 1] = colors[i3 + 1]
    colBuf[i4 + 2] = colors[i3 + 2]
    colBuf[i4 + 3] = 1
  }
  customSlot.posTex.needsUpdate = true
  customSlot.colTex.needsUpdate = true
}
