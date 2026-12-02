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
 * Avatar follows the cursor with its eyes, head, neck and chest.
 * Render as a child of <Avatar>. Rotations are added on top of the animation in
 * scene.onBeforeRender, which runs after visage's animation mixer.
 */

const DEG = Math.PI / 180;

// head turn range, split across the bones
const MAX_YAW = 45 * DEG;
const MAX_PITCH = 20 * DEG;
const CHAIN = [
  { bone: "Spine2", share: 0.15, lambda: 2.5 },
  { bone: "Neck", share: 0.35, lambda: 4 },
  { bone: "Head", share: 0.5, lambda: 4 },
] as const;

// kept small, otherwise it looks creepy
const EYE_MAX_YAW = 14 * DEG;
const EYE_MAX_PITCH = 9 * DEG;
const EYE_LAMBDA = 10;
const SACCADE_AMPLITUDE = 0.4 * DEG;

const IDLE_AFTER_MS = 4000; // then look back at the viewer
const WEIGHT_LAMBDA = 2;
// where the cursor sits between face (0) and camera (1)
const CURSOR_PLANE_DEPTH = 0.5;

// clamp that eases into ±max
const softClamp = (v: number, max: number) => max * Math.tanh(v / max);

type LookState = { yaw: number; pitch: number };

// bones the animation doesn't move (the eyes) are reset to `base`, so offsets don't stack up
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

const isInScene = (obj: Object3D, scene: Object3D) => {
  for (let o: Object3D | null = obj; o; o = o.parent)
    if (o === scene) return true;
  return false;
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

  // track the cursor on the whole page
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

  // reused every frame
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

    // rotate a bone around the body's axes
    const rotateInRootSpace = (bone: Object3D, yaw: number, pitch: number) => {
      t.euler.set(pitch, yaw, 0, "YXZ");
      t.offset.setFromEuler(t.euler);
      bone.parent!.getWorldQuaternion(t.parentQ);
      t.change.copy(t.parentQ).invert().multiply(t.rootQ);
      t.offset.premultiply(t.change).multiply(t.change.invert());
      bone.quaternion.premultiply(t.offset);
    };

    const apply = () => {
      // visage replaces the model after loading, so look the bones up again
      if (!bones || !isInScene(bones.root, scene)) bones = findBones(scene);
      if (!bones) return;
      const now = performance.now();
      // no jump after the tab was in the background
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

      // target: the cursor, or the viewer when idle
      const active = p.seen && !p.left && now - p.lastMove < IDLE_AFTER_MS;
      t.target.copy(t.camPos);
      if (active) {
        const rect = gl.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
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

      // head, neck and chest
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

      // eyes: same direction for both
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
      t.euler.set(s.eyes.pitch * s.weight, s.eyes.yaw * s.weight, 0, "YXZ");
      t.offset.setFromEuler(t.euler);
      bones.eyes.forEach((e) => {
        e.bone.quaternion.premultiply(t.offset);
        endBone(e);
      });

      // update matrices so the mesh follows the bones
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
