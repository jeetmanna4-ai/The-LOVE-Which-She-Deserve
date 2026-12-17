import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import { updateCustomTargets } from './utils/sorryTargets'
import Experience from './components/Experience'

function detectModeCommand(transcript) {
  let latestIdx = -1
  let latestEnd = 0
  let picked = null
  const checks = [
    ['sorry', /\b(?:sorry|sory|soory|sari|sarry|saari|suri)\b/gi],
    ['love', /\b(?:i\s+love\s+you|love\s+you|love\s+u|love|luv|lav)\b/gi],
    ['flower', /\b(?:flower|flowers|flour|rose|bloom)\b/gi],
  ]
  for (const [m, rx] of checks) {
    let match
    while ((match = rx.exec(transcript)) !== null) {
      if (match.index >= latestIdx) {
        latestIdx = match.index
        latestEnd = match.index + match[0].length
        picked = m
      }
    }
  }
  return picked ? { mode: picked, end: latestEnd } : null
}

// Press R to replay growth; speak or type "FLOWER", "SORRY", or "LOVE YOU".
export default function App() {
  const [data, setData] = useState(null)
  const [playId, setPlayId] = useState(0)
  const [mode, setMode] = useState('flower') // 'flower' | 'sorry' | 'love' | 'custom'
  const [customVer, setCustomVer] = useState(0)
  const [auto360, setAuto360] = useState(true)
  const [searchText, setSearchText] = useState('')
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const recRef = useRef(null)
  const wantMicRef = useRef(true)
  const restartTimerRef = useRef(null)
  const consumedRef = useRef({ idx: -1, end: 0 })
  const loveTriggeredAtRef = useRef(0)
  const lastCustomQueryRef = useRef('')
  const moveRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 })
  const zoomDirRef = useRef(0)

  const stepMove = (dx, dy) => {
    const m = moveRef.current
    m.x = Math.max(-8, Math.min(8, m.x + dx * 0.16))
    m.y = Math.max(-6, Math.min(6, m.y + dy * 0.16))
  }
  const startHold = (vx, vy) => {
    moveRef.current.vx = vx
    moveRef.current.vy = vy
  }
  const stopHold = () => {
    moveRef.current.vx = 0
    moveRef.current.vy = 0
  }
  const stepZoom = (dir) => {
    zoomDirRef.current = dir * 0.45
    setTimeout(() => {
      if (zoomDirRef.current === dir * 0.45) zoomDirRef.current = 0
    }, 90)
  }
  const handleCustomSearch = (e) => {
    e.preventDefault()
    const q = searchText.trim()
    if (!q || !data?.flower?.custom) return
    const key = q.toUpperCase()
    if (mode !== 'custom' || lastCustomQueryRef.current !== key) {
      const nextVer = customVer + 1
      const slot = nextVer % 2 === 1 ? data.flower.custom.a : data.flower.custom.b
      lastCustomQueryRef.current = key
      updateCustomTargets(slot, data.flower.count, q, 211 + nextVer * 37)
      setMode('custom')
      setCustomVer(nextVer)
    }
    setSearchText('')
  }

  const startZoomHold = (dir) => { zoomDirRef.current = dir }
  const stopZoomHold = () => { zoomDirRef.current = 0 }

  const speechSupported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  useEffect(() => {
    let alive = true
    let built = null
    loadFonts().then((stacks) => {
      if (!alive) return
      const atlas = buildAtlas(languages, stacks)
      const small = Math.min(window.innerWidth, window.innerHeight) < 700
      const t0 = performance.now()
      const flower = buildFlower(atlas.entries, { density: small ? 0.6 : 1 })
      console.info(`[flower] ${flower.count} sentences · ${flower.languages} languages · ${(performance.now() - t0) | 0} ms`)
      built = { atlas, flower }
      setData(built)
    })
    const onKey = (e) => {
      if (document.activeElement?.tagName === 'INPUT') {
        if (e.key === 'Escape') document.activeElement.blur()
        return
      }
      if (e.key === 'r' || e.key === 'R') {
        setMode('flower')
        setPlayId((n) => n + 1)
      } else if (e.key === 'Escape') {
        setMode('flower')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      alive = false
      window.removeEventListener('keydown', onKey)
      if (built) {
        built.atlas.texture.dispose()
        built.flower.love?.posTex?.dispose()
        built.flower.love?.colTex?.dispose()
        built.flower.custom?.a?.posTex?.dispose()
        built.flower.custom?.a?.colTex?.dispose()
        built.flower.custom?.b?.posTex?.dispose()
        built.flower.custom?.b?.colTex?.dispose()
      }
    }
  }, [])

  const startRecognition = useCallback(() => {
    if (!speechSupported || !wantMicRef.current || recRef.current) return
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 5
    rec.lang = navigator.language || 'en-US'
    consumedRef.current = { idx: -1, end: 0 }

    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i]
        const primary = res[0].transcript
        const startOffset = i === consumedRef.current.idx ? Math.min(primary.length, consumedRef.current.end) : 0
        let hit = detectModeCommand(primary.slice(startOffset))
        if (!hit) {
          for (let a = 1; a < res.length; a++) {
            const alt = res[a].transcript
            const altOffset = i === consumedRef.current.idx ? Math.min(alt.length, startOffset) : 0
            const altHit = detectModeCommand(alt.slice(altOffset))
            if (altHit) {
              hit = altHit
              break
            }
          }
        }
        if (hit) {
          setMode(hit.mode)
          consumedRef.current = { idx: i, end: Math.min(primary.length, startOffset + hit.end) }
        }
      }
    }

    rec.onerror = (ev) => {
      recRef.current = null
      setListening(false)
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') return
      if (wantMicRef.current) {
        clearTimeout(restartTimerRef.current)
        restartTimerRef.current = setTimeout(startRecognition, 60)
      }
    }

    rec.onend = () => {
      recRef.current = null
      if (wantMicRef.current) {
        clearTimeout(restartTimerRef.current)
        restartTimerRef.current = setTimeout(startRecognition, 20)
      } else {
        setListening(false)
      }
    }

    recRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch {
      recRef.current = null
      setListening(false)
    }
  }, [speechSupported])

  useEffect(() => {
    if (!speechSupported) return
    wantMicRef.current = true
    startRecognition()
    const unlock = () => {
      if (wantMicRef.current && !recRef.current) startRecognition()
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    return () => {
      wantMicRef.current = false
      clearTimeout(restartTimerRef.current)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      try { recRef.current?.abort() } catch { }
      recRef.current = null
    }
  }, [speechSupported, startRecognition])

  const toggleMic = () => {
    if (!speechSupported) return
    if (wantMicRef.current && listening) {
      wantMicRef.current = false
      clearTimeout(restartTimerRef.current)
      setListening(false)
      try { recRef.current?.stop() } catch { }
      recRef.current = null
    } else {
      wantMicRef.current = true
      startRecognition()
    }
  }

  const onInputChange = (e) => {
    const v = e.target.value
    // Swallow trailing "you" if user kept typing "love you" right after "love" auto-executed & cleared
    if (Date.now() - loveTriggeredAtRef.current < 1800 && /^\s*(?:you|yo|y)?\s*$/i.test(v)) {
      if (/^\s*you\s*$/i.test(v)) setText('')
      else setText(v)
      return
    }
    const hit = detectModeCommand(v)
    if (hit) {
      setMode(hit.mode)
      if (hit.mode === 'love') loveTriggeredAtRef.current = Date.now()
      setText('')
    } else {
      setText(v)
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    const hit = detectModeCommand(text)
    if (hit) {
      setMode(hit.mode)
      setText('')
    }
  }

  return (
    <>
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.005, far: 2000, position: [3, 2, 4] }}
      >
        {data && <Experience key={playId} atlas={data.atlas} flower={data.flower} playId={playId} mode={mode} customVer={customVer} auto360={auto360} moveRef={moveRef} zoomDirRef={zoomDirRef} />}
      </Canvas>

      <form className="search-bar" autoComplete="off" onSubmit={handleCustomSearch} aria-label="Transform flower into custom uppercase text and emojis">
        <input
          id="custom-search"
          className="search-input"
          type="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Type anything"
          aria-label="Type anything to morph into text"
        />
        <button type="submit" className="voice-btn search-btn" title="Press Enter to morph into UPPERCASE text & emoji">
          Enter
        </button>
      </form>

      <div className="move-pad" aria-label="Move and zoom flower or text">
        <button
          type="button"
          className="move-btn move-up"
          aria-label="Move upward"
          title="Move upward"
          onClick={() => stepMove(0, 1)}
          onPointerDown={() => startHold(0, 1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
        >
          ▲
        </button>
        <button
          type="button"
          className="move-btn move-left"
          aria-label="Move left"
          title="Move left"
          onClick={() => stepMove(-1, 0)}
          onPointerDown={() => startHold(-1, 0)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
        >
          ◀
        </button>
        <div className="zoom-center">
          <button
            type="button"
            className="zoom-btn"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => stepZoom(-1)}
            onPointerDown={() => startZoomHold(-1)}
            onPointerUp={stopZoomHold}
            onPointerLeave={stopZoomHold}
            onPointerCancel={stopZoomHold}
          >
            +
          </button>
          <button
            type="button"
            className={`rotate-btn ${auto360 ? 'active' : ''}`}
            aria-label="Toggle 360 movement"
            aria-pressed={auto360}
            title={auto360 ? '360° random movement active (click to pause)' : '360° movement paused (click to activate)'}
            onClick={() => setAuto360((v) => !v)}
          >
            360°
          </button>
          <button
            type="button"
            className="zoom-btn"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => stepZoom(1)}
            onPointerDown={() => startZoomHold(1)}
            onPointerUp={stopZoomHold}
            onPointerLeave={stopZoomHold}
            onPointerCancel={stopZoomHold}
          >
            −
          </button>
        </div>
        <button
          type="button"
          className="move-btn move-right"
          aria-label="Move right"
          title="Move right"
          onClick={() => stepMove(1, 0)}
          onPointerDown={() => startHold(1, 0)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
        >
          ▶
        </button>
        <button
          type="button"
          className="move-btn move-down"
          aria-label="Move downward"
          title="Move downward"
          onClick={() => stepMove(0, -1)}
          onPointerDown={() => startHold(0, -1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
        >
          ▼
        </button>
      </div>

      <form className="voice-bar" autoComplete="off" onSubmit={onSubmit}>
        {speechSupported && (
          <button
            type="button"
            className={`voice-btn ${listening ? 'listening' : ''}`}
            onClick={toggleMic}
            title="Voice control active: say 'flower', 'sorry', or 'love you'"
          >
            {listening ? (
              <>
                <span className="wave" aria-hidden="true">
                  <span /><span /><span /><span /><span />
                </span>
                Listening
              </>
            ) : (
              'Mic'
            )}
          </button>
        )}
        <input
          id="mode-input"
          className="voice-input"
          type="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          onChange={onInputChange}
          placeholder="FLOWER / SORRY / LOVE YOU"
          aria-label="Type FLOWER, SORRY, or LOVE YOU"
        />
        <button
          type="button"
          className={`voice-btn secondary ${mode === 'flower' ? 'active' : ''}`}
          onClick={() => setMode('flower')}
        >
          Flower
        </button>
        <button
          type="button"
          className={`voice-btn secondary ${mode === 'sorry' ? 'active' : ''}`}
          onClick={() => setMode('sorry')}
        >
          Sorry
        </button>
        <button
          type="button"
          className={`voice-btn secondary ${mode === 'love' ? 'active' : ''}`}
          onClick={() => setMode('love')}
        >
          Love You
        </button>
      </form>
    </>
  )
}
