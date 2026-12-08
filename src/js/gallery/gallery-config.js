export const GALLERY_ITEMS = [
  { src: "/images/1.jpg", alt: "Editorial portrait with curved blue paper canopy" },
  { src: "/images/2.jpg", alt: "Close-up portrait with sculpted citrus peel earring" },
  { src: "/images/3.jpg", alt: "Portrait with cylindrical ceramic headpiece and crimson blouse" },
  { src: "/images/4.jpg", alt: "Floral editorial close-up with botanical earrings" },
  { src: "/images/5.jpg", alt: "Warm-toned editorial profile with woven heel and clay earring" },
  { src: "/images/6.jpg", alt: "Back portrait in ochre linen holding a yellow lemon" },
];

export const SCROLL_CONFIG = {
  wheelMultiplier: 0.48,
  dragMultiplier: 1.55,
  keyboardStepRatio: 1.0,
  ease: 0.085,
  velocityEase: 0.1,
  maxVelocity: 1.0,
  velocityScale: 0.032,
  reducedMotionScale: 0.18,
  stepDurationSeconds: 0.95,
};

export const SCENE_CONFIG = {
  cameraFov: 45,
  cameraZ: 5,
  maxDpr: 2,
  planeWidthSegments: 8,
  planeHeightSegments: 16,
  // Portrait aspect ratio (height / width) for stacked tiles in the vertical column
  tileAspectRatio: 1.32,
  inkColor: [0.075, 0.075, 0.075],
  paperColor: [0.845, 0.835, 0.812],
};
