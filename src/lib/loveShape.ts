const heartPoints: [number, number][] = [];

for (let i = 0; i < 65536; i++) {
  const t = (i / 65536) * Math.PI * 2;
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  heartPoints.push([x * 0.06, y * 0.06]);
}

export function getLovePoint(index: number): [number, number] {
  return heartPoints[index % heartPoints.length];
}

export function getLovePointsArray(): [number, number][] {
  return heartPoints;
}

export const LOVE_COUNT = heartPoints.length;
