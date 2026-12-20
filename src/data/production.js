import { ITEM_DEFINITIONS, REPAIR_RECIPES } from './catalog.js';

export function harvest(seedId, random = Math.random) {
  const seed = ITEM_DEFINITIONS[seedId];
  if (!seed?.harvestItemId) throw new Error('Invalid seed ' + seedId);
  const items = Array(seed.harvestQuantity).fill(seed.harvestItemId);
  if (random() < seed.seedReturnChance) items.push(seedId);
  return items;
}

// Existing saves have already paid for all three sheets. Retain all invested points.
export function restoreTalismanJobs(saved) {
  if (Array.isArray(saved.talismanJobs)) return saved.talismanJobs.map(job=>({...job}));
  const old = saved.talismanJob;
  if (!old) return [];
  const paid = Math.min(2,Math.max(0,Math.floor(old.progress || 0)));
  return Array.from({length:3-paid},(_,i)=>({metrics:old.metrics,quantity:i===0 ? paid+1 : 1}));
}

export function planBatch(recipe, stock, available) {
  const inputs = [];
  for (const {definitionId, quantity} of recipe.inputs) {
    const matches = stock.filter(i => i.definitionId === definitionId && available(i));
    if (definitionId === 'inkIngot') matches.sort((a,b)=>a.inkUses-b.inkUses);
    if (matches.length < quantity) return {ok:false, inputs:[], missing:definitionId};
    inputs.push(...matches.slice(0,quantity));
  }
  return {ok:true, inputs};
}

export function repairPayment(commission) {
  const {itemDefinitionId, severity, acceptedDay, completedDay} = commission;
  const recipe = REPAIR_RECIPES.find(r => r.definitionId === itemDefinitionId && r.severity === severity);
  if (!recipe || !Number.isInteger(completedDay)) throw new Error('Incomplete repair');
  const materials = recipe.inputs.reduce((sum,r) => sum + ITEM_DEFINITIONS[r.definitionId].baseValue * r.quantity, 0);
  const labour = {light:100,medium:180,severe:240}[severity];
  // The first possible pickup is the morning after the repair.
  const lateDays = Math.max(0,completedDay-acceptedDay);
  return materials + Math.round(labour * Math.max(0,1-lateDays*0.1));
}
