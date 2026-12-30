export interface BottleSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface CameraFit {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

export function isPortraitViewport(aspect: number): boolean {
  return aspect < 0.88;
}

/**
 * Computes non-overlapping 3D bottle slots for both desktop landscape arcs
 * and mobile portrait stacked rows (all bottles stay inside the narrow phone width!).
 */
export function computeBottleLayout(count: number, aspect: number): BottleSlot[] {
  const slots: BottleSlot[] = [];
  if (count <= 0) return slots;

  if (isPortraitViewport(aspect)) {
    // Place bottles neatly in front of the central reaction vessel (which sits at z = -1.75 on portrait)
    // Using 3 columns for <= 6 bottles (or 4 columns for sandbox 12 bottles) keeps EVERY bottle inside viewport width!
    const cols = count <= 2 ? count : count <= 6 ? 3 : 4;
    const rows = Math.ceil(count / cols);
    const colSpacing = cols === 4 ? 1.30 : 1.52;
    const rowSpacing = rows >= 4 ? 1.52 : rows >= 3 ? 1.88 : 2.12;
    const startZ = count <= 3 ? 1.85 : rows === 2 ? 1.45 : rows === 3 ? 1.15 : 0.72;

    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const itemsInRow = r === rows - 1 ? count - r * cols : cols;
      const x = (c - (itemsInRow - 1) / 2) * colSpacing;
      const z = startZ + r * rowSpacing;
      slots.push({
        x,
        y: 0,
        z,
        yaw: -x * 0.08,
      });
    }
    return slots;
  }

  // Desktop / Landscape layouts (vessel centered at z = 0)
  let raw: Array<[number, number]> = [];
  if (count <= 4) {
    raw =
      count === 1
        ? [[-2.5, 0.35]]
        : count === 2
          ? [[-2.6, 0.3], [2.6, 0.3]]
          : count === 3
            ? [[-3.35, 0.45], [-2.0, 0.72], [2.6, 0.35]]
            : [[-3.45, 0.65], [-2.12, -0.05], [2.12, -0.05], [3.45, 0.65]];
  } else if (count === 5) {
    raw = [
      [-3.85, 0.72],
      [-2.42, 0.12],
      [-1.75, -1.25],
      [2.42, 0.12],
      [3.85, 0.72],
    ];
  } else if (count === 6) {
    raw = [
      [-4.15, 0.92],
      [-2.95, -0.05],
      [-1.85, -1.05],
      [1.85, -1.05],
      [2.95, -0.05],
      [4.15, 0.92],
    ];
  } else if (count === 7) {
    // Balanced 3-left / 4-right flanking rack keeping far-left back corner clear of the readout card
    raw = [
      [-4.05, 1.12],
      [-2.35, 1.22],
      [-2.20, -0.30],
      [2.05, -0.32],
      [3.75, -0.14],
      [2.35, 1.22],
      [4.05, 1.12],
    ];
  } else {
    // Two-tier staggered flanking rack for sandbox mode (keeps central beaker 100% unobstructed!)
    const backCount = Math.ceil(count / 2);
    const frontCount = count - backCount;
    const backLeft = Math.ceil(backCount / 2);
    const backRight = backCount - backLeft;
    for (let i = 0; i < backLeft; i++) {
      const t = backLeft <= 1 ? 0.5 : i / (backLeft - 1);
      const x = -4.9 + t * 3.05; // -4.9 .. -1.85
      const z = -0.65 - Math.sin(t * Math.PI * 0.5) * 1.95;
      raw.push([x, z]);
    }
    for (let i = 0; i < backRight; i++) {
      const t = backRight <= 1 ? 0.5 : i / (backRight - 1);
      const x = 1.85 + t * 3.05; // 1.85 .. 4.9
      const z = -2.6 + (1 - Math.cos(t * Math.PI * 0.5)) * 1.95;
      raw.push([x, z]);
    }
    const frontSlots: Array<[number, number]> = [
      [-4.35, 1.35],
      [-3.15, 0.72],
      [-1.95, 0.15],
      [1.95, 0.15],
      [3.15, 0.72],
      [4.35, 1.35],
    ];
    for (let i = 0; i < frontCount; i++) {
      if (frontSlots[i]) {
        raw.push(frontSlots[i]);
      } else {
        const t = i / Math.max(1, frontCount - 1);
        raw.push([(t - 0.5) * 9.0, 1.35]);
      }
    }
  }

  for (const [x, z] of raw) {
    slots.push({
      x,
      y: 0,
      z,
      yaw: Math.atan2(-x, 9.2 - z) * 0.42,
    });
  }
  return slots;
}

/**
 * Returns the vessel Z offset so portrait phones have the reaction beaker framed cleanly above the bottle rows.
 */
export function computeVesselZ(aspect: number): number {
  return isPortraitViewport(aspect) ? -1.75 : 0;
}

/**
 * Computes camera framing guaranteed to keep all reagent bottles and the central vessel inside the viewport.
 */
export function computeCameraFit(aspect: number, bottleCount: number): CameraFit {
  const safeAspect = Math.max(0.4, aspect);

  if (isPortraitViewport(safeAspect)) {
    const fov = 46;
    const cols = bottleCount <= 2 ? bottleCount : bottleCount <= 6 ? 3 : 4;
    const rows = Math.ceil(Math.max(1, bottleCount) / cols);
    const colSpacing = cols === 4 ? 1.30 : 1.52;
    // Required half-width = outermost bottle center + bottle radius + breathing margin
    const halfWidth = ((cols - 1) / 2) * colSpacing + 0.68;
    const tanHalfFov = Math.tan(((fov / 2) * Math.PI) / 180);
    // Calculate minimum distance from camera to closest bottle row so horizontal frustum fits
    const distFromWidth = halfWidth / (tanHalfFov * safeAspect);
    const camZ = Math.max(
      15.2,
      Math.min(23.5, distFromWidth + 4.4 + (rows >= 4 ? 3.8 : rows >= 3 ? 2.8 : 0)),
    );
    const camY = rows >= 4 ? 11.4 : rows >= 3 ? 10.6 : 9.1;
    const lookY = rows >= 4 ? 0.92 : rows >= 3 ? 0.85 : 0.62;
    const lookZ = rows >= 4 ? 1.72 : rows >= 3 ? 1.35 : 0.65;
    return {
      position: [0, camY, camZ],
      lookAt: [0, lookY, lookZ],
      fov,
    };
  }

  if (safeAspect < 1.25) {
    return {
      position: [0, 4.1, 11.4],
      lookAt: [0, 0.72, 0],
      fov: 42,
    };
  }

  return {
    position: [0, 3.65, 9.2],
    lookAt: [0, 0.72, 0],
    fov: 42,
  };
}
