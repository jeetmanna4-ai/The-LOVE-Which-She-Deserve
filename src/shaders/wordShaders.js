// Every sentence is one instanced quad. The vertex shader flies it along a curved path,
// lands it on its petal/leaf/stem guide, unfolds it about its hinge, bends it onto the
// surface, carries the head up the growing stem and lights it, or morphs all particles into "sorry 🥺".
// Two passes share it:
//   SOLID — the sentences themselves (alpha-to-coverage glyphs)
//   GLOW  — a faint additive trail on sentences while they travel

const vertex = /* glsl */ `
  attribute vec4 iPos0, iPos1, iTan0, iTan1, iNrm0, iNrm1, iHinge;
  attribute vec4 iUV, iShape, iFrom, iColor, iMeta;

  uniform float uTime, uGrow, uAssemble, uBudScale, uBloom, uLeaf, uLeafOpen, uSepal, uSepalOpen, uSway, uSorry, uLove, uCustomA, uCustomB, uBlast, uTextCarry;
  uniform vec3 uB0, uB1, uB2, uB3, uHeadBase, uHeadAxis;
  uniform sampler2D uLovePosTex, uLoveColTex, uCustomAPosTex, uCustomAColTex, uCustomBPosTex, uCustomBColTex;

  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly, vElec, vSelfGlow;
  varying vec3 vNeon;

  vec3 bez(float t) {
    float s = 1.0 - t;
    return s*s*s*uB0 + 3.0*s*s*t*uB1 + 3.0*s*t*t*uB2 + t*t*t*uB3;
  }
  vec3 bezTan(float t) {
    float s = 1.0 - t;
    return normalize(3.0*s*s*(uB1 - uB0) + 6.0*s*t*(uB2 - uB1) + 3.0*t*t*(uB3 - uB2) + vec3(0.0, 1e-4, 0.0));
  }
  vec3 rotAlign(vec3 x, vec3 a, vec3 b) {
    vec3 v = cross(a, b);
    float c = clamp(dot(a, b), -0.9999, 1.0);
    return x * c + cross(v, x) + v * (dot(v, x) / max(1.0 + c, 1e-4));
  }
  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }

  void main() {
    float comp = iMeta.x;
    float seed = iColor.w;
    vUv = uv;
    vRect = iUV;
    vec2 p = position.xy;
    float len = iShape.x, h = iShape.y;

    // ---- where in its life is this sentence?
    float local, uo, raw, rate;
    if (comp < 0.5) {                       // stem (0): grows at exact same momentum right under the rising calyx
      raw = (uGrow * 1.04 - iFrom.w) / 0.08; rate = 2.0;
      uo = 1.0;
    } else if (comp < 1.5) {                // 3 stem leaves (1): green only from start
      raw = (uLeaf - iFrom.w * 0.72) / 0.28; rate = 3.2;
      uo = smoothstep(0.0, 1.0, clamp((uLeafOpen - iMeta.y * 0.6) / 0.4, 0.0, 1.0));
    } else if (comp > 4.5) {                // compact calyx cup (5): grows with bud & stem in unison, cools cleanly
      raw = (uAssemble * 1.08 - iFrom.w) / 0.14; rate = 2.4;
      uo = 1.0;
    } else if (comp > 3.5) {                // 5 upper sepals (4): rose-red while climbing, turns green right at bloom
      raw = (uSepal - iFrom.w * 0.78) / 0.22; rate = 2.4;
      uo = smoothstep(0.0, 1.0, clamp(uSepalOpen, 0.0, 1.0));
    } else {                                // spiral centre (2) & petals (3): silky continuous flow
      raw = (uAssemble - iFrom.w * 0.86) / 0.14; rate = 1.6;
      uo = comp < 2.5 ? 1.0 : smoothstep(0.0, 1.0, clamp((uBloom - iMeta.y) / 0.26, 0.0, 1.0));
    }
    local = clamp(raw, 0.0, 1.0);
    // electric charge: full while a sentence flies in, cools cleanly; plus a subtle own-color glowy sheen
    vElec = raw < 1.0 ? 1.0 : exp(-(raw - 1.0) * rate);
    if (comp < 0.5 || comp > 4.5) vElec *= 1.0 - smoothstep(0.84, 1.0, uGrow);
    vSelfGlow = 0.11;
    vec3 petalNeon = mix(vec3(0.95, 0.008, 0.014), vec3(1.0, 0.025, 0.032), seed);
    float sepalGreen = max(smoothstep(0.84, 0.98, uGrow), smoothstep(0.0, 0.2, uSepalOpen));
    vNeon = (comp < 1.5 || comp > 4.5)
      ? vec3(0.18, 1.0, 0.42)
      : (comp > 3.5 ? mix(petalNeon, vec3(0.18, 1.0, 0.42), sepalGreen) : (comp < 2.5 ? vec3(1.0, 0.86, 0.45) : petalNeon));

    // ---- unfold: rotate about the petal/leaf hinge, preserving distance
    vec3 d0 = iPos0.xyz - iHinge.xyz, d1 = iPos1.xyz - iHinge.xyz;
    vec3 target = iHinge.xyz + normalize(mix(d0, d1, uo) + 1e-6) * mix(length(d0), length(d1), uo);
    vec3 T = normalize(mix(iTan0.xyz, iTan1.xyz, uo));
    vec3 N = normalize(mix(iNrm0.xyz, iNrm1.xyz, uo));
    N = normalize(N - dot(N, T) * T);

    // ---- the head rides & follows the stem curve tangent as it grows; the bud itself scales
    float scale = 1.0;
    if (comp > 1.5) {
      vec3 liveAxis = normalize(mix(bezTan(uGrow), vec3(0.0, 1.0, 0.0), 0.55));
      target = bez(uGrow) + rotAlign(uBudScale * (target - uHeadBase), uHeadAxis, liveAxis);
      T = rotAlign(T, uHeadAxis, liveAxis);
      N = rotAlign(N, uHeadAxis, liveAxis);
      scale = uBudScale;
    }

    // ---- gentle breathing sway about the base of the stem
    float sw = iMeta.z * uSway;
    mat3 R = rotZX(sw * 0.028 * sin(uTime * 0.5), sw * 0.02 * sin(uTime * 0.37 + 1.3));
    target = R * target; T = R * T; N = R * N;
    vec3 B = cross(N, T);

    float sLen = len * scale;
    float sH = h * scale;
    vec3 surf = T * (p.x * sLen) + B * (p.y * sH)
              + N * (iShape.z * scale * 4.0 * p.x * p.x + iShape.w * scale * 4.0 * p.y * p.y);

    // ---- the journey: a curved path from the surrounding dark (or the bottom blasted-letter pool) into place
    float e = 1.0 - pow(max(0.0, 1.0 - local), 3.0);
    vec3 baseO = target + iFrom.xyz;
    if (baseO.y < 0.2) baseO.y = 0.2 + fract(seed * 13.0);
    float poolA = seed * 6.28318 + uTime * (0.28 + 0.16 * fract(seed * 19.0));
    float poolR = 0.85 + 3.15 * fract(seed * 23.0 + iFrom.w * 1.7);
    float poolY = 0.18 + 1.85 * fract(seed * 31.0 + iFrom.w * 2.3) + 0.14 * sin(uTime * 1.1 + seed * 17.0);
    vec3 poolO = vec3(cos(poolA) * poolR, poolY, sin(poolA) * poolR);
    vec3 O = mix(baseO, poolO, uTextCarry);
    vec3 swirl = vec3(sin(seed * 81.0), 0.4 + cos(seed * 37.0) * 0.5, cos(seed * 53.0)) * 0.9;
    vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 1.1;
    vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float settle = smoothstep(0.55, 1.0, local);
    float billMul = mix(scale, max(scale, 0.65), uTextCarry * (1.0 - local)) / max(scale, 1e-4);
    vec3 bill = (camRight * p.x * sLen + camUp * p.y * sH) * billMul * mix(mix(0.35, 0.58, uTextCarry), 1.0, e);
    vec3 wp = pos + mix(bill, surf, settle);

    // Keep blasted text particles visibly swirling in the bottom pool until each one flows up into the flower
    float carryVis = uTextCarry * (0.72 + 0.28 * (0.5 + 0.5 * sin(uTime * 1.8 + seed * 43.0)));
    vVis = max(smoothstep(0.02, 0.45, local), carryVis);
    vFly = max(1.0 - settle, uTextCarry * (1.0 - local) * 0.45);

    // ---- light: warm galactic core key, cool astral starlight bounce, cosmic rim
    vec3 worldWp = (modelMatrix * vec4(wp, 1.0)).xyz;
    vec3 V = normalize(cameraPosition - worldWp);
    vec3 L = normalize(vec3(0.55, 0.72, 0.42));
    vec3 L2 = normalize(vec3(-0.65, -0.35, -0.60));
    float diff = abs(dot(N, L));
    float bounce = abs(dot(N, L2));
    float rim = pow(max(0.0, 1.0 - abs(dot(N, V))), 3.0);
    vec3 base = iColor.rgb;
    if (comp > 3.5 && comp < 4.5) {
      // Linear-space deep crimson -> vivid scarlet matching PAL.petal before transitioning to green at bloom
      vec3 sepalRed = mix(vec3(0.16, 0.0018, 0.006), vec3(0.72, 0.008, 0.018), 0.28 + 0.58 * seed);
      base = mix(sepalRed, base, sepalGreen);
    }
    vColor = base * (0.26 + 0.88 * diff) * vec3(1.0, 0.95, 0.95)
           + base * bounce * vec3(0.24, 0.36, 0.72) * 0.30
           + base * 0.05
           + mix(vec3(0.74, 0.84, 1.0), vec3(1.0, 0.86, 0.68), 0.5 + 0.5 * dot(N, L)) * rim * 0.25 * (0.35 + dot(base, vec3(0.33)));

    // Bottom pool particles arriving from blasted text keep the matching crimson text palette and shift smoothly into flower hues as they rise
    if (uTextCarry > 0.001) {
      vec3 carryCrimson = mix(vec3(0.28, 0.004, 0.015), vec3(0.88, 0.045, 0.075), seed);
      float poolWeight = uTextCarry * (1.0 - smoothstep(0.08, 0.82, local));
      vColor = mix(vColor, carryCrimson, poolWeight);
      vNeon = mix(vNeon, carryCrimson * 1.4, poolWeight);
    }

    // ---- morph smoothly between flower, "sorry 🥺", "Love you ❤️", and custom ping-pong uppercase text + emoji
    float m = clamp(uSorry + uLove + uCustomA + uCustomB, 0.0, 1.0);
    if (m > 0.001) {
      float s = m * m * (3.0 - 2.0 * m);
      float wSum = max(uSorry + uLove + uCustomA + uCustomB, 0.0001);
      vec3 sPos = vec3(iPos0.w, iPos1.w, iHinge.w);
      vec3 sCol = vec3(iTan0.w, iTan1.w, iNrm0.w);
      vec2 lUV = vec2(iNrm1.w, iMeta.w);
      vec3 lPos = texture2D(uLovePosTex, lUV).xyz;
      vec3 lCol = texture2D(uLoveColTex, lUV).xyz;
      vec3 aPos = texture2D(uCustomAPosTex, lUV).xyz;
      vec3 aCol = texture2D(uCustomAColTex, lUV).xyz;
      vec3 bPos = texture2D(uCustomBPosTex, lUV).xyz;
      vec3 bCol = texture2D(uCustomBColTex, lUV).xyz;
      vec3 mPos = (sPos * uSorry + lPos * uLove + aPos * uCustomA + bPos * uCustomB) / wSum;
      vec3 mCol = (sCol * uSorry + lCol * uLove + aCol * uCustomA + bCol * uCustomB) / wSum;

      vec3 morphTarget = mPos + vec3(
        sin(uTime * 0.9 + seed * 6.283) * 0.012,
        sin(uTime * 1.4 + seed * 6.283) * 0.02,
        cos(uTime * 1.1 + seed * 6.283) * 0.012
      );

      // Gentle planar drift during flower <-> text morph; direct smooth glide during sorry <-> love you <-> custom
      float flowerEdge = sin(s * 3.14159265);
      vec3 planarDrift = vec3(sin(seed * 47.0), cos(seed * 31.0), 0.0) * (flowerEdge * 0.14);
      vec3 morphBase = mix(pos, morphTarget, s) + planarDrift;

      // Bolder 3D quads with extruded side-wall volumetric fill so text reads as solid 3D from every angle
      float aspect = min(len / max(h, 0.001), 4.2);
      float morphH = mix(0.0138, 0.0126, clamp(uCustomA + uCustomB, 0.0, 1.0));
      float depthFactor = clamp((mPos.z + 0.32) / 0.56, 0.0, 1.0);
      vec3 flatQuad = vec3(p.x * aspect * morphH, p.y * morphH, 0.0);
      vec3 billQuad = (camRight * p.x * aspect * morphH + camUp * p.y * morphH);
      vec3 morphQuad = mix(billQuad * 1.05, flatQuad, smoothstep(0.65, 0.92, depthFactor));
      wp = mix(wp, morphBase + morphQuad, s);
      vVis = mix(vVis, 1.0, smoothstep(0.02, 0.18, s));
      vFly = mix(vFly, 0.0, s);
      vElec = mix(vElec, 0.0, s);
      vSelfGlow = mix(vSelfGlow, mix(0.02, 0.075, depthFactor), s);
      // 3D front specular rim vs deeper shadow extrusion body
      float bevelRim = smoothstep(0.76, 1.0, depthFactor);
      vec3 lit3D = mCol * mix(0.88, 1.24, bevelRim) + vec3(0.18, 0.05, 0.06) * bevelRim;
      vColor = mix(vColor, lit3D, s);
      vNeon = mix(vNeon, mCol * 1.38, s);
    }

    // ---- Universal radial cosmic blast on every command change before assembling target shape
    if (uBlast > 0.001) {
      float b = clamp(uBlast, 0.0, 1.0);
      vec3 rndDir = normalize(vec3(
        sin(seed * 91.7 + 1.1),
        cos(seed * 53.3 + 2.4) * 0.85,
        sin(seed * 127.9 + 0.7)
      ) + vec3(1e-4));
      vec3 fromC = wp - vec3(0.0, 4.35, 0.0);
      vec3 radial = length(fromC) > 0.02 ? normalize(fromC) : rndDir;
      vec3 burstDir = normalize(mix(radial, rndDir, 0.56));
      float burstDist = (2.1 + 5.8 * fract(seed * 17.3 + iFrom.w * 3.1)) * b;
      vec3 swirlBurst = vec3(
        cos(seed * 37.0 + b * 4.8),
        sin(seed * 29.0 + b * 3.9),
        sin(seed * 41.0 - b * 4.4)
      ) * (0.85 * b);
      wp += burstDir * burstDist + swirlBurst;
      vVis = max(vVis, smoothstep(0.015, 0.14, b));
      vFly = max(vFly, b * 0.52);
      vElec = max(vElec, b * 0.36);
      // Keep blast glow strictly synchronized with each particle's own text/flower color
      vNeon = mix(vNeon, vColor * 1.35, 0.55 * b);
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`

const fragHead = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uAtlasSize;
  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly, vElec, vSelfGlow;
  varying vec3 vNeon;
  vec2 atlasUv() {
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x; // readable from behind as well
    return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
  }
`

export const solidVertex = vertex
export const solidFragment = fragHead + /* glsl */ `
  void main() {
    if (vVis < 0.002) discard;
    vec2 uv = atlasUv();
    vec4 tex = texture2D(uMap, uv);
    float a = tex.a;
    // keep thin strokes from vanishing in small mip levels
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.28;
    float th = mix(1.0, 0.42, vVis);
    float cov = smoothstep(th - 0.14, th + 0.14, a);
    if (cov < 0.01) discard;
    // thin black border outline on all text glyphs while keeping macro morph text crisp
    float fillMask = smoothstep(0.18, 0.72, tex.r / max(tex.a, 0.05));
    float onFlower = clamp(vSelfGlow / 0.11, 0.0, 1.0);
    vec3 col = vColor * (1.04 + 0.38 * vFly);
    col = mix(col, vNeon * 1.42, vElec * 0.85);
    col *= mix(mix(0.42, 0.05, onFlower), 1.0, fillMask);
    gl_FragColor = vec4(col, cov);
  }
`

export const glowVertex = vertex
export const glowFragment = fragHead + /* glsl */ `
  void main() {
    float g = max(max(vFly * 0.35, vElec * 0.52), vSelfGlow);
    if (g < 0.01 || vVis < 0.01) discard;
    float halo = texture2D(uMap, atlasUv(), 2.5).a;
    vec3 glowCol = mix(vColor * 1.15, vNeon, vElec);
    gl_FragColor = vec4(glowCol * halo * g * vVis, 1.0);
  }
`
