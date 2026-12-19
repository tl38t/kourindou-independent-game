import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_DEFINITIONS } from './catalog.js';
import {
  ItemStore,
  ITEM_LOCATION,
  ITEM_OWNER,
  ITEM_STATE,
  flipItem,
  getItemFootprint,
  rotateItem,
} from './item-model.js';
import { TradeService } from './trade-service.js';

function createStore() {
  let nextId = 0;
  return new ItemStore({ idFactory: () => `test-item-${++nextId}` });
}

function createAppraisedCustomerWatch(store) {
  const item = store.create('pocketWatch', {
    owner: ITEM_OWNER.CUSTOMER_REIMU,
    state: ITEM_STATE.CUSTOMER_HELD,
  });
  store.transition(item, ITEM_STATE.PENDING_PURCHASE);
  store.transition(item, ITEM_STATE.APPRAISING);
  store.transition(item, ITEM_STATE.PENDING_PURCHASE, {
    appraisal: { status: 'appraised', authenticity: 'authentic', notes: ['真品'] },
  });
  return item;
}

test('definitions carry separated catalog data and occupied-cell footprints', () => {
  for (const [definitionId, definition] of Object.entries(ITEM_DEFINITIONS)) {
    assert.equal(definition.definitionId, definitionId);
    assert.ok(definition.name);
    assert.ok(definition.description);
    assert.ok(definition.icon);
    assert.ok(definition.questOnly ? definition.baseValue === 0 : definition.baseValue > 0);
    assert.ok(definition.category);
    assert.ok(definition.footprint.width > 0);
    assert.ok(definition.footprint.height > 0);
    assert.ok(definition.footprint.cells.length > 0);
  }
});

test('quote is read-only and purchase transfers the same customer instance to inventory', () => {
  const store = createStore();
  const customerItem = createAppraisedCustomerWatch(store);
  const trade = new TradeService(store, 2000);

  assert.deepEqual(trade.quotePurchase(customerItem, 840), { ok: true, price: 840, balance: 2000 });
  assert.equal(trade.balance, 2000);
  assert.equal(customerItem.state, ITEM_STATE.PENDING_PURCHASE);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY).length, 0);

  const result = trade.purchase({
    itemOrId: customerItem.instanceId,
    price: 840,
    placement: { column: 2, row: 1 },
    canPlace: () => true,
    acquiredAt: { day: 3, source: 'customer_purchase' },
  });

  assert.equal(result.ok, true);
  assert.equal(result.item, customerItem);
  assert.equal(result.item.instanceId, customerItem.instanceId);
  assert.equal(result.item.owner, ITEM_OWNER.PLAYER);
  assert.equal(result.item.state, ITEM_STATE.PLAYER_INVENTORY);
  assert.equal(result.item.location, ITEM_LOCATION.INVENTORY);
  assert.deepEqual(result.item.acquiredAt, { day: 3, source: 'customer_purchase' });
  assert.equal(trade.balance, 1160);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY)[0], customerItem);
  assert.equal(store.all().length, 1);
});

test('an unappraised customer item cannot be purchased through the transaction service', () => {
  const store = createStore();
  const item = store.create('pocketWatch', {
    owner: ITEM_OWNER.CUSTOMER_REIMU,
    state: ITEM_STATE.CUSTOMER_HELD,
  });
  store.transition(item, ITEM_STATE.PENDING_PURCHASE);
  const trade = new TradeService(store, 2000);

  const result = trade.purchase({
    itemOrId: item.instanceId,
    price: 840,
    placement: { column: 0, row: 0 },
  });
  assert.equal(result.reason, 'item-not-appraised');
  assert.equal(trade.balance, 2000);
  assert.equal(item.state, ITEM_STATE.PENDING_PURCHASE);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY).length, 0);
});

test('purchase preflight failures leave both balance and item placement unchanged', () => {
  const store = createStore();
  const item = createAppraisedCustomerWatch(store);
  const trade = new TradeService(store, 1000);

  const noSpace = trade.purchase({ itemOrId: item.instanceId, price: 840, placement: null });
  assert.equal(noSpace.ok, false);
  assert.equal(noSpace.reason, 'inventory-full');
  assert.equal(trade.balance, 1000);
  assert.equal(item.state, ITEM_STATE.PENDING_PURCHASE);
  assert.deepEqual(store.at(ITEM_LOCATION.INVENTORY), []);

  const poorStore = createStore();
  const poorItem = createAppraisedCustomerWatch(poorStore);
  const poorTrade = new TradeService(poorStore, 10);
  const unaffordable = poorTrade.purchase({
    itemOrId: poorItem.instanceId,
    price: 840,
    placement: { column: 0, row: 0 },
  });
  assert.equal(unaffordable.reason, 'insufficient-funds');
  assert.equal(poorTrade.balance, 10);
  assert.equal(poorItem.state, ITEM_STATE.PENDING_PURCHASE);
});

test('inventory and display moves keep one shared instance and update state', () => {
  const store = createStore();
  const item = store.create('wood', { state: ITEM_STATE.PLAYER_INVENTORY, column: 1, row: 2 });
  const trade = new TradeService(store, 1000);

  store.transition(item, ITEM_STATE.DISPLAY_CASE, { column: 0, row: 1 });
  assert.equal(store.at(ITEM_LOCATION.INVENTORY).length, 0);
  assert.equal(store.at(ITEM_LOCATION.DISPLAY_CASE)[0], item);
  assert.equal(item.state, ITEM_STATE.DISPLAY_CASE);

  store.transition(item, ITEM_STATE.PLAYER_INVENTORY, { column: 3, row: 0 });
  assert.equal(store.at(ITEM_LOCATION.DISPLAY_CASE).length, 0);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY)[0], item);
  assert.equal(item.instanceId, 'test-item-1');
  assert.equal(trade.balance, 1000);
  assert.equal(store.all().length, 1);
});

test('rotation and flipping preserve the existing grid footprint behavior', () => {
  const store = createStore();
  const pen = store.create('lantern', { state: ITEM_STATE.PLAYER_INVENTORY });
  assert.deepEqual(getItemFootprint(pen), {
    width: 1,
    height: 2,
    cells: [[0, 0], [0, 1]],
  });
  rotateItem(pen, 1);
  assert.deepEqual(getItemFootprint(pen), {
    width: 2,
    height: 1,
    cells: [[1, 0], [0, 0]],
  });
  const fan = store.create('wood', { state: ITEM_STATE.PLAYER_INVENTORY });
  flipItem(fan);
  assert.deepEqual(getItemFootprint(fan), {
    width: 2,
    height: 1,
    cells: [[1, 0], [0, 0]],
  });
});

test('sale quote and cancellation leave inventory, owner, location and grid transform unchanged', () => {
  const store = createStore();
  const item = store.create('magicCrystal', {
    state: ITEM_STATE.PLAYER_INVENTORY,
    column: 4,
    row: 2,
    rotation: 1,
    flipped: true,
  });
  const trade = new TradeService(store, 1000);
  const prepared = trade.quoteSale(item, 1200);

  assert.equal(prepared.ok, true);
  assert.equal(item.state, ITEM_STATE.PLAYER_INVENTORY);
  assert.equal(item.location, ITEM_LOCATION.INVENTORY);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY)[0], item);
  assert.equal(trade.balance, 1000);
  assert.equal(trade.sell(item.instanceId, 1100).reason, 'quote-price-mismatch');
  assert.equal(item.state, ITEM_STATE.PLAYER_INVENTORY);
  assert.equal(trade.balance, 1000);

  const cancelled = trade.cancelSale(item.instanceId, prepared.origin);
  assert.equal(cancelled.ok, true);
  assert.equal(item.state, ITEM_STATE.PLAYER_INVENTORY);
  assert.equal(item.owner, ITEM_OWNER.PLAYER);
  assert.equal(item.location, ITEM_LOCATION.INVENTORY);
  assert.deepEqual([item.column, item.row, item.rotation, item.flipped], [4, 2, 1, true]);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY)[0], item);
  assert.equal(trade.balance, 1000);
  assert.equal(trade.hasSaleQuote(item), false);
});

test('sold and disassembled instances cannot be sold or processed a second time', () => {
  const store = createStore();
  const trade = new TradeService(store, 1000);
  const soldItem = store.create('oldBook', { state: ITEM_STATE.PLAYER_INVENTORY });
  const sale = trade.quoteSale(soldItem, 1200);
  assert.equal(trade.sell(soldItem.instanceId, 1200).ok, true);
  assert.equal(soldItem.state, ITEM_STATE.SOLD);
  assert.equal(trade.quoteSale(soldItem, 1200).ok, false);
  assert.equal(trade.sell(soldItem.instanceId, 1200).ok, false);
  assert.equal(store.at(ITEM_LOCATION.INVENTORY).length, 0);
  assert.equal(trade.balance, 2200);

  const dismantledItem = store.create('pocketWatch', { state: ITEM_STATE.PLAYER_INVENTORY });
  store.transition(dismantledItem, ITEM_STATE.DISMANTLING);
  store.transition(dismantledItem, ITEM_STATE.DISASSEMBLED, { owner: null });
  assert.equal(dismantledItem.state, ITEM_STATE.DISASSEMBLED);
  assert.equal(trade.quoteSale(dismantledItem, 1200).ok, false);
  assert.throws(() => store.transition(dismantledItem, ITEM_STATE.PLAYER_INVENTORY), /Illegal item transition/);
  assert.equal(sale.ok, true);
});

test('illegal direct state transitions and duplicate instance identifiers are rejected', () => {
  const store = createStore();
  const item = store.create('pocketWatch', { state: ITEM_STATE.PLAYER_INVENTORY, instanceId: 'stable-id' });
  assert.throws(() => store.create('wood', { instanceId: 'stable-id' }), /Duplicate item instanceId/);
  assert.throws(() => store.transition(item, ITEM_STATE.APPRAISING), /Illegal item transition/);
  assert.equal(item.state, ITEM_STATE.PLAYER_INVENTORY);
});
