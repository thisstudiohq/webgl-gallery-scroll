import { Mesh, Program, Texture, Vec2 } from "ogl";
import mediaVertexShader from "../shaders/media.vert.glsl";
import mediaFragmentShader from "../shaders/media.frag.glsl";

export class MediaTile {
  constructor({ gl, geometry, scene, item, index }) {
    this.gl = gl;
    this.item = item;
    this.index = index;
    this.baseY = 0;
    this.totalStripHeight = 1;

    const canMipmap = Boolean(gl.renderer.isWebgl2);
    this.texture = new Texture(gl, {
      generateMipmaps: canMipmap,
      minFilter: canMipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
      magFilter: gl.LINEAR,
      wrapS: gl.CLAMP_TO_EDGE,
      wrapT: gl.CLAMP_TO_EDGE,
    });

    this.program = new Program(gl, {
      vertex: mediaVertexShader,
      fragment: mediaFragmentShader,
      uniforms: {
        tMap: { value: this.texture },
        uImageSizes: { value: new Vec2(1, 1) },
        uPlaneSizes: { value: new Vec2(1, 1) },
        uStrength: { value: 0 },
      },
    });

    this.mesh = new Mesh(gl, { geometry, program: this.program });
    this.mesh.setParent(scene);
  }

  loadTexture() {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";

      image.onload = () => {
        this.texture.image = image;
        this.program.uniforms.uImageSizes.value.set(
          image.naturalWidth,
          image.naturalHeight
        );
        resolve(image);
      };

      image.onerror = () => {
        reject(new Error(`Failed to load gallery image: ${this.item.src}`));
      };

      image.src = this.item.src;
    });
  }

  updateLayout({ columnWorldWidth, tileWorldHeight, totalStripHeight }) {
    this.totalStripHeight = Math.max(totalStripHeight, 0.001);
    this.baseY = -this.index * tileWorldHeight;

    this.mesh.scale.set(columnWorldWidth, tileWorldHeight, 1);
    this.program.uniforms.uPlaneSizes.value.set(columnWorldWidth, tileWorldHeight);
  }

  update({ scrollWorldY, strength }) {
    const rawY = this.baseY + scrollWorldY;
    const halfStrip = this.totalStripHeight * 0.5;
    const wrappedY =
      ((((rawY + halfStrip) % this.totalStripHeight) + this.totalStripHeight) %
        this.totalStripHeight) -
      halfStrip;

    this.mesh.position.y = wrappedY;
    this.program.uniforms.uStrength.value = strength;
  }
}
