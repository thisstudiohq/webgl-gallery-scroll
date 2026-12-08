import { Camera, Plane, Post, Renderer, Transform, Vec2, Vec3 } from "ogl";
import { SCENE_CONFIG } from "./gallery-config.js";
import { MediaTile } from "./media-tile.js";
import postVertexShader from "../shaders/post.vert.glsl";
import postFragmentShader from "../shaders/post.frag.glsl";

export class GalleryScene {
  constructor({ container, items, onActiveIndexChange }) {
    this.container = container;
    this.items = items;
    this.onActiveIndexChange = onActiveIndexChange;

    this.width = 1;
    this.height = 1;
    this.viewportWorldWidth = 1;
    this.viewportWorldHeight = 1;
    this.tileWorldHeight = 1;
    this.tilePixelHeight = 1;
    this.activeIndex = -1;
    this.elapsedTime = 0;

    this.initRenderer();
    this.initScene();
    this.initPostPass();
    this.initTiles();
    this.resize();
  }

  initRenderer() {
    const dpr = Math.min(window.devicePixelRatio || 1, SCENE_CONFIG.maxDpr);

    try {
      this.renderer = new Renderer({
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        dpr,
      });
    } catch {
      throw new Error("WebGL is unavailable in this browser context.");
    }

    if (!this.renderer.gl) {
      throw new Error("WebGL context could not be initialized.");
    }

    this.gl = this.renderer.gl;
    this.gl.clearColor(0, 0, 0, 0);
    this.container.replaceChildren(this.gl.canvas);
  }

  initScene() {
    this.camera = new Camera(this.gl, { fov: SCENE_CONFIG.cameraFov });
    this.camera.position.z = SCENE_CONFIG.cameraZ;
    this.scene = new Transform();
    this.planeGeometry = new Plane(this.gl, {
      widthSegments: SCENE_CONFIG.planeWidthSegments,
      heightSegments: SCENE_CONFIG.planeHeightSegments,
    });
  }

  initPostPass() {
    this.post = new Post(this.gl, { depth: false });
    this.postPass = this.post.addPass({
      vertex: postVertexShader,
      fragment: postFragmentShader,
      uniforms: {
        uResolution: { value: new Vec2(1, 1) },
        uVelocity: { value: 0 },
        uStrength: { value: 0 },
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uInkColor: { value: new Vec3(...SCENE_CONFIG.inkColor) },
        uPaperColor: { value: new Vec3(...SCENE_CONFIG.paperColor) },
      },
    });
  }

  initTiles() {
    this.tiles = this.items.map(
      (item, index) =>
        new MediaTile({
          gl: this.gl,
          geometry: this.planeGeometry,
          scene: this.scene,
          item,
          index,
        })
    );
  }

  async loadTextures() {
    await Promise.all(this.tiles.map((tile) => tile.loadTexture()));
  }

  get revealUniform() {
    return this.postPass.uniforms.uReveal;
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    this.width = Math.max(Math.round(rect.width), 1);
    this.height = Math.max(Math.round(rect.height), 1);

    const dpr = Math.min(window.devicePixelRatio || 1, SCENE_CONFIG.maxDpr);
    this.renderer.dpr = dpr;
    this.renderer.setSize(this.width, this.height);
    this.camera.perspective({ aspect: this.width / this.height });
    this.post.resize({ width: this.width * dpr, height: this.height * dpr });

    const fovRadians = (this.camera.fov * Math.PI) / 180;
    this.viewportWorldHeight = 2 * Math.tan(fovRadians * 0.5) * this.camera.position.z;
    this.viewportWorldWidth = this.viewportWorldHeight * (this.width / this.height);

    this.tileWorldHeight = this.viewportWorldWidth * SCENE_CONFIG.tileAspectRatio;
    this.tilePixelHeight = this.width * SCENE_CONFIG.tileAspectRatio;

    const totalStripHeight = this.tileWorldHeight * this.tiles.length;

    this.tiles.forEach((tile) => {
      tile.updateLayout({
        columnWorldWidth: this.viewportWorldWidth,
        tileWorldHeight: this.tileWorldHeight,
        totalStripHeight,
      });
    });

    this.postPass.uniforms.uResolution.value.set(this.width * dpr, this.height * dpr);
    return this.tilePixelHeight;
  }

  render({ position, velocity, strength }, deltaSeconds) {
    this.elapsedTime += deltaSeconds;
    const scrollWorldY = (position / this.height) * this.viewportWorldHeight;

    this.tiles.forEach((tile) => {
      tile.update({ scrollWorldY, strength });
    });

    this.postPass.uniforms.uVelocity.value = velocity;
    this.postPass.uniforms.uStrength.value = strength;
    this.postPass.uniforms.uTime.value = this.elapsedTime;

    this.post.render({ scene: this.scene, camera: this.camera });
    this.emitActiveIndex(scrollWorldY);
  }

  emitActiveIndex(scrollWorldY) {
    if (!this.onActiveIndexChange || this.tiles.length === 0) {
      return;
    }

    const total = this.tiles.length;
    const rawIndex = Math.round(scrollWorldY / Math.max(this.tileWorldHeight, 0.001));
    const wrappedIndex = ((rawIndex % total) + total) % total;

    if (wrappedIndex !== this.activeIndex) {
      this.activeIndex = wrappedIndex;
      this.onActiveIndexChange(wrappedIndex, total);
    }
  }

  destroy() {
    this.container.replaceChildren();
    const loseContext = this.gl.getExtension("WEBGL_lose_context");
    if (loseContext) {
      loseContext.loseContext();
    }
  }
}
