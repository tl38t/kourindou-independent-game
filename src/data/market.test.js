import test from 'node:test';
import assert from 'node:assert/strict';
import {GOODS,WALLETS} from './economy-sheet.js';
import {ITEM_DEFINITIONS as goods, ECONOMY, INITIAL_STOCK, INITIAL_DISPLAY_STOCK} from './catalog.js';
import {ordinary,specials,accepts,salePrice,saleTerms,appraisal,canStack} from './market.js';
import {createDailyVisitors,createSellerManifest} from './visitor-catalog.js';
import {ItemStore,ITEM_OWNER,ITEM_STATE} from './item-model.js';
import {TradeService} from './trade-service.js';

function randomStream() {
  let n=42;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
const item = definitionId=>({definitionId});
test('sales use remaining cash without changing demand, wallet or the listed price',()=>{
  const tea=item('teaLeaf');
  for (const [remainingBudget,price,label] of [[120,96,'确认出售'],[96,96,'确认出售'],[12,12,'低价出售'],[0,0,'确认赠送']]) {
    const guest={budget:120,remainingBudget,demand:{teaLeaf:1}};
    assert.deepEqual(saleTerms(tea,guest),{listed:96,price,difference:96-price,label,delivery:false});
    assert.equal(guest.remainingBudget,remainingBudget);
    assert.ok(!accepts(guest,item('camera')));
    assert.ok(!accepts({...guest,purchasedDefinitionIds:['teaLeaf']},tea));
  }
});
test('free quote can be withdrawn and confirmed exactly once',()=>{
  const store=new ItemStore(),trade=new TradeService(store,1200);
  const tea=store.create('teaLeaf');
  const quote=trade.quoteSale(tea,0);
  assert.ok(trade.cancelSale(tea,quote.origin).ok);
  assert.equal(tea.state,ITEM_STATE.PLAYER_INVENTORY);
  assert.ok(trade.quoteSale(tea,0).ok);
  assert.ok(trade.sell(tea,0).ok);
  assert.ok(!trade.sell(tea,0).ok);
  assert.equal(trade.balance,1200);
});
test('the three-sheet order uses the buyer wallet and the normal preferred price',()=>{
  const guest={eventType:'reimu-talisman-request',budget:600,remainingBudget:600,preferredPurchaseItemId:'talisman'};
  const others = ['良品','上品'].map(quality=>({definitionId:'talisman',quality}));
  const quote=saleTerms(item('talisman'),guest,others);
  assert.equal(quote.listed,936+1076+1217);
  assert.equal(quote.price,600);
  assert.equal(saleTerms(item('talisman'),{...guest,remainingBudget:390},others).price,390);
});
test('all workbook entries and starting assets match the configured economy',()=>{
  assert.equal(Object.keys(goods).length,43);
  for(const [key,row] of Object.entries(GOODS)){
    const def=goods[key];
    assert.equal(def.sheetId,row.id);
    assert.equal(def.category,row.category);
    assert.equal(def.stackable,row.stackable);
    if(row.price!==null) assert.equal(def.baseValue,row.price);
    assert.ok(Number.isInteger(def.footprint.width) && Number.isInteger(def.footprint.height));
  }
  assert.equal(ECONOMY.startingBalance,1200);
  assert.equal([...INITIAL_STOCK,...INITIAL_DISPLAY_STOCK].reduce((v,i)=>v+goods[i.id].baseValue,0),955);
  assert.equal(ECONOMY.shopBuyRate,1);
  assert.equal(ECONOMY.retailRate,1.2);
  assert.deepEqual(ECONOMY.bulkBuyDiscount,[15,25]);
});
test('ordinary identities, demand, per-visit budgets and discounts stay within bounds',()=>{
  const random=randomStream(), seen=new Set();
  for(let i=0;i<500;i++){
    const guests=createDailyVisitors({day:4+i%21,popularity:24,random,youkiUmbrellaPurchased:true});
    for(const g of guests){
      if(!g.npcId||g.eventType)continue;
      seen.add(g.npcId);
      const [min,max]=WALLETS[g.npcId].budget;
      assert.ok(g.budget>=min && g.budget<=max);
      if(g.role==='seller') {
        assert.ok(g.bulkDiscount>=15 && g.bulkDiscount<=25);
        assert.ok(createSellerManifest(g,random).every(k=>goods[k]));
      } else {
        for(const [k,q] of Object.entries(g.demand)){
          assert.ok(accepts(g,item(k)));
          assert.ok(!accepts({...g,purchasedDefinitionIds:Array(q).fill(k)},item(k)));
        }
        assert.ok(!accepts(g,item('hakkero')));
      }
    }
  }
  assert.equal(ordinary.length,13);
  for(const p of [...ordinary,...specials]) assert.ok(seen.has(p.npcId),p.name);
});
test('farmer, merchant, Alice and kappa follow independent supply rolls',()=>{
  const random=randomStream();
  for(const [id,key,rate] of [['N021','onionSeed',.3],['N021','inkGrassSeed',.2],['N026','paper',.15],['N010','inkIngot',.08],['N029','gearMold',.1]]){
    const p=[...ordinary,...specials].find(p=>p.npcId===id);
    const generate=day=>createSellerManifest({...p,sellItems:p.sells,day},random);
    let count=0;
    for(let i=0;i<10000;i++){
      const list=generate(14);
      if(list.includes(key))count++;
      if(id==='N029'){
        assert.equal(list.filter(k=>k==='ironOre').length,2);
        assert.equal(list.filter(k=>k==='copperOre').length,1);
      }
      if(['paper','inkGrassSeed','inkIngot'].includes(key))assert.ok(!generate(13).includes(key));
    }
    assert.ok(Math.abs(count/10000-rate)<.015,key);
  }
});
test('one additional seed visit on day 18 only if no previous purchase',()=>{
  const queue=(day,inkSeedObtained)=>createDailyVisitors({day,inkSeedObtained,popularity:10,random:randomStream()});
  const special=g=>g.eventType==='ink-seed-guarantee';
  assert.equal(queue(18,false).length,queue(18,true).length+1);
  assert.deepEqual(queue(18,false).find(special).fixedOfferItemIds,['inkGrassSeed']);
  for(const d of [17,19])assert.ok(!queue(d,false).some(special));
});
test('damage and supernatural bonuses respect the material prices',()=>{
  for(const [k,values] of [['alarmClock',[403,156,63]],['camera',[364,156,63]]]){
    assert.deepEqual(['light','medium','severe'].map(repairSeverity=>appraisal({...item(k),repairSeverity})),values);
  }
  const umbrella={...item('oilUmbrella'),youkiLevel:2};
  assert.equal(salePrice(umbrella,{canSeeYouki:false,youkiPremium:150}),216);
  assert.equal(salePrice(umbrella,{canSeeYouki:true,youkiPremium:150}),366);
  assert.equal(salePrice(umbrella,{preferredPurchaseItemId:'oilUmbrella'}),281);
});
test('only matching plain stackable items may share cells',()=>{
  for(const k of ['onion','onionSeed','inkGrassSeed','inkIngot','paper'])assert.ok(canStack(item(k),item(k)));
  assert.ok(!canStack(item('onion'),item('paper')));
  assert.ok(!canStack(item('teaCup'),item('teaCup')));
  assert.ok(!canStack({...item('paper'),youkiLevel:1},item('paper')));
});
test('batch does not spend money on unchecked stock or move any of it',()=>{
  const store=new ItemStore(), trade=new TradeService(store,1200);
  const items=['teaCup','teaPot'].map(k=>store.create(k,{state:ITEM_STATE.CUSTOMER_HELD,owner:ITEM_OWNER.CUSTOMER}));
  for(const i of items)store.transition(i,ITEM_STATE.PENDING_PURCHASE);
  const batch={offers:items.map((i,column)=>({itemOrId:i.instanceId,placement:{column,row:0}})),totalPrice:152};
  items[0].appraisal.status='appraised';
  assert.equal(trade.purchaseBatch(batch).reason,'item-not-appraised');
  assert.equal(trade.balance,1200);
  assert.ok(items.every(i=>i.state===ITEM_STATE.PENDING_PURCHASE));
  items[1].appraisal.status='appraised';
  assert.equal(trade.purchaseBatch({...batch,offers:[batch.offers[0],batch.offers[0]]}).reason,'duplicate-item');
  assert.equal(trade.balance,1200);
  assert.ok(trade.purchaseBatch(batch).ok);
  assert.equal(trade.balance,1048);
});
test('quest furnace cannot be sold through the trade service',()=>{
  const store=new ItemStore();
  const trade=new TradeService(store,1200);
  assert.equal(trade.quoteSale(store.create('hakkero'),1).reason,'quest-only');
});
