// A photo session before the match. Each wrestler is posed in front of the
// renderer that will show them, and comes away with four cut-out pictures in
// their own gear for the screens. Nothing is kept once the match is unloaded.
import * as T from "../vendor/three/three.module.min.js";
import { stance } from "./ringside-pose.mjs";

export const frame = { width: 448, height: 560 };
const v = (...n) => new T.Vector3(...n);

// Poses for the camera, in the same axes as every other pose. `turn` is how
// far the body is turned from the lens. `from`, `aim` and `span` say what the
// picture takes in: its middle height and how many metres it covers.
const set = (p, hands, elbows, curl) => {
  hands.forEach((at, i) => p.hands[i].set(...at));
  elbows.forEach((at, i) => p.elbows[i].set(...at));
  p.curl = curl;
  p.feet[0].set(0.19, -0.86, 0.02);
  p.feet[1].set(-0.19, -0.86, 0.02);
  p.twist = 0;
  p.spine = 0.02;
  return p;
};
export const poses = {
  // Hands on hips, square to the camera.
  hero: {
    turn: 0.16,
    middle: 1.26,
    span: 1.36,
    pose: (p) =>
      set(
        p,
        [
          [0.27, 0.1, 0.08],
          [-0.27, 0.1, 0.08],
        ],
        [
          [1, -0.2, -0.55],
          [-1, -0.2, -0.55],
        ],
        [0.45, 0.45],
      ),
  },
  // Both arms up and flexed.
  flex: {
    turn: -0.12,
    middle: 1.45,
    span: 1.62,
    pose: (p) => {
      set(
        p,
        [
          [0.44, 0.88, 0.1],
          [-0.44, 0.88, 0.1],
        ],
        [
          [1, 0.1, 0.1],
          [-1, 0.1, 0.1],
        ],
        [0.97, 0.97],
      );
      p.tension = [1, 1];
      p.exertion = 0.7;
      return p;
    },
  },
  // Head and shoulders, looking past the lens.
  close: {
    turn: 0.42,
    middle: 1.61,
    span: 0.66,
    pose: (p) => {
      set(
        p,
        [
          [0.3, -0.02, 0.05],
          [-0.3, -0.02, 0.05],
        ],
        [
          [0.6, -0.6, -0.6],
          [-0.6, -0.6, -0.6],
        ],
        [0.3, 0.3],
      );
      p.look = -0.24;
      return p;
    },
  },
  // Guard up, side on, ready to go.
  side: {
    turn: 0.86,
    middle: 1.2,
    span: 1.5,
    pose: (p) => {
      p.look = -0.3;
      return p;
    },
  },
};

// Photograph one wrestler. Returns a canvas for each pose.
export function photograph(renderer, actor) {
  const { width, height } = frame;
  const target = new T.WebGLRenderTarget(width, height, { samples: 4 });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(20, width / height, 0.1, 20);
  const pixels = new Uint8Array(width * height * 4);
  const before = {
    target: renderer.getRenderTarget(),
    colour: renderer.getClearColor(new T.Color()),
    alpha: renderer.getClearAlpha(),
    parent: actor.body.parent,
  };
  const out = {};
  try {
    scene.add(actor.body);
    actor.setDetail(true);
    actor.light(0, 0.35);
    actor.tint(null, 0);
    renderer.setClearColor(0x000000, 0);
    for (const [name, { turn, middle, span, pose }] of Object.entries(poses)) {
      actor.update(pose(stance()), 0, 0.6);
      actor.body.rotation.y = turn;
      actor.body.position.set(0, actor.body.position.y, 0);
      const scale = actor.body.scale.y;
      const far = (span * scale) / 2 / Math.tan((camera.fov * Math.PI) / 360);
      camera.position.set(0, middle * scale - 0.06 * far, far);
      camera.lookAt(0, middle * scale, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      out[name] = develop(pixels, width, height);
    }
  } finally {
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.colour, before.alpha);
    if (before.parent) before.parent.add(actor.body);
    else scene.remove(actor.body);
    target.dispose();
  }
  return out;
}

// The first row read back is the bottom of the picture. Smoothed edges come
// back already mixed with nothing, so bring their colour back to strength. An
// arm or a waist that leaves the frame fades out rather than ending in a line.
const fade = 34;
function develop(pixels, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  const image = c.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const inside = Math.min(1, x / fade, (width - 1 - x) / fade, (height - 1 - y) / fade);
      const from = ((height - 1 - y) * width + x) * 4,
        to = (y * width + x) * 4,
        alpha = pixels[from + 3];
      if (!alpha) continue;
      for (let k = 0; k < 3; k++) image.data[to + k] = Math.min(255, (pixels[from + k] * 255) / alpha);
      image.data[to + 3] = alpha * inside * inside * (3 - 2 * inside);
    }
  c.putImageData(image, 0, 0);
  return canvas;
}
