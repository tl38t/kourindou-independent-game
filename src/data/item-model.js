import { ITEM_DEFINITIONS } from './catalog.js';

export const ITEM_OWNER = Object.freeze({
  PLAYER: 'player',
  CUSTOMER: 'customer',
  CUSTOMER_REIMU: 'customer:reimu',
});

export const ITEM_LOCATION = Object.freeze({
  CUSTOMER: 'customer',
  COUNTER: 'counter',
  INVENTORY: 'inventory',
  DISPLAY_CASE: 'display_case',
  RESEARCH: 'research',
  WORKSHOP: 'workshop',
  WORKSHOP_OUTPUT: 'workshop_output',
  GARDEN: 'garden',
  REPAIR: 'repair',
  SOLD: 'sold',
  DISASSEMBLED: 'disassembled',
  RETURNED: 'returned',
});

export const ITEM_STATE = Object.freeze({
  CUSTOMER_HELD: 'customer_held',
  PENDING_PURCHASE: 'pending_purchase',
  PLAYER_INVENTORY: 'player_inventory',
  DISPLAY_CASE: 'display_case',
  APPRAISING: 'appraising',
  RESEARCHING: 'researching',
  DISMANTLING: 'dismantling',
  REPAIRING: 'repairing',
  WORKSHOP_OUTPUT: 'workshop_output',
  PLANTED: 'planted',
  SOLD: 'sold',
  DISASSEMBLED: 'disassembled',
  RETURNED: 'returned',
});

const ALLOWED_TRANSITIONS = Object.freeze({
  [ITEM_STATE.CUSTOMER_HELD]: [ITEM_STATE.PENDING_PURCHASE, ITEM_STATE.REPAIRING, ITEM_STATE.RETURNED],
  [ITEM_STATE.PENDING_PURCHASE]: [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.APPRAISING, ITEM_STATE.PLAYER_INVENTORY, ITEM_STATE.RETURNED],
  [ITEM_STATE.APPRAISING]: [ITEM_STATE.PENDING_PURCHASE],
  [ITEM_STATE.PLAYER_INVENTORY]: [ITEM_STATE.DISPLAY_CASE, ITEM_STATE.RESEARCHING, ITEM_STATE.DISMANTLING, ITEM_STATE.REPAIRING, ITEM_STATE.PLANTED, ITEM_STATE.SOLD, ITEM_STATE.DISASSEMBLED],
  [ITEM_STATE.DISPLAY_CASE]: [ITEM_STATE.PLAYER_INVENTORY, ITEM_STATE.SOLD],
  [ITEM_STATE.RESEARCHING]: [ITEM_STATE.PLAYER_INVENTORY],
  [ITEM_STATE.DISMANTLING]: [ITEM_STATE.DISASSEMBLED],
  [ITEM_STATE.REPAIRING]: [ITEM_STATE.PLAYER_INVENTORY, ITEM_STATE.WORKSHOP_OUTPUT, ITEM_STATE.RETURNED],
  [ITEM_STATE.WORKSHOP_OUTPUT]: [ITEM_STATE.PLAYER_INVENTORY],
  [ITEM_STATE.PLANTED]: [ITEM_STATE.DISASSEMBLED],
  [ITEM_STATE.RETURNED]: [],
  [ITEM_STATE.SOLD]: [],
  [ITEM_STATE.DISASSEMBLED]: [],
});

const LOCATION_FOR_STATE = Object.freeze({
  [ITEM_STATE.CUSTOMER_HELD]: ITEM_LOCATION.CUSTOMER,
  [ITEM_STATE.PENDING_PURCHASE]: ITEM_LOCATION.COUNTER,
  [ITEM_STATE.PLAYER_INVENTORY]: ITEM_LOCATION.INVENTORY,
  [ITEM_STATE.DISPLAY_CASE]: ITEM_LOCATION.DISPLAY_CASE,
  [ITEM_STATE.APPRAISING]: ITEM_LOCATION.COUNTER,
  [ITEM_STATE.RESEARCHING]: ITEM_LOCATION.RESEARCH,
  [ITEM_STATE.DISMANTLING]: ITEM_LOCATION.WORKSHOP,
  [ITEM_STATE.REPAIRING]: ITEM_LOCATION.REPAIR,
  [ITEM_STATE.WORKSHOP_OUTPUT]: ITEM_LOCATION.WORKSHOP_OUTPUT,
  [ITEM_STATE.PLANTED]: ITEM_LOCATION.GARDEN,
  [ITEM_STATE.SOLD]: ITEM_LOCATION.SOLD,
  [ITEM_STATE.DISASSEMBLED]: ITEM_LOCATION.DISASSEMBLED,
  [ITEM_STATE.RETURNED]: ITEM_LOCATION.RETURNED,
});

const TERMINAL_STATES = new Set([ITEM_STATE.SOLD, ITEM_STATE.DISASSEMBLED, ITEM_STATE.RETURNED]);
let fallbackIdSequence = 0;

function createInstanceId() {
  if (globalThis.crypto?.randomUUID) return `item-${globalThis.crypto.randomUUID()}`;
  fallbackIdSequence += 1;
  return `item-${Date.now().toString(36)}-${fallbackIdSequence.toString(36)}`;
}

function cloneAppraisal(appraisal) {
  return { ...appraisal, notes: [...(appraisal.notes || [])] };
}

export function getItemDefinition(itemOrDefinitionId) {
  const definitionId = typeof itemOrDefinitionId === 'string'
    ? itemOrDefinitionId
    : itemOrDefinitionId?.definitionId;
  const definition = ITEM_DEFINITIONS[definitionId];
  if (!definition) throw new Error(`Unknown item definition: ${definitionId}`);
  return definition;
}

export function getItemFootprint(item) {
  const definitionFootprint = getItemDefinition(item).footprint;
  let width = definitionFootprint.width;
  let height = definitionFootprint.height;
  let cells = definitionFootprint.cells.map(([x, y]) => [item.flipped ? width - 1 - x : x, y]);
  for (let turn = 0; turn < ((item.rotation || 0) + 4) % 4; turn += 1) {
    cells = cells.map(([x, y]) => [height - 1 - y, x]);
    [width, height] = [height, width];
  }
  return { width, height, cells };
}

export function rotateItem(item, direction) {
  item.rotation = ((item.rotation || 0) + direction + 4) % 4;
  return item;
}

export function flipItem(item) {
  item.flipped = !item.flipped;
  return item;
}

export class ItemStore {
  constructor({ idFactory = createInstanceId } = {}) {
    this.idFactory = idFactory;
    this.items = new Map();
    this.locations = new Map();
  }

  create(definitionId, options = {}) {
    const definition = getItemDefinition(definitionId);
    const state = options.state || ITEM_STATE.PLAYER_INVENTORY;
    const location = options.location || LOCATION_FOR_STATE[state];
    if (!location || location !== LOCATION_FOR_STATE[state]) {
      throw new Error(`Invalid location ${location} for item state ${state}`);
    }
    const instanceId = options.instanceId || this.idFactory();
    if (this.items.has(instanceId)) throw new Error(`Duplicate item instanceId: ${instanceId}`);
    const condition = options.condition ?? 0.28;
    if (!Number.isFinite(condition) || condition < 0 || condition > 1) {
      throw new Error('Item condition must be between 0 and 1 (wear proportion).');
    }
    const item = {
      instanceId,
      definitionId,
      owner: options.owner ?? ITEM_OWNER.PLAYER,
      location,
      state,
      condition,
      // 0 means no detectable residue; 1–3 are increasing youki traces.
      youkiLevel: options.youkiLevel ?? 0,
      ...(definitionId === 'inkIngot' ? {inkUses: options.inkUses ?? 3} : {}),
      quality: options.quality ?? 'unassessed',
      ...(options.qualityMetrics ? { qualityMetrics: { ...options.qualityMetrics } } : {}),
      appraisal: cloneAppraisal(options.appraisal || { status: 'unappraised', authenticity: null, notes: [] }),
      acquiredAt: options.acquiredAt ?? null,
      ...(options.repairSeverity ? { repairSeverity: options.repairSeverity } : {}),
      column: options.column ?? 0,
      row: options.row ?? 0,
      rotation: options.rotation ?? 0,
      flipped: Boolean(options.flipped),
    };
    if (!Number.isInteger(item.youkiLevel) || item.youkiLevel < 0 || item.youkiLevel > 3) {
      throw new Error('Item youkiLevel must be an integer between 0 and 3.');
    }
    if (definitionId === 'inkIngot' && ![1,2,3].includes(item.inkUses)) throw new Error('Invalid ink uses');
    this.items.set(instanceId, item);
    this.#addToLocation(item);
    return item;
  }

  get(itemOrId) {
    const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.instanceId;
    const item = this.items.get(id);
    if (!item) throw new Error(`Unknown item instance: ${id}`);
    return item;
  }

  find(itemOrId) {
    const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.instanceId;
    return this.items.get(id) || null;
  }

  all() {
    return [...this.items.values()];
  }

  at(location) {
    if (!this.locations.has(location)) this.locations.set(location, []);
    return this.locations.get(location);
  }

  canTransition(itemOrId, nextState) {
    const item = this.find(itemOrId);
    return Boolean(item && ALLOWED_TRANSITIONS[item.state]?.includes(nextState));
  }

  transition(itemOrId, nextState, changes = {}) {
    const item = this.get(itemOrId);
    const expectedState = changes.expectedState;
    if (expectedState && item.state !== expectedState) {
      throw new Error(`Stale item state: expected ${expectedState}, got ${item.state}`);
    }
    if (!this.canTransition(item, nextState)) {
      throw new Error(`Illegal item transition: ${item.state} -> ${nextState}`);
    }
    const nextLocation = changes.location || LOCATION_FOR_STATE[nextState];
    if (nextLocation !== LOCATION_FOR_STATE[nextState]) {
      throw new Error(`Invalid location ${nextLocation} for item state ${nextState}`);
    }
    if (changes.condition !== undefined
      && (!Number.isFinite(changes.condition) || changes.condition < 0 || changes.condition > 1)) {
      throw new Error('Item condition must be between 0 and 1 (wear proportion).');
    }
    if (changes.youkiLevel !== undefined
      && (!Number.isInteger(changes.youkiLevel) || changes.youkiLevel < 0 || changes.youkiLevel > 3)) {
      throw new Error('Item youkiLevel must be an integer between 0 and 3.');
    }

    const nextOwner = changes.owner === undefined ? item.owner : changes.owner;
    const nextContainer = TERMINAL_STATES.has(nextState) ? null : this.at(nextLocation);
    const currentContainer = TERMINAL_STATES.has(item.state) ? null : this.at(item.location);
    if (currentContainer && currentContainer !== nextContainer) {
      const index = currentContainer.indexOf(item);
      if (index < 0) throw new Error(`Item ${item.instanceId} is missing from ${item.location}`);
    }

    if (currentContainer && currentContainer !== nextContainer) {
      currentContainer.splice(currentContainer.indexOf(item), 1);
    }
    item.state = nextState;
    item.location = nextLocation;
    item.owner = nextOwner;
    if (changes.column !== undefined) item.column = changes.column;
    if (changes.row !== undefined) item.row = changes.row;
    if (changes.rotation !== undefined) item.rotation = changes.rotation;
    if (changes.flipped !== undefined) item.flipped = Boolean(changes.flipped);
    if (changes.condition !== undefined) item.condition = changes.condition;
    if (changes.youkiLevel !== undefined) item.youkiLevel = changes.youkiLevel;
    if (changes.quality !== undefined) item.quality = changes.quality;
    if (changes.appraisal !== undefined) item.appraisal = cloneAppraisal(changes.appraisal);
    if (changes.acquiredAt !== undefined) item.acquiredAt = changes.acquiredAt;
    if (nextContainer && currentContainer !== nextContainer) nextContainer.push(item);
    return item;
  }

  #addToLocation(item) {
    if (!TERMINAL_STATES.has(item.state)) this.at(item.location).push(item);
  }
}
