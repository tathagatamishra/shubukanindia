import {
  ACESFilmicToneMapping, DirectionalLight, HemisphereLight,
  MathUtils, OrthographicCamera, Scene, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  compileTrack, dragonBodyFraction, DRAGON_SIZE_DEFAULT, flightDistance, flightEase,
  IDLE_PARTS, normalizeIdleMotion, parsePath,
} from "../../../public/dragon/flight-path.mjs";
import { SEGMENTS, STEPS, twistAt } from "../../../public/dragon/dragon-twist.mjs";
import { sampleIdle } from "./full-dragon-idle";
import { sampleAppendageKeys } from "../../../public/dragon/dragon-appendage-keys.mjs";
import { createPaidDragonRig } from "./paid-dragon-rig";

const IDLE_FRAME_INTERVAL = 1000 / 60 - 1;
const MAX_BUFFER_PIXELS = 1_800_000;

export function mountDragon({
  canvas, path, report, preview, twists, appendageKeys, idleMotion = normalizeIdleMotion(),
  dragonSize = DRAGON_SIZE_DEFAULT,
}) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    report("unavailable");
    return null;
  }
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 3000);
  camera.position.z = 1500;
  scene.add(new HemisphereLight(0xfffaf3, 0xd6cec6, 1.45));
  const key = new DirectionalLight(0xfff5e6, 2.0);
  key.position.set(-350, 500, 650);
  scene.add(key);
  const rim = new DirectionalLight(0xe9e2da, .85);
  rim.position.set(250, 360, -350);
  scene.add(rim);

  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const reducedMotion = win.matchMedia("(prefers-reduced-motion: reduce)");
  const stage = path.ownerSVGElement;
  let rig, track, transform, trackSource;
  const twistAngles = SEGMENTS.map(() => 0);
  const idle = { adjustments: {} };
  let idleTime = 0;
  let idleMix = 0;
  let flightMix = 0;
  let whiskerTime = 0;
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let viewDirty = true;
  let inViewport = false;
  let shown = false;
  let disposed = false;
  let canRender = true;
  let initial = true;
  let moving = false;
  let paused = false;
  let prefersReducedMotion = reducedMotion.matches;
  let previewIdle = false;
  let progress = 1;
  let firstFlight = false;
  let forceFrame = true;

  function schedule() {
    if (!frame && !disposed && canRender) frame = win.requestAnimationFrame(draw);
  }

  function invalidateView() {
    viewDirty = true;
    schedule();
  }

  function setFlight(opening = false) {
    if (!rig || !track || paused || moving) return;
    initial = false;
    firstFlight = opening;
    moving = true;
    elapsed = 0;
    progress = 0;
    lastTime = 0;
    report("flying");
    schedule();
  }

  function updateViewport() {
    viewDirty = false;
    inViewport = false;
    const matrix = stage.getScreenCTM();
    if (!matrix?.a || !matrix.d) return;
    const canvasBounds = canvas.getBoundingClientRect();
    const bounds = stage.getBoundingClientRect();
    const viewWidth = canvas.clientWidth;
    const viewHeight = canvas.clientHeight;
    inViewport = viewWidth > 0 && viewHeight > 0 &&
      bounds.bottom > canvasBounds.top - 120 && bounds.top < canvasBounds.bottom + 120;
    if (!inViewport) return;
    transform = { a: matrix.a, d: matrix.d, e: matrix.e - canvasBounds.left, f: matrix.f - canvasBounds.top };

    const nativeRatio = win.devicePixelRatio || 1;
    const preferredRatio = viewWidth <= 650
      ? MathUtils.clamp(nativeRatio, 1.75, 2.25)
      : Math.min(nativeRatio, 1.5);
    const nextRatio = Math.min(preferredRatio, Math.sqrt(MAX_BUFFER_PIXELS / (viewWidth * viewHeight)));
    if (width !== viewWidth || height !== viewHeight || pixelRatio !== nextRatio) {
      width = viewWidth;
      height = viewHeight;
      pixelRatio = nextRatio;
      renderer.setDrawingBufferSize(width, height, pixelRatio);
    }
    camera.left = -transform.e / transform.a;
    camera.right = (width - transform.e) / transform.a;
    camera.top = transform.f / transform.d;
    camera.bottom = (transform.f - height) / transform.d;
    camera.updateProjectionMatrix();
  }

  function draw(time) {
    frame = 0;
    if (!rig || !track || doc.hidden) return;
    if (!moving && !viewDirty && !forceFrame && lastTime && time - lastTime < IDLE_FRAME_INTERVAL) {
      schedule();
      return;
    }
    if (viewDirty) updateViewport();
    if (!inViewport) {
      if (shown) renderer.clear();
      shown = false;
      lastTime = 0;
      return;
    }

    if (prefersReducedMotion !== reducedMotion.matches) syncReducedMotion();
    if (initial && !preview) {
      initial = false;
      if (!prefersReducedMotion) {
        firstFlight = true;
        moving = true;
        progress = 0;
        report("flying");
      }
    }
    const frameDelta = lastTime ? (time - lastTime) / 1000 : 0;
    const delta = Math.min(frameDelta, .12);
    const previousProgress = progress;
    if (moving && !paused) {
      elapsed += frameDelta;
      const duration = firstFlight ? 5.2 : 8.4;
      progress = Math.min(1, elapsed / duration);
      if (progress === 1) {
        moving = false;
        report("ready");
      }
    }
    const couldIdle = (!preview || previewIdle) && !prefersReducedMotion;
    const previousIdleMix = idleMix;
    const previousFlightMix = flightMix;
    if (!paused) {
      idleMix = prefersReducedMotion ? 0 : MathUtils.clamp(idleMix + (couldIdle ? delta / .85 : -delta / .55), 0, 1);
      flightMix = prefersReducedMotion ? 0 : MathUtils.clamp(flightMix + (moving ? delta / 1.15 : -delta / 1.45), 0, 1);
    }
    // Keep both layers running across the handoff at takeoff and landing.
    const flightWeight = MathUtils.smootherstep(flightMix, 0, 1);
    const idleWeight = MathUtils.smootherstep(idleMix, 0, 1) * (1 - flightWeight);
    const hasIdleMotion = IDLE_PARTS.some((part) => idleMotion[part] > 0);
    if (!paused) {
      if (idleWeight > 0 && hasIdleMotion) idleTime += delta;
      if (idleWeight * idleMotion.whiskers > 0 || flightWeight > 0) whiskerTime += delta * (1 + .55 * flightWeight);
    }
    const animatingRest = !moving && !paused && (flightMix > 0 || (hasIdleMotion && (couldIdle || idleMix > 0)));

    if (progress !== previousProgress || moving || animatingRest || previousIdleMix !== idleMix ||
        previousFlightMix !== flightMix || forceFrame || !shown) {
      const flight = firstFlight ? "opening" : "lap";
      const eased = flightEase(progress);
      const headDistance = flightDistance(track, flight, eased);
      for (const [i, { id }] of SEGMENTS.entries()) {
        twistAngles[i] = twistAt(twists, flight, id, progress * STEPS);
      }
      sampleIdle(idle, idleTime, idleWeight, idleMotion);
      idle.whiskerTime = whiskerTime;
      idle.whiskerFlight = flightWeight;
      sampleAppendageKeys(idle.adjustments, appendageKeys, flight, progress * STEPS);
      idle.air = MathUtils.smootherstep(progress, 0, .22) * (1 - MathUtils.smootherstep(progress, .77, 1));
      const bodyFraction = dragonBodyFraction(dragonSize);
      const bodyLength = track.length * bodyFraction;
      idle.travel = (flight === "opening" ? (track.start - track.rest) / track.length : 1) * eased / bodyFraction;
      idle.flightGape = .09 * Math.sin(Math.PI * progress) ** 2;
      const bank = .25 + .23 * Math.sin(eased * Math.PI * 2);
      const clipWeight = preview && !moving && !previewIdle && progress > 0 && progress < 1 ? 1 : flightWeight;
      rig.pose(track, headDistance, bodyLength, bank, twistAngles, idle, progress, clipWeight, MathUtils.smootherstep(idleMix, 0, 1), idleMotion);
      forceFrame = false;
    }
    renderer.render(scene, camera);
    shown = true;
    if ((moving && !paused) || (animatingRest && spineInView())) {
      lastTime = time;
      schedule();
    } else {
      lastTime = 0;
    }
  }

  function spineInView() {
    const margin = 80;
    return rig.spine.some(({ center }) => {
      const x = transform.e + center.x * transform.a;
      const y = transform.f - center.y * transform.d;
      return x > -margin && x < width + margin && y > -margin && y < height + margin;
    });
  }

  function refresh() {
    const source = path.getAttribute("d");
    if (source !== trackSource) {
      track = compileTrack(parsePath(source));
      trackSource = source;
    }
    forceFrame = true;
    invalidateView();
  }
  function scrub(value, opening, animateIdle = false) {
    const next = MathUtils.clamp(value, 0, 1);
    const rest = next === 1 || (!opening && next === 0);
    if (moving || progress !== next || firstFlight !== opening) flightMix = 0;
    if (!rest) idleMix = 0;
    moving = false;
    paused = false;
    progress = next;
    firstFlight = opening;
    previewIdle = preview && animateIdle && rest;
    if (rig) report("ready");
    refresh();
  }
  function togglePause() {
    if (!moving) return;
    paused = !paused;
    lastTime = 0;
    report(paused ? "paused" : "flying");
    schedule();
  }
  function syncReducedMotion() {
    const next = reducedMotion.matches;
    if (next && !prefersReducedMotion && moving && !paused) togglePause();
    prefersReducedMotion = next;
    forceFrame = true;
  }

  function motionChanged() {
    syncReducedMotion();
    schedule();
  }
  function visibilityChanged() {
    lastTime = 0;
    if (!doc.hidden) invalidateView();
  }
  function hit(x, y) {
    if (!shown || !track || !transform || !rig) return false;
    const bounds = canvas.getBoundingClientRect();
    const worldX = (x - bounds.left - transform.e) / transform.a;
    const worldY = (transform.f - y + bounds.top) / transform.d;
    return rig.hit(worldX, worldY, 4 / transform.a);
  }
  function contextLost(event) {
    event.preventDefault();
    canRender = false;
    lastTime = 0;
    win.cancelAnimationFrame(frame);
    frame = 0;
    report("unavailable");
  }
  function contextRestored() {
    canRender = true;
    forceFrame = true;
    width = height = 0;
    report(rig ? (moving ? (paused ? "paused" : "flying") : "ready") : "loading");
    invalidateView();
  }

  const observer = new win.ResizeObserver(invalidateView);
  observer.observe(stage);
  observer.observe(canvas);
  const homepage = stage.closest(".Home");
  if (homepage) observer.observe(homepage);
  const viewBoxObserver = new win.MutationObserver(invalidateView);
  viewBoxObserver.observe(stage, { attributes: true, attributeFilter: ["viewBox"] });
  win.addEventListener("resize", invalidateView, { passive: true });
  win.addEventListener("scroll", invalidateView, { passive: true, capture: true });
  doc.addEventListener("visibilitychange", visibilityChanged);
  canvas.addEventListener("webglcontextlost", contextLost);
  canvas.addEventListener("webglcontextrestored", contextRestored);
  reducedMotion.addEventListener("change", motionChanged);
  refresh();

  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/dragon/fab-dragon.glb").then(({ scene: asset, animations }) => {
    const loaded = createPaidDragonRig(asset, animations);
    if (disposed) {
      loaded.dispose();
      return;
    }
    rig = loaded;
    scene.add(asset);
    if (canRender) report("ready");
    schedule();
  }).catch((error) => {
    if (!disposed) {
      console.error("Could not load the homepage dragon.", error);
      report("unavailable");
    }
  });

  return {
    refresh, scrub, setFlight, togglePause, hit,
    setTwists(value) {
      twists = value;
      forceFrame = true;
      schedule();
    },
    setAppendageKeys(keys) {
      appendageKeys = keys;
      forceFrame = true;
      schedule();
    },
    setIdleMotion(value) {
      idleMotion = value;
      forceFrame = true;
      schedule();
    },
    setDragonSize(value) {
      if (dragonSize === value) return;
      dragonSize = value;
      forceFrame = true;
      schedule();
    },
    dispose() {
      disposed = true;
      win.cancelAnimationFrame(frame);
      observer.disconnect();
      viewBoxObserver.disconnect();
      win.removeEventListener("resize", invalidateView);
      win.removeEventListener("scroll", invalidateView, true);
      doc.removeEventListener("visibilitychange", visibilityChanged);
      canvas.removeEventListener("webglcontextlost", contextLost);
      canvas.removeEventListener("webglcontextrestored", contextRestored);
      reducedMotion.removeEventListener("change", motionChanged);
      rig?.dispose();
      renderer.dispose();
    },
  };
}
