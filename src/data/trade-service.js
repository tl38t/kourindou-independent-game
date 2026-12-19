import { ITEM_OWNER, ITEM_STATE } from './item-model.js';
import { ITEM_DEFINITIONS } from './catalog.js';

export class TradeService {
  constructor(itemStore, startingBalance) {
    this.itemStore = itemStore;
    this.balance = startingBalance;
    this.saleQuotes = new Map();
  }

  quotePurchase(itemOrId, price) {
    const item = this.itemStore.find(itemOrId);
    if (!item || ![ITEM_OWNER.CUSTOMER, ITEM_OWNER.CUSTOMER_REIMU].includes(item.owner)
      || item.state !== ITEM_STATE.PENDING_PURCHASE) {
      return { ok: false, reason: 'item-not-pending-purchase' };
    }
    if (ITEM_DEFINITIONS[item.definitionId].questOnly) return { ok: false, reason: 'quest-only' };
    if (item.appraisal?.status !== 'appraised') return { ok: false, reason: 'item-not-appraised' };
    if (!Number.isSafeInteger(price) || price < 0) return { ok: false, reason: 'invalid-price' };
    return { ok: true, price, balance: this.balance };
  }

  purchase({ itemOrId, price, placement, canPlace = () => true, acquiredAt }) {
    const quote = this.quotePurchase(itemOrId, price);
    if (!quote.ok) return quote;
    if (!Number.isSafeInteger(this.balance) || this.balance < price) return { ok: false, reason: 'insufficient-funds' };
    if (!Number.isSafeInteger(this.balance - price)) return { ok: false, reason: 'invalid-balance' };
    const item = this.itemStore.get(itemOrId);
    if (!placement || !canPlace(item, placement)) return { ok: false, reason: 'inventory-full' };

    try {
      this.itemStore.transition(item, ITEM_STATE.PLAYER_INVENTORY, {
        expectedState: ITEM_STATE.PENDING_PURCHASE,
        owner: ITEM_OWNER.PLAYER,
        column: placement.column,
        row: placement.row,
        acquiredAt,
      });
    } catch (error) {
      return { ok: false, reason: 'commit-failed', error };
    }
    this.balance -= price;
    return { ok: true, item, balance: this.balance };
  }

  purchaseBatch({ offers, totalPrice, canPlace = () => true, acquiredAt }) {
    if (!Array.isArray(offers) || offers.length < 2) return { ok: false, reason: 'invalid-batch' };
    if (!Number.isSafeInteger(totalPrice) || totalPrice < 0) return { ok: false, reason: 'invalid-price' };
    if (!Number.isSafeInteger(this.balance) || this.balance < totalPrice) {
      return { ok: false, reason: 'insufficient-funds' };
    }
    if (!Number.isSafeInteger(this.balance - totalPrice)) return { ok: false, reason: 'invalid-balance' };

    const items = [];
    for (const offer of offers) {
      const item = this.itemStore.find(offer?.itemOrId);
      if (!item || ![ITEM_OWNER.CUSTOMER, ITEM_OWNER.CUSTOMER_REIMU].includes(item.owner)
        || item.state !== ITEM_STATE.PENDING_PURCHASE) {
        return { ok: false, reason: 'item-not-pending-purchase' };
      }
      if (ITEM_DEFINITIONS[item.definitionId].questOnly) return { ok: false, reason: 'quest-only' };
      if (items.some(entry => entry.item === item)) return { ok: false, reason: 'duplicate-item' };
      if (item.appraisal?.status !== 'appraised') return { ok: false, reason: 'item-not-appraised' };
      if (!offer.placement || !canPlace(item, offer.placement, items.length)) {
        return { ok: false, reason: 'inventory-full' };
      }
      items.push({ item, placement: offer.placement });
    }

    try {
      for (const { item, placement } of items) {
        this.itemStore.transition(item, ITEM_STATE.PLAYER_INVENTORY, {
          expectedState: ITEM_STATE.PENDING_PURCHASE,
          owner: ITEM_OWNER.PLAYER,
          column: placement.column,
          row: placement.row,
          acquiredAt: typeof acquiredAt === 'function' ? acquiredAt(item) : acquiredAt,
        });
      }
    } catch (error) {
      return { ok: false, reason: 'commit-failed', error };
    }

    this.balance -= totalPrice;
    return { ok: true, items: items.map(({ item }) => item), balance: this.balance };
  }

  quoteSale(itemOrId, price) {
    const item = this.itemStore.find(itemOrId);
    if (item && ITEM_DEFINITIONS[item.definitionId].questOnly) return { ok: false, reason: 'quest-only' };
    if (!item || item.owner !== ITEM_OWNER.PLAYER
      || ![ITEM_STATE.PLAYER_INVENTORY, ITEM_STATE.DISPLAY_CASE].includes(item.state)) {
      return { ok: false, reason: 'item-not-for-sale' };
    }
    if (!Number.isSafeInteger(price) || price < 0) return { ok: false, reason: 'invalid-price' };
    if (this.saleQuotes.has(item.instanceId)) return { ok: false, reason: 'sale-already-quoted' };
    const origin = {
      state: item.state,
      location: item.location,
      column: item.column,
      row: item.row,
      rotation: item.rotation,
      flipped: item.flipped,
    };
    const quote = { origin, price };
    this.saleQuotes.set(item.instanceId, quote);
    return { ok: true, item, origin, price };
  }

  cancelSale(itemOrId, origin) {
    const item = this.itemStore.find(itemOrId);
    const quote = item && this.saleQuotes.get(item.instanceId);
    if (!item || !quote || item.owner !== ITEM_OWNER.PLAYER || item.state !== quote.origin.state
      || item.location !== quote.origin.location || origin?.location !== quote.origin.location) {
      return { ok: false, reason: 'sale-not-cancellable' };
    }
    this.saleQuotes.delete(item.instanceId);
    return { ok: true, item, balance: this.balance };
  }

  hasSaleQuote(itemOrId) {
    const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.instanceId;
    return this.saleQuotes.has(id);
  }

  sell(itemOrId, price, buyer = ITEM_OWNER.CUSTOMER) {
    const item = this.itemStore.find(itemOrId);
    if (!item || item.owner !== ITEM_OWNER.PLAYER || !this.saleQuotes.has(item.instanceId)
      || ![ITEM_STATE.PLAYER_INVENTORY, ITEM_STATE.DISPLAY_CASE].includes(item.state)) {
      return { ok: false, reason: 'item-not-pending-sale' };
    }
    if (!Number.isSafeInteger(price) || price < 0) return { ok: false, reason: 'invalid-price' };
    if (this.saleQuotes.get(item.instanceId).price !== price) return { ok: false, reason: 'quote-price-mismatch' };
    if (!Number.isSafeInteger(this.balance) || !Number.isSafeInteger(this.balance + price)) {
      return { ok: false, reason: 'invalid-balance' };
    }
    try {
      this.itemStore.transition(item, ITEM_STATE.SOLD, {
        expectedState: item.state,
        owner: buyer,
      });
    } catch (error) {
      return { ok: false, reason: 'commit-failed', error };
    }
    this.saleQuotes.delete(item.instanceId);
    this.balance += price;
    return { ok: true, item, balance: this.balance };
  }

  resetBalance(balance) {
    this.balance = balance;
  }
}
