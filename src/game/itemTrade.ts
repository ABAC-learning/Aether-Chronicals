import { ITEMS_DEF } from './data';

export function isPlayerTradable(itemId: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(ITEMS_DEF, itemId)) return false;
  return itemId === 'coins' || ITEMS_DEF[itemId].tradable !== false;
}
