export const CAMPAIGN_RULES = Object.freeze({
  totalDays: 28,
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

export function getCampaignState(day) {
  const safeDay = Math.max(1, Math.floor(Number(day) || 1));
  const stage = safeDay >= CAMPAIGN_RULES.lateStageStartDay ? STAGES[3]
    : safeDay >= CAMPAIGN_RULES.middleStageStartDay ? STAGES[2]
      : safeDay >= CAMPAIGN_RULES.redMistStartDay ? STAGES[1]
        : STAGES[0];

  return Object.freeze({
    day: safeDay,
    week: Math.floor((safeDay - 1) / 7) + 1,
    dayOfWeek: ((safeDay - 1) % 7) + 1,
    stageId: stage,
    redMistStarted: safeDay >= CAMPAIGN_RULES.redMistStartDay,
    deadlineDay: CAMPAIGN_RULES.deliveryDeadlineDay,
    deadlineReached: safeDay >= CAMPAIGN_RULES.deliveryDeadlineDay,
  });
}
