// Screens on the ring itself: one along each side in place of the cloth, and a
// column on every post from the floor to the top. Both are hired or bought
// with the show's other equipment and carry the building's picture. A company
// that can't run to screens on its posts has printed covers the same shape.
import * as T from "../vendor/three/three.module.min.js";
import { floorLevel, post } from "./ring-plan.mjs";
import { skirt } from "./ringside-apron.mjs";

// Metres. The sides hang where the cloth would. A post stands at the corner of
// the ring, so its screen is one straight column round the outside of it. The
// turnbuckles leave it on the open side, towards the ring.
export const sideScreen = { width: 5.39, height: skirt.drop, deep: 0.03 };
export const postScreen = {
  radius: post.out,
  top: post.top + 0.04,
  floor: floorLevel + 0.03,
  wide: 0.26,
  back: -0.1,
  front: 0.13,
};

const housing = 0x0b0f17;
const { wide } = postScreen;

export function sideScreens(parent, display) {
  const group = new T.Group();
  group.name = "Electronic aprons";
  const { width, height, deep } = sideScreen;
  const shell = new T.MeshPhongMaterial({ color: housing, shininess: 24 });
  const face = display("apron", [width, height], 0.012);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const side = new T.Group();
    side.position.set(Math.sin(a) * skirt.offset, skirt.top - height / 2, Math.cos(a) * skirt.offset);
    side.rotation.y = a;
    const back = new T.Mesh(new T.BoxGeometry(width + 0.02, height + 0.02, deep), shell);
    back.position.z = -deep / 2;
    const screen = new T.Mesh(new T.PlaneGeometry(width, height), face);
    screen.position.z = 0.003;
    screen.name = "Electronic apron";
    side.add(back, screen);
    group.add(side);
  }
  parent.add(group);
  return group;
}

// The picture runs up a post, so each face is a strip of it on its end, taken
// from as far up as the face starts. Narrow faces show the middle of the strip.
function upright(width, from, to) {
  const { floor } = postScreen;
  const height = to - from;
  const geometry = new T.PlaneGeometry(width, height);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const across = ((uv.getX(i) - 0.5) * width) / wide,
      up = from - floor + uv.getY(i) * height;
    // One length of the picture is ten times as long as it is high.
    uv.setXY(i, up / (10 * wide), 0.5 - across);
  }
  return geometry;
}

export function postScreens(parent, display) {
  return casing(parent, display("post", [10 * wide, wide], 0.01), housing, "Electronic post");
}
// `print` is the cover's artwork, on its side with the foot at the left.
export function postCovers(parent, print, colour) {
  return casing(parent, new T.MeshPhongMaterial({ map: print, shininess: 14 }), colour, "Padded post");
}

function casing(parent, face, colour, name) {
  const { radius, top, floor, back, front } = postScreen;
  const shell = new T.MeshPhongMaterial({ color: colour, shininess: 24 });
  const height = top - floor,
    middle = (top + floor) / 2,
    deep = front - back;
  const posts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const post = new T.Group();
    post.name = name;
    post.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
    post.rotation.y = a;
    const box = (width, thick, x, z) => {
      const part = new T.Mesh(new T.BoxGeometry(width, height + 0.02, thick), shell);
      part.position.set(x, middle, z);
      post.add(part);
    };
    // Straight out from the corner, and along its two sides.
    const put = (width, x, z, turn) => {
      const screen = new T.Mesh(upright(width, floor, top), face);
      screen.position.set(x + Math.sin(turn) * 0.003, middle, z + Math.cos(turn) * 0.003);
      screen.rotation.y = turn;
      screen.name = name + (name.startsWith("E") ? " screen" : " cover");
      post.add(screen);
    };
    box(wide + 0.012, 0.03, 0, front - 0.015);
    put(wide, 0, front, 0);
    for (const d of [-1, 1]) {
      box(0.03, deep, d * (wide / 2 - 0.009), (front + back) / 2);
      put(deep - 0.012, d * (wide / 2 + 0.006), (front + back) / 2, (d * Math.PI) / 2);
    }
    parent.add(post);
    posts.push(post);
  }
  return posts;
}
