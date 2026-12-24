import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildHat } from "./hat";
import { ThumbsUp } from "./thumb";
import { celebrating, clamp, damp, LANDING, type Mood, type World } from "./world";

/** Where the head sits on the canvas, in CSS pixels. */
export type Pose = {
  x: number;
  y: number;
  head: number;
  yaw: number;
  dusk: number;
  /** look straight at the visitor instead of at `world.look` */
  ahead: boolean;
  /** top of the canvas on screen; not 0 while it scrolls with the page */
  top: number;
  /** he dissolves over `fade` pixels and is gone at `edge` */
  cut: { edge: number; fade: number } | null;
};

const HEAD_HEIGHT = 0.27; // metres, chin to crown
const DEG = Math.PI / 180;
const STREAM_INTERVAL = 0.06;
const EYES_LEVEL = 5 * DEG; // the model's eyes rest a little high

// How much of the look each bone takes on, and how quickly it follows.
const CHAIN = [
  { name: "Spine2", share: 0.14, speed: 2.5 },
  { name: "Neck", share: 0.34, speed: 4.5 },
  { name: "Head", share: 0.52, speed: 5 },
];

const FACES: Record<Mood, Record<string, number>> = {
  idle: { browInnerUp: 0.25, browOuterUpLeft: 0.2, browOuterUpRight: 0.35, eyeSquintLeft: 0.15, eyeSquintRight: 0.15, mouthSmileLeft: 0.42, mouthSmileRight: 0.36 },
  smile: { browInnerUp: 0.45, browOuterUpLeft: 0.35, browOuterUpRight: 0.45, eyeSquintLeft: 0.12, eyeSquintRight: 0.12, cheekSquintLeft: 0.2, cheekSquintRight: 0.2, mouthSmileLeft: 0.8, mouthSmileRight: 0.76, jawOpen: 0.1 },
  happy: { browInnerUp: 0.7, browOuterUpLeft: 0.6, browOuterUpRight: 0.6, eyeSquintLeft: 0.2, eyeSquintRight: 0.2, cheekSquintLeft: 0.45, cheekSquintRight: 0.45, mouthSmileLeft: 1, mouthSmileRight: 1, jawOpen: 0.1 },
};

/** Drawn over the finished picture: fades him out toward an edge. In here because a CSS mask on a live canvas flickers on phones. */
const buildCut = () => {
  const cut = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { edge: { value: 2 }, fade: { value: 1 } }, // in canvas heights, from the top
      vertexShader: "varying float down; void main() { down = 1.0 - uv.y; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform float edge; uniform float fade; varying float down; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, clamp((edge - down) / fade, 0.0, 1.0)); }",
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcAlphaFactor,
    }),
  );
  cut.frustumCulled = false;
  cut.renderOrder = 1000;
  return cut;
};

const softClamp = (v: number, max: number) => max * Math.tanh(v / max);

export class AvatarStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  private streamCamera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  private streamTarget: THREE.WebGLRenderTarget | null = null;
  private streamBusy = false;
  private streamAt = 0;
  private rig = new THREE.Group();
  private light = new THREE.DirectionalLight(0xffffff, 0);
  private rim = new THREE.DirectionalLight(0xffffff, 0);
  private mixer: THREE.AnimationMixer | null = null;
  private bones: { bone: THREE.Object3D; share: number; speed: number; yaw: number; pitch: number; base: THREE.Quaternion; applied: THREE.Quaternion }[] = [];
  private eyes: { bone: THREE.Object3D; rest: THREE.Quaternion }[] = [];
  private eyeLook = { yaw: 0, pitch: 0 };
  private head: THREE.Object3D | null = null;
  private faces: THREE.Mesh[] = [];
  private face: Record<string, number> = {};
  private blinkAt = 2;
  private power = 0;
  private slot = new THREE.Group(); // rests on his head
  private hat = buildHat();
  private cut = buildCut();
  private thumb: ThumbsUp | null = null;
  private lift = { v: 0, speed: 0 }; // how far the thumb is up
  private cleared = true;
  private distance = 6;
  private w = 1;
  private h = 1;
  ready = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0;
    pmrem.dispose();

    this.camera.position.z = this.distance;
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -0.0015;
    this.light.shadow.normalBias = 0.02;
    this.light.shadow.radius = 6;
    this.scene.add(this.rig, this.light, this.light.target, this.rim, this.rim.target, this.cut);
  }

  async load() {
    const [gltf, clip] = await Promise.all([
      new GLTFLoader().loadAsync("/avatar/avatar.glb"),
      fetch("/avatar/idle.json").then((r) => r.json()),
    ]);
    const model = gltf.scene;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false; // skinned bounds are wrong once we move the rig
      mesh.castShadow = mesh.receiveShadow = true;
      if (mesh.morphTargetDictionary) this.faces.push(mesh);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (/Skin|Body/.test(mat.name)) mat.color.multiply(new THREE.Color().setRGB(1, 0.95, 0.82)); // the texture is too pink in daylight
    });
    this.head = model.getObjectByName("Head") ?? null;
    this.bones = CHAIN.flatMap((c) => {
      const bone = model.getObjectByName(c.name);
      if (!bone) return [];
      return [{ bone, share: c.share, speed: c.speed, yaw: 0, pitch: 0, base: bone.quaternion.clone(), applied: new THREE.Quaternion(0, 0, 0, 0) }];
    });
    this.eyes = ["LeftEye", "RightEye"].flatMap((n) => {
      const bone = model.getObjectByName(n);
      return bone ? [{ bone, rest: bone.quaternion.clone() }] : [];
    });
    this.slot.position.set(0, 0.114, 0.018);
    this.slot.rotation.set(-0.1, 0, 0.05);
    this.slot.add(this.hat);
    this.hat.visible = false;
    this.head?.add(this.slot);
    this.thumb = new ThumbsUp(model);
    this.rig.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    this.mixer.clipAction(THREE.AnimationClip.parse(clip)).play();
    this.mixer.update(0);
    // Draw everything once, hat and shadows included, so nothing has to be prepared mid-animation.
    this.hat.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.renderer.clear();
    this.ready = true;
  }

  /** Upper limit for the pixel ratio; Stage lowers it on machines that can't keep up. */
  sharpness = 2;

  resize(w: number, h: number) {
    const ratio = Math.min(window.devicePixelRatio, this.sharpness);
    if (w === this.w && h === this.h && ratio === this.renderer.getPixelRatio()) return; // resizing wipes the canvas
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cleared = false;
  }

  /** Metres per CSS pixel on the plane the avatar stands on. */
  private unit() {
    return (2 * Math.tan((this.camera.fov * DEG) / 2) * this.distance) / this.h;
  }

  private headPos = new THREE.Vector3();
  private lookPos = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private rootQ = new THREE.Quaternion();
  private parentQ = new THREE.Quaternion();
  private toRoot = new THREE.Quaternion();
  private offset = new THREE.Quaternion();
  private euler = new THREE.Euler(0, 0, 0, "YXZ");

  render(w: World, pose: Pose | null) {
    if (!this.ready || !this.head || !this.mixer) return;
    if (!pose && !w.stream.wanted) {
      if (!this.cleared) {
        this.renderer.clear();
        this.cleared = true;
      }
      return;
    }

    this.power = damp(this.power, w.started ? 1 : 0, 1.8, w.dt);
    if (!w.reduced) this.mixer.update(w.dt);

    const party = this.dress(w);
    let scale = 1;
    if (pose) {
      const u = this.unit();
      scale = (pose.head * u) / HEAD_HEIGHT;
      this.rig.scale.setScalar(scale);
      this.rig.rotation.y = pose.yaw;
      this.rig.position.set((pose.x - this.w / 2) * u, (this.h / 2 - pose.y) * u - 1.72 * scale, 0);
      // what he looks at floats in front of the face
      this.lookPos.set((w.look.x - this.w / 2) * u, (this.h / 2 - (w.look.y - pose.top)) * u, 0.62 * scale);
    } else {
      this.rig.scale.setScalar(1);
      this.rig.rotation.y = 0;
      this.rig.position.set(0, 0, 0);
      const px = clamp(w.pointer.x / w.w, 0, 1) - 0.5;
      const py = clamp(w.pointer.y / w.h, 0, 1) - 0.5;
      const idle = performance.now() - w.pointer.lastMove > 4000;
      this.lookPos.set(idle ? Math.sin(w.t * 0.8) * 0.45 : px * 1.1, 1.8 - (idle ? 0 : py * 0.7), 0.8);
    }

    this.rig.updateMatrixWorld(true);
    this.head.getWorldPosition(this.headPos);
    this.headPos.y += 0.09 * scale;
    this.look(w, scale, party, pose?.ahead ?? false);
    this.thumb?.apply(this.rig, this.lift.v);
    if (pose) this.locate(w, pose.top);
    this.express(w);

    // Daylight: a soft room, one key light from where he is looking, a rim from behind.
    this.dir.subVectors(this.lookPos, this.headPos).divideScalar(scale);
    this.dir.set(softClamp(this.dir.x, 1.1), clamp(this.dir.y + 0.55, 0.1, 1.3), 0.95).normalize();
    this.light.position.copy(this.headPos).addScaledVector(this.dir, 2 * scale);
    this.light.target.position.copy(this.headPos).y -= 0.15 * scale;
    const cam = this.light.shadow.camera;
    cam.left = cam.bottom = -0.75 * scale;
    cam.right = cam.top = 0.75 * scale;
    cam.near = 0.2 * scale;
    cam.far = 4 * scale;
    cam.updateProjectionMatrix();
    const dusk = pose?.dusk ?? 0;
    this.light.color.setRGB(1, 1 - 0.18 * dusk, 0.95 - 0.5 * dusk);
    this.light.intensity = 2.1 * this.power;
    this.rim.color.setRGB(1, 0.93 - 0.35 * dusk, 0.8 - 0.5 * dusk);
    this.rim.position.set(this.headPos.x - 1.5 * scale, this.headPos.y + 1.1 * scale, -1.6 * scale);
    this.rim.target.position.copy(this.headPos);
    this.rim.intensity = (1.8 + 1.4 * dusk) * this.power;
    this.scene.environmentIntensity = 0.72 * this.power;

    if (pose) {
      this.cut.visible = !!pose.cut;
      if (pose.cut) {
        const { edge, fade } = (this.cut.material as THREE.ShaderMaterial).uniforms;
        edge.value = pose.cut.edge / this.h;
        fade.value = pose.cut.fade / this.h;
      }
      this.renderer.render(this.scene, this.camera);
      this.cut.visible = false; // not in the pixel stream
      this.cleared = false;
    } else if (!this.cleared) {
      this.renderer.clear();
      this.cleared = true;
    }
    if (w.stream.wanted) this.capture(w, scale);
  }

  /** The hat falls onto his head, his head dips under it, then the thumb goes up. */
  private dress(w: World) {
    const t = w.t - w.hat.at - LANDING; // 0 = touchdown
    this.hat.visible = w.hat.on;
    const calm = w.reduced;
    const air = calm ? 0 : clamp(-t / LANDING);
    this.hat.position.y = 0.42 * (1 - (1 - air) ** 2);
    this.hat.rotation.set(-0.5 * air, 3 * air, 0.35 * air);
    const hit = t > 0 && !calm ? Math.exp(-7 * t) : 0;
    const squash = hit * Math.cos(t * 24) * 0.2;
    this.hat.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);

    const up = !calm && w.hat.on && t > 0.1 && t < 2.2 ? 1 : 0;
    const steps = Math.ceil(w.dt / 0.008);
    for (let i = 0; i < steps; i++) {
      this.lift.speed += ((up - this.lift.v) * (up ? 130 : 60) - this.lift.speed * (up ? 13 : 15)) * (w.dt / steps);
      this.lift.v += this.lift.speed * (w.dt / steps);
    }
    const g = clamp(this.lift.v);
    return { nod: hit * Math.sin(Math.min(t * 14, Math.PI)) * 0.22, tilt: g * 0.09 };
  }

  /** Tell the page where his face and the hat are. */
  private locate(w: World, top: number) {
    const px = (p: THREE.Vector3) => {
      p.project(this.camera);
      return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h + top };
    };
    const at = px(this.slot.localToWorld(this.dir.set(0, 0, 0)));
    const side = px(this.slot.localToWorld(this.dir.set(0, 0.1, 0)));
    const tall = Math.hypot(side.x - at.x, side.y - at.y);
    // the height shrinks as he nods, so take the size from the rig instead
    const depth = this.camera.position.z - this.slot.localToWorld(this.dir.set(0, 0, 0)).z;
    w.hat.size = (this.rig.scale.x * this.h) / (2 * Math.tan((this.camera.fov * DEG) / 2) * depth);
    w.hat.roll = tall > 1 ? Math.atan2(side.x - at.x, at.y - side.y) : 0;
    w.hat.x = at.x;
    w.hat.y = at.y;
    w.hat.ready = true;
    Object.assign(w.head, px(this.dir.copy(this.headPos)));
  }

  /** Turn eyes, head, neck and chest toward the look point, on top of the idle animation. */
  private look(w: World, scale: number, party: { nod: number; tilt: number }, ahead: boolean) {
    this.rig.getWorldQuaternion(this.rootQ);
    this.dir.subVectors(this.lookPos, this.headPos).divideScalar(scale);
    this.dir.applyQuaternion(this.offset.copy(this.rootQ).invert());
    const z = Math.max(this.dir.z, 0.3);
    const yaw = ahead ? 0 : Math.atan2(this.dir.x, z);
    const pitch = ahead ? 0 : -Math.atan2(this.dir.y, Math.hypot(this.dir.x, z));
    const on = w.reduced ? 0.35 : 1;

    // The mixer skips bones whose value didn't change, so undo last frame's offset ourselves.
    for (const b of this.bones) {
      if (b.bone.quaternion.equals(b.applied)) b.bone.quaternion.copy(b.base);
      else b.base.copy(b.bone.quaternion);
      b.bone.updateMatrixWorld(true);
      b.yaw = damp(b.yaw, softClamp(yaw, 46 * DEG) * b.share * on, b.speed, w.dt);
      b.pitch = damp(b.pitch, softClamp(pitch, 24 * DEG) * b.share * on, b.speed, w.dt);
      // rotate around the body's axes rather than the bone's own
      this.euler.set(b.pitch + party.nod * b.share, b.yaw, party.tilt * b.share);
      this.offset.setFromEuler(this.euler);
      b.bone.parent!.getWorldQuaternion(this.parentQ);
      this.toRoot.copy(this.parentQ).invert().multiply(this.rootQ);
      this.offset.premultiply(this.toRoot).multiply(this.toRoot.invert());
      b.bone.quaternion.premultiply(this.offset);
      b.applied.copy(b.bone.quaternion);
      b.bone.updateMatrixWorld(true);
    }

    // eyes lead, head follows
    this.eyeLook.yaw = damp(this.eyeLook.yaw, softClamp(yaw * 0.6, 17 * DEG), 14, w.dt);
    this.eyeLook.pitch = damp(this.eyeLook.pitch, ahead ? EYES_LEVEL : softClamp(pitch * 0.6, 11 * DEG), 14, w.dt);
    this.euler.set(this.eyeLook.pitch, this.eyeLook.yaw, 0);
    this.offset.setFromEuler(this.euler);
    for (const e of this.eyes) e.bone.quaternion.copy(e.rest).premultiply(this.offset);
  }

  private express(w: World) {
    const target = FACES[w.mood];
    for (const key of new Set([...Object.keys(this.face), ...Object.keys(target)])) {
      this.face[key] = damp(this.face[key] ?? 0, target[key] ?? 0, 5, w.dt);
    }
    let blink = 0;
    if (celebrating(w)) this.blinkAt = Math.max(this.blinkAt, w.t + 0.8); // leave room for the wink
    if (w.t > this.blinkAt) {
      const p = (w.t - this.blinkAt) / 0.16;
      blink = p < 1 ? Math.sin(p * Math.PI) : 0;
      if (p >= 1) this.blinkAt = w.t + 1.8 + Math.random() * 3.5;
    }
    const t = w.t - w.hat.at;
    const wink = !w.reduced && celebrating(w) ? clamp(Math.min(t - 1.25, 1.75 - t) / 0.08) : 0;
    for (const mesh of this.faces) {
      const dict = mesh.morphTargetDictionary!;
      const inf = mesh.morphTargetInfluences!;
      for (const key in this.face) if (key in dict) inf[dict[key]] = this.face[key];
      if ("eyeBlinkLeft" in dict) {
        inf[dict.eyeBlinkLeft] = Math.max(blink, wink);
        inf[dict.eyeBlinkRight] = blink;
      }
    }
  }

  /** Render the head into a tiny buffer; the work section redraws it as dots. */
  private capture(w: World, scale: number) {
    if (this.streamBusy || w.t - this.streamAt < STREAM_INTERVAL) return;
    this.streamAt = w.t;
    this.streamBusy = true;
    const size = w.stream.size;
    this.streamTarget ??= new THREE.WebGLRenderTarget(size, size, { samples: 4 });
    // framed relative to the rig, so it works wherever he happens to be standing
    const eye = w.hat.on ? 1.72 : 1.68;
    this.streamCamera.position.copy(this.rig.localToWorld(this.dir.set(0, eye, w.hat.on ? 1.6 : 1.4)));
    this.streamCamera.lookAt(this.rig.localToWorld(this.dir.set(0, eye, 0)));
    this.streamCamera.near = 0.2 * scale;
    this.streamCamera.far = 5 * scale;
    this.streamCamera.updateProjectionMatrix();
    this.renderer.setRenderTarget(this.streamTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.streamCamera);
    this.renderer.setRenderTarget(null);
    const buffer = new Uint8Array(size * size * 4);
    this.renderer
      .readRenderTargetPixelsAsync(this.streamTarget, 0, 0, size, size, buffer)
      .then(() => {
        w.stream.data = buffer;
      })
      .catch(() => {})
      .finally(() => {
        this.streamBusy = false;
      });
  }

  dispose() {
    this.ready = false;
    this.streamTarget?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
    this.renderer.dispose();
  }
}
