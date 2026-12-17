# The LOVE Which She Deserve (`love-words-flower`)

An interactive 3D WebGL romantic typography experience built with **React**, **Three.js / React Three Fiber**, **GSAP**, and custom **GLSL shaders**. Watch *"I love you"* across **117 languages** flow upward out of cosmic stardust to form a glowing deep-crimson rose inside a volumetric Milky Way galaxy — and seamlessly morph it into **"SORRY MAMMAM 🥺"**, **"Love you ❤️"**, or **any custom uppercase text and emojis** via voice, typing, or on-screen controls.

> **Repository:** https://github.com/jeetmanna4-ai/The-LOVE-Which-She-Deserve  
> **Author & Owner:** Jeetu (see [LICENSE](./LICENSE))

---

## Table of Contents

- [Features](#features)
- [What You Can Do (Interactive Guide)](#what-you-can-do-interactive-guide)
- [How to Run Locally](#how-to-run-locally)
- [Available Scripts](#available-scripts)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [How It Works Under the Hood](#how-it-works-under-the-hood)
- [Troubleshooting & Browser Notes](#troubleshooting--browser-notes)
- [License](#license)

---

## Features

- **117-Language Rose Typography:** Renders authentic multilingual *"I love you"* phrases from [`src/utils/languageData.json`](./src/utils/languageData.json) using subsetted Noto Serif / Cormorant Garamond fonts (`woff2`) packed into an on-the-fly canvas texture atlas with thin black outlines for crisp readability.
- **Continuous 24-Second Growth Choreography:**
  1. Stardust motes drift across the scene while cosmic phrases gather from the base.
  2. A curved Bezier stem, calyx, and 3 green stem leaves unfold in sync with the stem growth.
  3. The red bud and 5 sepals form together; once collection reaches the top, the sepals shift to green and open right ahead of the red rose petals (`0.1s` offset) in one unbroken flow.
- **Milky Way Cosmic Backdrop & Post-Processing:** Volumetric procedural Milky Way / nebula starfield (`GalaxyBackground`), 750 additive drifting stardust motes (`ParticleSystem`), soft bloom, and vignette (`EffectComposer`).
- **3D Bold Extruded Morphing & Unified Blast Transitions:** Every command change (`Flower <-> Sorry <-> Love You <-> Custom Text`) triggers the same unhurried 3D radial particle blast (`uBlast`) before reforming cleanly into the target 3D bold formation with automatic aspect-ratio zoom framing and uninterrupted `360°` motion:
  - **Flower Mode** (blasts & reforms smoothly directly into the blooming rose; click `↺` or press `R` anytime to replay the 24s initial growth)
  - **Sorry Mode** (`SORRY` / `MAMMAM` + pleading face `🥺` in bold 3D extruded rose crimson)
  - **Love You Mode** (`Love you` + glossy 3D red heart `❤️`)
  - **Custom Text & Emoji Mode** (ping-pong GPU float textures so consecutive custom phrases blast and reform cleanly from one into the next)
- **Live Voice Control (Web Speech API):** Continuously listens in real time and switches modes as soon as you say *"flower"* / *"rose"* / *"bloom"*, *"sorry"*, or *"love you"*.
- **Translucent D-Pad, Zoom & 360° Controls:** Move the flower or morphed text smoothly up, down, left, or right; zoom in/out; or toggle continuous pause-free `360°` random rotation for both the rose and galaxy backdrop.

---

## What You Can Do (Interactive Guide)

### 1. Voice & Quick Command Bar (Bottom-Right)
| Action | How to Trigger | Result |
| :--- | :--- | :--- |
| **Voice Commands** | Click **Mic Off** to turn **Mic On** (OFF by default on load/reload), then speak `flower` / `rose` / `bloom`, `sorry`, or `love` / `love you` | Executes immediately in real time only while the microphone is enabled |
| **Auto-Clear Text Box** | Type `flower`, `sorry`, or `love you` into the `FLOWER / SORRY / LOVE YOU` field | Executes automatically as soon as matched and clears the input so you can type the next command right away |
| **Quick Buttons** | Click **Flower**, **Sorry**, or **Love You** | Switches mode immediately with a smooth morph transition |

### 2. Custom Text & Emoji Morph Bar (Above the Move Pad)
| Feature | How to Use | Details |
| :--- | :--- | :--- |
| **Custom Morph** | Type into **Type anything** and press **Enter** (or click **Enter**) | Converts letters to crisp **UPPERCASE** and morphs the rose/text into your message |
| **Multi-Line Break** | Insert **two spaces** (`  `) between phrases | Forces the text after the double space onto the line below (supports up to 4 lines) |
| **Emoji Support** | Include emojis such as `❤️`, `♥️`, `🥺`, or others (up to 3 emojis) | Renders alongside your text (`❤️`/`♥️` and `🥺` feature custom high-detail vector shading) |
| **Clean Input** | Automatic on submit | Browser autocomplete/history is disabled and the field clears automatically after pressing **Enter** |

### 3. Camera, Position & Rotation Controls
| Control | Mouse / Keyboard / UI | Behavior |
| :--- | :--- | :--- |
| **Directional Move Pad** | Click or press-and-hold `▲`, `▼`, `◀`, `▶` | Shifts the rose or text smoothly within screen bounds |
| **Zoom In / Out** | Mouse wheel or `+` / `−` buttons in the center of the pad | Zooms smoothly in and out |
| **360° Random Rotation** | Toggle the center `360°` button | Enables or pauses continuous random 360° motion for the flower, text modes, and Milky Way |
| **Orbit / Pan** | Left-click drag / Touch drag | Freely inspect the rose and typography from any angle |
| **Replay / Reset** | Press `R` (outside text inputs) or click `↺` inside the movement pad | Resets view and replays the full 24-second flower growth choreography from the beginning |
| **Return to Flower** | Press `Escape` | Unfocuses an active input, or returns from text mode back to Flower mode |
| **Timeline Debug Params** | Append `?seek=12` or `?seek=12&pause` to the URL | Jumps directly to a specific second of the growth timeline for inspection |

---

## How to Run Locally

### Prerequisites
- **Node.js** `18+` and **npm**
- A modern WebGL2 browser (Chrome or Edge recommended for live **Web Speech API** voice recognition; all typing, button, and mouse features work across modern browsers)
- **Python 3** with `fontTools` *(optional — only needed if regenerating font subsets)*

### Step-by-Step Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/jeetmanna4-ai/The-LOVE-Which-She-Deserve.git
   cd The-LOVE-Which-She-Deserve
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (typically `http://localhost:5173`) in your browser. Allow microphone access if prompted to use live voice commands.

   *(Windows PowerShell note: if script execution policy blocks `npm`, run `npm.cmd install` and `npm.cmd run dev` instead.)*

4. **Build for production**
   ```bash
   npm run build
   ```
   Outputs the optimized production bundle into `dist/`.

5. **Build a portable single-file HTML bundle**
   ```bash
   npm run build:single
   ```
   Uses `vite-plugin-singlefile` to package the entire application (JS, CSS, shaders, and assets) into a standalone `dist-single/index.html`.

---

## Available Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm start` | `npm install && vite --open` | Install packages and automatically launch the dev server in your browser |
| `npm run dev` | `vite` | Start the Vite hot-reload development server |
| `npm run build` | `vite build` | Build production assets to `dist/` |
| `npm run build:single` | `vite build --mode single --outDir dist-single` | Package into a standalone single HTML file in `dist-single/` |
| `npm run preview` | `vite preview` | Preview the production `dist/` build locally |
| `npm run fonts` | `python3 tools/build_fonts.py` | Subset `Noto Serif` / `Cormorant Garamond` `.woff2` fonts from a Fontsource extract directory |

---

## Tech Stack

- **UI Framework:** React `18.3.1`, React DOM `18.3.1`
- **3D & Shaders:** Three.js `0.169.0`, `@react-three/fiber` `8.18.0`, `@react-three/drei` `9.122.0`
- **Post-Processing:** `@react-three/postprocessing` `2.19.1`, `postprocessing` `6.39.6` (Bloom & Vignette)
- **Animation Engine:** GSAP `3.15.1`
- **Bundler:** Vite `5.4.21`, `@vitejs/plugin-react` `4.7.0`, `vite-plugin-singlefile` `2.3.4`
- **Font Tooling:** Python 3 `fontTools` + subsetted Fontsource `.woff2` packs (`src/fonts/`)

---

## Project Structure

```text
The-LOVE-Which-She-Deserve/
├── .gitignore
├── LICENSE                           # Exclusive proprietary license (Jeetu)
├── README.md
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── tools/
│   └── build_fonts.py                # Subsets fonts to exact glyphs in languageData.json
└── src/
    ├── App.jsx                       # Voice recognition, command/custom inputs, move/zoom UI, Canvas root
    ├── main.jsx                      # React entry point
    ├── styles.css                    # Translucent HUD controls, animated mic wave, responsive styling
    ├── animations/
    │   └── growthTimeline.js         # 24s GSAP choreography timeline for stem, leaves, sepals & bloom
    ├── components/
    │   ├── CameraController.jsx      # Smooth orbiting, reset framing, zoom & 360° random rotation
    │   ├── Experience.jsx            # Lighting, mode crossfades, growth timeline hookup & postprocessing
    │   ├── GalaxyBackground.jsx      # Volumetric Milky Way & starfield shader skybox
    │   ├── ParticleSystem.jsx        # 750 drifting stardust motes around the rose
    │   └── TypographyFlower.jsx      # Instanced GPU mesh rendering multilingual sentence quads
    ├── fonts/
    │   ├── manifest.json             # Subsetted font face metadata
    │   └── *.woff2                   # Pre-subsetted multilingual webfont files
    ├── shaders/
    │   └── wordShaders.js            # Custom vertex/fragment GLSL for growth, bloom & morphing
    └── utils/
        ├── fonts.js                  # FontFace loader & per-script font stack builder
        ├── languageData.json         # 117 multilingual "I love you" phrase entries
        ├── petalCoordinates.js       # Procedural stem, calyx, leaf, sepal & rose petal geometry
        ├── sorryTargets.js           # GPU DataTexture targets for Sorry, Love You & custom text/emojis
        ├── textAtlas.js              # Offscreen canvas atlas packing phrases with crisp dark outlines
        └── typographyPlacement.js    # Deterministic seeded RNG & spatial placement helpers
```

---

## How It Works Under the Hood

1. **Font Loading & Texture Atlas (`fonts.js`, `textAtlas.js`)**  
   All script-specific `.woff2` subsets listed in `src/fonts/manifest.json` are loaded via the `FontFace` API and painted onto an offscreen texture atlas with thin black stroke outlines so every character stays legible against bright cosmic bloom.
2. **Procedural Rose Construction (`petalCoordinates.js`, `TypographyFlower.jsx`)**  
   Every instanced sentence quad stores birth time, stem attachment point, calyx curvature, sepal drop factor, and petal curl coordinates. On smaller viewports (`< 700px`), sentence density scales to `0.6` automatically for smooth mobile framerates.
3. **Shader-Driven Growth, 3D Bold Extrusion & Particle Blast (`wordShaders.js`, `sorryTargets.js`)**  
   Instead of rebuilding geometry on mode switches, bold 3D extruded particle volumes (`Z ∈ [-0.32, +0.24]` with rim wall thickness and bevel lighting) and tight bounding boxes for `"SORRY MAMMAM 🥺"`, `"Love you ❤️"`, and two ping-pong custom slots (`uCustomA` / `uCustomB`) live in `256×256` `RGBA` `FloatType` `DataTexture`s. GSAP drives a universal `uBlast` radial burst + `CameraController` frustum-fit auto-zoom so particles explode across 3D space and assemble sharply into the next 3D formation.
4. **Milky Way & Camera System (`GalaxyBackground.jsx`, `CameraController.jsx`)**  
   A full-sphere custom nebula/Milky Way shader and additive stardust field surround the subject, while `CameraController` handles smooth 360° random drift alongside user orbit, zoom, and translucent directional offset controls.

---

## Troubleshooting & Browser Notes

- **Microphone / Voice control doesn't appear:** Make sure you are running in a browser that implements `SpeechRecognition` or `webkitSpeechRecognition` (such as Google Chrome or Microsoft Edge) and serving over `http://localhost` or `https://`.
- **Voice works slowly or stops:** Check site microphone permissions in your browser address bar. The app automatically restarts continuous recognition on transient drops unless permission was denied.
- **Custom emojis render differently across OSes:** Standard pictographic emojis use the system emoji renderer, while `❤️`, `♥️`, and `🥺` use built-in crisp canvas vector artwork for consistent appearance everywhere.
- **PowerShell `npm` script error on Windows:** Use `npm.cmd run dev` instead of `npm run dev` if your PowerShell execution policy restricts `.ps1` wrappers.

---

## License

**Proprietary License — Registered Solely in the Name of Jeetu**  
Copyright © 2026 **Jeetu**. All Rights Reserved.  
See the [LICENSE](./LICENSE) file for full terms.
