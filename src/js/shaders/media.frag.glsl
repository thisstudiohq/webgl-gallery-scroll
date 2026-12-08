precision highp float;

uniform sampler2D tMap;
uniform vec2 uImageSizes;
uniform vec2 uPlaneSizes;
uniform float uStrength;

varying vec2 vUv;

void main() {
  vec2 safeImage = max(uImageSizes, vec2(1.0));
  vec2 safePlane = max(uPlaneSizes, vec2(1.0));

  float planeAspect = safePlane.x / safePlane.y;
  float imageAspect = safeImage.x / safeImage.y;

  vec2 ratio = vec2(
    min(planeAspect / imageAspect, 1.0),
    min(imageAspect / planeAspect, 1.0)
  );

  vec2 coverUv = vec2(
    vUv.x * ratio.x + (1.0 - ratio.x) * 0.5,
    vUv.y * ratio.y + (1.0 - ratio.y) * 0.5
  );

  // Subtle inward optical zoom as scroll velocity builds
  float zoom = mix(1.0, 0.92, uStrength);
  vec2 centeredUv = (coverUv - 0.5) * zoom + 0.5;

  vec4 texel = texture2D(tMap, centeredUv);
  gl_FragColor = vec4(texel.rgb, 1.0);
}
