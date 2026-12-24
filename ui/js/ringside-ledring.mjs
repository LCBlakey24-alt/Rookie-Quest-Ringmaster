// Screens on the ring itself: one along each side in place of the cloth, and a
// column on every post from the floor to the top. Both are hired or bought
// with the show's other equipment and carry the building's picture. A company
// that can't run to screens on its posts has printed covers the same shape.
import * as T from "../vendor/three/three.module.min.js";
import { skirt } from "./ringside-apron.mjs";

// Metres. The sides hang where the cloth would. A post comes up through the
// corner of the canvas, so its screen is in two parts: a column just outside
// the post, clear of the turnbuckles, and a corner piece that carries the same
// picture on down over the edge of the ring to the floor.
export const sideScreen = { width: 5.39, height: skirt.drop, deep: 0.03 };
export const postScreen = {
  radius: 3.54,
  top: 1.54,
  deck: 0.012,
  floor: -0.99,
  wide: 0.26,
  back: -0.02,
  front: 0.13,
  // How far out from the middle of the ring the corner piece's two faces are.
  corner: 2.8,
  thick: 0.085,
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
  const { radius, top, deck, floor, back, front, corner, thick } = postScreen;
  const shell = new T.MeshPhongMaterial({ color: colour, shininess: 24 });
  const posts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const post = new T.Group();
    post.name = name;
    post.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
    post.rotation.y = a;
    // One flat screen on its housing, facing `turn` from straight out.
    const put = (width, from, to, deep, x, z, turn) => {
      const u = Math.sin(turn),
        v = Math.cos(turn),
        y = (from + to) / 2;
      const box = new T.Mesh(new T.BoxGeometry(width + 0.012, to - from + 0.02, deep), shell);
      box.position.set(x - (u * deep) / 2, y, z - (v * deep) / 2);
      box.rotation.y = turn;
      const screen = new T.Mesh(upright(width, from, to), face);
      screen.position.set(x + u * 0.003, y, z + v * 0.003);
      screen.rotation.y = turn;
      screen.name = name + (name.startsWith("E") ? " screen" : " cover");
      post.add(box, screen);
    };
    const deep = front - back;
    put(wide, deck, top, deep, 0, front, 0);
    for (const d of [-1, 1]) {
      put(deep - 0.012, deck, top, 0.02, d * (wide / 2 + 0.008), (front + back) / 2, (d * Math.PI) / 2);
      // Each lower face ends at the corner, square to its own side of the ring.
      const half = (wide / 2) * Math.SQRT1_2;
      put(wide, floor, deck, thick, d * half, corner * Math.SQRT2 - radius - half, (d * Math.PI) / 4);
    }
    parent.add(post);
    posts.push(post);
  }
  return posts;
}
