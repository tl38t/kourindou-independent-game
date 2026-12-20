import { TALISMAN_VALUES, ITEM_DEFINITIONS as goods, ECONOMY, REPAIR_RECIPES } from './catalog.js';
import { WALLETS } from './economy-sheet.js';

function profile(npcId, species, sells, buys = sells) {
  const {name, budget} = WALLETS[npcId];
  return { npcId, name, budget, species, sells: sells.split(' ').filter(Boolean),
    buys: buys.split(' '), interests: [...new Set(buys.split(' ').map(id => goods[id].category))],
    canSeeYouki: !['N008','N009','N021','N022','N023'].includes(npcId) };
}
const food = 'whiteRice onion pickledVegetables dango';
export const ordinary = [
  profile('N021','人间之里村民','flowerSeed riceSeed whiteRice','flowerSeed riceSeed'),
  profile('N022','人间之里村民','whiteRice pickledVegetables dango','teaLeaf teaPot teaCup onion'),
  profile('N023','人间之里村民','whiteRice pickledVegetables teaLeaf teaPot teaCup incenseBurner','whiteRice pickledVegetables teaLeaf teaCup'),
  ...['N024','N025'].map(id => profile(id,'妖怪猫','mushroom medicinalHerb dango freshFlower')),
  profile('N026','妖怪狸','teaPot incenseBurner compass','alarmClock camera oilUmbrella compass pocketWatch radio'),
  profile('N027','妖怪狸','oilUmbrella compass pocketWatch',food+' teaLeaf teaPot teaCup'),
  profile('N028','河童','salvagedGear precisionSpring','copperOre salvagedGear precisionSpring oldBattery'),
  profile('N029','河童','oldBattery camera radio alarmClock','ironOre copperOre salvagedGear precisionSpring ironIngot copperIngot'),
  ...['N030','N031'].map(id => profile(id,'普通妖精','mushroom medicinalHerb flowerSeed riceSeed','mushroom freshFlower flowerSeed riceSeed')),
  ...['N032','N033'].map(id => profile(id,'向日葵妖精','freshFlower flowerSeed medicinalHerb riceSeed','freshFlower flowerSeed riceSeed')),
];
export const specials = [
  profile('N007','魔法使','magicCrystal youkiCrystal'),
  profile('N008','巫女','medicinalHerb lantern','medicinalHerb lantern incenseBurner'),
  profile('N009','人间之里教师','oldBook teaLeaf teaCup'),
  profile('N010','魔法使','wood magicCrystal precisionSpring'),
  profile('N011','流动商人','oldBattery camera radio alarmClock','oldBattery camera salvagedGear precisionSpring alarmClock'),
];
export const meiling = profile('N017','红魔馆门番','',food);
export const maid = profile('N018','妖精女仆','',food);
export const roll = (random,min,max) => min + Math.floor(random()*(max-min+1));
function sample(pool,n,random) {
  const left = [...pool], result = [];
  while (left.length && result.length<n) result.push(...left.splice(roll(random,0,left.length-1),1));
  return result;
}
export function supply({npcId:id,sellItems,day,sellFocusCategory},random) {
  const qty = (lo,hi) => roll(random,lo,hi);
  const items = [];
  const add = (key,n=1) => { for(let i=0;i<n;i++) items.push(key); };
  if(id==='N021') {
    add('flowerSeed',qty(2,3)); add('riceSeed',qty(1,2)); add('whiteRice',qty(1,2));
    if(random()<0.3) add('onionSeed');
    if(day>=14 && random()<0.2) add('inkGrassSeed');
  } else if(id==='N028') {
    add('salvagedGear',qty(1,2)); add('precisionSpring');
  } else {
    const n = id==='N022'?1:['N011','N029'].includes(id)?2:qty(2,3);
    const chosen = sample(sellItems,n,random);
    const matches = sellItems.filter(k=>matchesCategory(k,sellFocusCategory));
    if(matches.length && !chosen.some(k=>matches.includes(k))) chosen[0]=sample(matches,1,random)[0];
    for(const key of chosen) {
      if(id==='N022') add(key,qty(5,6));
      else if(id==='N011' && key==='oldBattery') add(key,qty(2,3));
      else add(key,['N007','N008','N010','N011','N026','N027','N029'].includes(id)?1:qty(1,2));
    }
    if(id==='N029') {
      add('ironOre',2); add('copperOre');
      if(random()<0.2) add(random()<0.5?'gearMold':'precisionSpringMold');
    }
    if(day>=14 && id==='N026' && random()<0.15) add('paper');
    if(day>=14 && id==='N010' && random()<0.08) add('inkIngot');
  }
  return items;
}
export function matchesCategory(key,category) {
  const actual = goods[key].category;
  return actual===category || (category==='食物' && ['食物农产品','精制食物'].includes(actual));
}
export function order({npcId:id,buys},random,focus) {
  let pool=buys, lo=1, hi=3, count=roll(random,1,2);
  if(id==='N021') { count=1; lo=2; hi=4; }
  if(id==='N022') {
    if(random()<0.5) return {onion:roll(random,3,5)};
    pool=buys.slice(0,3);
  }
  if(id==='N027') { pool=random()<0.5?buys.slice(0,4):buys.slice(4); hi=2; }
  if(id==='N029') pool=random()<0.5?buys.slice(0,4):buys.slice(4);
  if(id==='N017'||id==='N018') {lo=2;hi=id==='N017'?3:4;}
  if(id==='N011') return {[random()<0.5?'alarmClock':'camera']:1,[sample(['oldBattery','salvagedGear','precisionSpring'],1,random)[0]]:1};
  if(id==='N026') return Object.fromEntries(buys.map(k=>[k,1]));
  const keys=sample(pool,count,random);
  const preferred=pool.filter(k=>matchesCategory(k,focus));
  if(preferred.length && !keys.some(k=>preferred.includes(k))) keys[0]=sample(preferred,1,random)[0];
  return Object.fromEntries(keys.map(k=>[k,k==='youkiCrystal'?1:roll(random,lo,hi)]));
}
export function accepts(guest,item) {
  const id=item.definitionId;
  if(id==='hakkero') return false;
  if(!guest.demand) return guest.interests.some(c=>matchesCategory(id,c));
  return (guest.demand[id]||0) > (guest.purchasedDefinitionIds||[]).filter(k=>k===id).length;
}
export function appraisal(item) {
  if (item.definitionId === 'talisman') return TALISMAN_VALUES[item.qualityMetrics?.grade ?? item.quality] ?? goods.talisman.baseValue;
  if (item.definitionId === 'inkIngot') return Math.round(goods.inkIngot.baseValue * (item.inkUses ?? 3) / 3);
  const recipe=REPAIR_RECIPES.find(r=>r.definitionId===item.definitionId && r.severity===item.repairSeverity);
  if(!recipe) return goods[item.definitionId].baseValue;
  return Math.round(recipe.dismantleOutputs.reduce((sum,k)=>sum+goods[k].baseValue,0)*recipe.purchaseMultiplier);
}
export function salePrice(item,guest) {
  if (guest?.eventType === 'garlic-order' && item.definitionId === 'onion') return 90;
  const retail=Math.round(appraisal(item)*ECONOMY.retailRate);
  const bonus=guest?.preferredPurchaseItemId===item.definitionId ? guest.preferredPurchaseBonusRate??0.3 : 0;
  const premium=guest?.canSeeYouki && item.youkiLevel>0 ? guest.youkiPremium||0 : 0;
  return Math.round(retail*(1+bonus))+premium;
}
export function saleTerms(item, guest, companions = []) {
  const delivery = guest.eventType === 'reimu-talisman-request';
  const listed = salePrice(item, guest) + (delivery
    ? companions.reduce((sum,extra)=>sum+salePrice(extra,guest),0) : 0);
  const budget = guest.remainingBudget ?? guest.budget;
  if (!Number.isSafeInteger(budget) || budget < 0) throw new Error('Invalid buyer budget');
  const price = Math.min(listed, budget);
  const label = price === 0 ? '确认赠送' : price < listed ? '低价出售' : delivery ? '确认交付' : '确认出售';
  return {listed, price, difference: listed - price, label, delivery};
}
export function canStack(a,b) {
  return a.definitionId===b.definitionId && goods[a.definitionId].stackable && a.inkUses === b.inkUses &&
    !a.youkiLevel && !b.youkiLevel && !a.repairSeverity && !b.repairSeverity;
}
