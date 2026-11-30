import { AnimationClip, AnimationMixer, Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { sampleRoute } from "../../../public/dragon/flight-path.mjs";
import { blendBodyTwist } from "../../../public/dragon/dragon-twist.mjs";
import { bendIdleSpine } from "./full-dragon-idle";
import { createPaidDragonGestures } from "./paid-dragon-gestures";
import { enableFabSkinning } from "./fab-dragon-skin";

// The authored flight path is baked into the translation of every axial joint.
// The site supplies those transforms. Its limb and face descendants can play in
// their original local spaces, including the two leg rigs attached along the spine.
function clipGroup(track) {
  const bone = track.name.split(".")[0];
  if (bone.startsWith("Bip")) return "paws";
  if (bone.includes("Mustache")) return "whiskers";
  if (bone.startsWith("B_")) return "head";
}

function createClipPlayer(model, animations) {
  const idle = animations.find((clip) => /Idle1$/i.test(clip.name));
  const fly = animations.find((clip) => /Fly3$/i.test(clip.name));
  if (!idle || !fly) throw new Error("Missing purchased Idle1 or Fly3 animation.");
  const mixer = new AnimationMixer(model);
  const flight = mixer.clipAction(new AnimationClip("flight details", fly.duration, fly.tracks.filter(clipGroup))).play();
  const groups = ["paws", "whiskers", "head"].map((name) => {
    const tracks = idle.tracks.filter((track) => clipGroup(track) === name);
    // A static copy of the first authored idle pose also serves reduced motion.
    const rest = mixer.clipAction(new AnimationClip(name + " rest", idle.duration, tracks)).play();
    const motion = mixer.clipAction(new AnimationClip(name + " idle", idle.duration, tracks)).play();
    return { name, rest, motion };
  });
  return {
    sample(progress, flightWeight, idleTime, idleWeight, strengths) {
      flight.time = fly.duration * progress;
      flight.setEffectiveWeight(flightWeight);
      for (const { name, rest, motion } of groups) {
        const amount = idleWeight * strengths[name] / 100;
        rest.setEffectiveWeight((1 - flightWeight) * (1 - amount));
        motion.time = idleTime % idle.duration;
        motion.setEffectiveWeight((1 - flightWeight) * amount);
      }
      mixer.update(0);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    },
  };
}

function routePosition(track, distance, target) {
  sampleRoute(track, distance, target);
  target.y = -target.y;
  target.z = 0;
}

export function createPaidDragonRig(model, animations) {
  model.updateMatrixWorld(true);
  const meshes = [];
  model.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    meshes.push(node);
    node.frustumCulled = false; // The geometry's local bounds describe the source bind pose.
    enableFabSkinning(node);
  });
  const root = model.getObjectByName("Bone_Root");
  const axial = root?.children.filter((bone) => /^SOXNFB_(?:TOP_)?Bone\d+$/.test(bone.name));
  const head = model.getObjectByName("D_Head");
  if (axial?.length !== 40 || head?.parent !== root || !meshes.length) {
    throw new Error("Incomplete Dragon V5F2 spine or skin.");
  }

  // In the Y-up export the snout points along +X. The vendor rig uses siblings
  // beneath Bone_Root for its spine and an independent joint for the face.
  function joint(bone) {
    return {
      bone, bind: bone.getWorldPosition(new Vector3()), bindRotation: bone.getWorldQuaternion(new Quaternion()),
      center: new Vector3(), forward: new Vector3(), fraction: 0,
    };
  }
  const spine = axial.map(joint).sort((a, b) => b.bind.x - a.bind.x);
  const face = joint(head);
  const first = spine[0].bind;
  const length = first.x - spine.at(-1).bind.x;
  const joints = [...spine, face];
  for (const item of joints) item.fraction = MathUtils.clamp((first.x - item.bind.x) / length, 0, 1);

  const parentInverse = root.matrixWorld.clone().invert();
  const parentRotation = root.getWorldQuaternion(new Quaternion()).invert();
  const rotation = new Quaternion(), additional = new Quaternion();
  const up = new Vector3(), side = new Vector3(), a = new Vector3(), b = new Vector3();
  const offset = new Vector3(), basis = new Matrix4(), euler = new Euler();
  const clips = createClipPlayer(model, animations);
  const gestures = createPaidDragonGestures(model);
  const extremities = meshes[0].skeleton.bones.filter((bone) => /(?:_(?:Calf|Foot|HorseLink)|_Toe\d|Mustache_[LR]_0[2-9])$/.test(bone.name));
  let scale = 1;

  function pose(track, headDistance, bodyLength, bank, twists, idle, progress, flightWeight, idleWeight, strengths) {
    gestures.restore();
    clips.sample(progress, flightWeight, idle.phase, idleWeight, strengths);
    scale = bodyLength / length;
    model.scale.setScalar(scale);
    const span = bodyLength / (spine.length * 2);
    for (const item of joints) {
      const f = item.fraction;
      const distance = headDistance + f * bodyLength;
      routePosition(track, distance, item.center);
      routePosition(track, distance - span, a);
      routePosition(track, distance + span, b);
      bendIdleSpine(item.center, f, bodyLength, idle);
      bendIdleSpine(a, Math.max(0, f - span / bodyLength), bodyLength, idle);
      bendIdleSpine(b, Math.min(1, f + span / bodyLength), bodyLength, idle);
      item.forward.subVectors(a, b).normalize();
      if (item.forward.lengthSq() < .5) item.forward.set(1, 0, 0);
      up.set(-item.forward.y, item.forward.x, 0).normalize();
      up.applyAxisAngle(item.forward, bank + .14 * Math.sin(distance / track.length * Math.PI * 10)
        + MathUtils.degToRad(blendBodyTwist(twists, f)));
      side.crossVectors(item.forward, up).normalize();
      rotation.setFromRotationMatrix(basis.makeBasis(item.forward, up, side));
      if (f < .22) {
        const neck = 1 - MathUtils.smoothstep(f, 0, .22);
        rotation.multiply(additional.setFromEuler(euler.set(0, idle.yaw * neck, idle.pitch * neck)));
      }
      offset.set(0, item.bind.y - first.y, item.bind.z - first.z).applyQuaternion(rotation);
      item.bone.position.copy(item.center).divideScalar(scale).add(offset).applyMatrix4(parentInverse);
      item.bone.quaternion.copy(parentRotation).multiply(rotation).multiply(item.bindRotation);
    }
    gestures.apply(idle);
  }

  function hit(x, y, padding) {
    // Capsule hit testing uses the rendered bones. No triangle readback on tap.
    function nearSegment(start, end, radius) {
      const dx = end.x - start.x, dy = end.y - start.y;
      const t = MathUtils.clamp(((x - start.x) * dx + (y - start.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      return Math.hypot(x - start.x - t * dx, y - start.y - t * dy) <= radius + padding;
    }
    const headRadius = length * scale * .046;
    a.copy(face.center).addScaledVector(spine[0].forward, headRadius);
    if (nearSegment(face.center, a, headRadius)) return true;
    for (let i = 1; i < spine.length; i++) {
      const radius = length * scale * MathUtils.lerp(.038, .014, spine[i].fraction);
      if (nearSegment(spine[i - 1].center, spine[i].center, radius)) return true;
    }
    return extremities.some((bone) => nearSegment(a.setFromMatrixPosition(bone.matrixWorld),
      b.setFromMatrixPosition(bone.parent.matrixWorld), length * scale * .011));
  }

  function dispose() {
    clips.dispose();
    const resources = new Set();
    for (const mesh of meshes) {
      resources.add(mesh.geometry);
      resources.add(mesh.skeleton);
      for (const material of [].concat(mesh.material)) {
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    }
    for (const resource of resources) resource.dispose();
  }
  return { spine, pose, hit, dispose };
}
