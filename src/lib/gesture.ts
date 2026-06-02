import { Gesture, CONFIG } from './gestureConfig';

export interface HandData {
  palm: { x: number; y: number };
  gesture: number;
  pinchRatio: number;
}

export interface SingleHandData {
  hand: HandData | null;
  palmX: number;
  palmY: number;
  velocityX: number;
  velocityY: number;
}

let currentGesture: number = Gesture.NONE;
let candidateGesture: number = Gesture.NONE;
let stableFrames: number = 0;

function dist(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function analyzeHand(lm: { x: number; y: number; z: number }[]): HandData {
  const palm = { x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2 };
  const palmWidth = dist(lm[5], lm[17]);

  const indexUp = lm[8].y < lm[6].y - 0.02;
  const middleUp = lm[12].y < lm[10].y - CONFIG.MIDDLE_BUFFER;
  const ringUp = lm[16].y < lm[14].y - 0.02;
  const pinkyUp = lm[20].y < lm[18].y - 0.02;
  const upCount = (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);

  const pinchDist = dist(lm[4], lm[8]);
  const pinchRatio = palmWidth > 0.01 ? pinchDist / palmWidth : 1;

  const indexMiddleAngle = Math.abs(
    Math.atan2(lm[8].y - lm[6].y, lm[8].x - lm[6].x) -
    Math.atan2(lm[12].y - lm[10].y, lm[12].x - lm[10].x)
  );

  let raw: number = Gesture.NONE;
  if (upCount === 0) {
    raw = Gesture.FIST;
  } else if (indexUp && middleUp && !ringUp && !pinkyUp && indexMiddleAngle < 0.5) {
    raw = Gesture.ROTATE;
  } else if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    raw = Gesture.VORTEX;
  } else if (upCount >= 4) {
    raw = Gesture.SCATTER;
  }

  if (raw === candidateGesture) {
    stableFrames++;
  } else {
    candidateGesture = raw;
    stableFrames = 0;
  }
  if (stableFrames > CONFIG.STABLE_FRAMES) {
    currentGesture = candidateGesture;
  }

  return { palm, gesture: currentGesture, pinchRatio };
}

export function resetGestureState() {
  currentGesture = Gesture.NONE;
  candidateGesture = Gesture.NONE;
  stableFrames = 0;
}
