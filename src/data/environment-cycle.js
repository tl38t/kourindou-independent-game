const DAY_PARTS = Object.freeze({
  'early-day': Object.freeze({ id: 'early-day', label: '清晨' }),
  'mid-day': Object.freeze({ id: 'mid-day', label: '午后' }),
  'late-day': Object.freeze({ id: 'late-day', label: '黄昏' }),
  'early-night': Object.freeze({ id: 'early-night', label: '入夜' }),
  'mid-night': Object.freeze({ id: 'mid-night', label: '深夜' }),
  'late-night': Object.freeze({ id: 'late-night', label: '黎明前' }),
});

export const CLEAR_WEATHER = Object.freeze({ id: 'clear', label: '晴朗' });
export const CLOUDY_WEATHER = Object.freeze({ id: 'cloudy', label: '阴天' });
export const RAINY_WEATHER = Object.freeze({ id: 'rainy', label: '雨天' });
export const RED_MIST_WEATHER = Object.freeze({ id: 'red-mist', label: '红雾' });

export const WEATHER_LIGHTING = Object.freeze({
  clear: Object.freeze({
    'early-day': Object.freeze({ color: 0x06090c, alpha: 0.17 }),
    'mid-day': Object.freeze({ color: 0x06090c, alpha: 0.1 }),
    'late-day': Object.freeze({ color: 0x57331e, alpha: 0.15 }),
    'early-night': Object.freeze({ color: 0x101b31, alpha: 0.34 }),
    'mid-night': Object.freeze({ color: 0x0b1530, alpha: 0.48 }),
    'late-night': Object.freeze({ color: 0x18243a, alpha: 0.38 }),
  }),
  cloudy: Object.freeze({
    'early-day': Object.freeze({ color: 0x29313a, alpha: 0.2 }),
    'mid-day': Object.freeze({ color: 0x29313a, alpha: 0.16 }),
    'late-day': Object.freeze({ color: 0x48352c, alpha: 0.2 }),
    'early-night': Object.freeze({ color: 0x111b2a, alpha: 0.38 }),
    'mid-night': Object.freeze({ color: 0x0d172b, alpha: 0.5 }),
    'late-night': Object.freeze({ color: 0x192535, alpha: 0.42 }),
  }),
  rainy: Object.freeze({
    'early-day': Object.freeze({ color: 0x344350, alpha: 0.2 }),
    'mid-day': Object.freeze({ color: 0x344350, alpha: 0.16 }),
    'late-day': Object.freeze({ color: 0x483b38, alpha: 0.2 }),
    'early-night': Object.freeze({ color: 0x101b31, alpha: 0.34 }),
    'mid-night': Object.freeze({ color: 0x0b1530, alpha: 0.48 }),
    'late-night': Object.freeze({ color: 0x18243a, alpha: 0.38 }),
  }),
});

function daySeed(day, seed = 0) {
  let value = (Math.max(1, Math.floor(Number(day) || 1)) ^ (Number(seed) >>> 0) ^ 0x9e3779b9) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

export function getWeatherForDay(day, redMistStarted = false, seed = 0) {
  const safeDay = Math.max(1, Math.floor(Number(day) || 1));
  if (redMistStarted) return RED_MIST_WEATHER;
  if (safeDay === 2) return RAINY_WEATHER;
  const roll = daySeed(safeDay, seed) % 3;
  return [CLEAR_WEATHER, CLOUDY_WEATHER, RAINY_WEATHER][roll];
}

export function getTimeOfDay({
  day,
  startingDay = 1,
  phase,
  visitorsServed = 0,
  visitorsToday = 0,
  hasCurrentGuest = false,
  nightActionOpen = false,
}) {
  if (phase === 'closed') return DAY_PARTS[nightActionOpen ? 'mid-night' : 'early-night'];
  if (phase === 'prep') {
    return DAY_PARTS[day > startingDay ? 'late-night' : 'early-day'];
  }

  const completedVisitors = Math.max(0, visitorsServed - (hasCurrentGuest ? 1 : 0));
  const progress = completedVisitors / Math.max(1, visitorsToday);
  if (progress < 1 / 3) return DAY_PARTS['early-day'];
  if (progress < 2 / 3) return DAY_PARTS['mid-day'];
  return DAY_PARTS['late-day'];
}
