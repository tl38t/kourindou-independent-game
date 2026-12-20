import test from 'node:test';
import assert from 'node:assert/strict';
import {harvest, planBatch, repairPayment, restoreTalismanJobs} from './production.js';
import {ItemStore} from './item-model.js';
import {appraisal, canStack} from './market.js';
import {ITEM_DEFINITIONS, TALISMAN_RECIPE, SMELTING_RECIPES, MANUFACTURING_RECIPES} from './catalog.js';
import {createDailyVisitors} from './visitor-catalog.js';

for (const [seed, days, crop, quantity, chance] of [
  ['flowerSeed',1,'freshFlower',1,.30],
  ['riceSeed',2,'whiteRice',1,.30],
  ['onionSeed',3,'onion',3,.10],
  ['inkGrassSeed',3,'inkIngot',1,.10],
]) {
  test(seed+' has the correct growing time, harvest and seed return threshold',()=>{
    assert.equal(ITEM_DEFINITIONS[seed].growthDays,days);
    const expected=Array(quantity).fill(crop);
    assert.deepEqual(harvest(seed,()=>chance),expected);
    assert.deepEqual(harvest(seed,()=>chance-.001),[...expected,seed]);
  });
}

test('one sheet takes one action and one of each input',()=>{
  const stock=['paper','inkIngot','youkiCrystal'].map(definitionId=>({definitionId}));
  const plan=planBatch(TALISMAN_RECIPE,stock,()=>true);
  assert.equal(new Set(plan.inputs).size,3);
  assert.equal(TALISMAN_RECIPE.quantity,1);
  assert.equal(TALISMAN_RECIPE.actionPoints,1);
  for(const reserved of stock){
    const missing=planBatch(TALISMAN_RECIPE,stock,i=>i!==reserved);
    assert.equal(missing.ok,false);
    assert.deepEqual(missing.inputs,[]);
    assert.equal(missing.missing,reserved.definitionId);
  }
});
test('opened ink keeps its remaining uses and is consumed before fresh ink',()=>{
  const store=new ItemStore();
  const full=store.create('inkIngot');
  const opened=store.create('inkIngot',{inkUses:2});
  const last=store.create('inkIngot',{inkUses:1});
  assert.deepEqual([full,opened,last].map(appraisal),[240,160,80]);
  assert.equal(canStack(full,opened),false);
  assert.equal(new ItemStore().create('inkIngot',JSON.parse(JSON.stringify(opened))).inkUses,2);
  const stock=[full,opened,last,store.create('paper'),store.create('youkiCrystal')];
  assert.ok(planBatch(TALISMAN_RECIPE,stock,()=>true).inputs.includes(last));
  assert.ok(planBatch(TALISMAN_RECIPE,stock,i=>i!==last).inputs.includes(opened));
  assert.throws(()=>store.create('inkIngot',{inkUses:0}),/Invalid ink/);
});
test('prepaid old batches retain all outputs and time already spent',()=>{
  for (const progress of [0,1,2]) {
    const jobs=restoreTalismanJobs({talismanJob:{progress,metrics:{grade:'良品'}}});
    assert.equal(jobs.length,3-progress);
    assert.equal(jobs.reduce((sum,j)=>sum+j.quantity,0),3);
    assert.deepEqual(restoreTalismanJobs({talismanJobs:jobs}),jobs);
  }
});
test('each sheet is valued separately at the four agreed grades',()=>{
  assert.deepEqual(['粗制','普通','良品','上品'].map(quality=>appraisal({definitionId:'talisman',quality})),[480,600,690,780]);
});
test('repair fees lose 10% per late workday and never reduce material refunds',()=>{
  for(const [severity,materials,fee] of [['light',0,100],['medium',180,180],['severe',280,240]]){
    const payout=completedDay=>repairPayment({itemDefinitionId:'alarmClock',severity,acceptedDay:2,completedDay});
    assert.equal(payout(2),materials+fee);
    assert.equal(payout(3),materials+fee*.9);
    assert.equal(payout(15),materials);
  }
});
test('the order stays on schedule even with a repair follow-up and a seed visit',()=>{
  const visits=day=>createDailyVisitors({day,popularity:0,repairCommission:{status:'accepted'},random:()=>.9});
  for(let day=1;day<=28;day++){
    const orders=visits(day).filter(v=>v.eventType==='reimu-talisman-request');
    assert.equal(orders.length,[14,16,18,20,22,24].includes(day)?1:0);
    if(orders.length)assert.ok(orders[0].budget>=360 && orders[0].budget<=600 && orders[0].remainingBudget===orders[0].budget);
  }
});
test('smelting supports scrap and reusable molds for clock parts',()=>{
  const outputs=SMELTING_RECIPES.map(r=>r.outputId);
  const clock=MANUFACTURING_RECIPES.find(r=>r.outputId==='alarmClock');
  assert.equal(clock.actionPoints,3);
  for(const input of clock.inputs)assert.ok(outputs.includes(input.definitionId));
  for(const recipe of SMELTING_RECIPES){
    assert.ok(!recipe.inputs.some(r=>r.definitionId===recipe.moldId));
    if(recipe.id==='scrap')assert.deepEqual(recipe.inputs,[{definitionId:'scrap',quantity:2}]);
  }
});
