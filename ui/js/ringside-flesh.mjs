// The skeleton the skin hangs on.
//
// Every move, hold and landing is worked out on the 47 joints of the rig, and a
// build is a stretch of the whole figure across the hips. Drawing the skin on
// those joints directly is what made bodies look wrong: the stretch thickens an
// arm that hangs and lengthens one held out to the side, the shoulders sit too
// far apart, the forearm is longer than the upper arm, nothing joins the arm to
// the collarbone, and a limb that turns or folds is wrung thin at one joint.
//
// So the skin gets joints of its own, worked out from the rig's pose each time.
// Wrists, ankles, chest and hips are exactly where the rig has them. In between,
// each limb keeps its own length and thickness whichever way it points, and
// sixteen more joints share out what one joint cannot do alone: collarbones and
// shoulder blades that travel with the arm, halfway joints in the elbows, knees
// and hips, and joints that take only part of a limb's turn.
//
// Nothing here is read back by a hold, a contact or the match.

import { Matrix4, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { jointCount } from "./ringside-hands.mjs";

const extra = ["collar", "blade", "armRoot", "elbow", "foreTwist", "hip", "thighRoot", "knee"];
export const drawnCount = jointCount + 2 * extra.length;
const helper = Object.fromEntries(extra.map((name, k) => [name, jointCount + 2 * k]));
// Which joint of the rig a drawn one belongs to, for whoever sorts skin by limb.
const owner = [2, 2, 5, 5, 6, 0, 8, 8];
export const rigJoint = (j) => {
  if (j < jointCount) return j;
  const of = owner[(j - jointCount) >> 1];
  return of > 4 && (j - jointCount) % 2 ? of + 6 : of;
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const v = (x, y, z) => new Vector3(x, y, z);

// Lengths from shoulder to elbow and elbow to wrist, in metres, and how far each
// shoulder joint comes in from the rig's. On the rig they are 45 cm apart on an
// athletic man and 42 on a woman. Measured people have 40 and 36 between them,
// and an upper arm a little longer than the forearm. Between them the two bones
// come to the rig's own reach, so a straight arm still ends at the hand. The
// hips come in as well: the rig's are 26 cm apart, and people's 18 to 20.
const frames = {
  male: { upper: 0.313, fore: 0.289, hip: 0.018, inset: { Lean: 0.013, Athletic: 0.019, Heavy: 0.03 } },
  female: { upper: 0.297, fore: 0.263, hip: 0.024, inset: { Lean: 0.02, Athletic: 0.028, Heavy: 0.038 } },
};

// Where the joints of the drawn body are at rest, in the packed body's own
// coordinates. `scale` is the figure's stretch.
export function restJoints(pivots, female, build, scale) {
  const at = pivots.map((p) => (p.isVector3 ? p.clone() : v(...p)));
  const { upper, fore, hip, inset } = frames[female ? "female" : "male"];
  at[8].x -= hip;
  at[14].x += hip;
  for (const [j, side] of [
    [5, 1],
    [11, -1],
  ]) {
    const [shoulder, elbow, wrist] = [at[j].clone(), at[j + 1].clone(), at[j + 2].clone()];
    at[j].x -= side * (inset[build] ?? inset.Athletic);
    at[j + 1] = at[j]
      .clone()
      .multiply(scale)
      .addScaledVector(elbow.clone().sub(shoulder).normalize(), upper)
      .divide(scale);
    at[j + 2] = at[j + 1]
      .clone()
      .multiply(scale)
      .addScaledVector(wrist.clone().sub(elbow).normalize(), fore)
      .divide(scale);
    const moved = at[j + 2].clone().sub(wrist);
    const first = side > 0 ? 17 : 32;
    for (let k = first; k < first + 15; k++) at[k].add(moved);
  }
  return at;
}

// Three rows for each joint, so that all of them fit where a weak graphics card
// has room for 64 whole matrices and little else.
export const fleshUniforms = `
uniform vec4 bones[${3 * drawnCount}];
mat4 jointed(vec4 j,vec4 w){
  ivec4 at=3*ivec4(j);
  mat3x4 rows=mat3x4(0.);
  for(int r=0;r<3;r++)
    rows[r]=bones[at.x+r]*w.x+bones[at.y+r]*w.y+bones[at.z+r]*w.z+bones[at.w+r]*w.w;
  return transpose(mat4(rows[0],rows[1],rows[2],vec4(0.,0.,0.,1.)));
}
mat4 jointed(float j){return jointed(vec4(j),vec4(1.,0.,0.,0.));}
// Turn a normal with a surface that is stretched as well as turned.
vec3 faced(mat4 whole,vec3 v){
  vec3 a=whole[0].xyz,b=whole[1].xyz,c=whole[2].xyz;
  return cross(b,c)*v.x+cross(c,a)*v.y+cross(a,b)*v.z;
}`;

// A turn with x along the first direction and y as near as can be to the second.
const basis = new Matrix4();
function frame(along, across, out = new Quaternion()) {
  const y = across.clone().addScaledVector(along, -across.dot(along)).normalize();
  return out.setFromRotationMatrix(basis.makeBasis(along, y, along.clone().cross(y)));
}
function angleAbout(q, axis) {
  const angle = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
  return angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle;
}

// How the shoulder travels with the arm, in degrees about the inner end of the
// collarbone. An arm that rises lifts it, slowly at first, and one that reaches
// forwards or across brings it round the ribs.
const collar = { raise: 21, forward: 8, across: 8, x: 0.026, y: -0.012 };
// The blade takes a third of the arm's swing and the arm's own joint the rest. It
// hardly moves until the arm is well away from the side.
const share = { blade: 0.36, hip: 0.5, turn: 0.35, fore: 0.55 };
const radians = Math.PI / 180;

export function flesh(pivots, joints, scale) {
  const matrices = Array.from({ length: drawnCount }, () => new Matrix4());
  const rows = new Float32Array(12 * drawnCount);
  const S = scale.clone(),
    inverse = v(1 / S.x, 1 / S.y, 1 / S.z);
  const spread = new Matrix4().makeScale(S.x, S.y, S.z),
    gather = new Matrix4().makeScale(inverse.x, inverse.y, inverse.z);
  // The normal of a plane, once the plane has been stretched.
  const plane = (n) => n.multiply(inverse).normalize();
  const wide = joints.map((p) => p.clone().multiply(S));

  const limbs = [0, 1].flatMap((i) =>
    [false, true].map((leg) => {
      const j = (leg ? 8 : 5) + 6 * i,
        d = i ? -1 : 1;
      const axis = pivots[j + 2].clone().sub(pivots[j]).normalize();
      const front = leg ? v(0, 0, 1) : pivots[j + 1].clone().sub(pivots[j]);
      const hinge = front.addScaledVector(axis, -front.dot(axis)).cross(axis).normalize();
      const upper = wide[j + 1].clone().sub(wide[j]),
        lower = wide[j + 2].clone().sub(wide[j + 1]);
      const lengths = [upper.length(), lower.length()];
      upper.normalize();
      lower.normalize();
      const across = plane(hinge.clone());
      const middle = leg ? v(0.1 * d, -0.8, 0.6) : v(0.5 * d, -0.5, 0.7);
      return {
        i,
        j,
        d,
        leg,
        hinge,
        lengths,
        upper,
        lower,
        rigUpper: pivots[j + 1].clone().sub(pivots[j]).normalize(),
        restUpper: frame(upper, across).invert(),
        restLower: frame(lower, across).invert(),
        middle: middle.normalize(),
        toMiddle: new Quaternion().setFromUnitVectors(upper, middle),
      };
    }),
  );
  // From a hand as the figure draws it at rest to the rig's own, where the
  // fingers bend, and back again. It is as wide as it is deep on any figure.
  const palm = [7, 13].map((j) => {
    const size = [S.y / S.x, 1, S.y / S.z];
    const [from, to] = [pivots[j], joints[j]];
    const m = new Matrix4().makeScale(...size);
    return m.setPosition(to.x - size[0] * from.x, to.y - from.y, to.z - size[2] * from.z);
  });
  const narrow = palm.map((m) => m.clone().invert()),
    back = new Matrix4();
  const joint = Object.fromEntries(Object.entries(helper).map(([name, k]) => [name, (i) => matrices[k + i]]));
  const [move, turn, pull, shift] = [new Matrix4(), new Matrix4(), new Matrix4(), v(0, 0, 0)];
  // Rest to pose for a bone at `to`, turned by q and drawn out by `long` along
  // its own rest direction. The turn is made on the stretched figure, so it does
  // not change the shape of what turns.
  function place(out, from, to, q, along, long = 1) {
    pull.identity();
    if (along && long !== 1) {
      const e = pull.elements,
        a = [along.x, along.y, along.z];
      for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) e[4 * c + r] += (long - 1) * a[r] * a[c];
    }
    turn.makeRotationFromQuaternion(q).multiply(pull);
    shift.copy(from).applyMatrix4(turn).negate().add(to);
    turn.setPosition(shift);
    out.copy(gather).multiply(turn).multiply(spread);
  }
  // Turn about a rest point inside something that is already posed.
  function within(out, parent, about, q) {
    move.makeRotationFromQuaternion(q);
    shift.copy(about).applyQuaternion(q).negate().add(about);
    move.setPosition(shift);
    out.copy(parent).multiply(gather).multiply(move).multiply(spread);
  }
  const turned = (m) => new Quaternion().setFromRotationMatrix(m);
  const posed = (m, p) => p.clone().applyMatrix4(m);
  // The same turn of a limb with less of the twist about its own length, seen
  // from whatever it hangs on. Past half a turn there is no telling which way it
  // went round, so there it is left as it is.
  const swing = new Quaternion();
  function untwisted(limb, relative) {
    const to = limb.upper.clone().applyQuaternion(relative);
    swing.setFromUnitVectors(limb.middle, to).multiply(limb.toMiddle);
    const t = angleAbout(swing.clone().invert().multiply(relative), limb.upper);
    const less = (1 - share.turn) * t * (1 - smooth(Math.abs(t), 1.9, 3));
    return relative.clone().multiply(new Quaternion().setFromAxisAngle(limb.upper, -less));
  }

  function update(rig) {
    for (let j = 0; j < jointCount; j++) matrices[j].copy(rig[j]);
    // A head and a neck are as wide turned to the side as facing forwards.
    const [neck, skull] = [posed(rig[3], pivots[3]).multiply(S), posed(rig[4], pivots[4]).multiply(S)];
    place(matrices[4], wide[4], skull, turned(rig[4]));
    const [up, was] = [skull.clone().sub(neck), wide[4].clone().sub(wide[3])];
    const [tall, high] = [up.length(), was.length()];
    const ear = (q) => plane(v(1, 0, 0).applyQuaternion(q));
    const nape = turned(rig[3]);
    const q = frame(up.normalize(), ear(nape)).multiply(frame(was.normalize(), v(1, 0, 0)).invert());
    place(matrices[3], wide[3], neck, q, was, tall / high);

    const chest = turned(rig[2]),
      pelvis = turned(rig[0]);
    for (const limb of limbs) {
      const { i, j, d, leg, upper, lower, lengths } = limb;
      const bone = turned(rig[j]);
      const [start, bend, end] = [0, 1, 2].map((k) => posed(rig[j + Math.min(k, 1)], pivots[j + k]));
      if (leg) start.copy(joints[j]).applyMatrix4(rig[0]);
      const base = leg ? pelvis : chest;
      let root = base,
        carried = share.hip;
      if (!leg) {
        // Where the arm points, seen from the chest, with x away from the body.
        const reach = limb.rigUpper.clone().applyQuaternion(bone).applyQuaternion(chest.clone().invert());
        carried = share.blade * (0.35 + 0.65 * smooth(reach.y, -0.95, -0.2));
        const raise = collar.raise * smooth(reach.y, -0.8, 1);
        const round = collar.forward * reach.z + collar.across * smooth(-d * reach.x, -0.25, 0.75);
        const lift = new Quaternion()
          .setFromAxisAngle(v(0, 1, 0), -d * round * radians)
          .multiply(new Quaternion().setFromAxisAngle(v(0, 0, 1), d * raise * radians));
        const inner = v(d * collar.x, joints[j].y + collar.y, joints[j].z + 0.02).multiply(S);
        within(joint.collar(i), rig[2], inner, lift);
        start.copy(joints[j]).applyMatrix4(joint.collar(i));
        root = chest.clone().multiply(lift);
      }
      for (const p of [start, bend, end]) p.multiply(S);
      // The plane the limb bends in, and how far it is bent.
      const across = plane(limb.hinge.clone().applyQuaternion(bone));
      let grown = [1, 1];
      if (!leg) {
        const rigStart = posed(rig[j], pivots[j]).multiply(S);
        const flex = bend.clone().sub(rigStart).angleTo(end.clone().sub(bend));
        const line = end.clone().sub(start),
          far = line.length();
        line.divideScalar(far);
        const [a, b] = lengths;
        // A nearly straight arm is straight on the skin too, and the last few
        // centimetres are made up along both bones. A bent one keeps its length
        // and bends as much as that takes.
        const even = far / Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(flex));
        const long = Math.max(1 + (even - 1) * (1 - smooth(flex, 0.6, 1.7)), (far / (a + b)) * 1.0005);
        grown = [long, long];
        const along = ((a * a - b * b) * long * long + far * far) / (2 * far);
        const out = Math.sqrt(Math.max(0, (a * long) ** 2 - along * along));
        const pole = line.clone().cross(across).normalize();
        bend.copy(start).addScaledVector(line, along).addScaledVector(pole, out);
        across.copy(pole).cross(line).normalize();
      } else {
        grown = [bend.distanceTo(start) / lengths[0], end.distanceTo(bend) / lengths[1]];
      }
      const first = frame(bend.clone().sub(start).normalize(), across).multiply(limb.restUpper),
        second = frame(end.clone().sub(bend).normalize(), across).multiply(limb.restLower);
      place(matrices[j], wide[j], start, first, upper, grown[0]);
      place(matrices[j + 1], wide[j + 1], bend, second, lower, grown[1]);
      // Half the bend, for the skin that goes round the elbow or the knee.
      const half = first.clone().slerp(second, 0.5);
      place(leg ? joint.knee(i) : joint.elbow(i), wide[j + 1], bend, half);

      const relative = root.clone().invert().multiply(first);
      const loose = untwisted(limb, relative);
      place(
        leg ? joint.thighRoot(i) : joint.armRoot(i),
        wide[j],
        start,
        root.clone().multiply(loose),
        upper,
        grown[0],
      );
      const partly = new Quaternion().slerp(loose, carried);
      if (leg) {
        within(joint.hip(i), rig[0], wide[j], partly);
        place(matrices[j + 2], wide[j + 2], end, turned(rig[j + 2]));
        continue;
      }
      within(joint.blade(i), joint.collar(i), wide[j], partly);
      // The hand turns with the forearm behind it, not at the wrist alone.
      const wrist = turned(rig[j + 1])
        .invert()
        .multiply(turned(rig[j + 2]));
      const roll = angleAbout(
        wrist,
        pivots[j + 2]
          .clone()
          .sub(pivots[j + 1])
          .normalize(),
      );
      const partWay = new Quaternion().setFromAxisAngle(lower, share.fore * roll);
      place(joint.foreTwist(i), wide[j + 1], bend, second.clone().multiply(partWay), lower, grown[1]);
      // A hand turns whole, and the fingers bend inside it.
      place(matrices[j + 2], wide[j + 2], end, turned(rig[j + 2]));
      back.copy(rig[j + 2]).invert();
      const fingers = 17 + 15 * i;
      for (let k = fingers; k < fingers + 15; k++)
        matrices[k]
          .multiplyMatrices(back, rig[k])
          .multiply(narrow[i])
          .premultiply(palm[i])
          .premultiply(matrices[j + 2]);
    }
    pack();
  }
  function pack() {
    for (let j = 0; j < drawnCount; j++) {
      const e = matrices[j].elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) rows[12 * j + 4 * r + c] = e[4 * c + r];
    }
  }
  return { matrices, rows, joints, update };
}
