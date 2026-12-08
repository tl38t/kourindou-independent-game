function freezePoints(points) {
  return Object.freeze(points.map((point) => Object.freeze(point)));
}

function makeEllipseStroke(
  centerX,
  centerY,
  radiusX,
  radiusY,
  segments = 48,
  startAngle = Math.PI,
  sweepAngle = Math.PI * 2,
) {
  return freezePoints(Array.from({ length: segments + 1 }, (_, index) => {
    const angle = startAngle + (sweepAngle * index) / segments;
    return [centerX + Math.cos(angle) * radiusX, centerY + Math.sin(angle) * radiusY];
  }));
}

function makeYinYangDivider() {
  const points = [];
  const steps = 24;
  const sideRadiusX = 0.157;
  const halfLobeHeight = 0.225;
  const upperCenterY = 0.275;
  const lowerCenterY = 0.725;

  for (let index = 0; index <= steps; index += 1) {
    const angle = (Math.PI * index) / steps;
    points.push([
      0.5 + sideRadiusX * Math.sin(angle),
      upperCenterY - halfLobeHeight * Math.cos(angle),
    ]);
  }
  for (let index = 1; index <= steps; index += 1) {
    const angle = (Math.PI * index) / steps;
    points.push([
      0.5 - sideRadiusX * Math.sin(angle),
      lowerCenterY - halfLobeHeight * Math.cos(angle),
    ]);
  }
  return freezePoints(points);
}

function makeStroke(id, points, options = {}) {
  return Object.freeze({ id, points, ...options });
}

// Provisional yin-yang practice symbol: outer ring, S-shaped divide, and both eyes.
export const TALISMAN_TRACE_TEMPLATE = Object.freeze({
  id: 'yin-yang-practice-v1',
  provisional: true,
  strokes: Object.freeze([
    makeStroke('outer-circle', makeEllipseStroke(
      0.5, 0.5, 0.282, 0.45, 56, Math.PI * 210 / 180,
    ), { closed: true, tone: 'gold' }),
    makeStroke('yin-yang-divider', makeYinYangDivider(), { closed: false, tone: 'violet' }),
  ]),
  eyes: Object.freeze([
    Object.freeze({ point: Object.freeze([0.5, 0.275]), tone: 'light' }),
    Object.freeze({ point: Object.freeze([0.5, 0.725]), tone: 'dark' }),
  ]),
});

// Measurement tolerances and minimum input lengths for the tracing prototype.
export const TALISMAN_TRACE_RULES = Object.freeze({
  targetTolerancePx: 28,
  pauseGapMs: 1800,
  startRadiusPx: 76,
  minimumStrokeLengthPx: 28,
});

// Provisional grading shown only in the drawing demo; production quality remains ungraded.
export const TALISMAN_DEMO_SCORING = Object.freeze({
  weights: Object.freeze({
    traceAdherence: 0.40,
    strokeCompletion: 0.40,
    strokeOrder: 0.15,
    continuity: 0.05,
  }),
  grades: Object.freeze([
    Object.freeze({ minimum: 90, label: '上品' }),
    Object.freeze({ minimum: 75, label: '良品' }),
    Object.freeze({ minimum: 60, label: '普通' }),
    Object.freeze({ minimum: 0, label: '粗制' }),
  ]),
});
