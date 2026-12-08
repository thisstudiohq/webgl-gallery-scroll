import gsap from "gsap";
import imagesLoaded from "imagesloaded";
import { GALLERY_ITEMS } from "./gallery/gallery-config.js";
import { GalleryScene } from "./gallery/gallery-scene.js";
import { ScrollController } from "./gallery/scroll-controller.js";

function formatCounter(index, total) {
  const current = String(index + 1).padStart(2, "0");
  const count = String(total).padStart(2, "0");
  return `${current} / ${count}`;
}

function showStatusMessage(statusElement, message) {
  if (!statusElement) {
    return;
  }
  statusElement.textContent = message;
  statusElement.hidden = false;
}

function playIntroAnimation(revealUniform) {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (prefersReducedMotion) {
    revealUniform.value = 1;
    return;
  }

  const displayWords = document.querySelectorAll('[data-anim="display"]');
  const copyBlocks = document.querySelectorAll('[data-anim="copy"], [nav-anim]');

  const timeline = gsap.timeline({ defaults: { ease: "expo.out" } });

  timeline
    .fromTo(
      displayWords,
      { yPercent: 14, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 1.05, stagger: 0.1 },
      0
    )
    .to(
      revealUniform,
      { value: 1, duration: 1.15, ease: "expo.out" },
      0.08
    )
    .fromTo(
      copyBlocks,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.85, stagger: 0.08, ease: "power3.out" },
      0.24
    );
}

async function init() {
  const galleryElement = document.querySelector("[data-gallery]");
  const canvasWrap = document.querySelector("[data-gallery-canvas]");
  const statusElement = document.querySelector("[data-gallery-status]");
  const counterElement = document.querySelector("[data-gallery-counter]");

  if (!galleryElement || !canvasWrap) {
    document.body.classList.remove("loading");
    return;
  }

  if (GALLERY_ITEMS.length === 0) {
    showStatusMessage(statusElement, "No gallery images are configured.");
    document.body.classList.remove("loading");
    return;
  }

  let galleryScene = null;
  let scrollController = null;

  try {
    galleryScene = new GalleryScene({
      container: canvasWrap,
      items: GALLERY_ITEMS,
      onActiveIndexChange(index, total) {
        if (counterElement) {
          counterElement.textContent = formatCounter(index, total);
        }
      },
    });

    scrollController = new ScrollController(galleryElement);
    scrollController.setStepHeight(galleryScene.tilePixelHeight);

    await Promise.all([
      galleryScene.loadTextures(),
      document.fonts ? document.fonts.ready : Promise.resolve(),
    ]);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to initialize the WebGL gallery.";
    showStatusMessage(statusElement, message);
    scrollController?.destroy();
    galleryScene?.destroy();
    document.body.classList.remove("loading");
    return;
  }

  const handleResize = () => {
    const tilePixelHeight = galleryScene.resize();
    scrollController.setStepHeight(tilePixelHeight);
  };

  const handleTick = (_time, deltaMs) => {
    const deltaSeconds = deltaMs * 0.001;
    const scrollState = scrollController.update(deltaSeconds);
    galleryScene.render(scrollState, deltaSeconds);
  };

  window.addEventListener("resize", handleResize);
  gsap.ticker.add(handleTick);

  // Render an initial frame before revealing to avoid any blank flash
  galleryScene.render({ position: 0, velocity: 0, strength: 0 }, 0);
  document.body.classList.remove("loading");
  playIntroAnimation(galleryScene.revealUniform);

  window.addEventListener("pagehide", () => {
    gsap.ticker.remove(handleTick);
    window.removeEventListener("resize", handleResize);
    scrollController.destroy();
    galleryScene.destroy();
  });
}

imagesLoaded(document.body, () => {
  init();
});
