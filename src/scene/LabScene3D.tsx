import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { REAGENTS, type ReagentId } from '../chemistry/data';
import type { ReactionEvaluation } from '../chemistry/engine';
import {
  createShakeDetectorState,
  shouldPourBottle,
  updateHorizontalShake,
  type HandGestureState,
} from '../chemistry/handGestures';
import { buildReagentBottle, buildReactionVessel, type BottleHandle } from './models';
import { computeBottleLayout, computeCameraFit, computeVesselZ, isPortraitViewport } from './layout';
import { createArReticleTexture, createSlateSurfaceTextures } from './textures';

export interface ActiveHandInput {
  active: boolean;
  state: HandGestureState;
}

export interface LabScene3DProps {
  reagentIds: ReagentId[];
  evaluation: ReactionEvaluation;
  temperatureC: number;
  heaterOn: boolean;
  stirIntensity: number;
  arActive: boolean;
  pourTrigger: { reagentId: ReagentId; seq: number } | null;
  handInputRef: React.MutableRefObject<ActiveHandInput>;
  onPourReagent: (reagentId: ReagentId, volumeMl?: number) => void;
  onStirPulse: () => void;
  onToggleHeater: () => void;
  onResetFlask: () => void;
  onInspectMolecule: (reagentId: ReagentId) => void;
  onOpenPalmProgress?: (progress: number) => void;
  onHoverReagent: (reagentId: ReagentId | null) => void;
  onGrabReagent: (reagentId: ReagentId | null) => void;
}

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _whiteColor = new THREE.Color(0xffffff);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}



export function LabScene3D({
  reagentIds,
  evaluation,
  temperatureC,
  heaterOn,
  stirIntensity,
  arActive,
  pourTrigger,
  handInputRef,
  onPourReagent,
  onStirPulse,
  onToggleHeater,
  onResetFlask,
  onInspectMolecule,
  onOpenPalmProgress,
  onHoverReagent,
  onGrabReagent,
}: LabScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Map<ReagentId, HTMLButtonElement>>(new Map());

  // Store latest React props in refs so the WebGL scene mounts once and never resets
  const propsRef = useRef({
    reagentIds,
    evaluation,
    temperatureC,
    heaterOn,
    stirIntensity,
    arActive,
    onPourReagent,
    onStirPulse,
    onToggleHeater,
    onResetFlask,
    onInspectMolecule,
    onOpenPalmProgress,
    onHoverReagent,
    onGrabReagent,
  });
  propsRef.current = {
    reagentIds,
    evaluation,
    temperatureC,
    heaterOn,
    stirIntensity,
    arActive,
    onPourReagent,
    onStirPulse,
    onToggleHeater,
    onResetFlask,
    onInspectMolecule,
    onOpenPalmProgress,
    onHoverReagent,
    onGrabReagent,
  };

  //imperative handles bridged across effects
  const rebuildRackRef = useRef<((ids: ReagentId[]) => void) | null>(null);
  const triggerPourAnimRef = useRef<((id: ReagentId) => void) | null>(null);
  const lastSeqRef = useRef<number>(0);

  useEffect(() => {
    if (rebuildRackRef.current) {
      rebuildRackRef.current(reagentIds);
    }
  }, [reagentIds.join(',')]);

  useEffect(() => {
    if (pourTrigger && pourTrigger.seq !== lastSeqRef.current) {
      lastSeqRef.current = pourTrigger.seq;
      triggerPourAnimRef.current?.(pourTrigger.reagentId);
    }
  }, [pourTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x0d1420, 1);

    renderer.domElement.setAttribute('data-testid', 'lab-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0d1420, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 3.65, 9.2);
    camera.lookAt(0, 0.72, 0);

    // Balanced studio warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x263244, 1.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.35);
    keyLight.position.set(5.5, 9.5, 6.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    rimLight.position.set(-6.0, 5.0, -5.5);
    scene.add(rimLight);

    // Subtle warm heater glow point light right under the reaction flask
    const heaterLight = new THREE.PointLight(0xf97316, 0, 5.5, 2);
    heaterLight.position.set(0, 0.72, 0.25);
    scene.add(heaterLight);

    // Studio lab workbench surface (hidden in transparent AR camera mode)
    const { map: slateMap, bumpMap: slateBump } = createSlateSurfaceTextures(maxAniso);
    const benchGeo = new THREE.PlaneGeometry(36, 26);
    const benchMat = new THREE.MeshStandardMaterial({
      map: slateMap,
      bumpMap: slateBump,
      bumpScale: 0.025,
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.14,
    });
    const benchMesh = new THREE.Mesh(benchGeo, benchMat);
    benchMesh.rotation.x = -Math.PI / 2;
    benchMesh.position.y = 0;
    benchMesh.receiveShadow = !isSoftwareGl;
    scene.add(benchMesh);

    // Subtle AR placement reticle ring (only visible when live AR camera is active)
    const reticleTex = createArReticleTexture();
    const reticleGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const reticleMat = new THREE.MeshBasicMaterial({
      map: reticleTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const arReticle = new THREE.Mesh(reticleGeo, reticleMat);
    arReticle.rotation.x = -Math.PI / 2;
    arReticle.position.y = 0.006;
    scene.add(arReticle);

    // Central reaction station (hotplate + borosilicate beaker + dual liquid layers)
    const vessel = buildReactionVessel(isSoftwareGl, maxAniso);
    scene.add(vessel.group);

    // Dynamic bottle rack group
    const bottleRack = new THREE.Group();
    scene.add(bottleRack);
    let bottles: BottleHandle[] = [];
    let hitProxies: THREE.Object3D[] = [];

    let currentAspect = width / Math.max(1, height);
    let currentVesselZ = computeVesselZ(currentAspect);
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -currentVesselZ);

    const applyResponsiveFraming = (aspect: number, bottleCount: number) => {
      currentAspect = aspect;
      currentVesselZ = computeVesselZ(aspect);
      dragPlane.constant = -currentVesselZ;
      vessel.group.position.z = currentVesselZ;
      arReticle.position.z = currentVesselZ;
      heaterLight.position.z = currentVesselZ + 0.25;

      const fit = computeCameraFit(aspect, bottleCount);
      camera.fov = fit.fov;
      camera.aspect = aspect;
      camera.position.set(fit.position[0], fit.position[1], fit.position[2]);
      camera.lookAt(fit.lookAt[0], fit.lookAt[1], fit.lookAt[2]);
      camera.updateProjectionMatrix();

      // Also reposition existing bottles cleanly when switching portrait <-> landscape
      const slots = computeBottleLayout(bottles.length, aspect);
      const isPortrait = isPortraitViewport(aspect);
      const scale = isPortrait && bottles.length >= 9 ? 0.84 : isPortrait && bottles.length >= 7 ? 0.90 : 1.0;
      bottles.forEach((b, i) => {
        if (!slots[i]) return;
        b.homePos.set(slots[i].x, slots[i].y, slots[i].z);
        b.group.position.copy(b.homePos);
        b.group.rotation.y = slots[i].yaw;
        b.group.scale.setScalar(scale);
        b.currentScale = scale;
      });
    };

    const rebuildRack = (ids: ReagentId[]) => {
      for (const b of bottles) {
        bottleRack.remove(b.group);
        b.dispose();
      }
      bottles = [];
      hitProxies = [];

      const slots = computeBottleLayout(ids.length, currentAspect);
      const scale =
        isPortraitViewport(currentAspect) && ids.length >= 9
          ? 0.84
          : isPortraitViewport(currentAspect) && ids.length >= 7
            ? 0.90
            : 1.0;
      ids.forEach((id, i) => {
        const spec = REAGENTS[id];
        if (!spec || !slots[i]) return;
        const pos = new THREE.Vector3(slots[i].x, slots[i].y, slots[i].z);
        const handle = buildReagentBottle(spec, pos, isSoftwareGl, maxAniso);
        handle.group.rotation.y = slots[i].yaw;
        handle.group.scale.setScalar(scale);
        handle.currentScale = scale;
        bottles.push(handle);
        hitProxies.push(handle.hitProxy);
        bottleRack.add(handle.group);
      });
      applyResponsiveFraming(currentAspect, ids.length);
      // Clear active drag if rack changed
      grabbedBottle = null;
      autoPourState = null;
      propsRef.current.onGrabReagent(null);
    };
    rebuildRackRef.current = rebuildRack;

    // 3D Pouring liquid stream tube + droplets
    const streamGeo = new THREE.CylinderGeometry(0.055, 0.036, 1.0, 12);
    streamGeo.translate(0, -0.5, 0);
    const streamMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
      roughness: 0.08,
      clearcoat: 0.9,
      depthWrite: false,
    });
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    streamMesh.visible = false;
    streamMesh.renderOrder = 7;
    scene.add(streamMesh);

    // 3D AR Cursor ring (visualizes pointer / hand pinch point in 3D space)
    const handCursorGeo = new THREE.RingGeometry(0.14, 0.19, 24);
    const handCursorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const handCursor = new THREE.Mesh(handCursorGeo, handCursorMat);
    handCursor.renderOrder = 10;
    scene.add(handCursor);

    // Interaction state
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const dragPoint = new THREE.Vector3();

    let grabbedBottle: BottleHandle | null = null;
    let hoveredBottle: BottleHandle | null = null;
    let pointerDown = false;
    let pointerDownAt = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pointerMoved = false;
    let lastStirPulse = 0;
    let lastHeaterToggle = 0;
    let lastResetAt = 0;
    let twoFingersHeldMs = 0;
    let twoFingersToggled = false;
    let openPalmHeldMs = 0;
    let openPalmTriggered = false;
    let lastReportedPalmProg = 0;
    let shakeState = createShakeDetectorState();

    // Scripted auto-pour animation when user taps quick-pour button in dock
    let autoPourState: {
      bottle: BottleHandle;
      startMs: number;
      durationMs: number;
      poured: boolean;
    } | null = null;

    triggerPourAnimRef.current = (id: ReagentId) => {
      // If another quick-pour was in flight and hadn't committed yet, commit it immediately so zero reagents are dropped!
      if (autoPourState && !autoPourState.poured) {
        autoPourState.poured = true;
        propsRef.current.onPourReagent(autoPourState.bottle.reagent.id);
      }
      const target = bottles.find((b) => b.reagent.id === id);
      if (!target) return;
      autoPourState = {
        bottle: target,
        startMs: performance.now(),
        durationMs: 1150,
        poured: false,
      };
    };

    // Seed initial rack
    rebuildRack(propsRef.current.reagentIds);

    // Bubble, emulsion, splash & vapor random seeds (deterministic)
    const bubbleSeeds = Array.from({ length: vessel.bubbles.count }, (_, i) => ({
      angle: ((i * 137.5) % 360) * (Math.PI / 180),
      rad: 0.10 + ((i * 29) % 50) / 100,
      speed: 0.45 + ((i * 17) % 35) / 50,
      phase: (i * 0.27) % 1,
      scale: 0.55 + ((i * 13) % 10) * 0.08,
    }));

    const emulsionSeeds = Array.from({ length: vessel.emulsionDroplets.count }, (_, i) => ({
      angle: ((i * 149.7) % 360) * (Math.PI / 180),
      rad: 0.14 + ((i * 31) % 46) / 100,
      speed: 0.55 + ((i * 13) % 25) / 40,
      bobPhase: (i * 0.43) % (Math.PI * 2),
      scale: 0.55 + ((i * 7) % 8) * 0.11,
      depthBias: ((i * 19) % 100) / 100,
    }));

    const splashSeeds = Array.from({ length: vessel.splashDroplets.count }, (_, i) => ({
      angle: ((i * 113.1) % 360) * (Math.PI / 180),
      speedR: 0.55 + ((i * 23) % 30) / 45,
      speedY: 1.55 + ((i * 19) % 25) / 22,
      phase: (i * 0.17) % 1,
      scale: 0.65 + ((i * 11) % 10) * 0.08,
    }));

    const vaporSeeds = Array.from({ length: vessel.vapor.count }, (_, i) => ({
      angle: ((i * 97.3) % 360) * (Math.PI / 180),
      rad: 0.08 + ((i * 19) % 34) / 100,
      speed: 0.34 + ((i * 11) % 25) / 80,
      phase: (i * 0.19) % 1,
    }));

    // Pointer event handlers (for seamless mouse/touch interaction)
    const updateNdcFromClient = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickBottleAtNdc = (x: number, y: number): BottleHandle | null => {
      ndc.set(x, y);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      if (hits.length === 0) return null;
      const id = hits[0].object.userData.reagentId as ReagentId | undefined;
      return bottles.find((b) => b.reagent.id === id) ?? null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (handInputRef.current.active) return;
      updateNdcFromClient(e.clientX, e.clientY);

      if (pointerDown && grabbedBottle) {
        if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 10) {
          pointerMoved = true;
        }
        raycaster.setFromCamera(ndc, camera);
        raycaster.ray.intersectPlane(dragPlane, dragPoint);
        grabbedBottle.group.position.x = THREE.MathUtils.clamp(dragPoint.x, -4.6, 4.6);
        grabbedBottle.group.position.y = THREE.MathUtils.clamp(dragPoint.y - 0.55, 0.25, 3.6);
        grabbedBottle.group.position.z = THREE.MathUtils.lerp(
          grabbedBottle.group.position.z,
          currentVesselZ + 0.08,
          0.35,
        );
        return;
      }

      const found = pickBottleAtNdc(ndc.x, ndc.y);
      if (found !== hoveredBottle) {
        hoveredBottle = found;
        propsRef.current.onHoverReagent(found ? found.reagent.id : null);
        renderer.domElement.style.cursor = found ? 'grab' : 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (handInputRef.current.active) return;
      updateNdcFromClient(e.clientX, e.clientY);
      const found = pickBottleAtNdc(ndc.x, ndc.y);
      if (found) {
        pointerDown = true;
        pointerDownAt = performance.now();
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        pointerMoved = false;
        autoPourState = null;
        grabbedBottle = found;
        renderer.domElement.style.cursor = 'grabbing';
        renderer.domElement.setPointerCapture(e.pointerId);
        propsRef.current.onGrabReagent(found.reagent.id);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      if (grabbedBottle) {
        const tapDuration = performance.now() - pointerDownAt;
        // Quick tap without dragging opens the 3D molecule structure viewer for this bottle
        if (!pointerMoved && tapDuration < 260) {
          propsRef.current.onInspectMolecule(grabbedBottle.reagent.id);
        } else {
          // Only pour on release if the user actually dragged the bottle directly above the beaker mouth
          const horizDist = Math.hypot(
            grabbedBottle.group.position.x,
            grabbedBottle.group.position.z - currentVesselZ,
          );
          const dy = grabbedBottle.group.position.y;
          if (horizDist < 1.65 && dy > 1.35 && grabbedBottle.pourCooldown <= 0) {
            grabbedBottle.pourCooldown = 0.5;
            propsRef.current.onPourReagent(grabbedBottle.reagent.id);
          }
        }
        grabbedBottle = null;
        propsRef.current.onGrabReagent(null);
      }
      renderer.domElement.style.cursor = hoveredBottle ? 'grab' : 'default';
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    // Handle context loss safely
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / Math.max(1, h);
      applyResponsiveFraming(aspect, bottles.length || propsRef.current.reagentIds.length);
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    onResize();

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let smoothBottomHeight = 0.01;
    let smoothTopHeight = 0.0;
    const prevColor = new THREE.Color(0xbae6fd);
    const targetColor = new THREE.Color();
    const prevTopColor = new THREE.Color(0xfacc15);
    const splashColor = new THREE.Color(0xe0f2fe);
    let wasHandPinching = false;
    let handGrabbedBottle: BottleHandle | null = null;
    // Physical slosh spring-damper state for realistic liquid inertia
    let sloshX = 0;
    let sloshZ = 0;
    let sloshVx = 0;
    let sloshVz = 0;
    let pourSplashFade = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      const {
        evaluation: evalState,
        temperatureC: tempC,
        heaterOn: isHeating,
        stirIntensity: stir,
        arActive: isAr,
      } = propsRef.current;

      // Toggle transparent AR backdrop vs studio slate tabletop
      if (isAr) {
        renderer.setClearColor(0x000000, 0);
        scene.fog = null;
        benchMesh.visible = false;
        reticleMat.opacity = 0.65;
        arReticle.rotation.z += dt * 0.12;
      } else {
        renderer.setClearColor(0x0d1420, 1);
        if (!scene.fog) scene.fog = new THREE.FogExp2(0x0d1420, 0.042);
        benchMesh.visible = true;
        reticleMat.opacity = 0;
      }

      // Handle live MediaPipe Hand Tracking AR controls
      const hand = handInputRef.current;
      if (hand.active) {
        const hx = hand.state.cursorX * 2 - 1;
        const hy = -(hand.state.cursorY * 2 - 1);

        // Place 3D hand reticle cursor in front plane
        ndc.set(hx, hy);
        raycaster.setFromCamera(ndc, camera);
        raycaster.ray.intersectPlane(dragPlane, _vec3);
        handCursor.position.lerp(_vec3, 0.45);
        handCursor.lookAt(camera.position);
        handCursorMat.opacity = 0.85;
        handCursorMat.color.setHex(
          hand.state.isTwoFingers
            ? 0xf97316
            : hand.state.isFist
              ? 0xf59e0b
              : hand.state.isPinching
                ? 0x10b981
                : 0x38bdf8,
        );

        // Two-finger (victory) gesture toggles heater ON/OFF after a short steady hold to avoid flickers
        if (hand.state.isTwoFingers) {
          twoFingersHeldMs += dt * 1000;
          if (!twoFingersToggled && twoFingersHeldMs >= 350 && now - lastHeaterToggle > 1200) {
            twoFingersToggled = true;
            lastHeaterToggle = now;
            propsRef.current.onToggleHeater();
          }
        } else {
          twoFingersHeldMs = 0;
          twoFingersToggled = false;
        }

        // Fist gesture stirs the reaction vessel!
        if (hand.state.isFist && now - lastStirPulse > 450) {
          lastStirPulse = now;
          propsRef.current.onStirPulse();
        }

        // Deliberate horizontal hand shake stirs the solution even when not holding a bottle
        if (!hand.state.isPinching) {
          const res = updateHorizontalShake(shakeState, hand.state.cursorX, dt * 1000);
          shakeState = res.next;
          if (res.triggered && now - lastStirPulse > 500) {
            lastStirPulse = now;
            propsRef.current.onStirPulse();
          }
        }

        // Open 5-finger palm held steady ~1.0s resets the reaction flask cleanly
        if (hand.state.isOpenPalm) {
          openPalmHeldMs += dt * 1000;
          const prog = Math.min(1, openPalmHeldMs / 1000);
          if (Math.abs(prog - lastReportedPalmProg) > 0.08 || prog === 1) {
            lastReportedPalmProg = prog;
            propsRef.current.onOpenPalmProgress?.(prog);
          }
          if (!openPalmTriggered && openPalmHeldMs >= 1000 && now - lastResetAt > 2000) {
            openPalmTriggered = true;
            lastResetAt = now;
            propsRef.current.onResetFlask();
            propsRef.current.onOpenPalmProgress?.(0);
          }
        } else {
          openPalmHeldMs = 0;
          openPalmTriggered = false;
          if (lastReportedPalmProg !== 0) {
            lastReportedPalmProg = 0;
            propsRef.current.onOpenPalmProgress?.(0);
          }
        }

        // Pinch start -> grab closest bottle near cursor using 2D screen-space fallback across all row depths
        if (hand.state.isPinching && !wasHandPinching) {
          let found = pickBottleAtNdc(hx, hy);
          if (!found) {
            let minNdcDist = 0.28;
            for (const b of bottles) {
              _vec3b.copy(b.group.position);
              _vec3b.y += 0.85;
              _vec3b.project(camera);
              const d = Math.hypot(_vec3b.x - hx, _vec3b.y - hy);
              if (d < minNdcDist) {
                minNdcDist = d;
                found = b;
              }
            }
          }
          if (found) {
            autoPourState = null;
            handGrabbedBottle = found;
            propsRef.current.onGrabReagent(found.reagent.id);
          }
        }

        // Pinch hold -> bottle follows the user's hand directly (never auto-teleports up to the beaker!)
        if (hand.state.isPinching && handGrabbedBottle) {
          handGrabbedBottle.group.position.x = THREE.MathUtils.damp(
            handGrabbedBottle.group.position.x,
            THREE.MathUtils.clamp(_vec3.x, -4.6, 4.6),
            12,
            dt,
          );
          handGrabbedBottle.group.position.y = THREE.MathUtils.damp(
            handGrabbedBottle.group.position.y,
            THREE.MathUtils.clamp(_vec3.y - 0.5, 0.25, 3.6),
            12,
            dt,
          );
          handGrabbedBottle.group.position.z = THREE.MathUtils.damp(
            handGrabbedBottle.group.position.z,
            currentVesselZ + 0.08,
            10,
            dt,
          );
        }

        // Pinch release -> gently return bottle to shelf (no surprise auto-pour teleport)
        if (!hand.state.isPinching && wasHandPinching && handGrabbedBottle) {
          handGrabbedBottle = null;
          propsRef.current.onGrabReagent(null);
        }

        wasHandPinching = hand.state.isPinching;
      } else {
        handCursorMat.opacity = 0;
        twoFingersHeldMs = 0;
        twoFingersToggled = false;
        openPalmHeldMs = 0;
        openPalmTriggered = false;
        if (lastReportedPalmProg !== 0) {
          lastReportedPalmProg = 0;
          propsRef.current.onOpenPalmProgress?.(0);
        }
        if (handGrabbedBottle) {
          handGrabbedBottle = null;
          propsRef.current.onGrabReagent(null);
        }
        wasHandPinching = false;
      }

      // Active pouring bottle tracking
      let pouringBottle: BottleHandle | null = null;

      // Update each bottle smoothly (spring return to rack, hover ring, tilt & pour!)
      for (const b of bottles) {
        b.pourCooldown = Math.max(0, b.pourCooldown - dt);
        const isUserGrabbed = b === grabbedBottle || b === handGrabbedBottle;
        const isAutoPour = autoPourState?.bottle === b;
        const isHovered = b === hoveredBottle;

        let targetTilt = 0;
        let capLift = 0;

        if (isAutoPour && autoPourState) {
          const p = (now - autoPourState.startMs) / autoPourState.durationMs;
          const sideSign = b.homePos.x >= 0 ? 1 : -1;
          const targetZ = currentVesselZ + 0.08;
          // Arc smoothly over beaker -> tilt & pour -> return
          if (p < 0.25) {
            const k = THREE.MathUtils.smoothstep(p, 0, 0.25);
            b.group.position.x = THREE.MathUtils.lerp(b.homePos.x, sideSign * 1.15, k);
            b.group.position.y = THREE.MathUtils.lerp(b.homePos.y, 2.55, k);
            b.group.position.z = THREE.MathUtils.lerp(b.homePos.z, targetZ, k);
            capLift = k * 0.45;
          } else if (p < 0.72) {
            b.group.position.x = sideSign * 1.08;
            b.group.position.y = 2.52;
            b.group.position.z = targetZ;
            targetTilt = sideSign * 1.12;
            capLift = 0.52;
            pouringBottle = b;
            if (!autoPourState.poured && p > 0.30) {
              autoPourState.poured = true;
              propsRef.current.onPourReagent(b.reagent.id);
            }
          } else if (p < 1.0) {
            if (!autoPourState.poured) {
              autoPourState.poured = true;
              propsRef.current.onPourReagent(b.reagent.id);
            }
            const k = THREE.MathUtils.smoothstep(p, 0.72, 1.0);
            b.group.position.x = THREE.MathUtils.lerp(sideSign * 1.08, b.homePos.x, k);
            b.group.position.y = THREE.MathUtils.lerp(2.52, b.homePos.y, k);
            b.group.position.z = THREE.MathUtils.lerp(targetZ, b.homePos.z, k);
            capLift = (1 - k) * 0.35;
          } else {
            if (!autoPourState.poured) {
              autoPourState.poured = true;
              propsRef.current.onPourReagent(b.reagent.id);
            }
            autoPourState = null;
          }
        } else if (isUserGrabbed) {
          _vec3b.set(0, 1.45, currentVesselZ).project(camera);
          _vec3.copy(b.group.position);
          _vec3.y += 0.85;
          _vec3.project(camera);
          const ndcDistToVessel = Math.hypot(_vec3.x - _vec3b.x, _vec3.y - _vec3b.y);
          const isHandPourGesture = b === handGrabbedBottle && hand.active && hand.state.gesture === 'pour';

          if (
            shouldPourBottle({
              bottleX: b.group.position.x,
              bottleY: b.group.position.y,
              bottleZ: b.group.position.z,
              vesselZ: currentVesselZ,
              ndcDistToVessel,
              isHandPourGesture,
            })
          ) {
            // Pour directly from where the user holds the bottle over the beaker — do NOT force-move X or Y!
            const sideSign = b.group.position.x >= 0 ? 1 : -1;
            const handTiltBias = hand.active ? Math.abs(hand.state.tiltAngleRad) * 0.35 : 0;
            targetTilt = sideSign * Math.min(1.22, 1.05 + handTiltBias);
            capLift = 0.5;
            pouringBottle = b;
            if (b.pourCooldown <= 0) {
              b.pourCooldown = 0.82;
              propsRef.current.onPourReagent(b.reagent.id);
            }
          } else {
            capLift = 0.12;
          }
        } else {
          // Spring return cleanly to home slot
          b.group.position.x = THREE.MathUtils.damp(b.group.position.x, b.homePos.x, 7.5, dt);
          b.group.position.y = THREE.MathUtils.damp(b.group.position.y, b.homePos.y, 7.5, dt);
          b.group.position.z = THREE.MathUtils.damp(b.group.position.z, b.homePos.z, 7.5, dt);
          const homeYaw = isPortraitViewport(currentAspect)
            ? -b.homePos.x * 0.08
            : Math.atan2(-b.homePos.x, 9.2 - b.homePos.z) * 0.42;
          b.group.rotation.y = THREE.MathUtils.damp(b.group.rotation.y, homeYaw, 8, dt);
        }

        b.tiltAngle = THREE.MathUtils.damp(b.tiltAngle, targetTilt, 10, dt);
        b.group.rotation.z = b.tiltAngle;
        b.capGroup.position.y = capLift > 0.02 ? 1.60 + capLift : 1.60;
        b.capGroup.visible = capLift < 0.25;

        // Project crisp Retina HTML label cleanly over the front belly of each 3D bottle (zero WebGL mipmap blur!)
        const labelEl = labelRefs.current.get(b.reagent.id);
        if (labelEl) {
          const isPouring = Math.abs(b.tiltAngle) > 0.48 || b === pouringBottle;
          _vec3.set(0, 0.52, 0);
          b.group.localToWorld(_vec3);
          _vec3.project(camera);
          if (_vec3.z > 1 || _vec3.z < -1) {
            labelEl.style.opacity = '0';
          } else {
            const viewW = container.clientWidth || window.innerWidth;
            const viewH = container.clientHeight || window.innerHeight;
            const px = (_vec3.x * 0.5 + 0.5) * viewW;
            const py = (-_vec3.y * 0.5 + 0.5) * viewH;
            labelEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
            labelEl.style.opacity = isPouring ? '0.92' : '1';
            labelEl.style.zIndex = String(Math.round((b.group.position.z + 10) * 10) + (isUserGrabbed || isPouring ? 500 : 0));
          }
        }

        // Subtle lift ring & contact shadow attenuation when elevated
        const ringMat = b.highlightRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = THREE.MathUtils.damp(
          ringMat.opacity,
          isUserGrabbed ? 0.9 : isHovered ? 0.55 : 0.0,
          10,
          dt,
        );
        const shadowMat = b.shadowMesh.material as THREE.MeshBasicMaterial;
        shadowMat.opacity = THREE.MathUtils.clamp(0.72 - b.group.position.y * 0.25, 0.1, 0.72);
      }

      // Update pouring liquid stream mesh between bottle mouth and beaker liquid surface
      const liquidSurfaceWorldY = 0.44 + smoothBottomHeight + smoothTopHeight;
      if (pouringBottle) {
        _vec3.copy(pouringBottle.mouthLocalPos);
        pouringBottle.group.localToWorld(_vec3);
        _vec3b.set(0, Math.max(0.54, liquidSurfaceWorldY), currentVesselZ);

        const streamLen = Math.max(0.2, _vec3.distanceTo(_vec3b));
        const pulse = 1 + Math.sin(elapsedTotal * 32) * 0.14;
        streamMesh.position.copy(_vec3);
        _quat.setFromUnitVectors(_up, _vec3.clone().sub(_vec3b).normalize());
        streamMesh.quaternion.copy(_quat);
        streamMesh.scale.set(pulse, streamLen, pulse);
        streamMat.color.set(pouringBottle.reagent.liquidColor);
        streamMat.opacity = Math.max(0.62, pouringBottle.reagent.liquidOpacity);
        streamMesh.visible = true;

        splashColor.set(pouringBottle.reagent.liquidColor);
        pourSplashFade = 1;
        // Excite physical slosh wave from the side the bottle pours from
        const sideImpulse = pouringBottle.group.position.x >= 0 ? -1 : 1;
        sloshVx += sideImpulse * dt * 1.15;
        sloshVz += Math.sin(elapsedTotal * 14) * dt * 0.42;
      } else {
        streamMesh.visible = false;
        pourSplashFade = Math.max(0, pourSplashFade - dt * 2.4);
      }

      // Highlight vessel drop ring when dragging a bottle over it
      const dropRingMat = vessel.dropZoneRing.material as THREE.MeshBasicMaterial;
      const anyGrabbed = grabbedBottle || handGrabbedBottle;
      dropRingMat.opacity = THREE.MathUtils.damp(
        dropRingMat.opacity,
        anyGrabbed ? 0.72 : 0.18,
        8,
        dt,
      );

      // Update hotplate LED readout and ceramic heating glow
      vessel.hotplateDisplay.update(tempC, isHeating);
      const heatGlow = THREE.MathUtils.clamp((tempC - 30) / 55, 0, 1);
      vessel.hotplateGlowMat.emissiveIntensity = heatGlow * 1.65;
      heaterLight.intensity = heatGlow * 3.8;

      // Update 3D thermometer fluid column height & color (blue cold -> amber warm -> red hot)
      const thermNorm = THREE.MathUtils.clamp((tempC - 20) / 70, 0, 1);
      vessel.thermometerColumn.scale.y = 0.22 + thermNorm * 1.48;
      if (thermNorm < 0.5) {
        targetColor.set(0x38bdf8).lerp(new THREE.Color(0xf59e0b), thermNorm * 2);
      } else {
        targetColor.set(0xf59e0b).lerp(new THREE.Color(0xef4444), (thermNorm - 0.5) * 2);
      }
      vessel.thermometerMat.color.copy(targetColor);
      vessel.thermometerMat.emissive.copy(targetColor);
      vessel.thermometerMat.emissiveIntensity = 0.35 + thermNorm * 0.65;

      // Spin magnetic stir rod faster when stirring or boiling
      const stirSpeed = 1.2 + stir * 16 + (tempC > 65 ? 3.5 : 0);
      vessel.stirRod.rotation.y += dt * stirSpeed;

      // Update dual liquid layer heights, slosh physics, and smooth color interpolation inside reaction vessel
      const vesselBaseY = 0.44;
      const totalHeight = Math.min(1.56, (evalState.totalVolumeMl / 120) * 1.56);
      const targetBottomH = evalState.topLayer
        ? totalHeight * evalState.bottomLayer.fraction
        : totalHeight;
      const targetTopH = evalState.topLayer
        ? totalHeight * evalState.topLayer.fraction
        : 0;

      smoothBottomHeight = THREE.MathUtils.damp(smoothBottomHeight, targetBottomH, 6.5, dt);
      smoothTopHeight = THREE.MathUtils.damp(smoothTopHeight, targetTopH, 6.5, dt);

      const liquidHeight = smoothBottomHeight + smoothTopHeight;
      const liquidTop = vesselBaseY + liquidHeight;

      // Excite slosh spring-damper with stirring, thermal boil agitation & fizzing
      const boilAgitation = tempC > 55 ? THREE.MathUtils.clamp((tempC - 55) / 35, 0, 1) : 0;
      const waveDrive = stir * 0.65 + boilAgitation * 0.35 + evalState.bubbleIntensity * 0.25;
      if (waveDrive > 0.02 && liquidHeight > 0.08) {
        sloshVx += Math.sin(elapsedTotal * (5.2 + stir * 5.5)) * waveDrive * dt * 1.1;
        sloshVz += Math.cos(elapsedTotal * (4.7 + stir * 4.8)) * waveDrive * dt * 1.1;
      }
      const kSpring = 24;
      const kDamp = 4.8;
      sloshVx += (-kSpring * sloshX - kDamp * sloshVx) * dt;
      sloshVz += (-kSpring * sloshZ - kDamp * sloshVz) * dt;
      sloshX = THREE.MathUtils.clamp(sloshX + sloshVx * dt, -0.105, 0.105);
      sloshZ = THREE.MathUtils.clamp(sloshZ + sloshVz * dt, -0.105, 0.105);
      // Scale tilt slightly down at high fill levels so the liquid rim stays cleanly inside the glass wall
      const tiltGain = THREE.MathUtils.clamp(1.2 - liquidHeight * 0.32, 0.42, 1.05);
      vessel.liquidGroup.rotation.x = sloshZ * tiltGain;
      vessel.liquidGroup.rotation.z = sloshX * tiltGain;

      // Subtle concentric vortex depression wave when stirring vigorously
      const surfaceWaveBreath = 1 + Math.sin(elapsedTotal * (4.2 + stir * 6.0)) * (0.004 + stir * 0.012);

      if (smoothBottomHeight > 0.015) {
        vessel.bottomLiquid.visible = true;
        vessel.bottomLiquid.scale.set(1, smoothBottomHeight, 1);
        targetColor.set(evalState.bottomLayer.color);
        prevColor.lerp(targetColor, Math.min(1, dt * 5));
        vessel.bottomMat.color.copy(prevColor);
        vessel.bottomMat.opacity = THREE.MathUtils.damp(
          vessel.bottomMat.opacity,
          evalState.bottomLayer.opacity,
          5,
          dt,
        );
        vessel.bottomMeniscus.visible = true;
        vessel.bottomMeniscus.position.y = smoothBottomHeight + 0.005;
        vessel.bottomMeniscus.scale.set(surfaceWaveBreath, surfaceWaveBreath, 1);
        vessel.bottomMeniscusMat.color.copy(prevColor).offsetHSL(0, 0, 0.08 + stir * 0.05);
      } else {
        vessel.bottomLiquid.visible = false;
        vessel.bottomMeniscus.visible = false;
      }

      if (smoothTopHeight > 0.015 && evalState.topLayer) {
        vessel.topLiquid.visible = true;
        vessel.topLiquid.position.y = smoothBottomHeight + 0.006;
        vessel.topLiquid.scale.set(1, smoothTopHeight, 1);
        targetColor.set(evalState.topLayer.color);
        prevTopColor.lerp(targetColor, Math.min(1, dt * 5));
        vessel.topMat.color.copy(prevTopColor);
        vessel.topMat.opacity = THREE.MathUtils.damp(
          vessel.topMat.opacity,
          evalState.topLayer.opacity,
          5,
          dt,
        );
        vessel.topMeniscus.visible = true;
        vessel.topMeniscus.position.y = liquidHeight + 0.012;
        vessel.topMeniscus.scale.set(surfaceWaveBreath, surfaceWaveBreath, 1);
        vessel.topMeniscusMat.color.copy(prevTopColor).offsetHSL(0, 0, 0.08 + stir * 0.05);
      } else {
        vessel.topLiquid.visible = false;
        vessel.topMeniscus.visible = false;
      }

      // Concentric surface ripple rings (driven by pour impact, magnetic stirring, or boiling bubbles)
      const rippleStrength = Math.max(pourSplashFade, stir * 1.0, boilAgitation * 0.85, evalState.bubbleIntensity * 0.65);
      if (rippleStrength > 0.06 && liquidHeight > 0.05) {
        const rippleColorHex = evalState.topLayer ? evalState.topLayer.color : evalState.bottomLayer.color;
        for (let i = 0; i < vessel.rippleRings.length; i++) {
          const ring = vessel.rippleRings[i];
          const phase = (elapsedTotal * (0.95 + pourSplashFade * 0.9 + stir * 0.7) + i / vessel.rippleRings.length) % 1;
          ring.visible = true;
          ring.position.set(0, liquidHeight + 0.024, 0);
          const s = 0.55 + phase * 3.6;
          ring.scale.set(s, s, 1);
          const rMat = ring.material as THREE.MeshBasicMaterial;
          rMat.color.set(rippleColorHex).lerp(_whiteColor, 0.55);
          rMat.opacity = Math.sin(phase * Math.PI) * Math.min(0.88, rippleStrength * 0.85);
        }
      } else {
        for (const ring of vessel.rippleRings) {
          ring.visible = false;
        }
      }

      // Soap foam & solid salted-out soap cake layer (lipid saponification + NaCl bão hòa!)
      const foamTarget = evalState.foamAmount;
      if (foamTarget > 0.05) {
        vessel.foamGroup.visible = true;
        const bob = Math.sin(elapsedTotal * 3.2) * (0.01 + stir * 0.025);
        vessel.foamGroup.position.y = liquidHeight + 0.02 + bob;
        vessel.foamGroup.rotation.y += dt * (evalState.phase === 'salted_soap' ? 0.05 : 0.25 + stir * 2.5);
        const s = evalState.phase === 'salted_soap' ? 1.18 : 0.55 + foamTarget * 0.55;
        vessel.foamGroup.scale.set(1.0, s, 1.0);
        vessel.foamMat.opacity = evalState.phase === 'salted_soap' ? 0.98 : Math.min(0.95, foamTarget * 1.1);
      } else {
        vessel.foamGroup.visible = false;
      }

      // Creamy solid soap disc floating clearly on top when salted out with NaCl bão hòa
      if (evalState.phase === 'salted_soap' && liquidHeight > 0.14) {
        vessel.soapCrustMesh.visible = true;
        vessel.soapCrustMesh.position.y = liquidHeight - 0.02 + Math.sin(elapsedTotal * 2.2) * 0.008;
        vessel.soapCrustMat.opacity = THREE.MathUtils.damp(vessel.soapCrustMat.opacity, 0.96, 5, dt);
      } else {
        vessel.soapCrustMat.opacity = THREE.MathUtils.damp(vessel.soapCrustMat.opacity, 0, 8, dt);
        if (vessel.soapCrustMat.opacity < 0.02) vessel.soapCrustMesh.visible = false;
      }

      // Swirling emulsion / oil droplets near the phase interface
      const emulsionActive =
        liquidHeight > 0.16 &&
        (Boolean(evalState.topLayer) ||
          evalState.foamAmount > 0.08 ||
          evalState.activeReaction === 'hydrogenation' ||
          evalState.activeReaction === 'lipid_saponification');
      if (emulsionActive) {
        vessel.emulsionDroplets.visible = true;
        vessel.emulsionMat.color.copy(evalState.topLayer ? prevTopColor : prevColor).offsetHSL(0, 0, 0.06);
        const interfaceY = evalState.topLayer ? smoothBottomHeight : liquidHeight * 0.62;
        const swirlSpread = 0.06 + stir * 0.34 + boilAgitation * 0.16;
        for (let i = 0; i < emulsionSeeds.length; i++) {
          const seed = emulsionSeeds[i];
          const swirl = elapsedTotal * (seed.speed * (0.7 + stir * 4.2)) + seed.angle;
          const radial = Math.min(0.58, seed.rad * (0.75 + stir * 0.35));
          const ex = Math.cos(swirl) * radial;
          const ez = Math.sin(swirl) * radial;
          const bobY = Math.sin(elapsedTotal * 2.8 + seed.bobPhase) * swirlSpread;
          const ey = THREE.MathUtils.clamp(
            interfaceY + (seed.depthBias - 0.5) * swirlSpread + bobY,
            0.08,
            Math.max(0.12, liquidHeight - 0.06),
          );
          _vec3.set(ex, ey, ez);
          _scale.setScalar(seed.scale * (0.75 + stir * 0.28));
          _quat.identity();
          _mat4.compose(_vec3, _quat, _scale);
          vessel.emulsionDroplets.setMatrixAt(i, _mat4);
        }
        vessel.emulsionDroplets.instanceMatrix.needsUpdate = true;
      } else {
        vessel.emulsionDroplets.visible = false;
      }

      // Pour impact parabolic splash droplets (mounted on vessel.group so gravity acts straight down)
      if (pourSplashFade > 0.04) {
        vessel.splashDroplets.visible = true;
        vessel.splashMat.color.copy(splashColor);
        vessel.splashMat.opacity = Math.min(0.9, pourSplashFade * 0.92);
        const impactY = Math.max(vesselBaseY + 0.08, liquidTop + 0.02);
        for (let i = 0; i < splashSeeds.length; i++) {
          const seed = splashSeeds[i];
          const t = (seed.phase + elapsedTotal * 2.2) % 1;
          const r = seed.speedR * t * 0.52;
          const sx = Math.cos(seed.angle + elapsedTotal * 0.6) * r;
          const sz = Math.sin(seed.angle + elapsedTotal * 0.6) * r;
          // Gravity parabola y = v0*t - 0.5*g*t^2
          const sy = impactY + Math.max(0, (seed.speedY * t - 3.9 * t * t) * 0.45);
          const s = seed.scale * (1 - t * 0.55) * Math.min(1, pourSplashFade * 1.4);
          _vec3.set(sx, sy, sz);
          _scale.setScalar(s);
          _quat.identity();
          _mat4.compose(_vec3, _quat, _scale);
          vessel.splashDroplets.setMatrixAt(i, _mat4);
        }
        vessel.splashDroplets.instanceMatrix.needsUpdate = true;
      } else {
        vessel.splashDroplets.visible = false;
      }

      // Rising reaction bubbles inside liquid column (local coordinates inside liquidGroup)
      const activeBubbles = Math.max(evalState.bubbleIntensity, boilAgitation * 0.65);
      if (activeBubbles > 0.04 && liquidHeight > 0.1) {
        vessel.bubbles.visible = true;
        for (let i = 0; i < bubbleSeeds.length; i++) {
          const seed = bubbleSeeds[i];
          const t = (seed.phase + elapsedTotal * seed.speed * (0.6 + activeBubbles + boilAgitation * 0.8)) % 1;
          const swirl = elapsedTotal * (0.9 + stir * 5.8 + boilAgitation * 1.8) + seed.angle;
          const jitter = Math.sin(elapsedTotal * 12 + i) * boilAgitation * 0.03;
          const bx = Math.cos(swirl) * seed.rad + jitter;
          const bz = Math.sin(swirl) * seed.rad + jitter;
          const by = 0.04 + t * Math.max(0.08, liquidHeight - 0.08);
          const s = i / bubbleSeeds.length < activeBubbles ? seed.scale * (0.7 + t * 0.5) : 0;
          _vec3.set(bx, by, bz);
          _scale.setScalar(s);
          _quat.identity();
          _mat4.compose(_vec3, _quat, _scale);
          vessel.bubbles.setMatrixAt(i, _mat4);
        }
        vessel.bubbles.instanceMatrix.needsUpdate = true;
      } else {
        vessel.bubbles.visible = false;
      }

      // Aromatic ester vapor / steam puffs rising out of the beaker mouth
      const vaporStrength = evalState.vaporIntensity;
      if (vaporStrength > 0.05) {
        vessel.vapor.visible = true;
        targetColor.set(evalState.vaporTint ?? '#f1f5f9');
        vessel.vaporMat.color.lerp(targetColor, Math.min(1, dt * 4));
        for (let i = 0; i < vaporSeeds.length; i++) {
          const seed = vaporSeeds[i];
          const t = (seed.phase + elapsedTotal * seed.speed) % 1;
          const bx = Math.cos(seed.angle + t * 1.8) * (seed.rad + t * 0.36);
          const bz = Math.sin(seed.angle + t * 1.8) * (seed.rad + t * 0.36);
          const by = Math.max(liquidTop + 0.1, 1.95) + t * 1.8;
          const s =
            i / vaporSeeds.length < vaporStrength
              ? Math.sin(t * Math.PI) * (0.55 + t * 1.15)
              : 0;
          _vec3.set(bx, by, bz);
          _scale.setScalar(s);
          _quat.copy(camera.quaternion);
          _mat4.compose(_vec3, _quat, _scale);
          vessel.vapor.setMatrixAt(i, _mat4);
        }
        vessel.vapor.instanceMatrix.needsUpdate = true;
      } else {
        vessel.vapor.visible = false;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      for (const b of bottles) b.dispose();
      vessel.dispose();
      slateMap.dispose();
      slateBump.dispose();
      benchGeo.dispose();
      benchMat.dispose();
      reticleTex.dispose();
      reticleGeo.dispose();
      reticleMat.dispose();
      streamGeo.dispose();
      streamMat.dispose();
      handCursorGeo.dispose();
      handCursorMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isCrowded = reagentIds.length >= 7;
  const mobileShortNames: Partial<Record<ReagentId, string>> = {
    NACL: 'NaCl (bh)',
    ISOAMYL_OH: 'Isoamyl OH',
    BENZYL_OH: 'Benzyl OH',
    BUTYRIC_ACID: 'A. butyric',
    CH3COOH: 'A. axetic',
    C2H5OH: 'A. etylic',
    H2SO4: 'H₂SO₄ đặc',
  };

  return (
    <>
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />
      {/* Crisp high-DPI clickable HTML reagent labels projected smoothly onto each 3D bottle */}
      <div
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
      >
        {reagentIds.map((id) => {
          const r = REAGENTS[id];
          if (!r) return null;
          const compactName = isCrowded ? (mobileShortNames[r.id] ?? r.shortName) : r.shortName;
          return (
            <button
              key={id}
              type="button"
              ref={(el) => {
                if (el) labelRefs.current.set(id, el);
                else labelRefs.current.delete(id);
              }}
              onClick={() => onInspectMolecule(id)}
              title={`Xem mô hình phân tử 3D: ${r.shortName} (${r.formula})`}
              aria-label={`Xem cấu trúc phân tử 3D của ${r.shortName}`}
              className={`pointer-events-auto absolute left-0 top-0 flex cursor-pointer flex-col items-center rounded-md border text-center shadow-md transition-opacity duration-150 will-change-transform hover:brightness-125 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                isCrowded ? 'px-[3px] py-[2px] md:px-2 md:py-[3px]' : 'px-1.5 py-[2px] md:px-2.5 md:py-[4px]'
              }`}
              style={{
                opacity: 0,
                backgroundColor: 'rgba(10, 16, 28, 0.96)',
                borderColor: r.labelAccent,
              }}
            >
              <span
                className={`whitespace-nowrap font-bold leading-[1.15] text-white ${
                  isCrowded ? 'text-[8.2px] tracking-[-0.02em] md:text-[11.5px] md:tracking-normal' : 'text-[10.5px] md:text-[12.5px]'
                }`}
              >
                <span className="md:hidden">{compactName}</span>
                <span className="hidden md:inline">{r.shortName}</span>
              </span>
              <span
                className={`whitespace-nowrap font-mono font-semibold leading-[1.15] text-sky-200 ${
                  isCrowded
                    ? 'hidden md:block md:text-[9.5px]'
                    : r.formula.length > 12
                      ? 'hidden md:block md:text-[9.5px]'
                      : 'text-[8.5px] md:text-[10.5px]'
                }`}
              >
                {r.formula}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
