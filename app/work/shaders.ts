export const cardVertexShader = /* glsl */ `
  uniform vec2 uVelocity;
  uniform float uViewportWidth;
  uniform float uRadius;
  uniform float uCurve;
  uniform float uBendStrength;
  uniform float uWaveFreq;
  uniform float uTime;
  uniform float uReducedMotion;

  uniform float uHover;
  uniform vec2 uHoverUv;
  uniform float uRippleTime;
  uniform float uLiftZ;
  uniform float uHoverScale;
  uniform float uTiltMax;
  uniform float uRippleVertexAmp;
  uniform float uRippleFreq;
  uniform float uRippleEnabled;

  varying vec2 vUv;
  varying float vEdgeFactor;
  varying float vDepthZ;

  void main() {
    vUv = uv;
    float motionMask = 1.0 - step(0.5, uReducedMotion);
    float hoverAmt = uHover * motionMask;

    // Local card scale & tilt around card center before spherical mapping
    vec3 localPos = position;
    localPos.xy *= mix(1.0, uHoverScale, hoverAmt);

    // Tilt up to 8 degrees following pointer UV on card
    vec2 pointerOffset = (uHoverUv - 0.5) * 2.0;
    float rotY = pointerOffset.x * uTiltMax * hoverAmt;
    float rotX = -pointerOffset.y * uTiltMax * hoverAmt;

    float cy = cos(rotY);
    float sy = sin(rotY);
    float cx = cos(rotX);
    float sx = sin(rotX);

    vec3 tilted;
    tilted.x = localPos.x * cy + localPos.z * sy;
    tilted.z = -localPos.x * sy + localPos.z * cy;
    tilted.y = localPos.y * cx - tilted.z * sx;
    tilted.z = localPos.y * sx + tilted.z * cx;

    // Soft radial ripple spreading from cursor's UV point (disabled on mobile)
    float distToCursor = distance(uv, uHoverUv);
    float rippleEnv = exp(-distToCursor * 4.2) * exp(-uRippleTime * 1.8) * hoverAmt * uRippleEnabled;
    float rippleWave = sin(distToCursor * uRippleFreq - uRippleTime * 11.0) * rippleEnv;
    tilted.z += rippleWave * uRippleVertexAmp;

    vec3 p = (modelMatrix * vec4(tilted, 1.0)).xyz;
    float curveMix = uCurve * motionMask;

    // Map world position onto a large sphere of radius R = uViewportWidth * 0.8
    float R = max(0.001, uRadius);
    float theta = p.x / R;
    float phi = clamp(p.y / R, -1.45, 1.45);

    vec3 spherePos;
    spherePos.x = R * sin(theta) * cos(phi);
    spherePos.y = R * sin(phi);
    spherePos.z = R * cos(theta) * cos(phi) - R + p.z;

    // Scroll-velocity wavy elastic bend
    float speed = length(uVelocity);
    float wave = sin(p.x * uWaveFreq + p.y * uWaveFreq * 0.75 + uTime * 2.2)
      * speed * uBendStrength * motionMask;
    float directionalLag = -(p.x * uVelocity.x + p.y * uVelocity.y)
      * uBendStrength * 0.45 * motionMask;

    vec3 pos = mix(p, spherePos, curveMix);
    pos.z += wave + directionalLag + uLiftZ * hoverAmt;

    vDepthZ = pos.z;
    vEdgeFactor = clamp(length(p.xy) / max(0.001, uViewportWidth * 0.55), 0.0, 1.0);

    // Apply only viewMatrix and projectionMatrix (not modelMatrix again)
    gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
  }
`;

export const cardFragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uHasTexture;
  uniform float uFocus;
  uniform float uHover;
  uniform vec2 uHoverUv;
  uniform float uRippleTime;
  uniform float uEntrySplit;
  uniform vec3 uAccent;
  uniform vec2 uVelocity;
  uniform float uDepthDarken;
  uniform float uReducedMotion;

  uniform float uImageZoom;
  uniform float uRippleUvAmp;
  uniform float uRippleFreq;
  uniform float uSpotlightRadius;
  uniform float uSpotlightIntensity;
  uniform float uDimBrightness;
  uniform float uDimDesaturate;
  uniform float uCardAspect;
  uniform float uTexAspect;
  uniform float uRippleEnabled;

  varying vec2 vUv;
  varying float vEdgeFactor;
  varying float vDepthZ;

  void main() {
    float motionMask = 1.0 - step(0.5, uReducedMotion);
    float hoverAmt = uHover * motionMask;

    // Cover-crop UV so 16:10 textures fill 4:5 mobile cards without stretching
    vec2 coverUv = vUv;
    if (uTexAspect > 0.01 && uCardAspect > 0.01) {
      if (uTexAspect > uCardAspect) {
        float s = uCardAspect / uTexAspect;
        coverUv.x = (vUv.x - 0.5) * s + 0.5;
      } else {
        float s = uTexAspect / uCardAspect;
        coverUv.y = (vUv.y - 0.5) * s + 0.5;
      }
    }

    // Zoom texture inside the card up to 1.08 on hover
    float zoom = mix(1.0, uImageZoom, hoverAmt);
    vec2 zoomedUv = (coverUv - 0.5) / zoom + 0.5;

    // Subtle UV ripple spreading from cursor's UV point (disabled on mobile)
    vec2 toFrag = vUv - uHoverUv;
    float dist = length(toFrag);
    vec2 radialDir = dist > 0.0001 ? toFrag / dist : vec2(0.0);
    float rippleEnv = exp(-dist * 4.5) * exp(-uRippleTime * 1.8) * hoverAmt * uRippleEnabled;
    float rippleWave = sin(dist * uRippleFreq - uRippleTime * 11.0) * rippleEnv;
    vec2 sampleUv = zoomedUv + radialDir * rippleWave * uRippleUvAmp;

    vec4 texColor;
    if (uHasTexture > 0.5) {
      float speed = length(uVelocity);
      float baseShift = (0.0005 + vEdgeFactor * 0.0018 + speed * 0.004)
        * motionMask * (1.0 - uFocus * 0.65);
      float totalShift = baseShift + uEntrySplit * motionMask;

      vec2 splitDir = normalize(vUv - 0.5 + vec2(0.0001));
      float r = texture2D(uTexture, clamp(sampleUv + splitDir * totalShift, 0.001, 0.999)).r;
      float g = texture2D(uTexture, clamp(sampleUv, 0.001, 0.999)).g;
      float b = texture2D(uTexture, clamp(sampleUv - splitDir * totalShift, 0.001, 0.999)).b;
      texColor = vec4(r, g, b, 1.0);
    } else {
      texColor = vec4(mix(vec3(0.07), uAccent * 0.25, vUv.y), 1.0);
    }

    // Accent radial spotlight following the cursor
    float spot = smoothstep(uSpotlightRadius, 0.0, dist) * hoverAmt * uSpotlightIntensity;
    vec3 litColor = texColor.rgb + uAccent * spot;

    // Darken cards as pos.z gets further away (more negative)
    float depthFactor = clamp(1.0 + vDepthZ * uDepthDarken, 0.22, 1.05);

    // Dim and desaturate non-focused cards
    float dimAmount = 1.0 - uFocus;
    float luma = dot(litColor, vec3(0.299, 0.587, 0.114));
    vec3 desaturated = mix(litColor, vec3(luma), dimAmount * uDimDesaturate);
    float focusBrightness = mix(uDimBrightness, 1.08, uFocus);

    vec3 finalColor = desaturated * focusBrightness * depthFactor;
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export const dustVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec3 pos = position;
    pos.y += sin(uTime * 0.35 + position.x * 0.8) * 0.14;
    pos.x += cos(uTime * 0.25 + position.y * 0.7) * 0.1;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uPixelRatio * (10.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const dustFragmentShader = /* glsl */ `
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, dist);
    gl_FragColor = vec4(vec3(0.85), soft * vAlpha);
  }
`;
