import type { CharacterAppearance, EquipmentMap, OutfitStyle, SaveData } from './types';
import { townDelta } from './worldLayout';

export const HOUSE_PRICE = 100_000;
export const HOUSE_INTERIOR = { minX: 2, maxX: 20, minY: 2, maxY: 16, spawnX: 11, spawnY: 13 };

const authoredHouse = <T extends string>(id: T, name: string, building: string, x: number, y: number) => {
  const d = townDelta(id);
  return { id, name, building, x: x + d.dx, y: y + d.dy };
};

export const HOUSES = [
  authoredHouse('haven', 'Haven Capital', 'haven_house_sw', 248, 271),
  authoredHouse('eastbridge', 'Eastbridge Market', 'eastbridge_cottage', 367, 258),
  authoredHouse('southwatch', 'Southwatch Causeway', 'southwatch_cottage', 251, 374),
  authoredHouse('duskwatch', 'Duskwatch Outpost', 'duskwatch_barracks', 148, 145),
  authoredHouse('frostveil', 'Frostveil Hold', 'frostveil_barracks', 376, 145),
  authoredHouse('reedhaven', 'Reedhaven Camp', 'reedhaven_barracks', 148, 373),
  authoredHouse('emberforge', 'Emberforge Bastion', 'emberforge_barracks', 376, 373),
] as const;

export const OUTFITS: {
  id: string;
  name: string;
  minLevel: number;
  weight: number;
  color: string;
  style: OutfitStyle;
  cloak: string;
  helm: string | null;
}[] = [
  { id: 'cosmetic_token_verdant', name: 'Sylvan Bloom', minLevel: 1, weight: 50, color: '#166534', style: 'ranger', cloak: 'sylvan_cloak', helm: null },
  { id: 'cosmetic_token_royal', name: 'Royal Crest', minLevel: 20, weight: 25, color: '#4c1d95', style: 'noble', cloak: 'aether_mantle', helm: null },
  { id: 'cosmetic_token_starlight', name: 'Starlight Sigil', minLevel: 45, weight: 15, color: '#4338ca', style: 'mystic', cloak: 'warden_cloak', helm: 'archmage_hat' },
  { id: 'cosmetic_token_crimson', name: 'Crimson Sovereign', minLevel: 75, weight: 10, color: '#991b1b', style: 'noble', cloak: 'aether_mantle', helm: 'crown_of_eternal' },
];

export function isHouseInterior(x: number, y: number): boolean {
  return x >= HOUSE_INTERIOR.minX && x <= HOUSE_INTERIOR.maxX &&
    y >= HOUSE_INTERIOR.minY && y <= HOUSE_INTERIOR.maxY;
}

export function purchaseHouse(save: SaveData, houseId: string, spend: (amount: number) => boolean): 'purchased' | 'owned' | 'insufficient' | 'invalid' {
  if (!HOUSES.some((house) => house.id === houseId)) return 'invalid';
  if (save.houseId === houseId) return 'owned';
  if (!spend(HOUSE_PRICE)) return 'insufficient';
  save.houseId = houseId;
  return 'purchased';
}

export function equipOutfit(save: SaveData, id: string | null): boolean {
  if (id !== null && (!OUTFITS.some((outfit) => outfit.id === id) || !save.cosmeticUnlocks?.includes(id))) return false;
  save.equippedOutfit = id;
  return true;
}

export function getOutfitVisuals(save: SaveData): { appearance: CharacterAppearance; equipment: EquipmentMap } {
  const outfit = OUTFITS.find((entry) => entry.id === save.equippedOutfit && save.cosmeticUnlocks?.includes(entry.id));
  if (!outfit) return { appearance: save.playerAppearance, equipment: save.equipment };
  return {
    appearance: { ...save.playerAppearance, outfitColor: outfit.color, outfitStyle: outfit.style },
    equipment: { ...save.equipment, helm: outfit.helm, cloak: outfit.cloak, chest: null, legs: null, gloves: null, boots: null },
  };
}
