import gsap from "gsap";
import normalizeWheel from "normalize-wheel";
import { clamp } from "../utils/math.js";
import { SCROLL_CONFIG } from "./gallery-config.js";

export class ScrollController {
  constructor(element) {
    this.element = element;
    this.target = 0;
    this.current = 0;
    this.velocity = 0;
    this.strength = 0;
    this.isDragging = false;
    this.dragStartY = 0;
    this.dragStartTarget = 0;
    this.stepHeight = 1;
    this.stepTween = null;

    this.reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.prefersReducedMotion = this.reducedMotionQuery.matches;

    this.handleWheel = this.handleWheel.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleMotionPreference = this.handleMotionPreference.bind(this);

    this.bindEvents();
  }

  setStepHeight(tilePixelHeight) {
    this.stepHeight = Math.max(tilePixelHeight, 1);
  }

  bindEvents() {
    window.addEventListener("wheel", this.handleWheel, { passive: false });
    this.element.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
    window.addEventListener("keydown", this.handleKeyDown);
    this.reducedMotionQuery.addEventListener("change", this.handleMotionPreference);
  }

  handleMotionPreference(event) {
    this.prefersReducedMotion = event.matches;
  }

  killStepTween() {
    if (!this.stepTween) {
      return;
    }
    this.stepTween.kill();
    this.stepTween = null;
  }

  handleWheel(event) {
    event.preventDefault();
    this.killStepTween();
    const normalized = normalizeWheel(event);
    this.target += normalized.pixelY * SCROLL_CONFIG.wheelMultiplier;
  }

  handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }
    this.killStepTween();
    this.isDragging = true;
    this.dragStartY = event.clientY;
    this.dragStartTarget = this.target;
    this.element.classList.add("is-dragging");
  }

  handlePointerMove(event) {
    if (!this.isDragging) {
      return;
    }
    const deltaY = this.dragStartY - event.clientY;
    this.target = this.dragStartTarget + deltaY * SCROLL_CONFIG.dragMultiplier;
  }

  handlePointerUp() {
    if (!this.isDragging) {
      return;
    }
    this.isDragging = false;
    this.element.classList.remove("is-dragging");
  }

  handleKeyDown(event) {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "A" || activeTag === "BUTTON" || activeTag === "INPUT") {
      return;
    }

    const stepDirection = getKeyStepDirection(event.key, event.shiftKey);
    if (stepDirection === 0) {
      return;
    }

    event.preventDefault();
    this.stepBy(stepDirection);
  }

  stepBy(direction) {
    this.killStepTween();
    const distance = this.stepHeight * SCROLL_CONFIG.keyboardStepRatio * direction;
    const nextTarget = this.target + distance;

    if (this.prefersReducedMotion) {
      this.target = nextTarget;
      return;
    }

    this.stepTween = gsap.to(this, {
      target: nextTarget,
      duration: SCROLL_CONFIG.stepDurationSeconds,
      ease: "power3.out",
      onComplete: () => {
        this.stepTween = null;
      },
    });
  }

  update(deltaSeconds) {
    const clampedDt = clamp(0.001, 0.05, deltaSeconds);
    const frameScale = clampedDt * 60;
    const scrollAlpha = 1 - Math.pow(1 - SCROLL_CONFIG.ease, frameScale);
    const velocityAlpha = 1 - Math.pow(1 - SCROLL_CONFIG.velocityEase, frameScale);

    const previous = this.current;
    this.current += (this.target - this.current) * scrollAlpha;

    const pixelDelta = (this.current - previous) / Math.max(frameScale, 0.001);
    const rawVelocity = clamp(
      -SCROLL_CONFIG.maxVelocity,
      SCROLL_CONFIG.maxVelocity,
      pixelDelta * SCROLL_CONFIG.velocityScale
    );

    const motionFactor = this.prefersReducedMotion
      ? SCROLL_CONFIG.reducedMotionScale
      : 1;

    this.velocity += (rawVelocity * motionFactor - this.velocity) * velocityAlpha;
    this.strength += (Math.abs(rawVelocity) * motionFactor - this.strength) * velocityAlpha;

    return {
      position: this.current,
      velocity: this.velocity,
      strength: clamp(0, 1, this.strength),
    };
  }

  destroy() {
    this.killStepTween();
    window.removeEventListener("wheel", this.handleWheel);
    this.element.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    window.removeEventListener("keydown", this.handleKeyDown);
    this.reducedMotionQuery.removeEventListener("change", this.handleMotionPreference);
    this.element.classList.remove("is-dragging");
  }
}

function getKeyStepDirection(key, isShiftPressed) {
  if (key === "ArrowDown" || key === "PageDown") {
    return 1;
  }
  if (key === "ArrowUp" || key === "PageUp") {
    return -1;
  }
  if (key === " ") {
    return isShiftPressed ? -1 : 1;
  }
  return 0;
}
