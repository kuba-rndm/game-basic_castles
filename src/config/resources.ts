// Resources. `storage` says which building type stores it.

export const RESOURCE_IDS = ['wood', 'stone', 'apple', 'meat', 'wheat', 'flour', 'bread', 'gold'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export type StorageKind = 'stockpile' | 'granary' | 'treasury';

export interface ResourceDef {
  id: ResourceId;
  storage: StorageKind;
  food: boolean;
  /** Placeholder colour. */
  color: string;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { id: 'wood', storage: 'stockpile', food: false, color: '#9a6a3a' },
  stone: { id: 'stone', storage: 'stockpile', food: false, color: '#9ea3a8' },
  apple: { id: 'apple', storage: 'granary', food: true, color: '#c8402f' },
  meat: { id: 'meat', storage: 'granary', food: true, color: '#a5443f' },
  wheat: { id: 'wheat', storage: 'stockpile', food: false, color: '#d9b84a' },
  flour: { id: 'flour', storage: 'stockpile', food: false, color: '#ece3cf' },
  bread: { id: 'bread', storage: 'granary', food: true, color: '#c98a3c' },
  gold: { id: 'gold', storage: 'treasury', food: false, color: '#e8c23a' },
};

export const FOOD_IDS = RESOURCE_IDS.filter((r) => RESOURCES[r].food);

export type ResourceBag = Partial<Record<ResourceId, number>>;
