export const CAMPAIGN_RULES = Object.freeze({
  totalDays: 24,
  redMistStartDay: 8,
  middleStageStartDay: 15,
  lateStageStartDay: 22,
  deliveryDeadlineDay: 25,
});

const STAGES = Object.freeze([
  'accumulation',
  'early-red-mist',
  'middle-red-mist',
  'late-red-mist',
]);

export function getCampaignState(day, endless = false) {
  const safeDay = Math.max(1, Math.floor(Number(day) || 1));
  const stage = safeDay >= CAMPAIGN_RULES.lateStageStartDay ? STAGES[3]
    : safeDay >= CAMPAIGN_RULES.middleStageStartDay ? STAGES[2]
      : safeDay >= CAMPAIGN_RULES.redMistStartDay ? STAGES[1]
        : STAGES[0];

  return Object.freeze({
    day: safeDay,
    week: Math.floor((safeDay - 1) / 7) + 1,
    dayOfWeek: ((safeDay - 1) % 7) + 1,
    stageId: endless ? 'endless' : stage,
    redMistStarted: !endless && safeDay >= CAMPAIGN_RULES.redMistStartDay,
    deadlineDay: CAMPAIGN_RULES.deliveryDeadlineDay,
    deadlineReached: !endless && safeDay >= CAMPAIGN_RULES.deliveryDeadlineDay,
  });
}

export function resolveEnding(talismans, furnace) {
  const delivered = furnace === 'delivered';
  return talismans ? (delivered ? 'C' : 'A') : (delivered ? 'B' : 'failure');
}
