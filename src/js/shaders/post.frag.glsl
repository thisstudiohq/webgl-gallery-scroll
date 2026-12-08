precision highp float;

uniform sampler2D tMap;
uniform vec2 uResolution;
uniform float uVelocity;
uniform float uStrength;
uniform float uTime;
uniform float uReveal;
uniform vec3 uInkColor;
uniform vec3 uPaperColor;

varying vec2 vUv;

const float PI = 3.14159265359;

float sdRoundedBox(vec2 pos, vec2 halfExtents, float radius) {
  vec2 dist = abs(pos) - (halfExtents - vec2(radius));
  return length(max(dist, 0.0)) + min(max(dist.x, dist.y), 0.0) - radius;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float aspectRatio = uResolution.x / max(uResolution.y, 1.0);
  float aa = 1.5 / max(uResolution.y, 1.0);
  float strength = clamp(uStrength, 0.0, 1.0);
  float velocity = clamp(uVelocity, -1.0, 1.0);

  vec2 centered = vUv - 0.5;

  // Parabolic bow across X so outer capsule caps and internal image seams curve together
  float archProfile = cos(centered.x * PI) - 0.5;
  float bendY = archProfile * velocity * 0.075;

  // Pull the frame slightly inward while moving so the display typography breathes behind it
  float easeShape = smoothstep(0.02, 0.82, strength);
  float insetX = mix(-aa * 2.0, 0.032, easeShape);
  float insetY = mix(-aa * 2.0, 0.056, easeShape) + abs(velocity) * 0.022;

  vec2 shapeCoord = vec2(centered.x * aspectRatio, centered.y + bendY);
  vec2 halfExtents = vec2(
    max(0.5 * aspectRatio - insetX * aspectRatio, 0.02),
    max(0.5 - insetY, 0.02)
  );

  float maxRadius = min(halfExtents.x, halfExtents.y) * 0.94;
  float cornerRadius = maxRadius * smoothstep(0.03, 0.85, strength);

  float boxDist = sdRoundedBox(shapeCoord, halfExtents, cornerRadius);
  float shapeMask = 1.0 - smoothstep(-aa, aa, boxDist);

  // Subtle vertical entrance reveal curtain driven by GSAP
  float revealEdge = mix(-0.02, 1.02, smoothstep(0.0, 1.0, uReveal));
  float revealMask = 1.0 - smoothstep(revealEdge - 0.01, revealEdge + 0.01, 1.0 - vUv.y);
  float finalMask = shapeMask * revealMask;

  if (finalMask <= 0.001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Optical lens pinch + synchronized seam bend for texture sampling
  float radial = dot(centered, centered);
  vec2 warpedCentered = centered * (1.0 - strength * 0.055 + radial * strength * 0.14);
  vec2 sampleUv = clamp(
    vec2(warpedCentered.x + 0.5, warpedCentered.y + 0.5 + bendY * 1.15),
    vec2(0.001),
    vec2(0.999)
  );

  // Subtle vertical chromatic shift during transition before full ink lock-in
  float inkMix = smoothstep(0.14, 0.68, strength);
  float chromaShift = velocity * 0.0045 * (1.0 - inkMix * 0.85);
  float r = texture2D(tMap, clamp(sampleUv + vec2(0.0, chromaShift), 0.001, 0.999)).r;
  float g = texture2D(tMap, sampleUv).g;
  float b = texture2D(tMap, clamp(sampleUv - vec2(0.0, chromaShift), 0.001, 0.999)).b;
  vec3 sourceColor = vec3(r, g, b);

  float luma = dot(sourceColor, vec3(0.299, 0.587, 0.114));

  // Fine organic grain softens the threshold edge like screenprint ink
  float grain = (hash12(vUv * uResolution + fract(uTime * 0.37) * 100.0) - 0.5) * 0.055 * strength;

  float threshold = 0.45;
  float thresholdSoftness = mix(0.28, 0.016, smoothstep(0.16, 0.82, strength));
  float inkCut = smoothstep(
    threshold - thresholdSoftness,
    threshold + thresholdSoftness,
    luma + grain
  );
  vec3 duotoneColor = mix(uInkColor, uPaperColor, inkCut);

  // Progressive transition: full RGB -> muted contrast -> stark two-tone ink
  float desaturateAmount = smoothstep(0.02, 0.42, strength) * 0.85;
  vec3 tonalMid = mix(sourceColor, vec3(luma * 0.94), desaturateAmount);
  vec3 finalColor = mix(tonalMid, duotoneColor, inkMix);

  gl_FragColor = vec4(finalColor * finalMask, finalMask);
}
