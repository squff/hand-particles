export const Gesture: { [key: string]: number } = {
  NONE: -1,
  FIST: 0,
  SCATTER: 1,
  ROTATE: 2,
  VORTEX: 3,
};

export type GestureType = number;

export const GESTURE_COLORS: Record<number, [number, number, number]> = {
  [Gesture.FIST]: [0.95, 0.12, 0.18],
  [Gesture.SCATTER]: [1.0, 0.85, 0.2],
  [Gesture.ROTATE]: [0.6, 0.2, 0.9],
  [Gesture.ZOOM]: [0.2, 0.6, 1.0],
  [Gesture.VORTEX]: [0.1, 0.9, 0.7],
  [Gesture.NONE]: [0.35, 0.45, 0.85],
};

export const CONFIG = {
  FIST: { attract: 1.2 },
  SCATTER: { repel: 4.0, noise: 2.0 },
  ROTATE: { tangent: 4.0, attract: 1.5, autoSpin: 0.5 },
  VORTEX: { attract: 3.0, tangent: 7.0 },
  BASE: { curlScale: 0.15, curlStrength: 0.8, orbital: 0.5, flatten: 0.1, damping: 0.975 },
  STABLE_FRAMES: 5,
  PINCH_RATIO: 0.25,
  MIDDLE_BUFFER: 0.03,
} as const;
