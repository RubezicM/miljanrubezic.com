import * as THREE from "three";

/**
 * A thumbs up for the right arm, written as directions instead of keyframes:
 * each bone is pointed somewhere in the rig's space, then blended over the idle animation.
 */
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
const UPPER = v(-0.62, -0.42, 0.62);
const FORE = v(0.3, 0.5, 0.72);
const HAND = v(0.55, 0.12, 0.8);
const THUMB = v(-0.04, 1, -0.02);
const UP = v(0, 1, 0);
const Y = v(0, 1, 0);
const CURL = [78, 100, 62].map((d) => (d * Math.PI) / 180);

type Joint = { bone: THREE.Object3D; base: THREE.Quaternion; applied: THREE.Quaternion; pose: (parent: THREE.Quaternion) => THREE.Quaternion };

const basis = (dir: THREE.Vector3, side: THREE.Vector3) => {
  const s = side.clone().addScaledVector(dir, -side.dot(dir)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(s, dir, new THREE.Vector3().crossVectors(s, dir)));
};

export class ThumbsUp {
  private joints: Joint[] = [];
  private rootQ = new THREE.Quaternion();
  private parentQ = new THREE.Quaternion();

  /** Call while the model is still in its rest pose. */
  constructor(model: THREE.Object3D) {
    const get = (n: string) => model.getObjectByName(`Right${n}`)!;
    const [arm, fore, hand, thumb] = [get("Arm"), get("ForeArm"), get("Hand"), get("HandThumb1")];
    const add = (bone: THREE.Object3D, pose: Joint["pose"]) =>
      this.joints.push({ bone, pose, base: bone.quaternion.clone(), applied: new THREE.Quaternion(0, 0, 0, 0) });
    /** points the bone along `dir`, with its own `side` axis turned toward `toward` */
    const aim = (bone: THREE.Object3D, side: THREE.Vector3, dir: THREE.Vector3, toward: THREE.Vector3) => {
      const q = basis(dir, toward).multiply(basis(Y, side).invert());
      add(bone, (parent) => parent.clone().invert().multiply(q));
    };
    const thumbSide = thumb.position.clone();
    aim(arm, Y.clone().applyQuaternion(fore.quaternion), UPPER, FORE); // the side the elbow bends to
    aim(fore, thumbSide.clone().applyQuaternion(hand.quaternion), FORE, UP);
    aim(hand, thumbSide, HAND, UP);
    const rest = thumb.quaternion.clone();
    add(thumb, (parent) => {
      const now = parent.clone().multiply(rest);
      const turn = new THREE.Quaternion().setFromUnitVectors(Y.clone().applyQuaternion(now), THUMB);
      return parent.clone().invert().multiply(turn.multiply(now));
    });
    for (const n of [2, 3]) add(get(`HandThumb${n}`), () => new THREE.Quaternion());
    for (const finger of ["Index", "Middle", "Ring", "Pinky"]) {
      CURL.forEach((angle, i) => {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
        add(get(`Hand${finger}${i + 1}`), () => q);
      });
    }
  }

  /** Runs after the mixer. `amount` may overshoot 1 a little; that's the bounce. */
  apply(rig: THREE.Object3D, amount: number) {
    rig.getWorldQuaternion(this.rootQ).invert();
    for (const j of this.joints) {
      // the mixer skips bones whose value didn't change, so undo last frame's pose ourselves
      if (j.bone.quaternion.equals(j.applied)) j.bone.quaternion.copy(j.base);
      else j.base.copy(j.bone.quaternion);
      if (amount > 0.001) {
        j.bone.parent!.getWorldQuaternion(this.parentQ).premultiply(this.rootQ);
        j.bone.quaternion.slerp(j.pose(this.parentQ), amount);
      }
      j.applied.copy(j.bone.quaternion);
      j.bone.updateMatrixWorld(true);
    }
  }
}
