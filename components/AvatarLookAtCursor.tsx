"use client";
import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  Euler,
  MathUtils,
  Object3D,
  Plane,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
} from "three";

/**
 * Makes the Ready Player Me avatar follow the mouse cursor anywhere on the page:
 * the head, neck and upper chest turn towards it with a lag, the eyes cover the rest.
 *
 * Render it as a child of visage's <Avatar>. The rotations are applied in scene.onBeforeRender,
 * i.e. after every useFrame callback (including visage's animation mixer, which overwrites the
 * bones each frame) and before skinning, and they are added on top of the animated pose,
 * so the FBX animation keeps playing underneath.
 */

const DEG = Math.PI / 180;

// total head turn range, split across the chain (shares add up to 1)
const MAX_YAW = 45 * DEG;
const MAX_PITCH = 20 * DEG;
const CHAIN = [
  { bone: "Spine2", share: 0.15, lambda: 2.5 },
  { bone: "Neck", share: 0.35, lambda: 4 },
  { bone: "Head", share: 0.5, lambda: 4 },
] as const;

// the eyes only make up what the (lagging, clamped) head doesn't cover; kept small so it never looks like side-eye
const EYE_MAX_YAW = 14 * DEG;
const EYE_MAX_PITCH = 9 * DEG;
const EYE_LAMBDA = 10;
const SACCADE_AMPLITUDE = 0.4 * DEG;

const IDLE_AFTER_MS = 4000; // no pointer activity → look back at the viewer
const WEIGHT_LAMBDA = 2;
// the cursor is projected onto a plane this far from the face towards the camera (0 = face, 1 = camera)
const CURSOR_PLANE_DEPTH = 0.5;

// soft clamp: linear near zero, eases into ±max instead of hitting a hard stop
const softClamp = (v: number, max: number) => max * Math.tanh(v / max);

type LookState = { yaw: number; pitch: number };

// `base` is the bone's pose before our offset, `applied` the pose we left it in last frame.
// If the animation clip has no track for a bone (e.g. the eyes), the mixer never resets it,
// so we restore `base` ourselves instead of stacking offsets frame after frame.
type TrackedBone = { bone: Object3D; base: Quaternion; applied: Quaternion };
type Bones = {
  root: Object3D;
  head: Object3D;
  chain: TrackedBone[];
  eyes: TrackedBone[];
};

const beginBone = (b: TrackedBone) => {
  if (b.bone.quaternion.equals(b.applied)) b.bone.quaternion.copy(b.base);
  else b.base.copy(b.bone.quaternion);
};
const endBone = (b: TrackedBone) => {
  b.applied.copy(b.bone.quaternion);
};

const findBones = (scene: Object3D): Bones | null => {
  const root = scene.getObjectByName("Armature");
  const chain = CHAIN.map((c) => scene.getObjectByName(c.bone));
  const head = scene.getObjectByName("Head");
  const eyes = [
    scene.getObjectByName("LeftEye"),
    scene.getObjectByName("RightEye"),
  ];
  if (!root || !head || chain.some((b) => !b) || eyes.some((b) => !b))
    return null;
  const track = (bone: Object3D): TrackedBone => ({
    bone,
    base: bone.quaternion.clone(),
    applied: bone.quaternion.clone(),
  });
  return {
    root,
    head,
    chain: (chain as Object3D[]).map(track),
    eyes: (eyes as Object3D[]).map(track),
  };
};

const AvatarLookAtCursor = () => {
  const { scene, camera, gl } = useThree();

  const pointer = useRef({ x: 0, y: 0, seen: false, lastMove: 0, left: false });
  const reducedMotion = useRef(false);

  // window-wide pointer tracking: the avatar canvas itself has pointer-events: none
  useEffect(() => {
    const p = pointer.current;
    const onMove = (e: PointerEvent) => {
      p.x = e.clientX;
      p.y = e.clientY;
      p.seen = true;
      p.left = false;
      p.lastMove = performance.now();
    };
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) p.left = true;
    };
    const onBlur = () => {
      p.left = true;
    };
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => {
      reducedMotion.current = mq.matches;
    };
    onMq();

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", onBlur);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", onBlur);
      mq.removeEventListener("change", onMq);
    };
  }, []);

  // scratch objects, reused every frame to avoid allocations
  const tmp = useMemo(
    () => ({
      raycaster: new Raycaster(),
      ndc: new Vector2(),
      plane: new Plane(),
      camDir: new Vector3(),
      camPos: new Vector3(),
      headPos: new Vector3(),
      eyeMid: new Vector3(),
      eyePos: new Vector3(),
      planePoint: new Vector3(),
      cursorTarget: new Vector3(),
      target: new Vector3(),
      dir: new Vector3(),
      rootQ: new Quaternion(),
      headQInv: new Quaternion(),
      parentQ: new Quaternion(),
      change: new Quaternion(),
      offset: new Quaternion(),
      euler: new Euler(0, 0, 0, "YXZ"),
    }),
    [],
  );

  useEffect(() => {
    const t = tmp;
    let bones: Bones | null = null;
    let lastTime = performance.now();
    const s = {
      weight: 1,
      chain: CHAIN.map((): LookState => ({ yaw: 0, pitch: 0 })),
      eyes: { yaw: 0, pitch: 0 } as LookState,
      saccade: { yaw: 0, pitch: 0, next: 0 },
    };

    // rotate `bone` by (yaw, pitch) given in root (character) space, on top of its current local rotation
    const rotateInRootSpace = (bone: Object3D, yaw: number, pitch: number) => {
      t.euler.set(pitch, yaw, 0, "YXZ");
      t.offset.setFromEuler(t.euler);
      // change = parentWorld⁻¹ · rootWorld maps root-space rotations into the bone's parent space
      bone.parent!.getWorldQuaternion(t.parentQ);
      t.change.copy(t.parentQ).invert().multiply(t.rootQ);
      t.offset.premultiply(t.change).multiply(t.change.invert());
      bone.quaternion.premultiply(t.offset);
    };

    const apply = () => {
      if (!bones) bones = findBones(scene);
      if (!bones) return; // model not loaded yet, or not a standard RPM rig
      const now = performance.now();
      // clamp: avoid jumps after the tab was in the background; ~0 when rendered twice in a frame
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const p = pointer.current;

      bones.chain.forEach(beginBone);
      bones.eyes.forEach(beginBone);
      bones.root.updateMatrixWorld(true);
      bones.root.getWorldQuaternion(t.rootQ);
      bones.head.getWorldPosition(t.headPos);
      camera.getWorldPosition(t.camPos);

      s.weight = MathUtils.damp(
        s.weight,
        reducedMotion.current ? 0 : 1,
        WEIGHT_LAMBDA,
        dt,
      );

      // --- where to look: the cursor projected in front of the face, or the viewer when idle
      const active = p.seen && !p.left && now - p.lastMove < IDLE_AFTER_MS;
      t.target.copy(t.camPos);
      if (active) {
        const rect = gl.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          // may fall far outside ±1 when the cursor is away from the avatar, which is intended
          t.ndc.set(
            ((p.x - rect.left) / rect.width) * 2 - 1,
            -((p.y - rect.top) / rect.height) * 2 + 1,
          );
          t.raycaster.setFromCamera(t.ndc, camera);
          camera.getWorldDirection(t.camDir);
          t.planePoint.lerpVectors(t.headPos, t.camPos, CURSOR_PLANE_DEPTH);
          t.plane.setFromNormalAndCoplanarPoint(t.camDir, t.planePoint);
          if (t.raycaster.ray.intersectPlane(t.plane, t.cursorTarget))
            t.target.copy(t.cursorTarget);
        }
      }

      // --- head chain: yaw/pitch from the head to the target in character space
      t.dir
        .subVectors(t.target, t.headPos)
        .applyQuaternion(t.parentQ.copy(t.rootQ).invert());
      const yaw = softClamp(Math.atan2(t.dir.x, t.dir.z), MAX_YAW);
      const pitch = softClamp(
        -Math.atan2(t.dir.y, Math.hypot(t.dir.x, t.dir.z)),
        MAX_PITCH,
      );
      CHAIN.forEach((c, i) => {
        const st = s.chain[i];
        st.yaw = MathUtils.damp(st.yaw, yaw * c.share, c.lambda, dt);
        st.pitch = MathUtils.damp(st.pitch, pitch * c.share, c.lambda, dt);
        rotateInRootSpace(
          bones!.chain[i].bone,
          st.yaw * s.weight,
          st.pitch * s.weight,
        );
        endBone(bones!.chain[i]);
      });

      // --- eyes: one shared gaze direction (no cross-eye), measured from the head's current pose
      if (active && now > s.saccade.next) {
        s.saccade.yaw = (Math.random() * 2 - 1) * SACCADE_AMPLITUDE;
        s.saccade.pitch = (Math.random() * 2 - 1) * SACCADE_AMPLITUDE * 0.6;
        s.saccade.next = now + 1500 + Math.random() * 2500;
      }
      bones.head.updateMatrixWorld(true);
      bones.head.getWorldQuaternion(t.headQInv).invert();
      t.eyeMid.set(0, 0, 0);
      bones.eyes.forEach((e) =>
        t.eyeMid.add(e.bone.getWorldPosition(t.eyePos)),
      );
      t.eyeMid.multiplyScalar(1 / bones.eyes.length);
      t.dir.subVectors(t.target, t.eyeMid).applyQuaternion(t.headQInv);
      const eyeYaw = softClamp(
        Math.atan2(t.dir.x, t.dir.z) + s.saccade.yaw,
        EYE_MAX_YAW,
      );
      const eyePitch = softClamp(
        -Math.atan2(t.dir.y, Math.hypot(t.dir.x, t.dir.z)) + s.saccade.pitch,
        EYE_MAX_PITCH,
      );
      s.eyes.yaw = MathUtils.damp(s.eyes.yaw, eyeYaw, EYE_LAMBDA, dt);
      s.eyes.pitch = MathUtils.damp(s.eyes.pitch, eyePitch, EYE_LAMBDA, dt);
      // eyes are children of Head, so the offset is applied directly in the head's space
      t.euler.set(s.eyes.pitch * s.weight, s.eyes.yaw * s.weight, 0, "YXZ");
      t.offset.setFromEuler(t.euler);
      bones.eyes.forEach((e) => {
        e.bone.quaternion.premultiply(t.offset);
        endBone(e);
      });

      // the renderer already updated world matrices before this hook; refresh them for skinning
      bones.root.updateMatrixWorld(true);
    };

    const prev = scene.onBeforeRender;
    scene.onBeforeRender = (...args) => {
      apply();
      prev.apply(scene, args);
    };
    return () => {
      scene.onBeforeRender = prev;
    };
  }, [scene, camera, gl, tmp]);

  return null;
};

export default AvatarLookAtCursor;
