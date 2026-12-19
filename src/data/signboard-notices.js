export const SIGNBOARD_CATEGORIES = Object.freeze([
  { key: '食物', asset: 'signboard-category-food' },
  { key: '日用品', asset: 'signboard-category-daily-goods' },
  { key: '自然素材', asset: 'signboard-category-natural-materials' },
  { key: '种子', asset: 'signboard-category-seeds' },
  { key: '书籍', asset: 'signboard-category-books' },
  { key: '外界商品', asset: 'signboard-category-external-goods' },
  { key: '机械零件', asset: 'signboard-category-machine-parts' },
  { key: '特殊素材', asset: 'signboard-category-special-materials' },
]);

export const SIGNBOARD_ACTIONS = Object.freeze([
  { key: 'buy', label: '求购', asset: 'signboard-action-buy' },
  { key: 'sell', label: '出售', asset: 'signboard-action-sell' },
  { key: 'repair-complete', label: '修理完成', asset: 'signboard-action-repair-complete' },
]);

const CATEGORY_KEYS = new Set(SIGNBOARD_CATEGORIES.map(({ key }) => key));
const ACTION_KEYS = new Set(SIGNBOARD_ACTIONS.map(({ key }) => key));

export function normalizeSignboardNotice(notice) {
  if (!notice || !ACTION_KEYS.has(notice.action)) return null;
  if (notice.action === 'repair-complete') {
    if (typeof notice.commissionItemId !== 'string' || !notice.commissionItemId) return null;
    return { action: notice.action, commissionItemId: notice.commissionItemId };
  }
  if (!CATEGORY_KEYS.has(notice.category)) return null;
  return { action: notice.action, category: notice.category };
}

export function normalizeSignboardNotices(notices) {
  return Array.from({ length: 2 }, (_, index) => normalizeSignboardNotice(notices?.[index]));
}
