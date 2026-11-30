import { Euler, MathUtils, Quaternion } from "three";
import { gesture } from "./full-dragon-idle.js";

// Editor axes are relative to the dragon in its rest pose (+X forward, +Y up).
// The vendor uses different local joint axes on each limb and whisker.
export function createPaidDragonGestures(model) {
  const joints = [];
  const euler = new Euler();
  const delta = new Quaternion();
  model.updateMatrixWorld(true);

  function joint(name) {
    const bone = model.getObjectByName(name);
    if (!bone?.isBone) throw new Error(`Missing dragon gesture joint: ${name}`);
    const basis = bone.getWorldQuaternion(new Quaternion());
    const part = {
      bone, basis, inverseBasis: basis.clone().invert(),
      rest: bone.quaternion.clone(), animated: bone.quaternion.clone(),
    };
    joints.push(part);
    return part;
  }

  const legs = [];
  const whiskers = [];
  for (const [side, letter, sign] of [["left", "L", 1], ["right", "R", -1]]) {
    for (const [location, prefix, toeCount] of [["front", "Bip001", 4], ["hind", "Bip002", 3]]) {
      const limb = prefix + "_" + letter + "_";
      const toes = Array.from({ length: toeCount }, (_, i) => [
        joint(limb + "Toe" + i), joint(limb + "Toe" + i + "1"),
      ]);
      legs.push({
        id: location + "-" + side, sign, hind: location === "hind",
        shoulder: joint(limb + "Thigh"), elbow: joint(limb + "Calf"), wrist: joint(limb + "Foot"), toes,
      });
    }

    // The short muzzle whiskers are the second pair on this rig.
    for (const [location, prefix, count] of [["lip", "B_Mustache_", 8], ["chin", "B_S_Mustache_", 1]]) {
      const chain = Array.from({ length: count }, (_, i) => joint(prefix + letter + "_0" + (i + 1)));
      whiskers.push({ id: location + "-" + side, sign, chain });
    }
  }

  function rotate(part, roll, yaw, pitch) {
    if (!(roll || yaw || pitch)) return;
    delta.setFromEuler(euler.set(roll, yaw, pitch));
    part.bone.quaternion.multiply(part.inverseBasis).multiply(delta).multiply(part.basis);
  }

  return {
    // Release last frame's additive pose before sampling the vendor clips.
    restore() {
      for (const part of joints) part.bone.quaternion.copy(part.animated);
    },
    apply(motion) {
      for (const part of joints) part.animated.copy(part.bone.quaternion);
      const keys = motion.adjustments;
      const radians = MathUtils.degToRad;
      for (const leg of legs) {
        const key = leg.id + ".";
        const reach = motion.pawWeight * gesture(motion.phase, (leg.hind ? 3.8 : 0) + leg.sign * 1.2 + 2, 12, 2.4);
        rotate(leg.shoulder, -leg.sign * radians(keys[key + "tuck"] ?? 0), 0, radians(keys[key + "sweep"] ?? 0) + .065 * reach);
        rotate(leg.elbow, 0, 0, radians(keys[key + "elbow"] ?? 0) - .09 * reach);
        rotate(leg.wrist, 0, 0, radians(keys[key + "wrist"] ?? 0) + .08 * reach);
        const curl = radians(keys[key + "curl"] ?? 0) + .25 * reach;
        for (const [base, tip] of leg.toes) {
          rotate(base, 0, 0, -.65 * curl);
          rotate(tip, 0, 0, -.35 * curl);
        }
      }

      for (const { id, sign, chain } of whiskers) {
        const bend = radians(keys[id + ".bend"] ?? 0) * -sign;
        const lift = -radians(keys[id + ".lift"] ?? 0);
        const wave = 1 + (keys[id + ".wave"] ?? 0) / 100;
        for (const [i, part] of chain.entries()) {
          // Fade native flutter toward rest for negative slider values.
          // Positive settings increase the traveling ripple below.
          if (wave < 1) part.bone.quaternion.slerpQuaternions(part.rest, part.animated, wave);
          const t = (i + .5) / chain.length;
          const amplitude = wave * (.035 * motion.whiskerWeight + .016 * motion.air);
          const ripple = amplitude * Math.sin(motion.whiskerTime * 2.3 + sign - 5 * t);
          rotate(part, 0, bend / chain.length, lift / chain.length + ripple);
        }
      }
    },
  };
}
