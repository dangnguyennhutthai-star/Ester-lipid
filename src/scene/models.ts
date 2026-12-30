import * as THREE from 'three';
import type { ReagentSpec } from '../chemistry/data';
import {
  createBottleLabelTexture,
  createContactShadowTexture,
  createFlaskScaleTexture,
  createHotplateDisplay,
  createSteamPuffTexture,
} from './textures';

export interface BottleHandle {
  reagent: ReagentSpec;
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidMesh: THREE.Mesh;
  capGroup: THREE.Group;
  highlightRing: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  mouthLocalPos: THREE.Vector3;
  currentScale: number;
  tiltAngle: number;
  pourCooldown: number;
  dispose: () => void;
}

export interface ReactionVesselHandle {
  group: THREE.Group;
  liquidGroup: THREE.Group;
  bottomLiquid: THREE.Mesh;
  bottomMat: THREE.MeshPhysicalMaterial;
  bottomMeniscus: THREE.Mesh;
  bottomMeniscusMat: THREE.MeshPhysicalMaterial;
  topLiquid: THREE.Mesh;
  topMat: THREE.MeshPhysicalMaterial;
  topMeniscus: THREE.Mesh;
  topMeniscusMat: THREE.MeshPhysicalMaterial;
  foamGroup: THREE.Group;
  foamMat: THREE.MeshStandardMaterial;
  soapCrustMesh: THREE.Mesh;
  soapCrustMat: THREE.MeshStandardMaterial;
  bubbles: THREE.InstancedMesh;
  emulsionDroplets: THREE.InstancedMesh;
  emulsionMat: THREE.MeshPhysicalMaterial;
  splashDroplets: THREE.InstancedMesh;
  splashMat: THREE.MeshPhysicalMaterial;
  rippleRings: THREE.Mesh[];
  vapor: THREE.InstancedMesh;
  vaporMat: THREE.MeshBasicMaterial;
  thermometerColumn: THREE.Mesh;
  thermometerMat: THREE.MeshStandardMaterial;
  stirRod: THREE.Mesh;
  hotplateGlowMat: THREE.MeshStandardMaterial;
  hotplateDisplay: ReturnType<typeof createHotplateDisplay>;
  dropZoneRing: THREE.Mesh;
  liquidCenterWorld: THREE.Vector3;
  dispose: () => void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

export function buildReagentBottle(
  reagent: ReagentSpec,
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
  maxAniso: number,
): BottleHandle {
  const group = new THREE.Group();
  group.position.copy(homePos);
  group.name = `bottle_${reagent.id}`;

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. LatheGeometry borosilicate bottle body (pivoted cleanly at y = 0)
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.35, 0.0),
    new THREE.Vector2(0.41, 0.06),
    new THREE.Vector2(0.41, 0.94),
    new THREE.Vector2(0.38, 1.07),
    new THREE.Vector2(0.24, 1.24),
    new THREE.Vector2(0.17, 1.34),
    new THREE.Vector2(0.17, 1.54),
    new THREE.Vector2(0.20, 1.57),
    new THREE.Vector2(0.18, 1.60),
    new THREE.Vector2(0.135, 1.58),
  ];
  const glassGeo = new THREE.LatheGeometry(profile, 28);
  const isAmber = reagent.id === 'H2SO4' || reagent.id === 'BR2';
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(reagent.glassTint),
    roughness: isAmber ? 0.14 : 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? (isAmber ? 0.62 : 0.34) : (isAmber ? 0.72 : 0.36),
    transmission: isSoftwareGl ? 0 : (isAmber ? 0.35 : 0.78),
    ior: 1.48,
    thickness: 0.25,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 4;
  glassMesh.castShadow = !isSoftwareGl;
  group.add(glassMesh);
  disposables.push(glassGeo, glassMat);

  // 2. Rolled lip collar accent at bottle mouth
  const lipGeo = new THREE.TorusGeometry(0.175, 0.024, 10, 24);
  const lipMat = new THREE.MeshStandardMaterial({
    color: isAmber ? 0xa16207 : 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.12,
  });
  const lipMesh = new THREE.Mesh(lipGeo, lipMat);
  lipMesh.rotation.x = Math.PI / 2;
  lipMesh.position.y = 1.57;
  group.add(lipMesh);
  disposables.push(lipGeo, lipMat);

  // 3. Screw cap with knurled grip ring (moves up slightly when pouring)
  const capGroup = new THREE.Group();
  capGroup.position.y = 1.60;
  const capBodyGeo = new THREE.CylinderGeometry(0.195, 0.205, 0.22, 24);
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(reagent.capColor),
    roughness: 0.56,
    metalness: 0.08,
  });
  const capBody = new THREE.Mesh(capBodyGeo, capMat);
  capBody.position.y = 0.08;
  capBody.castShadow = !isSoftwareGl;
  capGroup.add(capBody);

  const capBandGeo = new THREE.CylinderGeometry(0.212, 0.212, 0.045, 24);
  const capBandMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.1,
  });
  const capBand = new THREE.Mesh(capBandGeo, capBandMat);
  capBand.position.y = -0.02;
  capGroup.add(capBand);
  group.add(capGroup);
  disposables.push(capBodyGeo, capMat, capBandGeo, capBandMat);

  // 4. Inner chemical liquid column
  const liquidGeo = new THREE.CylinderGeometry(0.365, 0.365, 0.78, 24);
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(reagent.liquidColor),
    roughness: 0.1,
    metalness: 0.02,
    transparent: true,
    opacity: reagent.liquidOpacity,
    clearcoat: 0.65,
    depthWrite: true,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.position.y = 0.44;
  liquidMesh.renderOrder = 2;
  group.add(liquidMesh);
  disposables.push(liquidGeo, liquidMat);

  // Inner meniscus rim highlight
  const meniscusGeo = new THREE.CircleGeometry(0.365, 24);
  const meniscusMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(reagent.liquidColor).offsetHSL(0, 0, 0.14),
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: Math.min(0.95, reagent.liquidOpacity + 0.16),
  });
  const meniscus = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscus.rotation.x = -Math.PI / 2;
  meniscus.position.y = 0.835;
  meniscus.renderOrder = 3;
  group.add(meniscus);
  disposables.push(meniscusGeo, meniscusMat);

  // 5. Curved printed laboratory label (front-facing arc, crisp printed ink)
  const labelTex = createBottleLabelTexture(reagent, maxAniso);
  const labelGeo = new THREE.CylinderGeometry(0.418, 0.418, 0.64, 28, 1, true, -Math.PI * 0.52, Math.PI * 1.04);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    color: 0xffffff,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: labelTex,
    emissiveIntensity: 0.08,
    roughness: 0.78,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = 0.53;
  labelMesh.renderOrder = 5;
  group.add(labelMesh);
  disposables.push(labelTex, labelGeo, labelMat);

  // 6. Soft grounded contact shadow disc & interactive hover highlight ring
  const shadowGeo = new THREE.CircleGeometry(0.56, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getShadowTex(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.008;
  group.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  const ringGeo = new THREE.RingGeometry(0.45, 0.51, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(reagent.labelAccent),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const highlightRing = new THREE.Mesh(ringGeo, ringMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.015;
  group.add(highlightRing);
  disposables.push(ringGeo, ringMat);

  // 7. Simplified invisible raycasting proxy cylinder for fast hover/grab detection
  const hitGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.85, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.position.y = 0.92;
  hitProxy.userData = { reagentId: reagent.id };
  group.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  return {
    reagent,
    group,
    homePos: homePos.clone(),
    liquidMesh,
    capGroup,
    highlightRing,
    shadowMesh,
    hitProxy,
    mouthLocalPos: new THREE.Vector3(0, 1.62, 0),
    currentScale: 1,
    tiltAngle: 0,
    pourCooldown: 0,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildReactionVessel(
  isSoftwareGl: boolean,
  maxAniso: number,
): ReactionVesselHandle {
  const group = new THREE.Group();
  group.name = 'reaction_station';
  const disposables: Array<{ dispose: () => void }> = [];

  // === Part A: Laboratory Digital Heating & Magnetic Stirrer Stand ===
  const baseGeo = new THREE.BoxGeometry(2.35, 0.30, 2.05);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.46,
    metalness: 0.38,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.17;
  baseMesh.castShadow = !isSoftwareGl;
  baseMesh.receiveShadow = !isSoftwareGl;
  group.add(baseMesh);
  disposables.push(baseGeo, baseMat);

  // Rubber feet so unit sits cleanly grounded on tabletop
  const footGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.04, 12);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9, metalness: 0.0 });
  const footOffsets = [
    [-0.95, -0.82],
    [0.95, -0.82],
    [-0.95, 0.82],
    [0.95, 0.82],
  ];
  for (const [fx, fz] of footOffsets) {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.02, fz);
    group.add(foot);
  }
  disposables.push(footGeo, footMat);

  // Metallic bezel collar around ceramic heating plate
  const collarGeo = new THREE.CylinderGeometry(0.92, 0.98, 0.08, 32);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.78,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = 0.35;
  group.add(collar);
  disposables.push(collarGeo, collarMat);

  // Ceramic glowing heating plate
  const plateGeo = new THREE.CylinderGeometry(0.84, 0.84, 0.04, 32);
  const hotplateGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.22,
    metalness: 0.15,
    emissive: new THREE.Color(0xf97316),
    emissiveIntensity: 0.0,
  });
  const plate = new THREE.Mesh(plateGeo, hotplateGlowMat);
  plate.position.y = 0.39;
  group.add(plate);
  disposables.push(plateGeo, hotplateGlowMat);

  // Slanted front control panel & digital LED readout
  const panelGeo = new THREE.PlaneGeometry(0.86, 0.30);
  const hotplateDisplay = createHotplateDisplay();
  const panelMat = new THREE.MeshStandardMaterial({
    map: hotplateDisplay.texture,
    roughness: 0.25,
    metalness: 0.08,
    emissive: new THREE.Color(0x38bdf8),
    emissiveMap: hotplateDisplay.texture,
    emissiveIntensity: 0.55,
  });
  const panel = new THREE.Mesh(panelGeo, panelMat);
  panel.position.set(0, 0.18, 1.032);
  group.add(panel);
  disposables.push(panelGeo, hotplateDisplay.texture, panelMat);

  // Brushed rotary control dial knob
  const knobGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.09, 20);
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
  const knob = new THREE.Mesh(knobGeo, knobMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.74, 0.18, 1.05);
  group.add(knob);
  disposables.push(knobGeo, knobMat);

  // Subtle heating drop-zone ring indicator
  const dropZoneGeo = new THREE.RingGeometry(0.95, 1.06, 40);
  const dropZoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dropZoneRing = new THREE.Mesh(dropZoneGeo, dropZoneMat);
  dropZoneRing.rotation.x = -Math.PI / 2;
  dropZoneRing.position.y = 0.415;
  group.add(dropZoneRing);
  disposables.push(dropZoneGeo, dropZoneMat);

  // === Part B: Central Borosilicate Beaker / Reaction Vessel (y = 0.41) ===
  const vesselBaseY = 0.41;

  // Liquid assembly group pivoted cleanly at the bottom of the beaker for sloshing physics
  const liquidGroup = new THREE.Group();
  liquidGroup.position.y = vesselBaseY + 0.03;
  group.add(liquidGroup);

  // Dual-layer liquid system inside beaker (max radius ~0.70, max height 1.56)
  const unitCylGeo = new THREE.CylinderGeometry(0.69, 0.69, 1.0, 32);
  // Shift geometry so y = 0 is at the bottom of the liquid column
  unitCylGeo.translate(0, 0.5, 0);

  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.02,
    transparent: true,
    opacity: 0.58,
    clearcoat: 0.7,
    depthWrite: true,
  });
  const bottomLiquid = new THREE.Mesh(unitCylGeo, bottomMat);
  bottomLiquid.position.y = 0;
  bottomLiquid.scale.set(1, 0.001, 1);
  bottomLiquid.visible = false;
  bottomLiquid.renderOrder = 1;
  liquidGroup.add(bottomLiquid);

  const meniscusGeo = new THREE.CircleGeometry(0.688, 32);
  const bottomMeniscusMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.80,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const bottomMeniscus = new THREE.Mesh(meniscusGeo, bottomMeniscusMat);
  bottomMeniscus.rotation.x = -Math.PI / 2;
  bottomMeniscus.visible = false;
  bottomMeniscus.renderOrder = 3;
  liquidGroup.add(bottomMeniscus);

  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.1,
    metalness: 0.02,
    transparent: true,
    opacity: 0.78,
    clearcoat: 0.85,
    depthWrite: true,
  });
  const topLiquid = new THREE.Mesh(unitCylGeo, topMat);
  topLiquid.position.y = 0;
  topLiquid.scale.set(1, 0.001, 1);
  topLiquid.visible = false;
  topLiquid.renderOrder = 2;
  liquidGroup.add(topLiquid);

  const topMeniscusMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef08a,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const topMeniscus = new THREE.Mesh(meniscusGeo, topMeniscusMat);
  topMeniscus.rotation.x = -Math.PI / 2;
  topMeniscus.visible = false;
  topMeniscus.renderOrder = 4;
  liquidGroup.add(topMeniscus);
  disposables.push(unitCylGeo, bottomMat, meniscusGeo, bottomMeniscusMat, topMat, topMeniscusMat);

  // Magnetic stir bar rotating on beaker floor
  const stirGeo = new THREE.CapsuleGeometry(0.048, 0.34, 6, 12);
  const stirMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.05 });
  const stirRod = new THREE.Mesh(stirGeo, stirMat);
  stirRod.rotation.z = Math.PI / 2;
  stirRod.position.y = vesselBaseY + 0.075;
  group.add(stirRod);
  disposables.push(stirGeo, stirMat);

  // Soap foam layer (for lipid saponification!)
  const foamGroup = new THREE.Group();
  const foamSphereGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = i < 6 ? (i / 6) * 0.25 : 0.26 + ((i * 37) % 100) / 290;
    const puff = new THREE.Mesh(foamSphereGeo, foamMat);
    const s = 0.72 + ((i * 19) % 10) * 0.06;
    puff.scale.set(s * 1.15, s * 0.65, s * 1.15);
    puff.position.set(Math.cos(angle) * radius, ((i % 4) * 0.025), Math.sin(angle) * radius);
    foamGroup.add(puff);
  }
  foamGroup.visible = false;
  foamGroup.renderOrder = 4;
  liquidGroup.add(foamGroup);
  disposables.push(foamSphereGeo, foamMat);

  // Solid creamy salted-out soap cake crust floating on top (when NaCl bão hòa is added)
  const soapCrustGeo = new THREE.CylinderGeometry(0.675, 0.665, 0.14, 28);
  const soapCrustMat = new THREE.MeshStandardMaterial({
    color: 0xf8f4e8,
    roughness: 0.78,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
  });
  const soapCrustMesh = new THREE.Mesh(soapCrustGeo, soapCrustMat);
  soapCrustMesh.visible = false;
  soapCrustMesh.renderOrder = 4;
  liquidGroup.add(soapCrustMesh);
  disposables.push(soapCrustGeo, soapCrustMat);

  // Concentric surface ripple rings (pour impact, magnetic stirring vortex, boiling)
  const rippleGeo = new THREE.RingGeometry(0.09, 0.155, 32);
  const rippleRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rippleGeo, rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    ring.renderOrder = 6;
    liquidGroup.add(ring);
    rippleRings.push(ring);
    disposables.push(rMat);
  }
  disposables.push(rippleGeo);

  // Animated rising bubbles (InstancedMesh)
  const bubbleCount = 36;
  const bubbleGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
  });
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 4;
  liquidGroup.add(bubbles);
  disposables.push(bubbleGeo, bubbleMat);

  // Suspended oil / phase-separation / hydrogenation droplets (InstancedMesh)
  const emulsionCount = 24;
  const emulsionGeo = new THREE.SphereGeometry(0.064, 8, 8);
  const emulsionMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.9,
  });
  const emulsionDroplets = new THREE.InstancedMesh(emulsionGeo, emulsionMat, emulsionCount);
  emulsionDroplets.frustumCulled = false;
  emulsionDroplets.visible = false;
  emulsionDroplets.renderOrder = 4;
  liquidGroup.add(emulsionDroplets);
  disposables.push(emulsionGeo, emulsionMat);

  // Pour impact splash droplets (InstancedMesh bursting parabolically above surface)
  const splashCount = 16;
  const splashGeo = new THREE.SphereGeometry(0.046, 6, 6);
  const splashMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    transparent: true,
    opacity: 0.94,
    clearcoat: 0.9,
  });
  const splashDroplets = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashDroplets.frustumCulled = false;
  splashDroplets.visible = false;
  splashDroplets.renderOrder = 7;
  group.add(splashDroplets);
  disposables.push(splashGeo, splashMat);

  // Rising aromatic ester vapor / steam puffs (soft radial gradient quads!)
  const vaporCount = 16;
  const vaporTex = createSteamPuffTexture();
  const vaporGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const vaporMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const vapor = new THREE.InstancedMesh(vaporGeo, vaporMat, vaporCount);
  vapor.frustumCulled = false;
  vapor.renderOrder = 6;
  group.add(vapor);
  disposables.push(vaporTex, vaporGeo, vaporMat);

  // Outer borosilicate beaker wall (rendered last with depthWrite: false)
  const beakerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.70, 0.0),
    new THREE.Vector2(0.74, 0.08),
    new THREE.Vector2(0.74, 1.72),
    new THREE.Vector2(0.81, 1.82),
    new THREE.Vector2(0.77, 1.86),
    new THREE.Vector2(0.71, 1.76),
  ];
  const beakerGeo = new THREE.LatheGeometry(beakerProfile, 36);
  const beakerMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef8ff,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.30,
    transmission: isSoftwareGl ? 0 : 0.86,
    ior: 1.48,
    thickness: 0.2,
    depthWrite: false,
  });
  const beaker = new THREE.Mesh(beakerGeo, beakerMat);
  beaker.position.y = vesselBaseY;
  beaker.renderOrder = 5;
  group.add(beaker);
  disposables.push(beakerGeo, beakerMat);

  // Rolled rim ring highlight
  const beakerRimGeo = new THREE.TorusGeometry(0.77, 0.03, 10, 36);
  const beakerRimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.22,
    transparent: true,
    opacity: 0.78,
  });
  const beakerRim = new THREE.Mesh(beakerRimGeo, beakerRimMat);
  beakerRim.rotation.x = Math.PI / 2;
  beakerRim.position.y = vesselBaseY + 1.82;
  group.add(beakerRim);
  disposables.push(beakerRimGeo, beakerRimMat);

  // Graduated mL markings sleeve
  const scaleTex = createFlaskScaleTexture(maxAniso);
  const scaleGeo = new THREE.CylinderGeometry(0.748, 0.748, 1.62, 32, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
  const scaleMat = new THREE.MeshBasicMaterial({
    map: scaleTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const scaleMesh = new THREE.Mesh(scaleGeo, scaleMat);
  scaleMesh.position.y = vesselBaseY + 0.88;
  scaleMesh.renderOrder = 6;
  group.add(scaleMesh);
  disposables.push(scaleTex, scaleGeo, scaleMat);

  // 3D glass thermometer mounted along the right edge of the beaker (color shifts blue -> amber -> red)
  const thermGroup = new THREE.Group();
  thermGroup.position.set(0.56, vesselBaseY + 0.18, 0.28);
  thermGroup.rotation.z = -0.14;

  const thermStemGeo = new THREE.CylinderGeometry(0.042, 0.042, 1.92, 16);
  const thermStemMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const thermStem = new THREE.Mesh(thermStemGeo, thermStemMat);
  thermStem.position.y = 0.96;
  thermStem.renderOrder = 6;
  thermGroup.add(thermStem);

  const thermBulbGlassGeo = new THREE.SphereGeometry(0.072, 14, 14);
  const thermBulbGlass = new THREE.Mesh(thermBulbGlassGeo, thermStemMat);
  thermBulbGlass.position.y = 0.02;
  thermBulbGlass.renderOrder = 6;
  thermGroup.add(thermBulbGlass);

  const thermometerMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.1,
  });
  const thermBulbCoreGeo = new THREE.SphereGeometry(0.052, 12, 12);
  const thermBulbCore = new THREE.Mesh(thermBulbCoreGeo, thermometerMat);
  thermBulbCore.position.y = 0.02;
  thermBulbCore.renderOrder = 5;
  thermGroup.add(thermBulbCore);

  const thermColGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.0, 10);
  thermColGeo.translate(0, 0.5, 0);
  const thermometerColumn = new THREE.Mesh(thermColGeo, thermometerMat);
  thermometerColumn.position.y = 0.05;
  thermometerColumn.scale.set(1, 0.35, 1);
  thermometerColumn.renderOrder = 5;
  thermGroup.add(thermometerColumn);

  const thermCapGeo = new THREE.CylinderGeometry(0.048, 0.044, 0.09, 14);
  const thermCapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.55 });
  const thermCap = new THREE.Mesh(thermCapGeo, thermCapMat);
  thermCap.position.y = 1.94;
  thermGroup.add(thermCap);

  group.add(thermGroup);
  disposables.push(
    thermStemGeo,
    thermStemMat,
    thermBulbGlassGeo,
    thermometerMat,
    thermBulbCoreGeo,
    thermColGeo,
    thermCapGeo,
    thermCapMat,
  );

  return {
    group,
    liquidGroup,
    bottomLiquid,
    bottomMat,
    bottomMeniscus,
    bottomMeniscusMat,
    topLiquid,
    topMat,
    topMeniscus,
    topMeniscusMat,
    foamGroup,
    foamMat,
    soapCrustMesh,
    soapCrustMat,
    bubbles,
    emulsionDroplets,
    emulsionMat,
    splashDroplets,
    splashMat,
    rippleRings,
    vapor,
    vaporMat,
    thermometerColumn,
    thermometerMat,
    stirRod,
    hotplateGlowMat,
    hotplateDisplay,
    dropZoneRing,
    liquidCenterWorld: new THREE.Vector3(0, vesselBaseY + 1.8, 0),
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
