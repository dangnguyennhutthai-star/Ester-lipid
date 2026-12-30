export interface Point3D {
  x: number;
  y: number;
  z?: number;
}

export type HandGestureType = 'idle' | 'point' | 'pinch' | 'pour' | 'fist' | 'peace' | 'open_palm';

export interface HandGestureState {
  gesture: HandGestureType;
  cursorX: number; // 0..1 mirrored screen space
  cursorY: number; // 0..1 top to bottom
  pinchDistance: number;
  isPinching: boolean;
  tiltAngleRad: number; // positive tilts bottle right, negative left
  handSpan: number;
  isFist: boolean;
  isTwoFingers: boolean;
  isOpenPalm: boolean;
}

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

function dist2D(a: Point3D, b: Point3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Computes hand gesture state from 21 normalized landmarks.
 * Assumes camera feed is mirrored visually, so X is flipped (1 - x) for natural AR manipulation.
 */
export function interpretHandLandmarks(
  landmarks: Point3D[],
  wasPinching = false,
  mirrorX = true,
): HandGestureState {
  if (landmarks.length < 21) {
    return {
      gesture: 'idle',
      cursorX: 0.5,
      cursorY: 0.5,
      pinchDistance: 1,
      isPinching: false,
      tiltAngleRad: 0,
      handSpan: 0.2,
      isFist: false,
      isTwoFingers: false,
      isOpenPalm: false,
    };
  }

  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const indexPip = landmarks[6];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const middlePip = landmarks[10];
  const middleTip = landmarks[12];
  const ringPip = landmarks[14];
  const ringTip = landmarks[16];
  const pinkyMcp = landmarks[17];
  const pinkyPip = landmarks[18];
  const pinkyTip = landmarks[20];

  // Use palm size as scale-invariant normalizer so pinch works at any camera distance
  const palmScale = Math.max(0.06, dist2D(wrist, middleMcp));
  const pinchDist = dist2D(thumbTip, indexTip) / palmScale;

  // Hysteresis to prevent flickering while grabbing a 3D bottle
  const pinchEnter = 0.42;
  const pinchExit = 0.62;
  const isPinching = wasPinching ? pinchDist < pinchExit : pinchDist < pinchEnter;

  // Detect closed fist (all four fingers folded toward wrist)
  const isFingerFolded = (tip: Point3D, pip: Point3D) =>
    dist2D(tip, wrist) < dist2D(pip, wrist) * 1.06;

  const isFingerExtended = (tip: Point3D, pip: Point3D) =>
    dist2D(tip, wrist) > dist2D(pip, wrist) * 1.16;

  const isFist =
    !isPinching &&
    isFingerFolded(indexTip, indexPip) &&
    isFingerFolded(middleTip, middlePip) &&
    isFingerFolded(ringTip, ringPip) &&
    isFingerFolded(pinkyTip, pinkyPip);

  // Detect two-finger (victory/peace) sign: index + middle extended and apart, ring + pinky folded
  const indexMiddleSpread = dist2D(indexTip, middleTip) / palmScale;
  const isTwoFingers =
    !isPinching &&
    !isFist &&
    isFingerExtended(indexTip, indexPip) &&
    isFingerExtended(middleTip, middlePip) &&
    isFingerFolded(ringTip, ringPip) &&
    isFingerFolded(pinkyTip, pinkyPip) &&
    indexMiddleSpread > 0.24;

  // Detect open 5-finger palm (all 4 fingers + thumb spread away from palm) for hold-to-reset
  const thumbOut = dist2D(thumbTip, indexMcp) / palmScale > 0.45;
  const isOpenPalm =
    !isPinching &&
    !isFist &&
    !isTwoFingers &&
    thumbOut &&
    isFingerExtended(indexTip, indexPip) &&
    isFingerExtended(middleTip, middlePip) &&
    isFingerExtended(ringTip, ringPip) &&
    isFingerExtended(pinkyTip, pinkyPip) &&
    indexMiddleSpread > 0.20;

  // Palm roll angle relative to horizontal: keep dx positive when hand is upright so atan2 centers on 0
  const rawDx = mirrorX ? indexMcp.x - pinkyMcp.x : pinkyMcp.x - indexMcp.x;
  const dx = Math.abs(rawDx) < 0.001 ? 0.001 : Math.abs(rawDx);
  const dy = pinkyMcp.y - indexMcp.y;
  const rawAngle = Math.atan2(dy, dx);
  // Normalize tilt relative to level palm (signed left/right)
  const tiltAngleRad = Math.max(-1.25, Math.min(1.25, rawAngle * (rawDx < 0 ? -1 : 1)));

  const rawCursorX = isPinching ? (thumbTip.x + indexTip.x) * 0.5 : indexTip.x;
  const cursorX = Math.max(0.04, Math.min(0.96, mirrorX ? 1 - rawCursorX : rawCursorX));
  const cursorY = Math.max(0.05, Math.min(0.95, isPinching ? (thumbTip.y + indexTip.y) * 0.5 : indexTip.y));

  let gesture: HandGestureType = 'point';
  if (isFist) {
    gesture = 'fist';
  } else if (isTwoFingers) {
    gesture = 'peace';
  } else if (isPinching && Math.abs(tiltAngleRad) > 0.48) {
    gesture = 'pour';
  } else if (isPinching) {
    gesture = 'pinch';
  } else if (isOpenPalm) {
    gesture = 'open_palm';
  }

  return {
    gesture,
    cursorX,
    cursorY,
    pinchDistance: pinchDist,
    isPinching,
    tiltAngleRad,
    handSpan: palmScale,
    isFist,
    isTwoFingers,
    isOpenPalm,
  };
}

export function smoothValue(current: number, target: number, alpha = 0.25): number {
  return current + (target - current) * alpha;
}

export function getGestureLabelVi(gesture: HandGestureType): string {
  switch (gesture) {
    case 'pinch':
      return 'Đang nắm lọ';
    case 'pour':
      return 'Đang nghiêng rót';
    case 'fist':
      return 'Nắm tay khuấy';
    case 'peace':
      return '2 ngón: Bật/Tắt đun';
    case 'open_palm':
      return 'Mở 5 ngón: Giữ để làm mới bình';
    case 'point':
      return 'Đang trỏ AR';
    default:
      return 'Chờ nhận diện tay';
  }
}

export interface ShakeDetectorState {
  lastX: number;
  lastDir: number; // -1, 0, 1
  reversals: number;
  windowMs: number;
}

export function createShakeDetectorState(): ShakeDetectorState {
  return { lastX: 0.5, lastDir: 0, reversals: 0, windowMs: 0 };
}

/**
 * Detects deliberate horizontal hand shaking to stir the beaker contents in AR.
 * Returns { next, triggered }.
 */
export function updateHorizontalShake(
  prev: ShakeDetectorState,
  cursorX: number,
  dtMs: number,
): { next: ShakeDetectorState; triggered: boolean } {
  const dx = cursorX - prev.lastX;
  const speed = Math.abs(dx) / Math.max(16, dtMs); // normalized width / ms
  let windowMs = prev.windowMs + dtMs;
  let reversals = prev.reversals;
  let lastDir = prev.lastDir;

  if (windowMs > 850) {
    reversals = 0;
    windowMs = 0;
  }

  if (speed > 0.00075 && Math.abs(dx) > 0.015) {
    const dir = dx > 0 ? 1 : -1;
    if (lastDir !== 0 && dir !== lastDir) {
      reversals += 1;
      windowMs = 0;
    }
    lastDir = dir;
  }

  if (reversals >= 3) {
    return {
      next: { lastX: cursorX, lastDir, reversals: 0, windowMs: 0 },
      triggered: true,
    };
  }
  return {
    next: { lastX: cursorX, lastDir, reversals, windowMs },
    triggered: false,
  };
}

/**
 * Maps a normalized video landmark (0..1 of the raw camera frame) into normalized
 * viewport coordinates (0..1) matching CSS `object-cover` cropping and horizontal mirroring.
 */
export function mapVideoPointToCover(
  nx: number,
  ny: number,
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number,
  mirrorX = true,
): { x: number; y: number } {
  if (videoWidth <= 0 || videoHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) {
    return { x: mirrorX ? 1 - nx : nx, y: ny };
  }
  const scale = Math.max(viewWidth / videoWidth, viewHeight / videoHeight);
  const renderedW = videoWidth * scale;
  const renderedH = videoHeight * scale;
  const offsetX = (renderedW - viewWidth) * 0.5;
  const offsetY = (renderedH - viewHeight) * 0.5;
  const rawX = (nx * renderedW - offsetX) / viewWidth;
  const rawY = (ny * renderedH - offsetY) / viewHeight;
  return {
    x: Math.max(0.02, Math.min(0.98, mirrorX ? 1 - rawX : rawX)),
    y: Math.max(0.02, Math.min(0.98, rawY)),
  };
}

export interface PourCheckInput {
  bottleX: number;
  bottleY: number;
  bottleZ: number;
  vesselZ: number;
  ndcDistToVessel: number;
  isHandPourGesture: boolean;
}

/**
 * Determines whether a grabbed bottle should tilt and pour into the reaction beaker.
 * Strictly requires the user to actually drag the bottle above/over the beaker mouth —
 * never pours solely because the hand tilts while still down near the shelf.
 */
export function shouldPourBottle(input: PourCheckInput): boolean {
  const { bottleX, bottleY, bottleZ, vesselZ, ndcDistToVessel, isHandPourGesture } = input;
  const worldHorizDist = Math.hypot(bottleX, bottleZ - vesselZ);
  // Bottle dragged directly above the beaker mouth in 3D space
  if (worldHorizDist < 1.65 && bottleY > 1.35) {
    return true;
  }
  // Slightly wider allowance only when the bottle is already lifted over the beaker mouth on screen
  if (isHandPourGesture && worldHorizDist < 1.95 && bottleY > 1.35 && ndcDistToVessel < 0.24) {
    return true;
  }
  return false;
}

