import type {
  BountyDef,
  ItemDef,
  MonsterDef,
  PetDef,
  RaceDef,
  RaceId,
  RecipeDef,
  SkillDef,
} from './types';
import { FRONTIER_CENTERS, TOWN_CENTERS } from './worldLayout';

export const SKILLS_DEF: SkillDef[] = [
  { id: 'health', name: 'Health', color: '#dc2626', startLvl: 10 },
  { id: 'melee', name: 'Melee', color: '#ef4444', startLvl: 1 },
  { id: 'ranged', name: 'Ranged', color: '#22c55e', startLvl: 1 },
  { id: 'sorcery', name: 'Sorcery', color: '#3b82f6', startLvl: 1 },
  { id: 'defence', name: 'Defence', color: '#94a3b8', startLvl: 1 },
  { id: 'devotion', name: 'Devotion', color: '#38bdf8', startLvl: 1 },
  { id: 'woodcutting', name: 'Woodcutting', color: '#65a30d', startLvl: 1 },
  { id: 'mining', name: 'Mining', color: '#a8a29e', startLvl: 1 },
  { id: 'smithing', name: 'Smithing', color: '#f97316', startLvl: 1 },
  { id: 'fishing', name: 'Fishing', color: '#06b6d4', startLvl: 1 },
  { id: 'cooking', name: 'Cooking', color: '#f59e0b', startLvl: 1 },
  { id: 'crafting', name: 'Crafting', color: '#d97706', startLvl: 1 },
  { id: 'trapping', name: 'Trapping', color: '#84cc16', startLvl: 1 },
  { id: 'taming', name: 'Taming', color: '#a855f7', startLvl: 1 },
  { id: 'inquisition', name: 'Inquisition', color: '#a78bfa', startLvl: 1 },
];

export const MAX_SKILL_LEVEL = 100;

export const ITEMS_DEF: Record<string, ItemDef> = {
  coins: { name: 'Crystal Coins', cat: 'currency', stack: true, value: 1, color: '#67e8f9', shape: 'coin' },
  broker_marks: { name: 'Broker Marks', cat: 'currency', stack: true, tradable: false, value: 1, color: '#6d28a3', trim: '#a78bfa', shape: 'token' },
  black_tar: { name: 'Black Tar', cat: 'material', stack: true, tradable: false, value: 1, color: '#282038', shape: 'potion' },
  black_titanium: { name: 'Black Titanium', cat: 'material', stack: true, tradable: false, value: 1, color: '#30273c', shape: 'bar' },
  aether_shard: { name: 'Aether Shard', cat: 'material', stack: true, value: 12, color: '#c084fc', shape: 'shard' },
  feather: { name: 'Swift Feather', cat: 'material', stack: true, value: 3, color: '#f8fafc', shape: 'feather' },
  bones: { name: 'Monster Bones', cat: 'bones', stack: true, value: 4, xp: 16, color: '#e7e5e4', shape: 'bones' },
  big_bones: { name: 'Ancient Bones', cat: 'bones', stack: true, value: 18, xp: 48, color: '#fef08a', shape: 'bones' },
  dragon_bones: { name: 'Rift Dragon Bones', cat: 'bones', stack: true, value: 65, xp: 130, color: '#c084fc', shape: 'bones' },
  boss_core: { name: 'Volcanic Boss Core', cat: 'material', stack: true, value: 450, color: '#f97316', shape: 'shard', rare: true },
  astral_core: { name: 'Astral Rift Core', cat: 'material', stack: true, value: 1200, color: '#38bdf8', shape: 'shard', rare: true },

  bronze_pick: { name: 'Bronze Pickaxe', cat: 'tool', stack: false, value: 25, tier: 1, color: '#b4723c', shape: 'pick', crafted: true },
  iron_pick: { name: 'Iron Pickaxe', cat: 'tool', stack: false, value: 90, tier: 2, color: '#9ca3af', shape: 'pick', crafted: true },
  mithril_pick: { name: 'Cobaltite Pickaxe', cat: 'tool', stack: false, value: 280, tier: 4, color: '#3b82f6', shape: 'pick', crafted: true },
  rune_pick: { name: 'Aetherite Pickaxe', cat: 'tool', stack: false, value: 760, tier: 6, color: '#14b8a6', shape: 'pick', crafted: true },
  bronze_hatchet: { name: 'Bronze Hatchet', cat: 'tool', stack: false, value: 25, tier: 1, color: '#b4723c', shape: 'axe', crafted: true },
  iron_hatchet: { name: 'Iron Hatchet', cat: 'tool', stack: false, value: 90, tier: 2, color: '#9ca3af', shape: 'axe', crafted: true },
  mithril_hatchet: { name: 'Cobaltite Hatchet', cat: 'tool', stack: false, value: 280, tier: 4, color: '#3b82f6', shape: 'axe', crafted: true },
  rune_hatchet: { name: 'Aetherite Hatchet', cat: 'tool', stack: false, value: 760, tier: 6, color: '#14b8a6', shape: 'axe', crafted: true },
  fishing_rod: { name: 'Fishing Rod', cat: 'tool', stack: false, value: 20, color: '#92400e', shape: 'rod' },
  bird_snare: { name: 'Bird Snare', cat: 'tool', stack: true, value: 18, color: '#a16207', shape: 'snare' },
  box_trap: { name: 'Box Trap', cat: 'tool', stack: true, value: 45, color: '#78350f', shape: 'boxtrap' },
  chisel: { name: 'Gem Chisel', cat: 'tool', stack: false, value: 22, color: '#cbd5e1', shape: 'chisel' },
  needle_thread: { name: 'Needle & Thread', cat: 'tool', stack: false, value: 18, color: '#e2e8f0', shape: 'needle' },
  carving_knife: { name: 'Carving Knife', cat: 'tool', stack: false, value: 18, color: '#94a3b8', shape: 'knife' },

  copper_ore: { name: 'Bronze Ore', cat: 'ore', stack: true, value: 10, color: '#c87d48', shape: 'ore' },
  tin_ore: { name: 'Bronze Ore (Legacy)', cat: 'ore', stack: true, value: 10, color: '#c87d48', shape: 'ore' },
  iron_ore: { name: 'Iron Ore', cat: 'ore', stack: true, value: 18, color: '#78716c', shape: 'ore' },
  coal_ore: { name: 'Coal', cat: 'ore', stack: true, value: 22, color: '#334155', shape: 'ore' },
  gold_ore: { name: 'Gold Ore', cat: 'ore', stack: true, value: 35, color: '#eab308', shape: 'ore' },
  mithril_ore: { name: 'Cobaltite Ore', cat: 'ore', stack: true, value: 55, color: '#3b82f6', shape: 'ore' },
  adamant_ore: { name: 'Verdantite Ore', cat: 'ore', stack: true, value: 80, color: '#16a34a', shape: 'ore' },
  runite_ore: { name: 'Aetherite Ore', cat: 'ore', stack: true, value: 115, color: '#14b8a6', shape: 'ore' },
  orichalcum_ore: { name: 'Orichalcum Ore', cat: 'ore', stack: true, value: 155, color: '#ea580c', shape: 'ore' },
  dragonstone_ore: { name: 'Dragonstone Ore', cat: 'ore', stack: true, value: 210, color: '#dc2626', shape: 'ore' },
  celestial_ore: { name: 'Celestial Ore', cat: 'ore', stack: true, value: 275, color: '#38bdf8', shape: 'ore' },
  aetherium_ore: { name: 'Aetherium Ore', cat: 'ore', stack: true, value: 360, color: '#c084fc', shape: 'ore' },

  bronze_bar: { name: 'Bronze Ingot', cat: 'bar', stack: true, value: 24, color: '#c87d48', shape: 'bar' },
  iron_bar: { name: 'Iron Ingot', cat: 'bar', stack: true, value: 40, color: '#94a3b8', shape: 'bar' },
  steel_bar: { name: 'Steel Ingot', cat: 'bar', stack: true, value: 68, color: '#cbd5e1', shape: 'bar' },
  gold_bar: { name: 'Gold Ingot', cat: 'bar', stack: true, value: 78, color: '#facc15', shape: 'bar' },
  mithril_bar: { name: 'Cobaltite Ingot', cat: 'bar', stack: true, value: 125, color: '#3b82f6', shape: 'bar' },
  adamant_bar: { name: 'Verdantite Ingot', cat: 'bar', stack: true, value: 175, color: '#22c55e', shape: 'bar' },
  rune_bar: { name: 'Aetherite Ingot', cat: 'bar', stack: true, value: 245, color: '#0d9488', shape: 'bar' },
  orichalcum_bar: { name: 'Orichalcum Ingot', cat: 'bar', stack: true, value: 340, color: '#f97316', shape: 'bar' },
  dragonstone_bar: { name: 'Dragonstone Ingot', cat: 'bar', stack: true, value: 460, color: '#e11d48', shape: 'bar' },
  celestial_bar: { name: 'Celestial Steel Ingot', cat: 'bar', stack: true, value: 610, color: '#38bdf8', shape: 'bar' },
  aetherium_bar: { name: 'Aetherium Ingot', cat: 'bar', stack: true, value: 820, color: '#c084fc', shape: 'bar' },

  oak_logs: { name: 'Oak Logs', cat: 'logs', stack: true, value: 10, color: '#854d0e', shape: 'logs' },
  willow_logs: { name: 'Silverleaf Logs', cat: 'logs', stack: true, value: 20, color: '#65a30d', shape: 'logs' },
  ash_logs: { name: 'Ash Logs', cat: 'logs', stack: true, value: 32, color: '#a8a29e', shape: 'logs' },
  yew_logs: { name: 'Duskwood Logs', cat: 'logs', stack: true, value: 48, color: '#7c2d12', shape: 'logs' },
  ironwood_logs: { name: 'Ironwood Logs', cat: 'logs', stack: true, value: 68, color: '#475569', shape: 'logs' },
  elder_logs: { name: 'Elderwood Logs', cat: 'logs', stack: true, value: 92, color: '#a855f7', shape: 'logs' },
  bloodwood_logs: { name: 'Bloodwood Logs', cat: 'logs', stack: true, value: 125, color: '#991b1b', shape: 'logs' },
  obsidian_logs: { name: 'Obsidian Logs', cat: 'logs', stack: true, value: 165, color: '#334155', shape: 'logs' },
  celestial_logs: { name: 'Celestial Logs', cat: 'logs', stack: true, value: 215, color: '#38bdf8', shape: 'logs' },
  aether_logs: { name: 'Aether Logs', cat: 'logs', stack: true, value: 280, color: '#e879f9', shape: 'logs' },
  arrow_shafts: { name: 'Arrow Shafts', cat: 'material', stack: true, value: 2, color: '#a16207', shape: 'shafts' },
  headless_arrows: { name: 'Fletched Shafts', cat: 'material', stack: true, value: 5, color: '#d6d3d1', shape: 'arrows' },
  staff_blank: { name: 'Wooden Staff Blank', cat: 'material', stack: true, value: 26, color: '#78350f', shape: 'staff' },

  raw_cowhide: { name: 'Raw Cowhide', cat: 'hide', stack: true, value: 10, color: '#d6c3a5', shape: 'hide' },
  reptile_hide: { name: 'Reptile Hide', cat: 'hide', stack: true, value: 32, color: '#3f7d4c', shape: 'hide' },
  wyrm_hide: { name: 'Wyrm Hide', cat: 'hide', stack: true, value: 56, color: '#166534', shape: 'hide' },
  draconic_scales: { name: 'Draconic Scales', cat: 'hide', stack: true, value: 85, color: '#991b1b', shape: 'hide' },
  elder_wyrm_hide: { name: 'Elder Scale Hide', cat: 'hide', stack: true, value: 135, color: '#0ea5e9', shape: 'hide' },
  primordial_hide: { name: 'Primordial Hide', cat: 'hide', stack: true, value: 210, color: '#a855f7', shape: 'hide' },

  soft_leather: { name: 'Soft Leather', cat: 'leather', stack: true, value: 20, color: '#a16207', shape: 'leather' },
  hard_leather: { name: 'Hard Leather', cat: 'leather', stack: true, value: 32, color: '#78350f', shape: 'leather' },
  studded_leather: { name: 'Studded Hide', cat: 'leather', stack: true, value: 48, color: '#57534e', shape: 'leather' },
  reptile_leather: { name: 'Reptile Leather', cat: 'leather', stack: true, value: 68, color: '#15803d', shape: 'leather' },
  green_wyrmhide: { name: 'Emerald Scalehide', cat: 'leather', stack: true, value: 105, color: '#22c55e', shape: 'leather' },
  blue_wyrmhide: { name: 'Sapphire Scalehide', cat: 'leather', stack: true, value: 145, color: '#2563eb', shape: 'leather' },
  dragonhide: { name: 'Crimson Scalehide', cat: 'leather', stack: true, value: 195, color: '#b91c1c', shape: 'leather' },
  black_wyrmhide: { name: 'Obsidian Scalehide', cat: 'leather', stack: true, value: 260, color: '#1e293b', shape: 'leather' },
  elder_scalehide: { name: 'Elder Scalehide', cat: 'leather', stack: true, value: 350, color: '#38bdf8', shape: 'leather' },
  primordial_scale: { name: 'Primordial Scale', cat: 'leather', stack: true, value: 460, color: '#c084fc', shape: 'leather' },

  uncut_sapphire: { name: 'Uncut Sapphire', cat: 'gem', stack: true, value: 25, color: '#2563eb', shape: 'uncutgem' },
  uncut_emerald: { name: 'Uncut Emerald', cat: 'gem', stack: true, value: 45, color: '#16a34a', shape: 'uncutgem' },
  uncut_ruby: { name: 'Uncut Ruby', cat: 'gem', stack: true, value: 80, color: '#dc2626', shape: 'uncutgem' },
  uncut_diamond: { name: 'Uncut Diamond', cat: 'gem', stack: true, value: 140, color: '#e2e8f0', shape: 'uncutgem' },
  sapphire: { name: 'Sapphire', cat: 'gem', stack: true, value: 50, color: '#3b82f6', shape: 'gem' },
  emerald: { name: 'Emerald', cat: 'gem', stack: true, value: 90, color: '#22c55e', shape: 'gem' },
  ruby: { name: 'Ruby', cat: 'gem', stack: true, value: 160, color: '#ef4444', shape: 'gem' },
  diamond: { name: 'Diamond', cat: 'gem', stack: true, value: 280, color: '#f8fafc', shape: 'gem' },

  raw_shrimp: { name: 'Raw River Minnow', cat: 'rawfood', stack: true, value: 6, color: '#fb7185', shape: 'fish' },
  raw_beef: { name: 'Raw Beef', cat: 'rawfood', stack: true, value: 8, color: '#dc2626', shape: 'meat' },
  raw_trout: { name: 'Raw Silverfin Trout', cat: 'rawfood', stack: true, value: 16, color: '#94a3b8', shape: 'fish' },
  raw_lobster: { name: 'Raw Reef Crab', cat: 'rawfood', stack: true, value: 32, color: '#991b1b', shape: 'lobster' },
  raw_swordfish: { name: 'Raw Azure Marlin', cat: 'rawfood', stack: true, value: 55, color: '#38bdf8', shape: 'fish' },
  raw_astral_koi: { name: 'Raw Astral Koi', cat: 'rawfood', stack: true, value: 95, color: '#c084fc', shape: 'fish' },

  shrimp: { name: 'Seared River Minnow', cat: 'food', stack: true, value: 14, heal: 8, color: '#f97316', shape: 'fish' },
  cooked_beef: { name: 'Seared Beef', cat: 'food', stack: true, value: 18, heal: 10, color: '#92400e', shape: 'meat' },
  trout: { name: 'Roast Silverfin Trout', cat: 'food', stack: true, value: 32, heal: 14, color: '#d97706', shape: 'fish' },
  lobster: { name: 'Steamed Reef Crab', cat: 'food', stack: true, value: 64, heal: 20, color: '#ef4444', shape: 'lobster' },
  swordfish: { name: 'Grilled Azure Marlin', cat: 'food', stack: true, value: 110, heal: 28, color: '#fbbf24', shape: 'fish' },
  astral_koi: { name: 'Astral Koi Fillet', cat: 'food', stack: true, value: 190, heal: 38, color: '#e879f9', shape: 'fish', crafted: true },
  burnt_food: { name: 'Burnt Scraps', cat: 'junk', stack: true, value: 1, color: '#292524', shape: 'fish' },
  spirit_potion: { name: 'Spirit Potion', cat: 'potion', stack: true, value: 35, spiritRestore: 26, color: '#38bdf8', shape: 'potion' },
  teleport_crystal: { name: 'Teleport Crystal', cat: 'teleport', stack: true, value: 240, color: '#38bdf8', trim: '#e0f2fe', shape: 'crystal', rare: true, crafted: true },

  cosmetic_token_royal: { name: 'Royal Crest Token', cat: 'cosmetic', stack: true, value: 420, color: '#eab308', trim: '#fef08a', shape: 'token', rare: true, aura: '#facc15' },
  cosmetic_token_verdant: { name: 'Sylvan Bloom Token', cat: 'cosmetic', stack: true, value: 380, color: '#10b981', trim: '#a7f3d0', shape: 'token', rare: true, aura: '#34d399' },
  cosmetic_token_starlight: { name: 'Starlight Sigil Token', cat: 'cosmetic', stack: true, value: 680, color: '#6366f1', trim: '#7dd3fc', shape: 'token', rare: true, aura: '#818cf8' },
  cosmetic_token_crimson: { name: 'Crimson Sovereign Token', cat: 'cosmetic', stack: true, value: 960, color: '#dc2626', trim: '#fde047', shape: 'token', rare: true, aura: '#f87171' },

  crimson_charm: { name: 'Crimson Charm', cat: 'charm', stack: true, value: 18, color: '#ef4444', shape: 'charm' },
  emerald_charm: { name: 'Emerald Charm', cat: 'charm', stack: true, value: 30, color: '#22c55e', shape: 'charm' },
  sapphire_charm: { name: 'Sapphire Charm', cat: 'charm', stack: true, value: 45, color: '#3b82f6', shape: 'charm' },
  obsidian_charm: { name: 'Obsidian Charm', cat: 'charm', stack: true, value: 75, color: '#a855f7', shape: 'charm' },
  prismatic_charm: { name: 'Prismatic Charm', cat: 'charm', stack: true, value: 110, color: '#14b8a6', shape: 'charm' },
  heartwood_charm: { name: 'Heartwood Charm', cat: 'charm', stack: true, value: 150, color: '#ca8a04', shape: 'charm' },
  astral_charm: { name: 'Astral Charm', cat: 'charm', stack: true, value: 210, color: '#6366f1', shape: 'charm' },
  drake_scales: { name: 'Crystal Drake Scales', cat: 'hide', stack: true, value: 120, color: '#0d9488', shape: 'hide' },
  treant_bark: { name: 'Treant Heartbark', cat: 'hide', stack: true, value: 160, color: '#854d0e', shape: 'hide' },
  astral_wyrm_hide: { name: 'Astral Wyrm Hide', cat: 'hide', stack: true, value: 220, color: '#4338ca', shape: 'hide' },

  pouch_swift: { name: 'Swift Binding Pouch', cat: 'pouch', petId: 'scarlet_swift', stack: true, value: 55, color: '#ef4444', shape: 'pouch' },
  pouch_salamander: { name: 'Salamander Pouch', cat: 'pouch', petId: 'bog_salamander', stack: true, value: 95, color: '#22c55e', shape: 'pouch' },
  pouch_stalker: { name: 'Stalker Pouch', cat: 'pouch', petId: 'ruin_stalker', stack: true, value: 150, color: '#3b82f6', shape: 'pouch' },
  pouch_hound: { name: 'Basalt Hound Pouch', cat: 'pouch', petId: 'basalt_hound', stack: true, value: 240, color: '#f97316', shape: 'pouch' },
  pouch_drake: { name: 'Crystal Drake Pouch', cat: 'pouch', petId: 'crystal_drake', stack: true, value: 340, color: '#14b8a6', shape: 'pouch' },
  pouch_treant: { name: 'Ancient Treant Pouch', cat: 'pouch', petId: 'ancient_treant', stack: true, value: 460, color: '#ca8a04', shape: 'pouch' },
  pouch_wyrm: { name: 'Astral Wyrm Pouch', cat: 'pouch', petId: 'astral_wyrm', stack: true, value: 620, color: '#6366f1', shape: 'pouch' },

  traveler_cloak: { name: 'Meadow Cloak', cat: 'equip', slot: 'cloak', stack: false, value: 40, acc: 0, pwr: 0, arm: 5, color: '#3f6212', shape: 'cloak', tier: 1, reqLvl: 1, crafted: true },
  warden_cloak: { name: 'Warden Mantle', cat: 'equip', slot: 'cloak', stack: false, value: 220, acc: 4, pwr: 4, arm: 14, color: '#1d4ed8', trim: '#93c5fd', shape: 'cloak', tier: 3, reqLvl: 20, crafted: true },
  sylvan_cloak: { name: 'Sylvan Shadowcloak', cat: 'equip', slot: 'cloak', stack: false, value: 640, acc: 8, pwr: 9, arm: 22, color: '#065f46', trim: '#6ee7b7', shape: 'cloak', tier: 5, reqLvl: 40, crafted: true },
  aether_mantle: { name: 'Sovereign Aether Mantle', cat: 'equip', slot: 'cloak', stack: false, value: 3800, acc: 18, pwr: 22, arm: 44, color: '#581c87', trim: '#facc15', shape: 'cloak', rare: true, tier: 9, reqLvl: 80, crafted: true },
  leather_boots: { name: 'Traveler Boots', cat: 'equip', slot: 'boots', stack: false, value: 35, acc: 1, pwr: 0, arm: 5, color: '#78350f', shape: 'boots', tier: 1, reqLvl: 1, crafted: true },
  steel_boots: { name: 'Steel Warboots', cat: 'equip', slot: 'boots', stack: false, value: 210, acc: 4, pwr: 4, arm: 15, color: '#cbd5e1', trim: '#475569', shape: 'boots', tier: 3, reqLvl: 20, crafted: true },
  aetherite_boots: { name: 'Aetherite Sabatons', cat: 'equip', slot: 'boots', stack: false, value: 920, acc: 10, pwr: 10, arm: 28, color: '#0d9488', trim: '#99f6e4', shape: 'boots', tier: 6, reqLvl: 50, crafted: true },
  celestial_boots: { name: 'Celestial Striders', cat: 'equip', slot: 'boots', stack: false, value: 3400, acc: 18, pwr: 18, arm: 46, color: '#38bdf8', trim: '#fde047', shape: 'boots', rare: true, tier: 9, reqLvl: 80, crafted: true },
  bronze_ring: { name: 'Bronze Signet', cat: 'equip', slot: 'ring', stack: false, value: 42, acc: 2, pwr: 2, arm: 2, color: '#c87d48', shape: 'ring', tier: 1, reqLvl: 1, crafted: true },
  bronze_amulet: { name: 'Bronze Pendant', cat: 'equip', slot: 'amulet', stack: false, value: 48, acc: 2, pwr: 3, arm: 2, color: '#c87d48', shape: 'amulet', tier: 1, reqLvl: 1, crafted: true },
  apprentice_focus: { name: 'Apprentice Spellbook', cat: 'equip', slot: 'offhand', style: 'sorcery', stack: false, value: 48, acc: 6, pwr: 6, arm: 3, color: '#3b82f6', trim: '#fde047', shape: 'tome', tier: 1, reqLvl: 1, crafted: true },
  arcane_grimoire: { name: 'Arcane Grimoire', cat: 'equip', slot: 'offhand', style: 'sorcery', stack: false, value: 520, acc: 18, pwr: 20, arm: 10, color: '#7c3aed', trim: '#e9d5ff', shape: 'tome', tier: 4, reqLvl: 30, crafted: true },
  astral_codex: { name: 'Astral Sovereign Codex', cat: 'equip', slot: 'offhand', style: 'sorcery', stack: false, value: 2600, acc: 36, pwr: 42, arm: 18, color: '#0284c7', trim: '#fde047', shape: 'tome', rare: true, tier: 8, reqLvl: 70, crafted: true },
  sapphire_ring: { name: 'Ring of Insight', cat: 'equip', slot: 'ring', stack: false, value: 130, acc: 6, pwr: 4, arm: 4, color: '#3b82f6', shape: 'ring', tier: 2, reqLvl: 15, crafted: true },
  emerald_amulet: { name: 'Pendant of Vitality', cat: 'equip', slot: 'amulet', stack: false, value: 240, acc: 10, pwr: 10, arm: 6, color: '#22c55e', shape: 'amulet', tier: 3, reqLvl: 20, crafted: true },
  ring_of_wealth: { name: 'Signet of Fortune', cat: 'equip', slot: 'ring', stack: false, value: 950, acc: 12, pwr: 10, arm: 10, dropLuck: 0.25, color: '#facc15', shape: 'ring', rare: true, tier: 4, reqLvl: 30, crafted: true },
  amulet_of_fury: { name: 'Pendant of Crimson Wrath', cat: 'equip', slot: 'amulet', stack: false, value: 1400, acc: 20, pwr: 22, arm: 16, color: '#dc2626', shape: 'amulet', rare: true, tier: 6, reqLvl: 45, crafted: true },
  celestial_ring: { name: 'Starbound Ring', cat: 'equip', slot: 'ring', stack: false, value: 3200, acc: 24, pwr: 24, arm: 18, color: '#38bdf8', trim: '#fde047', shape: 'ring', rare: true, tier: 9, reqLvl: 75, crafted: true },
  celestial_amulet: { name: 'Astral Star Pendant', cat: 'equip', slot: 'amulet', stack: false, value: 3600, acc: 28, pwr: 30, arm: 24, color: '#a855f7', trim: '#fef08a', shape: 'amulet', rare: true, tier: 9, reqLvl: 75, crafted: true },
  ranger_boots: { name: 'Wayfarer Stalker Boots', cat: 'equip', slot: 'boots', stack: false, value: 850, acc: 16, pwr: 8, arm: 14, color: '#16a34a', shape: 'boots', rare: true, tier: 4, reqLvl: 30 },
  granite_shield: { name: 'Basalt Buckler', cat: 'equip', slot: 'offhand', stack: false, value: 720, acc: 0, pwr: 4, arm: 38, color: '#78716c', shape: 'shield', rare: true, tier: 4, reqLvl: 30 },
  tome_of_sparks: { name: 'Tome of Sparks', cat: 'equip', slot: 'offhand', style: 'sorcery', stack: false, value: 780, acc: 18, pwr: 22, arm: 8, color: '#f97316', shape: 'tome', rare: true, tier: 4, reqLvl: 30 },
  obsidian_cape: { name: 'Volcanic Mantle', cat: 'equip', slot: 'cloak', stack: false, value: 1200, acc: 10, pwr: 12, arm: 24, color: '#4c1d95', shape: 'cloak', rare: true, tier: 6, reqLvl: 50, crafted: true },

  vanguard_sunblade: { name: "Vanguard's Sunblade", cat: 'equip', slot: 'mainhand', style: 'melee', speed: 3, range: 1, stack: false, value: 1600, acc: 40, pwr: 44, arm: 4, color: '#f59e0b', trim: '#fef08a', shape: 'greatsword', rare: true, reqLvl: 25, tier: 4, uniqueTier: 25, crafted: true },
  galehunter_longbow: { name: 'Galehunter Longbow', cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 3, range: 7, stack: false, value: 1600, acc: 42, pwr: 40, arm: 2, color: '#10b981', trim: '#bef264', shape: 'bow', rare: true, reqLvl: 25, tier: 4, uniqueTier: 25, crafted: true },
  embercore_staff: { name: 'Embercore Staff', cat: 'equip', slot: 'mainhand', style: 'sorcery', speed: 3, range: 6, stack: false, value: 1600, acc: 42, pwr: 45, arm: 4, color: '#ea580c', trim: '#fde047', shape: 'staff', rare: true, reqLvl: 25, tier: 4, uniqueTier: 25, crafted: true },
  aegis_of_dawn: { name: 'Aegis of Dawn', cat: 'equip', slot: 'offhand', stack: false, value: 1450, acc: 6, pwr: 6, arm: 36, color: '#eab308', trim: '#fffbeb', shape: 'shield', rare: true, reqLvl: 25, tier: 4, uniqueTier: 25, crafted: true },

  crimson_greatsword: { name: 'Crimson Sovereign Greatsword', cat: 'equip', slot: 'mainhand', style: 'melee', speed: 4, range: 1, stack: false, value: 3600, acc: 68, pwr: 84, arm: 6, color: '#dc2626', trim: '#facc15', shape: 'greatsword', rare: true, reqLvl: 50, tier: 7, uniqueTier: 50 },
  venomfang_recurve: { name: 'Venomfang Recurve', cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 3, range: 7, stack: false, value: 3600, acc: 72, pwr: 76, arm: 4, color: '#15803d', trim: '#a3e635', shape: 'bow', rare: true, reqLvl: 50, tier: 7, uniqueTier: 50 },
  abyssal_flame_staff: { name: 'Staff of Abyssal Flame', cat: 'equip', slot: 'mainhand', style: 'sorcery', speed: 3, range: 6, stack: false, value: 3600, acc: 72, pwr: 82, arm: 8, color: '#b91c1c', trim: '#fb923c', shape: 'staff', rare: true, reqLvl: 50, tier: 7, uniqueTier: 50 },
  abyssal_flame_tome: { name: 'Tome of Abyssal Flame', cat: 'equip', slot: 'offhand', style: 'sorcery', stack: false, value: 2800, acc: 28, pwr: 34, arm: 14, color: '#991b1b', trim: '#fde047', shape: 'tome', rare: true, reqLvl: 50, tier: 7, uniqueTier: 50 },
  basalt_tower_shield: { name: 'Basalt Tower Shield', cat: 'equip', slot: 'offhand', stack: false, value: 3100, acc: 0, pwr: 10, arm: 64, color: '#44403c', trim: '#f97316', shape: 'shield', rare: true, reqLvl: 50, tier: 7, uniqueTier: 50 },

  soulreaper_scythe: { name: 'Soulreaper Scythe', cat: 'equip', slot: 'mainhand', style: 'melee', speed: 3, range: 1, stack: false, value: 7800, acc: 102, pwr: 124, arm: 10, color: '#7e22ce', trim: '#38bdf8', shape: 'greatsword', rare: true, reqLvl: 75, tier: 9, uniqueTier: 75, aura: '#a855f7', crafted: true },
  stormcaller_bow: { name: 'Stormcaller Crystal Bow', cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 3, range: 8, stack: false, value: 7800, acc: 108, pwr: 112, arm: 8, color: '#0284c7', trim: '#e0f2fe', shape: 'bow', rare: true, reqLvl: 75, tier: 9, uniqueTier: 75, aura: '#38bdf8', crafted: true },
  starfall_scepter: { name: 'Starfall Scepter', cat: 'equip', slot: 'mainhand', style: 'sorcery', speed: 3, range: 7, stack: false, value: 7800, acc: 110, pwr: 120, arm: 12, color: '#4338ca', trim: '#facc15', shape: 'staff', rare: true, reqLvl: 75, tier: 9, uniqueTier: 75, aura: '#818cf8', crafted: true },
  dragonfire_bulwark: { name: 'Dragonfire Bulwark', cat: 'equip', slot: 'offhand', stack: false, value: 6900, acc: 8, pwr: 16, arm: 94, color: '#991b1b', trim: '#fbbf24', shape: 'shield', rare: true, reqLvl: 75, tier: 9, uniqueTier: 75, aura: '#f97316', crafted: true },

  godslayer_claymore: { name: 'Godslayer Claymore', cat: 'equip', slot: 'mainhand', style: 'melee', speed: 3, range: 1, stack: false, value: 18000, acc: 148, pwr: 182, arm: 18, color: '#facc15', trim: '#ef4444', shape: 'greatsword', rare: true, reqLvl: 95, tier: 10, uniqueTier: 100, aura: '#facc15', crafted: true },
  infinity_voidbow: { name: 'Infinity Voidbow', cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 2, range: 8, stack: false, value: 18000, acc: 155, pwr: 162, arm: 12, color: '#a855f7', trim: '#f0abfc', shape: 'bow', rare: true, reqLvl: 95, tier: 10, uniqueTier: 100, aura: '#e879f9', crafted: true },
  eternal_cosmos_staff: { name: 'Staff of Eternal Cosmos', cat: 'equip', slot: 'mainhand', style: 'sorcery', speed: 3, range: 7, stack: false, value: 18000, acc: 158, pwr: 175, arm: 16, color: '#38bdf8', trim: '#fef08a', shape: 'staff', rare: true, reqLvl: 95, tier: 10, uniqueTier: 100, aura: '#38bdf8', crafted: true },
  crown_of_eternal: { name: 'Crown of the Eternal', cat: 'equip', slot: 'helm', stack: false, value: 14000, acc: 28, pwr: 28, arm: 76, color: '#facc15', trim: '#38bdf8', shape: 'helm', rare: true, reqLvl: 95, tier: 10, uniqueTier: 100, aura: '#fde047', crafted: true },
  regalia_of_eternal: { name: 'Regalia of the Eternal', cat: 'equip', slot: 'chest', stack: false, value: 16500, acc: 32, pwr: 34, arm: 145, color: '#4c1d95', trim: '#facc15', shape: 'chest', rare: true, reqLvl: 95, tier: 10, uniqueTier: 100, aura: '#c084fc', crafted: true },
};

export const STANDARD_TIERS = [
  { t: 1, req: 1, melee: 'bronze', mName: 'Bronze', mCol: '#c87d48', mTrim: '#7c2d12', bow: 'oak', bName: 'Oak', bCol: '#854d0e', rPrefix: 'leather', rName: 'Soft Leather', rCol: '#a16207', sPrefix: 'linen', sName: 'Apprentice Linen', sCol: '#cbd5e1', staff: 'apprentice_staff', staffName: 'Apprentice Staff' },
  { t: 2, req: 10, melee: 'iron', mName: 'Iron', mCol: '#94a3b8', mTrim: '#475569', bow: 'willow', bName: 'Silverleaf', bCol: '#65a30d', rPrefix: 'hard_leather', rName: 'Hard Leather', rCol: '#78350f', sPrefix: 'acolyte', sName: 'Acolyte Silk', sCol: '#38bdf8', staff: 'water_staff', staffName: 'Tidecaller Staff' },
  { t: 3, req: 20, melee: 'steel', mName: 'Steel', mCol: '#e2e8f0', mTrim: '#64748b', bow: 'ash', bName: 'Ash', bCol: '#a8a29e', rPrefix: 'studded', rName: 'Studded Hide', rCol: '#57534e', sPrefix: 'initiate', sName: 'Initiate Wool', sCol: '#22c55e', staff: 'earth_staff', staffName: 'Stoneheart Staff' },
  { t: 4, req: 30, melee: 'mithril', mName: 'Cobaltite', mCol: '#3b82f6', mTrim: '#bfdbfe', bow: 'yew', bName: 'Duskwood', bCol: '#7c2d12', rPrefix: 'reptile', rName: 'Reptile Hide', rCol: '#15803d', sPrefix: 'mystic', sName: 'Mystic Weave', sCol: '#ef4444', staff: 'fire_staff', staffName: 'Pyrebrand Staff' },
  { t: 5, req: 40, melee: 'adamant', mName: 'Verdantite', mCol: '#16a34a', mTrim: '#86efac', bow: 'ironwood', bName: 'Ironwood', bCol: '#475569', rPrefix: 'green_wyrm', rName: 'Emerald Scale', rCol: '#16a34a', sPrefix: 'satin', sName: 'Enchanted Satin', sCol: '#10b981', staff: 'verdant_staff', staffName: 'Verdant Enchanted Staff' },
  { t: 6, req: 50, melee: 'rune', mName: 'Aetherite', mCol: '#14b8a6', mTrim: '#99f6e4', bow: 'elder', bName: 'Elderwood', bCol: '#a855f7', rPrefix: 'blue_wyrm', rName: 'Sapphire Scale', rCol: '#2563eb', sPrefix: 'battlemage', sName: 'Battlemage Cloth', sCol: '#8b5cf6', staff: 'arcane_staff', staffName: 'Staff of Arcane Sorcery' },
  { t: 7, req: 60, melee: 'orichalcum', mName: 'Orichalcum', mCol: '#ea580c', mTrim: '#fed7aa', bow: 'bloodwood', bName: 'Bloodwood', bCol: '#991b1b', rPrefix: 'red_wyrm', rName: 'Crimson Scale', rCol: '#b91c1c', sPrefix: 'astral', sName: 'Astral Silk', sCol: '#f472b6', staff: 'astral_staff', staffName: 'Astral Silk Staff' },
  { t: 8, req: 70, melee: 'dragonstone', mName: 'Dragonstone', mCol: '#e11d48', mTrim: '#fecdd3', bow: 'obsidian', bName: 'Obsidian', bCol: '#1e293b', rPrefix: 'black_wyrm', rName: 'Obsidian Scale', rCol: '#1f2937', sPrefix: 'voidweave', sName: 'Voidweave', sCol: '#6366f1', staff: 'voidweave_staff', staffName: 'Voidweave Staff' },
  { t: 9, req: 80, melee: 'celestial', mName: 'Celestial', mCol: '#38bdf8', mTrim: '#facc15', bow: 'celestial', bName: 'Celestial', bCol: '#0284c7', rPrefix: 'elder_scale', rName: 'Elder Scalehide', rCol: '#0284c7', sPrefix: 'archmage', sName: 'Archmage', sCol: '#0ea5e9', staff: 'celestial_staff', staffName: 'Archmage Celestial Staff' },
  { t: 10, req: 90, melee: 'aetherium', mName: 'Aetherium', mCol: '#c084fc', mTrim: '#fde047', bow: 'aetherium', bName: 'Aetherium', bCol: '#9333ea', rPrefix: 'primordial', rName: 'Primordial Scale', rCol: '#7e22ce', sPrefix: 'sovereign', sName: 'Sovereign Astral', sCol: '#d946ef', staff: 'aetherium_staff', staffName: 'Sovereign Aether Staff' },
];

STANDARD_TIERS.forEach((td) => {
  const t = td.t;
  const valBase = Math.floor(38 * Math.pow(1.62, t - 1));
  const acc = 4 + t * 9;
  const pwr = 5 + t * 10;
  const armHelm = 3 + t * 5;
  const armChest = 6 + t * 11;
  const armLegs = 5 + t * 8;
  const armShield = 5 + t * 7;

  ITEMS_DEF[`${td.melee}_scimitar`] = { name: `${td.mName} Sabre`, cat: 'equip', slot: 'mainhand', style: 'melee', speed: 3, range: 1, stack: false, value: valBase, acc, pwr, arm: 0, color: td.mCol, trim: td.mTrim, shape: 'scimitar', tier: t, reqLvl: td.req, rare: t >= 8, crafted: true };
  ITEMS_DEF[`${td.melee}_greatsword`] = { name: `${td.mName} Greatsword`, cat: 'equip', slot: 'mainhand', style: 'melee', speed: 4, range: 1, stack: false, value: Math.floor(valBase * 1.45), acc: acc + 4, pwr: Math.floor(pwr * 1.28), arm: 0, color: td.mCol, trim: td.mTrim, shape: 'greatsword', tier: t, reqLvl: td.req, rare: t >= 8, crafted: true };
  ITEMS_DEF[`${td.melee}_helm`] = { name: `${td.mName} Helm`, cat: 'equip', slot: 'helm', stack: false, value: Math.floor(valBase * 0.85), acc: 0, pwr: 0, arm: armHelm, color: td.mCol, trim: td.mTrim, shape: 'helm', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.melee}_platebody`] = { name: `${td.mName} Platebody`, cat: 'equip', slot: 'chest', stack: false, value: Math.floor(valBase * 1.85), acc: 0, pwr: 0, arm: armChest, color: td.mCol, trim: td.mTrim, shape: 'chest', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.melee}_platelegs`] = { name: `${td.mName} Platelegs`, cat: 'equip', slot: 'legs', stack: false, value: Math.floor(valBase * 1.35), acc: 0, pwr: 0, arm: armLegs, color: td.mCol, trim: td.mTrim, shape: 'legs', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.melee}_kiteshield`] = { name: `${td.mName} Kite Shield`, cat: 'equip', slot: 'offhand', stack: false, value: Math.floor(valBase * 1.2), acc: 0, pwr: 0, arm: armShield, color: td.mCol, trim: td.mTrim, shape: 'shield', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.melee}_arrowheads`] = { name: `${td.mName} Arrowheads`, cat: 'material', stack: true, value: 3 * t, color: td.mCol, shape: 'arrowheads', tier: t };
  ITEMS_DEF[`${td.melee}_arrows`] = { name: `${td.mName} Arrows`, cat: 'equip', slot: 'offhand', style: 'ranged', stack: true, value: 7 * t, acc: 2 + t * 4, pwr: 3 + t * 5, arm: 0, color: td.mCol, shape: 'arrows', tier: t, reqLvl: td.req, crafted: true };

  ITEMS_DEF[`${td.bow}_shortbow`] = { name: `${td.bName} Shortbow`, cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 3, range: 5, stack: false, value: Math.floor(valBase * 1.05), acc: acc + 2, pwr: Math.floor(pwr * 0.92), arm: 0, color: td.bCol, trim: td.mTrim, shape: 'bow', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.bow}_longbow`] = { name: `${td.bName} Longbow`, cat: 'equip', slot: 'mainhand', style: 'ranged', speed: 4, range: 7, stack: false, value: Math.floor(valBase * 1.35), acc: acc + 6, pwr: Math.floor(pwr * 1.05), arm: 0, color: td.bCol, trim: td.mTrim, shape: 'bow', tier: t, reqLvl: td.req, rare: t >= 8, crafted: true };
  ITEMS_DEF[`${td.rPrefix}_cowl`] = { name: `${td.rName} Cowl`, cat: 'equip', slot: 'helm', stack: false, value: Math.floor(valBase * 0.8), acc: 2 + t * 2, pwr: Math.floor(t * 0.8), arm: Math.floor(armHelm * 0.78), color: td.rCol, trim: td.mTrim, shape: 'helm', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.rPrefix}_body`] = { name: `${td.rName} Tunic`, cat: 'equip', slot: 'chest', stack: false, value: Math.floor(valBase * 1.6), acc: 3 + t * 4, pwr: 1 + t * 2, arm: Math.floor(armChest * 0.76), color: td.rCol, trim: td.mTrim, shape: 'chest', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.rPrefix}_chaps`] = { name: `${td.rName} Chaps`, cat: 'equip', slot: 'legs', stack: false, value: Math.floor(valBase * 1.25), acc: 2 + t * 3, pwr: t, arm: Math.floor(armLegs * 0.76), color: td.rCol, trim: td.mTrim, shape: 'legs', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.rPrefix}_vambs`] = { name: `${td.rName} Vambraces`, cat: 'equip', slot: 'gloves', stack: false, value: Math.floor(valBase * 0.75), acc: 2 + t * 2, pwr: t, arm: 2 + t * 2, color: td.rCol, trim: td.mTrim, shape: 'gloves', tier: t, reqLvl: td.req, crafted: true };

  ITEMS_DEF[td.staff] = { name: td.staffName, cat: 'equip', slot: 'mainhand', style: 'sorcery', speed: 3, range: 6, stack: false, value: Math.floor(valBase * 1.45), acc: acc + 4, pwr: Math.floor(pwr * 1.05), arm: 2 + t, color: td.sCol, trim: '#fde047', shape: 'staff', tier: t, reqLvl: td.req, rare: t >= 8, crafted: true };
  ITEMS_DEF[`${td.sPrefix}_hat`] = { name: `${td.sName} Hat`, cat: 'equip', slot: 'helm', stack: false, value: Math.floor(valBase * 0.8), acc: 2 + t * 3, pwr: 1 + t * 2, arm: Math.floor(armHelm * 0.65), color: td.sCol, trim: '#fde047', shape: 'helm', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.sPrefix}_robe`] = { name: `${td.sName} Robe`, cat: 'equip', slot: 'chest', stack: false, value: Math.floor(valBase * 1.65), acc: 3 + t * 4, pwr: 2 + t * 3, arm: Math.floor(armChest * 0.65), color: td.sCol, trim: '#fde047', shape: 'chest', tier: t, reqLvl: td.req, crafted: true };
  ITEMS_DEF[`${td.sPrefix}_skirt`] = { name: `${td.sName} Skirt`, cat: 'equip', slot: 'legs', stack: false, value: Math.floor(valBase * 1.25), acc: 2 + t * 3, pwr: 1 + t * 2, arm: Math.floor(armLegs * 0.65), color: td.sCol, trim: '#fde047', shape: 'legs', tier: t, reqLvl: td.req, crafted: true };
});
ITEMS_DEF.leather_vambraces = ITEMS_DEF.leather_vambs;
ITEMS_DEF.dragonhide_body = ITEMS_DEF.red_wyrm_body;
ITEMS_DEF.dragonhide_chaps = ITEMS_DEF.red_wyrm_chaps;
ITEMS_DEF.dragonhide_vambs = ITEMS_DEF.red_wyrm_vambs;
ITEMS_DEF.dragonhide_cowl = ITEMS_DEF.red_wyrm_cowl;

export const INQUISITION_SHOP_GEAR: { id: string; level: number; price: number }[] = [];
for (const [level, material, price] of [
  [25, 'steel', 300],
  [50, 'rune', 700],
  [75, 'dragonstone', 1400],
  [100, 'aetherium', 2800],
] as const) {
  for (const [part, source] of [
    ['helm', `${material}_helm`],
    ['chest', `${material}_platebody`],
    ['legs', `${material}_platelegs`],
    ['weapon', `${material}_scimitar`],
  ] as const) {
    const id = `inquisition_${level}_${part}`;
    const base = ITEMS_DEF[source];
    ITEMS_DEF[id] = {
      ...base, name: `Inquisition ${level} ${part === 'weapon' ? 'Sabre' : part === 'chest' ? 'Platebody' : part === 'legs' ? 'Platelegs' : 'Helm'}`,
      reqLvl: level, inquisitionReqLvl: level, color: '#3b3544', trim: '#6d28a3', tradable: false, crafted: false,
    };
    ITEMS_DEF[`${id}_trimmed`] = {
      ...ITEMS_DEF[id], name: `Black Titanium ${level} ${part === 'weapon' ? 'Sabre' : part === 'chest' ? 'Platebody' : part === 'legs' ? 'Platelegs' : 'Helm'}`,
      color: '#201c28', trim: '#a855f7', inquisitionSetPiece: true, crafted: true,
    };
    INQUISITION_SHOP_GEAR.push({ id, level, price });
  }
}

export const INQUISITION_SHOP_UNIQUES = [
  { id: 'inquisition_13_blade', level: 13, price: 180, source: 'iron_scimitar', name: 'Vesper Blade', bonus: { pwr: 0.03 }, passive: '+3% equipment power' },
  { id: 'inquisition_22_boots', level: 22, price: 300, source: 'steel_boots', name: 'Vesper Treads', bonus: { arm: 0.03 }, passive: '+3% equipment armor' },
  { id: 'inquisition_45_cape', level: 45, price: 850, source: 'sylvan_cloak', name: 'Veil of the Inquisitor', bonus: { acc: 0.02, arm: 0.02 }, passive: '+2% equipment accuracy and armor' },
  { id: 'inquisition_65_bow', level: 65, price: 1800, source: 'bloodwood_longbow', name: 'Violet Recurve', bonus: { acc: 0.03 }, passive: '+3% equipment accuracy' },
  { id: 'inquisition_81_helm', level: 81, price: 2600, source: 'celestial_helm', name: 'Inquisitor Crown', bonus: { arm: 0.04 }, passive: '+4% equipment armor' },
  { id: 'inquisition_100_staff', level: 100, price: 5000, source: 'aetherium_staff', name: 'Staff of the Last Ward', bonus: { pwr: 0.04 }, passive: '+4% equipment power' },
  { id: 'inquisition_100_boots', level: 100, price: 5000, source: 'celestial_boots', name: 'Treads of Renewal', bonus: {}, passive: 'Restore 1% maximum HP every 5 game ticks' },
] as const;

for (const item of INQUISITION_SHOP_UNIQUES) {
  const base = ITEMS_DEF[item.source];
  ITEMS_DEF[item.id] = {
    ...base,
    name: item.name,
    reqLvl: item.level,
    inquisitionReqLvl: item.level,
    color: '#282032',
    trim: '#a855f7',
    tradable: false,
    crafted: false,
    rare: true,
    inquisitionSetPiece: base.slot === 'mainhand' || base.slot === 'helm',
    inquisitionBonus: item.bonus,
    inquisitionRegen: item.id === 'inquisition_100_boots',
  };
}

export const PETS_DEF: Record<string, PetDef> = {
  scarlet_swift: { id: 'scarlet_swift', name: 'Scarlet Swift', species: 'Songbird', color: '#ef4444', accent: '#fde047', perk: '+10% Gathering Speed', basePwr: 5, specName: 'Gale Peck', specDesc: 'Swift wind strike + restores 15% Run Energy', rarity: 'common', damageBoost: 0.01 },
  bog_salamander: { id: 'bog_salamander', name: 'Bog Salamander', species: 'Amphibian', color: '#22c55e', accent: '#a3e635', perk: '+4 HP Heal every 6 ticks', basePwr: 8, specName: 'Mire Balm', specDesc: 'Heals player and active squadmates for 14 HP', rarity: 'common', damageBoost: 0.02 },
  moss_turtle: { id: 'moss_turtle', name: 'Mossback Turtle', species: 'Reptile', color: '#65a30d', accent: '#d9f99d', perk: '+2% Armor', basePwr: 6, specName: 'Verdant Shell', specDesc: 'Grants a brief defensive ward', rarity: 'common', damageBoost: 0.01 },
  ember_mouse: { id: 'ember_mouse', name: 'Ember Mouse', species: 'Small Beast', color: '#f97316', accent: '#fde68a', perk: '+1% Fire resistance', basePwr: 5, specName: 'Spark Scamper', specDesc: 'A quick cinder strike', rarity: 'common', damageBoost: 0.02 },
  tide_otter: { id: 'tide_otter', name: 'Tide Otter', species: 'Aquatic Mammal', color: '#0891b2', accent: '#a5f3fc', perk: '+5% Fishing yield', basePwr: 6, specName: 'Riptide Pounce', specDesc: 'Splashes nearby foes', rarity: 'common', damageBoost: 0.02 },
  meadow_hare: { id: 'meadow_hare', name: 'Meadow Hare', species: 'Small Beast', color: '#d6d3d1', accent: '#a3e635', perk: '+2% Movement speed', basePwr: 5, specName: 'Harebound', specDesc: 'Dashes through the target', rarity: 'common', damageBoost: 0.01 },
  ash_moth: { id: 'ash_moth', name: 'Ash Moth', species: 'Insect', color: '#78716c', accent: '#fef3c7', perk: '+2% Rare-drop chance', basePwr: 7, specName: 'Dustglimmer', specDesc: 'Reveals a target with luminous dust', rarity: 'common', damageBoost: 0.02 },
  cave_beetle: { id: 'cave_beetle', name: 'Cave Beetle', species: 'Insect', color: '#334155', accent: '#94a3b8', perk: '+3% Mining yield', basePwr: 7, specName: 'Crystal Horn', specDesc: 'A strong horn attack', rarity: 'common', damageBoost: 0.02 },
  fern_slime: { id: 'fern_slime', name: 'Fern Slime', species: 'Mimic', color: '#84cc16', accent: '#ecfccb', perk: '+3% Herb gathering', basePwr: 6, specName: 'Spore Burst', specDesc: 'Splits into a harmless spore cloud', rarity: 'common', damageBoost: 0.01 },
  pebble_golem: { id: 'pebble_golem', name: 'Pebble Golem', species: 'Construct', color: '#78716c', accent: '#a8a29e', perk: '+3% Smithing efficiency', basePwr: 8, specName: 'Stone Toss', specDesc: 'Hurls a compact stone', rarity: 'common', damageBoost: 0.02 },
  dusk_raven: { id: 'dusk_raven', name: 'Dusk Raven', species: 'Bird', color: '#1e1b4b', accent: '#a78bfa', perk: '+2% Critical chance', basePwr: 9, specName: 'Night Dive', specDesc: 'Strikes from beyond the target', rarity: 'common', damageBoost: 0.02 },
  frost_lynx: { id: 'frost_lynx', name: 'Frost Lynx', species: 'Feline', color: '#bae6fd', accent: '#38bdf8', perk: '+3% Sorcery speed', basePwr: 11, specName: 'Glacial Pounce', specDesc: 'Slows a foe with frost', rarity: 'uncommon', damageBoost: 0.03 },
  storm_kestrel: { id: 'storm_kestrel', name: 'Storm Kestrel', species: 'Raptor', color: '#2563eb', accent: '#fef08a', perk: '+3% Ranged speed', basePwr: 12, specName: 'Thunder Talon', specDesc: 'A rapid lightning dive', rarity: 'uncommon', damageBoost: 0.03 },
  venom_gecko: { id: 'venom_gecko', name: 'Venom Gecko', species: 'Reptile', color: '#16a34a', accent: '#a3e635', perk: '+3% Trapping yield', basePwr: 12, specName: 'Toxic Lash', specDesc: 'Afflicts a small poison wound', rarity: 'uncommon', damageBoost: 0.03 },
  moon_owl: { id: 'moon_owl', name: 'Moonlit Owl', species: 'Bird', color: '#475569', accent: '#e0e7ff', perk: '+3% Spirit recovery', basePwr: 13, specName: 'Lunar Gaze', specDesc: 'A piercing beam of moonlight', rarity: 'uncommon', damageBoost: 0.04 },
  cinder_wolf: { id: 'cinder_wolf', name: 'Cinder Wolf', species: 'Canine', color: '#dc2626', accent: '#fb923c', perk: '+4% Melee speed', basePwr: 14, specName: 'Blazing Bite', specDesc: 'A burning bite strike', rarity: 'uncommon', damageBoost: 0.04 },
  tide_ray: { id: 'tide_ray', name: 'Tide Ray', species: 'Aquatic', color: '#0284c7', accent: '#67e8f9', perk: '+4% Water gathering', basePwr: 13, specName: 'Abyssal Pulse', specDesc: 'Sends a pulse across the tide', rarity: 'uncommon', damageBoost: 0.03 },
  ruin_stalker: { id: 'ruin_stalker', name: 'Ruin Stalker', species: 'Shadow Fox', color: '#3b82f6', accent: '#c084fc', perk: '+12% Critical Hit Chance', basePwr: 13, specName: 'Phantom Pounce', specDesc: 'Deals 2.2x damage strike ignoring 50% armor', rarity: 'rare', damageBoost: 0.04 },
  basalt_hound: { id: 'basalt_hound', name: 'Basalt Hound', species: 'Magma Beast', color: '#f97316', accent: '#fef08a', perk: '+15% Armor & +10% Melee Power', basePwr: 17, specName: 'Cinder Roar', specDesc: 'Burns nearby enemies and boosts squad defense', rarity: 'rare', damageBoost: 0.05 },
  crystal_drake: { id: 'crystal_drake', name: 'Crystal Drake', species: 'Drake', color: '#0d9488', accent: '#99f6e4', perk: '+5% Crafted gear bonus', basePwr: 18, specName: 'Prismatic Breath', specDesc: 'A three-element breath attack', rarity: 'rare', damageBoost: 0.05 },
  ancient_treant: { id: 'ancient_treant', name: 'Ancient Treant', species: 'Forest Spirit', color: '#166534', accent: '#86efac', perk: '+5% Woodcutting yield', basePwr: 19, specName: 'Rootwake', specDesc: 'Roots and crushes a nearby foe', rarity: 'rare', damageBoost: 0.05 },
  astral_wyrm: { id: 'astral_wyrm', name: 'Astral Wyrm', species: 'Celestial Dragon', color: '#4338ca', accent: '#c4b5fd', perk: '+5% All skill XP', basePwr: 21, specName: 'Cosmos Fang', specDesc: 'A void-touched fang attack', rarity: 'rare', damageBoost: 0.05 },
  mini_sovereign: { id: 'mini_sovereign', name: 'Mini Crimson Sovereign', species: 'Raid Familiar', color: '#b91c1c', accent: '#facc15', perk: '+15% All Damage & +15% Drop Luck', basePwr: 24, specName: 'Sovereign Wrath', specDesc: 'Tri-elemental blast + restores 12 Spirit Points', rarity: 'legendary', damageBoost: 0.05, legendaryEffect: 'sovereign_wrath' },
  cinder_phoenix: { id: 'cinder_phoenix', name: 'Cinder Phoenix', species: 'Legendary Phoenix', color: '#ea580c', accent: '#fef08a', perk: '+10% healing and revives once in hard fights', basePwr: 24, specName: 'Rekindled Flight', specDesc: 'Deals flame damage and restores 10% of missing HP', rarity: 'legendary', damageBoost: 0.05, legendaryEffect: 'phoenix_renewal' },
  void_hydra: { id: 'void_hydra', name: 'Void Hydra', species: 'Legendary Hydra', color: '#581c87', accent: '#22d3ee', perk: '+8% armor penetration and +8% drop luck', basePwr: 24, specName: 'Threefold Hunger', specDesc: 'Three void bites ignore a portion of enemy armor', rarity: 'legendary', damageBoost: 0.05, legendaryEffect: 'void_hunger' },
};

export const RECIPES_DEF: Record<string, RecipeDef[]> = {
  furnace: [
    { out: 'bronze_bar', qty: 1, lvl: 1, xp: 14, skill: 'smithing', req: { copper_ore: 1 } },
    { out: 'black_titanium', qty: 1, lvl: 1, xp: 14, skill: 'smithing', req: { black_tar: 1 } },
    { out: 'iron_bar', qty: 1, lvl: 10, xp: 26, skill: 'smithing', req: { iron_ore: 1 } },
    { out: 'steel_bar', qty: 1, lvl: 20, xp: 42, skill: 'smithing', req: { iron_ore: 1, coal_ore: 1 } },
    { out: 'gold_bar', qty: 1, lvl: 22, xp: 45, skill: 'smithing', req: { gold_ore: 1 } },
    { out: 'mithril_bar', qty: 1, lvl: 30, xp: 68, skill: 'smithing', req: { mithril_ore: 1, coal_ore: 1 } },
    { out: 'adamant_bar', qty: 1, lvl: 40, xp: 95, skill: 'smithing', req: { adamant_ore: 1, coal_ore: 2 } },
    { out: 'rune_bar', qty: 1, lvl: 50, xp: 130, skill: 'smithing', req: { runite_ore: 1, coal_ore: 3 } },
    { out: 'orichalcum_bar', qty: 1, lvl: 60, xp: 175, skill: 'smithing', req: { orichalcum_ore: 1, coal_ore: 4 } },
    { out: 'dragonstone_bar', qty: 1, lvl: 70, xp: 235, skill: 'smithing', req: { dragonstone_ore: 1, coal_ore: 5 } },
    { out: 'celestial_bar', qty: 1, lvl: 80, xp: 310, skill: 'smithing', req: { celestial_ore: 1, coal_ore: 6 } },
    { out: 'aetherium_bar', qty: 1, lvl: 90, xp: 420, skill: 'smithing', req: { aetherium_ore: 1, coal_ore: 7 } },
    { out: 'bronze_ring', qty: 1, lvl: 1, xp: 16, skill: 'crafting', req: { bronze_bar: 1 } },
    { out: 'bronze_amulet', qty: 1, lvl: 1, xp: 18, skill: 'crafting', req: { bronze_bar: 1 } },
    { out: 'sapphire_ring', qty: 1, lvl: 16, xp: 45, skill: 'crafting', req: { gold_bar: 1, sapphire: 1 } },
    { out: 'emerald_amulet', qty: 1, lvl: 24, xp: 72, skill: 'crafting', req: { gold_bar: 1, emerald: 1 } },
    { out: 'ring_of_wealth', qty: 1, lvl: 34, xp: 120, skill: 'crafting', req: { gold_bar: 1, ruby: 1, aether_shard: 2 } },
    { out: 'amulet_of_fury', qty: 1, lvl: 46, xp: 195, skill: 'crafting', req: { gold_bar: 2, diamond: 1, aether_shard: 4 } },
    { out: 'celestial_ring', qty: 1, lvl: 75, xp: 480, skill: 'crafting', req: { celestial_bar: 1, diamond: 1, aether_shard: 6 } },
    { out: 'celestial_amulet', qty: 1, lvl: 78, xp: 560, skill: 'crafting', req: { celestial_bar: 2, diamond: 1, astral_core: 1 } },
  ],
  anvil: [
    { out: 'bronze_hatchet', qty: 1, lvl: 1, xp: 16, skill: 'smithing', req: { bronze_bar: 1 } },
    { out: 'bronze_pick', qty: 1, lvl: 1, xp: 16, skill: 'smithing', req: { bronze_bar: 1 } },
    { out: 'iron_hatchet', qty: 1, lvl: 10, xp: 34, skill: 'smithing', req: { iron_bar: 1 } },
    { out: 'iron_pick', qty: 1, lvl: 10, xp: 34, skill: 'smithing', req: { iron_bar: 1 } },
    { out: 'steel_boots', qty: 1, lvl: 20, xp: 62, skill: 'smithing', req: { steel_bar: 2 } },
    { out: 'mithril_pick', qty: 1, lvl: 32, xp: 90, skill: 'smithing', req: { mithril_bar: 2 } },
    { out: 'mithril_hatchet', qty: 1, lvl: 32, xp: 90, skill: 'smithing', req: { mithril_bar: 2 } },
    { out: 'aetherite_boots', qty: 1, lvl: 50, xp: 165, skill: 'smithing', req: { rune_bar: 2 } },
    { out: 'rune_pick', qty: 1, lvl: 52, xp: 170, skill: 'smithing', req: { rune_bar: 2 } },
    { out: 'rune_hatchet', qty: 1, lvl: 52, xp: 170, skill: 'smithing', req: { rune_bar: 2 } },
    { out: 'celestial_boots', qty: 1, lvl: 80, xp: 680, skill: 'smithing', req: { celestial_bar: 2, diamond: 1 } },
    { out: 'vanguard_sunblade', qty: 1, lvl: 25, xp: 180, skill: 'smithing', req: { steel_bar: 2, gold_bar: 1, ruby: 1 } },
    { out: 'aegis_of_dawn', qty: 1, lvl: 25, xp: 170, skill: 'smithing', req: { steel_bar: 2, gold_bar: 1, emerald: 1 } },
    { out: 'soulreaper_scythe', qty: 1, lvl: 75, xp: 620, skill: 'smithing', req: { dragonstone_bar: 2, astral_core: 1, ruby: 1 } },
    { out: 'dragonfire_bulwark', qty: 1, lvl: 75, xp: 580, skill: 'smithing', req: { dragonstone_bar: 3, boss_core: 1, diamond: 1 } },
    { out: 'godslayer_claymore', qty: 1, lvl: 92, xp: 1250, skill: 'smithing', req: { aetherium_bar: 3, boss_core: 1, astral_core: 1 } },
    { out: 'crown_of_eternal', qty: 1, lvl: 90, xp: 980, skill: 'smithing', req: { aetherium_bar: 2, astral_core: 1, diamond: 1 } },
    { out: 'regalia_of_eternal', qty: 1, lvl: 94, xp: 1400, skill: 'smithing', req: { aetherium_bar: 3, boss_core: 1, astral_core: 1 } },
  ],
  workbench: [
    { out: 'traveler_cloak', qty: 1, lvl: 1, xp: 18, skill: 'crafting', req: { soft_leather: 1, oak_logs: 1 } },
    { out: 'leather_boots', qty: 1, lvl: 1, xp: 16, skill: 'crafting', req: { soft_leather: 1 } },
    { out: 'apprentice_focus', qty: 1, lvl: 1, xp: 18, skill: 'crafting', req: { oak_logs: 1, aether_shard: 1 } },
    { out: 'warden_cloak', qty: 1, lvl: 20, xp: 62, skill: 'crafting', req: { studded_leather: 2, aether_shard: 2 } },
    { out: 'arcane_grimoire', qty: 1, lvl: 30, xp: 115, skill: 'crafting', req: { yew_logs: 1, ruby: 1, aether_shard: 3 } },
    { out: 'sylvan_cloak', qty: 1, lvl: 40, xp: 165, skill: 'crafting', req: { green_wyrmhide: 2, emerald: 1 } },
    { out: 'obsidian_cape', qty: 1, lvl: 52, xp: 240, skill: 'crafting', req: { blue_wyrmhide: 2, aether_shard: 5 } },
    { out: 'astral_codex', qty: 1, lvl: 70, xp: 520, skill: 'crafting', req: { obsidian_logs: 2, diamond: 1, aether_shard: 6 } },
    { out: 'aether_mantle', qty: 1, lvl: 80, xp: 760, skill: 'crafting', req: { elder_scalehide: 2, astral_core: 1 } },
    { out: 'arrow_shafts', qty: 15, lvl: 1, xp: 12, skill: 'crafting', req: { oak_logs: 1 } },
    { out: 'headless_arrows', qty: 15, lvl: 1, xp: 14, skill: 'crafting', req: { arrow_shafts: 15, feather: 15 } },
    { out: 'sapphire', qty: 1, lvl: 10, xp: 32, skill: 'crafting', req: { uncut_sapphire: 1 } },
    { out: 'emerald', qty: 1, lvl: 20, xp: 54, skill: 'crafting', req: { uncut_emerald: 1 } },
    { out: 'ruby', qty: 1, lvl: 30, xp: 88, skill: 'crafting', req: { uncut_ruby: 1 } },
    { out: 'teleport_crystal', qty: 1, lvl: 35, xp: 145, skill: 'crafting', req: { aether_shard: 3, sapphire: 1, gold_bar: 1 } },
    { out: 'diamond', qty: 1, lvl: 40, xp: 135, skill: 'crafting', req: { uncut_diamond: 1 } },
    { out: 'staff_blank', qty: 1, lvl: 6, xp: 24, skill: 'crafting', req: { willow_logs: 1 } },
    { out: 'galehunter_longbow', qty: 1, lvl: 25, xp: 175, skill: 'crafting', req: { yew_logs: 2, emerald: 1, aether_shard: 3 } },
    { out: 'embercore_staff', qty: 1, lvl: 25, xp: 185, skill: 'crafting', req: { staff_blank: 1, ruby: 1, aether_shard: 4 } },
    { out: 'stormcaller_bow', qty: 1, lvl: 75, xp: 610, skill: 'crafting', req: { obsidian_logs: 2, astral_core: 1, diamond: 1 } },
    { out: 'starfall_scepter', qty: 1, lvl: 75, xp: 620, skill: 'crafting', req: { obsidian_logs: 2, astral_core: 1, aether_shard: 6 } },
    { out: 'infinity_voidbow', qty: 1, lvl: 92, xp: 1250, skill: 'crafting', req: { aether_logs: 3, astral_core: 1, diamond: 2 } },
    { out: 'eternal_cosmos_staff', qty: 1, lvl: 94, xp: 1380, skill: 'crafting', req: { aether_logs: 3, astral_core: 2, aether_shard: 10 } },
    { out: 'pouch_swift', qty: 1, lvl: 1, xp: 35, skill: 'taming', req: { crimson_charm: 1, aether_shard: 2 } },
    { out: 'pouch_salamander', qty: 1, lvl: 15, xp: 68, skill: 'taming', req: { emerald_charm: 1, aether_shard: 3 } },
    { out: 'pouch_stalker', qty: 1, lvl: 25, xp: 115, skill: 'taming', req: { sapphire_charm: 1, aether_shard: 5 } },
    { out: 'pouch_hound', qty: 1, lvl: 35, xp: 185, skill: 'taming', req: { obsidian_charm: 1, aether_shard: 8 } },
    { out: 'pouch_drake', qty: 1, lvl: 50, xp: 290, skill: 'taming', req: { prismatic_charm: 1, aether_shard: 11 } },
    { out: 'pouch_treant', qty: 1, lvl: 65, xp: 410, skill: 'taming', req: { heartwood_charm: 1, aether_shard: 15 } },
    { out: 'pouch_wyrm', qty: 1, lvl: 80, xp: 560, skill: 'taming', req: { astral_charm: 1, aether_shard: 20 } },
  ],
  tanning: [
    { out: 'soft_leather', qty: 1, lvl: 1, xp: 14, skill: 'crafting', cost: 2, req: { raw_cowhide: 1 } },
    { out: 'hard_leather', qty: 1, lvl: 10, xp: 24, skill: 'crafting', cost: 5, req: { raw_cowhide: 1 } },
    { out: 'studded_leather', qty: 1, lvl: 20, xp: 38, skill: 'crafting', cost: 10, req: { raw_cowhide: 1, iron_bar: 1 } },
    { out: 'reptile_leather', qty: 1, lvl: 30, xp: 56, skill: 'crafting', cost: 18, req: { reptile_hide: 1 } },
    { out: 'green_wyrmhide', qty: 1, lvl: 40, xp: 85, skill: 'crafting', cost: 28, req: { wyrm_hide: 1 } },
    { out: 'blue_wyrmhide', qty: 1, lvl: 50, xp: 120, skill: 'crafting', cost: 40, req: { wyrm_hide: 1, sapphire: 1 } },
    { out: 'dragonhide', qty: 1, lvl: 60, xp: 165, skill: 'crafting', cost: 55, req: { draconic_scales: 1 } },
    { out: 'black_wyrmhide', qty: 1, lvl: 70, xp: 215, skill: 'crafting', cost: 75, req: { draconic_scales: 1, aether_shard: 2 } },
    { out: 'elder_scalehide', qty: 1, lvl: 80, xp: 290, skill: 'crafting', cost: 100, req: { elder_wyrm_hide: 1 } },
    { out: 'primordial_scale', qty: 1, lvl: 90, xp: 380, skill: 'crafting', cost: 140, req: { primordial_hide: 1 } },
  ],
  cooking: [
    { out: 'shrimp', qty: 1, lvl: 1, xp: 20, skill: 'cooking', req: { raw_shrimp: 1 } },
    { out: 'cooked_beef', qty: 1, lvl: 1, xp: 22, skill: 'cooking', req: { raw_beef: 1 } },
    { out: 'trout', qty: 1, lvl: 15, xp: 45, skill: 'cooking', req: { raw_trout: 1 } },
    { out: 'lobster', qty: 1, lvl: 30, xp: 82, skill: 'cooking', req: { raw_lobster: 1 } },
    { out: 'swordfish', qty: 1, lvl: 45, xp: 135, skill: 'cooking', req: { raw_swordfish: 1 } },
    { out: 'astral_koi', qty: 1, lvl: 70, xp: 240, skill: 'cooking', req: { raw_astral_koi: 1 } },
  ],
};

for (const item of INQUISITION_SHOP_GEAR) {
  RECIPES_DEF.anvil.push({
    out: `${item.id}_trimmed`, qty: 1, lvl: item.level, xp: item.level * 3,
    skill: 'smithing', req: { [item.id]: 1, black_titanium: 3 },
  });
}

const TIER_RECIPE_MATS = [
  { bar: 'bronze_bar', logs: 'oak_logs', hide: 'soft_leather', gem: null },
  { bar: 'iron_bar', logs: 'willow_logs', hide: 'hard_leather', gem: 'sapphire' },
  { bar: 'steel_bar', logs: 'ash_logs', hide: 'studded_leather', gem: 'emerald' },
  { bar: 'mithril_bar', logs: 'yew_logs', hide: 'reptile_leather', gem: 'ruby' },
  { bar: 'adamant_bar', logs: 'ironwood_logs', hide: 'green_wyrmhide', gem: 'emerald' },
  { bar: 'rune_bar', logs: 'elder_logs', hide: 'blue_wyrmhide', gem: 'diamond' },
  { bar: 'orichalcum_bar', logs: 'bloodwood_logs', hide: 'dragonhide', gem: 'ruby' },
  { bar: 'dragonstone_bar', logs: 'obsidian_logs', hide: 'black_wyrmhide', gem: 'diamond' },
  { bar: 'celestial_bar', logs: 'celestial_logs', hide: 'elder_scalehide', gem: 'diamond' },
  { bar: 'aetherium_bar', logs: 'aether_logs', hide: 'primordial_scale', gem: 'diamond' },
];

STANDARD_TIERS.forEach((td, i) => {
  const mats = TIER_RECIPE_MATS[i];
  const t = td.t;
  const baseLvl = td.req;
  const xpM = Math.floor(18 * Math.pow(1.42, t - 1));
  RECIPES_DEF.anvil.push(
    { out: `${td.melee}_scimitar`, qty: 1, lvl: baseLvl, xp: xpM, skill: 'smithing', req: { [mats.bar]: 1 } },
    { out: `${td.melee}_helm`, qty: 1, lvl: baseLvl + 1, xp: xpM, skill: 'smithing', req: { [mats.bar]: 1 } },
    { out: `${td.melee}_arrowheads`, qty: 15, lvl: baseLvl + 1, xp: Math.floor(xpM * 0.85), skill: 'smithing', req: { [mats.bar]: 1 } },
    { out: `${td.melee}_greatsword`, qty: 1, lvl: baseLvl + 2, xp: Math.floor(xpM * 1.7), skill: 'smithing', req: { [mats.bar]: 2 } },
    { out: `${td.melee}_platelegs`, qty: 1, lvl: baseLvl + 3, xp: Math.floor(xpM * 1.8), skill: 'smithing', req: { [mats.bar]: 2 } },
    { out: `${td.melee}_kiteshield`, qty: 1, lvl: baseLvl + 4, xp: Math.floor(xpM * 1.8), skill: 'smithing', req: { [mats.bar]: 2 } },
    { out: `${td.melee}_platebody`, qty: 1, lvl: baseLvl + 5, xp: Math.floor(xpM * 2.6), skill: 'smithing', req: { [mats.bar]: 3 } },
  );
  const xpC = Math.floor(16 * Math.pow(1.42, t - 1));
  const staffReq: Record<string, number> = mats.gem
    ? { [mats.logs]: 1, [mats.gem]: 1, aether_shard: Math.max(1, Math.floor(t / 2)) }
    : { [mats.logs]: 1, aether_shard: 1 };
  RECIPES_DEF.workbench.push(
    { out: `${td.melee}_arrows`, qty: 15, lvl: baseLvl + 1, xp: Math.floor(xpC * 0.9), skill: 'crafting', req: { headless_arrows: 15, [`${td.melee}_arrowheads`]: 15 } },
    { out: `${td.bow}_shortbow`, qty: 1, lvl: baseLvl, xp: xpC, skill: 'crafting', req: { [mats.logs]: 1 } },
    { out: `${td.bow}_longbow`, qty: 1, lvl: baseLvl + 2, xp: Math.floor(xpC * 1.45), skill: 'crafting', req: { [mats.logs]: 2 } },
    { out: `${td.rPrefix}_cowl`, qty: 1, lvl: baseLvl, xp: xpC, skill: 'crafting', req: { [mats.hide]: 1 } },
    { out: `${td.rPrefix}_vambs`, qty: 1, lvl: baseLvl + 1, xp: xpC, skill: 'crafting', req: { [mats.hide]: 1 } },
    { out: `${td.rPrefix}_chaps`, qty: 1, lvl: baseLvl + 3, xp: Math.floor(xpC * 1.65), skill: 'crafting', req: { [mats.hide]: 2 } },
    { out: `${td.rPrefix}_body`, qty: 1, lvl: baseLvl + 4, xp: Math.floor(xpC * 2.1), skill: 'crafting', req: { [mats.hide]: 2 } },
    { out: td.staff, qty: 1, lvl: baseLvl + 1, xp: Math.floor(xpC * 1.5), skill: 'crafting', req: staffReq },
    { out: `${td.sPrefix}_hat`, qty: 1, lvl: baseLvl, xp: xpC, skill: 'crafting', req: { [mats.logs]: 1, aether_shard: t } },
    { out: `${td.sPrefix}_skirt`, qty: 1, lvl: baseLvl + 2, xp: Math.floor(xpC * 1.6), skill: 'crafting', req: { [mats.logs]: 1, aether_shard: t * 2 } },
    { out: `${td.sPrefix}_robe`, qty: 1, lvl: baseLvl + 4, xp: Math.floor(xpC * 2.1), skill: 'crafting', req: { [mats.logs]: 2, aether_shard: t * 2 } },
  );
});

export const MONSTERS_DEF: Record<string, MonsterDef> = {
  pasture_cow: {
    id: 'pasture_cow', name: 'Pasture Cow', level: 2, hp: 64, style: 'melee', maxHit: 2, acc: 8, arm: 4,
    xp: 26, aggressive: false, respawnTicks: 48, color: '#f5f5f4', accent: '#44403c', size: 13,
    drops: {
      always: ['bones', 'raw_cowhide', 'raw_beef'],
      common: [{ id: 'coins', qty: [6, 16], w: 4 }, { id: 'feather', qty: [3, 6], w: 2 }],
      uncommon: [{ id: 'leather_boots', qty: [1, 1], w: 2 }, { id: 'oak_logs', qty: [2, 4], w: 2 }],
      rare: [],
    },
  },
  cave_goblin: {
    id: 'cave_goblin', name: 'Cave Goblin', level: 4, hp: 81, style: 'melee', maxHit: 4, acc: 12, arm: 6,
    xp: 36, aggressive: false, respawnTicks: 44, color: '#65a30d', accent: '#78350f', size: 11,
    drops: {
      always: ['bones'],
      common: [{ id: 'coins', qty: [12, 28], w: 4 }, { id: 'copper_ore', qty: [1, 3], w: 2 }, { id: 'shrimp', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'aether_shard', qty: [1, 2], w: 2 }, { id: 'iron_scimitar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'bronze_amulet', qty: [1, 1], w: 1 }],
    },
  },
  shellback_crab: {
    id: 'shellback_crab', name: 'Shellback Crab', level: 7, hp: 109, style: 'melee', maxHit: 8, acc: 20, arm: 16,
    xp: 48, aggressive: false, respawnTicks: 44, color: '#b45309', accent: '#fde68a', size: 13,
    drops: {
      always: ['raw_shrimp'],
      common: [{ id: 'coins', qty: [14, 34], w: 3 }, { id: 'raw_lobster', qty: [1, 1], w: 2 }, { id: 'copper_ore', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'uncut_sapphire', qty: [1, 1], w: 2 }],
      rare: [{ id: 'apprentice_focus', qty: [1, 1], w: 1 }],
    },
  },
  mire_archer: {
    id: 'mire_archer', name: 'Mire Archer', level: 10, hp: 161, style: 'ranged', maxHit: 7, acc: 19, arm: 12,
    xp: 64, aggressive: true, respawnTicks: 48, color: '#15803d', accent: '#d97706', size: 12,
    drops: {
      always: ['bones'],
      common: [{ id: 'coins', qty: [18, 42], w: 3 }, { id: 'iron_arrows', qty: [8, 16], w: 3 }, { id: 'feather', qty: [6, 14], w: 2 }],
      uncommon: [{ id: 'willow_shortbow', qty: [1, 1], w: 1 }, { id: 'spirit_potion', qty: [1, 1], w: 2 }],
      rare: [{ id: 'leather_boots', qty: [1, 1], w: 1 }],
    },
  },
  shadow_cultist: {
    id: 'shadow_cultist', name: 'Shadow Cultist', level: 18, hp: 259, style: 'sorcery', maxHit: 13, acc: 32, arm: 18,
    xp: 98, aggressive: true, respawnTicks: 52, color: '#6b21a8', accent: '#38bdf8', size: 12,
    drops: {
      always: ['bones'],
      common: [{ id: 'coins', qty: [28, 60], w: 3 }, { id: 'aether_shard', qty: [2, 4], w: 3 }, { id: 'spirit_potion', qty: [1, 1], w: 2 }],
      uncommon: [{ id: 'uncut_sapphire', qty: [1, 1], w: 2 }, { id: 'water_staff', qty: [1, 1], w: 1 }],
      rare: [{ id: 'tome_of_sparks', qty: [1, 1], w: 1 }],
    },
  },
  ruin_berserker: {
    id: 'ruin_berserker', name: 'Ruin Berserker', level: 21, hp: 336, style: 'melee', maxHit: 17, acc: 38, arm: 24,
    xp: 145, aggressive: true, respawnTicks: 52, color: '#991b1b', accent: '#e2e8f0', size: 14,
    drops: {
      always: ['big_bones'],
      common: [{ id: 'coins', qty: [42, 88], w: 3 }, { id: 'trout', qty: [1, 2], w: 2 }, { id: 'steel_bar', qty: [1, 1], w: 2 }],
      uncommon: [{ id: 'steel_scimitar', qty: [1, 1], w: 1 }, { id: 'uncut_emerald', qty: [1, 1], w: 2 }],
      rare: [{ id: 'granite_shield', qty: [1, 1], w: 1 }, { id: 'vanguard_sunblade', qty: [1, 1], w: 1 }],
    },
  },
  ruin_warlord: {
    id: 'ruin_warlord', name: 'Ruin Warlord', level: 25, hp: 1610, style: 'melee', maxHit: 26, acc: 54, arm: 38,
    xp: 520, aggressive: true, respawnTicks: 96, isMiniBoss: true, color: '#b45309', accent: '#fde047', size: 20,
    drops: {
      always: ['big_bones', 'gold_bar'],
      common: [{ id: 'coins', qty: [140, 260], w: 3 }, { id: 'lobster', qty: [1, 2], w: 2 }, { id: 'mithril_bar', qty: [1, 1], w: 2 }],
      uncommon: [{ id: 'uncut_ruby', qty: [1, 1], w: 2 }, { id: 'granite_shield', qty: [1, 1], w: 1 }],
      rare: [
        { id: 'vanguard_sunblade', qty: [1, 1], w: 2 },
        { id: 'aegis_of_dawn', qty: [1, 1], w: 2 },
        { id: 'galehunter_longbow', qty: [1, 1], w: 1 },
      ],
    },
  },
  frost_stalker: {
    id: 'frost_stalker', name: 'Frost Stalker', level: 28, hp: 434, style: 'ranged', maxHit: 22, acc: 50, arm: 30,
    xp: 245, aggressive: true, respawnTicks: 56, color: '#38bdf8', accent: '#e0f2fe', size: 14,
    drops: {
      always: ['big_bones'],
      common: [{ id: 'coins', qty: [65, 125], w: 3 }, { id: 'mithril_arrows', qty: [8, 16], w: 2 }, { id: 'trout', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'uncut_emerald', qty: [1, 1], w: 2 }, { id: 'mithril_bar', qty: [1, 1], w: 2 }],
      rare: [{ id: 'galehunter_longbow', qty: [1, 1], w: 1 }, { id: 'ranger_boots', qty: [1, 1], w: 1 }],
    },
  },
  glacier_golem: {
    id: 'glacier_golem', name: 'Glacier Golem', level: 33, hp: 588, style: 'melee', maxHit: 26, acc: 58, arm: 38,
    xp: 320, aggressive: true, respawnTicks: 60, color: '#0284c7', accent: '#bae6fd', size: 16,
    drops: {
      always: ['big_bones', 'mithril_ore'],
      common: [{ id: 'coins', qty: [85, 160], w: 3 }, { id: 'lobster', qty: [1, 2], w: 2 }, { id: 'gold_ore', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'uncut_ruby', qty: [1, 1], w: 2 }, { id: 'adamant_scimitar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'aegis_of_dawn', qty: [1, 1], w: 1 }],
    },
  },
  frostfang_yeti: {
    id: 'frostfang_yeti', name: 'Frostfang Yeti', level: 37, hp: 2590, style: 'melee', maxHit: 34, acc: 70, arm: 48,
    xp: 820, aggressive: true, respawnTicks: 96, isMiniBoss: true, color: '#e2e8f0', accent: '#38bdf8', size: 22,
    drops: {
      always: ['big_bones', 'wyrm_hide'],
      common: [{ id: 'coins', qty: [180, 320], w: 3 }, { id: 'swordfish', qty: [1, 2], w: 2 }, { id: 'aether_shard', qty: [4, 7], w: 2 }],
      uncommon: [{ id: 'uncut_diamond', qty: [1, 1], w: 1 }, { id: 'rune_bar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'vanguard_sunblade', qty: [1, 1], w: 2 }, { id: 'embercore_staff', qty: [1, 1], w: 1 }],
    },
  },
  bog_witch: {
    id: 'bog_witch', name: 'Bog Witch', level: 38, hp: 644, style: 'sorcery', maxHit: 28, acc: 64, arm: 36,
    xp: 350, aggressive: true, respawnTicks: 52, color: '#4d7c0f', accent: '#c084fc', size: 13,
    drops: {
      always: ['bones'],
      common: [{ id: 'coins', qty: [90, 175], w: 3 }, { id: 'spirit_potion', qty: [1, 1], w: 2 }, { id: 'aether_shard', qty: [3, 6], w: 2 }],
      uncommon: [{ id: 'earth_staff', qty: [1, 1], w: 1 }, { id: 'uncut_emerald', qty: [1, 1], w: 2 }],
      rare: [{ id: 'tome_of_sparks', qty: [1, 1], w: 1 }],
    },
  },
  mire_croc: {
    id: 'mire_croc', name: 'Mire Croc', level: 42, hp: 784, style: 'melee', maxHit: 32, acc: 70, arm: 42,
    xp: 415, aggressive: true, respawnTicks: 52, color: '#166534', accent: '#a3e635', size: 15,
    drops: {
      always: ['big_bones', 'reptile_hide'],
      common: [{ id: 'coins', qty: [105, 195], w: 3 }, { id: 'raw_lobster', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'mithril_arrows', qty: [8, 16], w: 2 }, { id: 'wyrm_hide', qty: [1, 1], w: 1 }],
      rare: [{ id: 'ranger_boots', qty: [1, 1], w: 1 }],
    },
  },
  bog_matriarch: {
    id: 'bog_matriarch', name: 'Bog Matriarch', level: 45, hp: 3290, style: 'sorcery', maxHit: 40, acc: 78, arm: 56,
    xp: 980, aggressive: true, respawnTicks: 96, isMiniBoss: true, color: '#14532d', accent: '#a3e635', size: 22,
    drops: {
      always: ['big_bones', 'wyrm_hide'],
      common: [{ id: 'coins', qty: [210, 380], w: 3 }, { id: 'swordfish', qty: [1, 2], w: 2 }, { id: 'aether_shard', qty: [5, 8], w: 2 }],
      uncommon: [{ id: 'uncut_ruby', qty: [1, 1], w: 2 }, { id: 'tome_of_sparks', qty: [1, 1], w: 1 }],
      rare: [
        { id: 'embercore_staff', qty: [1, 1], w: 2 },
        { id: 'galehunter_longbow', qty: [1, 1], w: 2 },
        { id: 'aegis_of_dawn', qty: [1, 1], w: 1 },
      ],
    },
  },
  magma_sentinel: {
    id: 'magma_sentinel', name: 'Magma Sentinel', level: 48, hp: 952, style: 'melee', maxHit: 36, acc: 76, arm: 48,
    xp: 510, aggressive: true, respawnTicks: 60, color: '#78350f', accent: '#f97316', size: 15,
    drops: {
      always: ['big_bones'],
      common: [{ id: 'coins', qty: [125, 240], w: 3 }, { id: 'mithril_ore', qty: [1, 2], w: 2 }, { id: 'lobster', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'adamant_scimitar', qty: [1, 1], w: 1 }, { id: 'uncut_ruby', qty: [1, 1], w: 2 }],
      rare: [{ id: 'obsidian_cape', qty: [1, 1], w: 1 }, { id: 'rune_scimitar', qty: [1, 1], w: 1 }],
    },
  },
  volcanic_drake: {
    id: 'volcanic_drake', name: 'Volcanic Drake', level: 52, hp: 1148, style: 'ranged', maxHit: 41, acc: 84, arm: 54,
    xp: 620, aggressive: true, respawnTicks: 64, color: '#b91c1c', accent: '#fb923c', size: 16,
    drops: {
      always: ['big_bones', 'draconic_scales'],
      common: [{ id: 'coins', qty: [155, 290], w: 3 }, { id: 'aether_shard', qty: [5, 9], w: 2 }, { id: 'swordfish', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'uncut_diamond', qty: [1, 1], w: 1 }, { id: 'fire_staff', qty: [1, 1], w: 1 }],
      rare: [{ id: 'amulet_of_fury', qty: [1, 1], w: 1 }, { id: 'obsidian_cape', qty: [1, 1], w: 1 }],
    },
  },
  ashhound_alpha: {
    id: 'ashhound_alpha', name: 'Ashhound Alpha', level: 55, hp: 4480, style: 'melee', maxHit: 48, acc: 94, arm: 66,
    xp: 1280, aggressive: true, respawnTicks: 96, isMiniBoss: true, color: '#9a3412', accent: '#fde047', size: 22,
    drops: {
      always: ['big_bones', 'draconic_scales'],
      common: [{ id: 'coins', qty: [260, 440], w: 3 }, { id: 'swordfish', qty: [2, 3], w: 2 }, { id: 'rune_bar', qty: [1, 1], w: 2 }],
      uncommon: [{ id: 'uncut_diamond', qty: [1, 1], w: 2 }, { id: 'rune_scimitar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'obsidian_cape', qty: [1, 1], w: 2 }, { id: 'amulet_of_fury', qty: [1, 1], w: 1 }],
    },
  },
  cinder_imp: {
    id: 'cinder_imp', name: 'Cinder Imp', level: 24, hp: 154, style: 'sorcery', maxHit: 16, acc: 40, arm: 18,
    xp: 65, aggressive: true, respawnTicks: 9999, color: '#ea580c', accent: '#fef08a', size: 10, isMinion: true,
    drops: { always: ['aether_shard'], common: [], uncommon: [], rare: [] },
  },
  dread_hydra: {
    id: 'dread_hydra', name: 'Dread Hydra', level: 72, hp: 1848, style: 'sorcery', maxHit: 52, acc: 105, arm: 74,
    xp: 1120, aggressive: true, respawnTicks: 72, color: '#0f766e', accent: '#5eead4', size: 18,
    drops: {
      always: ['dragon_bones', 'elder_wyrm_hide'],
      common: [{ id: 'coins', qty: [260, 480], w: 3 }, { id: 'astral_koi', qty: [1, 2], w: 2 }, { id: 'aether_shard', qty: [7, 12], w: 2 }],
      uncommon: [{ id: 'orichalcum_bar', qty: [1, 1], w: 2 }, { id: 'uncut_diamond', qty: [1, 2], w: 2 }],
      rare: [{ id: 'embercore_staff', qty: [1, 1], w: 1 }, { id: 'dragonstone_scimitar', qty: [1, 1], w: 1 }],
    },
  },
  storm_wyvern: {
    id: 'storm_wyvern', name: 'Storm Wyvern', level: 78, hp: 2128, style: 'ranged', maxHit: 56, acc: 112, arm: 80,
    xp: 1350, aggressive: true, respawnTicks: 76, color: '#1d4ed8', accent: '#bae6fd', size: 18,
    drops: {
      always: ['dragon_bones', 'draconic_scales'],
      common: [{ id: 'coins', qty: [300, 560], w: 3 }, { id: 'astral_koi', qty: [1, 2], w: 2 }, { id: 'celestial_ore', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'dragonstone_bar', qty: [1, 1], w: 2 }, { id: 'uncut_diamond', qty: [1, 2], w: 2 }],
      rare: [{ id: 'stormcaller_bow', qty: [1, 1], w: 1 }, { id: 'obsidian_cape', qty: [1, 1], w: 2 }],
    },
  },
  obsidian_titan: {
    id: 'obsidian_titan', name: 'Obsidian Titan', level: 84, hp: 2604, style: 'melee', maxHit: 60, acc: 120, arm: 88,
    xp: 1620, aggressive: true, respawnTicks: 80, color: '#292524', accent: '#fb923c', size: 19,
    drops: {
      always: ['dragon_bones', 'primordial_hide'],
      common: [{ id: 'coins', qty: [350, 640], w: 3 }, { id: 'astral_koi', qty: [1, 2], w: 2 }, { id: 'orichalcum_bar', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'dragonstone_bar', qty: [1, 1], w: 2 }, { id: 'celestial_bar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'dragonfire_bulwark', qty: [1, 1], w: 1 }, { id: 'celestial_scimitar', qty: [1, 1], w: 1 }],
    },
  },
  void_stalker: {
    id: 'void_stalker', name: 'Void Stalker', level: 82, hp: 2352, style: 'ranged', maxHit: 58, acc: 116, arm: 84,
    xp: 1480, aggressive: true, respawnTicks: 60, color: '#312e81', accent: '#e879f9', size: 16,
    drops: {
      always: ['dragon_bones', 'elder_wyrm_hide'],
      common: [{ id: 'coins', qty: [320, 580], w: 3 }, { id: 'aether_shard', qty: [8, 14], w: 3 }, { id: 'astral_koi', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'orichalcum_bar', qty: [1, 1], w: 2 }, { id: 'uncut_diamond', qty: [1, 2], w: 2 }],
      rare: [{ id: 'obsidian_cape', qty: [1, 1], w: 1 }, { id: 'dragonstone_scimitar', qty: [1, 1], w: 1 }],
    },
  },
  astral_behemoth: {
    id: 'astral_behemoth', name: 'Astral Behemoth', level: 88, hp: 2940, style: 'melee', maxHit: 64, acc: 126, arm: 92,
    xp: 1840, aggressive: true, respawnTicks: 64, color: '#1e1b4b', accent: '#38bdf8', size: 19,
    drops: {
      always: ['dragon_bones', 'primordial_hide'],
      common: [{ id: 'coins', qty: [390, 700], w: 3 }, { id: 'astral_koi', qty: [1, 2], w: 2 }, { id: 'celestial_ore', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'dragonstone_bar', qty: [1, 1], w: 2 }, { id: 'celestial_bar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'celestial_scimitar', qty: [1, 1], w: 1 }, { id: 'celestial_longbow', qty: [1, 1], w: 1 }],
    },
  },
  crimson_sovereign: {
    id: 'crimson_sovereign', name: 'Crimson Sovereign', level: 90, hp: 8960, style: 'melee', maxHit: 66, acc: 136, arm: 104,
    xp: 4200, aggressive: true, respawnTicks: 112, isBoss: true, color: '#7f1d1d', accent: '#facc15', size: 28,
    drops: {
      always: ['big_bones', 'draconic_scales', 'boss_core'],
      common: [{ id: 'coins', qty: [640, 1180], w: 3 }, { id: 'astral_koi', qty: [2, 4], w: 2 }, { id: 'rune_bar', qty: [2, 3], w: 2 }],
      uncommon: [{ id: 'uncut_diamond', qty: [2, 3], w: 2 }, { id: 'celestial_bar', qty: [1, 1], w: 1 }],
      rare: [
        { id: 'crimson_greatsword', qty: [1, 1], w: 2 },
        { id: 'venomfang_recurve', qty: [1, 1], w: 2 },
        { id: 'abyssal_flame_staff', qty: [1, 1], w: 2 },
        { id: 'abyssal_flame_tome', qty: [1, 1], w: 1 },
        { id: 'basalt_tower_shield', qty: [1, 1], w: 2 },
      ],
      pet: { id: 'mini_sovereign', rate: 30 },
    },
  },
  celestial_sentinel: {
    id: 'celestial_sentinel', name: 'Celestial Sentinel', level: 92, hp: 7560, style: 'sorcery', maxHit: 68, acc: 138, arm: 106,
    xp: 3600, aggressive: true, respawnTicks: 108, isMiniBoss: true, color: '#3b82f6', accent: '#fef08a', size: 24,
    drops: {
      always: ['dragon_bones', 'celestial_bar'],
      common: [{ id: 'coins', qty: [620, 1100], w: 3 }, { id: 'astral_koi', qty: [2, 3], w: 2 }, { id: 'aetherium_bar', qty: [1, 1], w: 1 }],
      uncommon: [{ id: 'uncut_diamond', qty: [2, 3], w: 2 }, { id: 'celestial_scimitar', qty: [1, 1], w: 1 }],
      rare: [{ id: 'starfall_scepter', qty: [1, 1], w: 2 }, { id: 'stormcaller_bow', qty: [1, 1], w: 1 }],
    },
  },
  astral_rift_guardian: {
    id: 'astral_rift_guardian', name: 'Astral Rift Guardian', level: 95, hp: 10920, style: 'sorcery', maxHit: 76, acc: 148, arm: 114,
    xp: 5600, aggressive: true, respawnTicks: 120, isBoss: true, color: '#4c1d95', accent: '#38bdf8', size: 30,
    drops: {
      always: ['dragon_bones', 'primordial_hide', 'astral_core'],
      common: [{ id: 'coins', qty: [900, 1650], w: 3 }, { id: 'astral_koi', qty: [2, 4], w: 2 }, { id: 'celestial_bar', qty: [1, 2], w: 2 }],
      uncommon: [{ id: 'aetherium_bar', qty: [1, 2], w: 2 }, { id: 'uncut_diamond', qty: [2, 4], w: 2 }],
      rare: [
        { id: 'soulreaper_scythe', qty: [1, 1], w: 2 },
        { id: 'stormcaller_bow', qty: [1, 1], w: 2 },
        { id: 'starfall_scepter', qty: [1, 1], w: 2 },
        { id: 'dragonfire_bulwark', qty: [1, 1], w: 2 },
      ],
      pet: { id: 'mini_sovereign', rate: 20 },
    },
  },
};

for (const [id, baseId, name] of [
  ['infected_cow', 'pasture_cow', 'Infected Cow'],
  ['infected_goblin', 'cave_goblin', 'Infected Goblin'],
  ['infected_crab', 'shellback_crab', 'Infected Crab'],
] as const) {
  MONSTERS_DEF[id] = {
    ...MONSTERS_DEF[baseId],
    id,
    name,
    spriteBaseId: baseId,
    aggressive: false,
    color: '#62388b',
    accent: '#c084fc',
    drops: { always: [], common: [], uncommon: [], rare: [] },
  };
}

export const COLLECTION_CATEGORIES = [
  { id: 'boss', name: 'Milestones', items: ['vanguard_sunblade', 'galehunter_longbow', 'embercore_staff', 'aegis_of_dawn', 'crimson_greatsword', 'venomfang_recurve', 'abyssal_flame_staff', 'basalt_tower_shield', 'soulreaper_scythe', 'stormcaller_bow', 'starfall_scepter', 'dragonfire_bulwark', 'godslayer_claymore', 'infinity_voidbow', 'eternal_cosmos_staff', 'crown_of_eternal', 'regalia_of_eternal', 'pet:mini_sovereign'] },
  { id: 'ruins', name: 'Sunken Ruins', items: ['ring_of_wealth', 'ranger_boots', 'tome_of_sparks', 'granite_shield', 'rune_scimitar', 'vanguard_sunblade', 'aegis_of_dawn'] },
  { id: 'marsh', name: 'Mire Marsh', items: ['reptile_hide', 'wyrm_hide', 'earth_staff', 'ranger_boots', 'embercore_staff', 'galehunter_longbow'] },
  { id: 'crypt', name: 'Crypt & Rift', items: ['draconic_scales', 'boss_core', 'astral_core', 'obsidian_cape', 'amulet_of_fury', 'abyssal_flame_tome', 'astral_staff'] },
  { id: 'pets', name: 'Skilling & Pets', items: ['pet:scarlet_swift', 'pet:bog_salamander', 'pet:ruin_stalker', 'pet:basalt_hound', 'pet:crystal_drake', 'pet:ancient_treant', 'pet:astral_wyrm', 'pet:mini_sovereign'] },
];

export const RACES_DEF: Record<RaceId, RaceDef> = {
  human: {
    id: 'human',
    name: 'Human',
    title: 'Versatile Wayfarer',
    lore: 'Adaptable citizens of Haven Capital, quick to master both martial craft and trade.',
    bonusSummary: '+8% All XP · +4 Accuracy',
    defaultSkin: '#f4c7a1',
    defaultEar: 'human',
    defaultNose: 'straight',
    defaultLipStyle: 'natural',
    defaultLipColor: '#c97b74',
    defaultEyeColor: '#3b82f6',
    xpMult: 1.08,
    meleeMult: 1.0,
    rangedMult: 1.0,
    sorceryMult: 1.0,
    maxHpMult: 1.0,
    armorBonus: 0,
    accBonus: 4,
    critBonus: 0,
    lifestealPct: 0,
    dropLuckBonus: 0,
    gatherSpeedBonus: 0,
    smithMineBonus: 0,
    runRegenBonus: 0,
  },
  elf: {
    id: 'elf',
    name: 'Sylvan Elf',
    title: 'Starlight Marksman',
    lore: 'Graceful woodland kin with keen sight, pointed ears, and tireless stride.',
    bonusSummary: '+10% Ranged Dmg · +7% Crit · Faster Gathering & Run',
    defaultSkin: '#fde2c8',
    defaultEar: 'elf',
    defaultNose: 'upturned',
    defaultLipStyle: 'full',
    defaultLipColor: '#d97a88',
    defaultEyeColor: '#10b981',
    xpMult: 1.0,
    meleeMult: 1.0,
    rangedMult: 1.1,
    sorceryMult: 1.03,
    maxHpMult: 0.96,
    armorBonus: 0,
    accBonus: 5,
    critBonus: 0.07,
    lifestealPct: 0,
    dropLuckBonus: 0.02,
    gatherSpeedBonus: 1,
    smithMineBonus: 0,
    runRegenBonus: 0.25,
  },
  orc: {
    id: 'orc',
    name: 'Ironclad Orc',
    title: 'Frontier Warborn',
    lore: 'Fierce tusked warriors famed for crushing blows and towering vitality.',
    bonusSummary: '+12% Melee Dmg · +15% Max HP · +5 Armor',
    defaultSkin: '#6c9a5f',
    defaultEar: 'orc',
    defaultNose: 'broad',
    defaultLipStyle: 'smirk',
    defaultLipColor: '#56754b',
    defaultEyeColor: '#f59e0b',
    xpMult: 1.0,
    meleeMult: 1.12,
    rangedMult: 0.98,
    sorceryMult: 0.96,
    maxHpMult: 1.15,
    armorBonus: 5,
    accBonus: 0,
    critBonus: 0.03,
    lifestealPct: 0,
    dropLuckBonus: 0,
    gatherSpeedBonus: 0,
    smithMineBonus: 0.05,
    runRegenBonus: 0,
  },
  vampire: {
    id: 'vampire',
    name: 'Nocturne Vampire',
    title: 'Crimson Aristocrat',
    lore: 'Immortal night-born nobility who drain enemy lifeforce with every strike.',
    bonusSummary: '10% Combat Lifesteal · +9% Sorcery Dmg · +4% Crit',
    defaultSkin: '#e7e5f2',
    defaultEar: 'vampire',
    defaultNose: 'aquiline',
    defaultLipStyle: 'fanged',
    defaultLipColor: '#9f1239',
    defaultEyeColor: '#dc2626',
    xpMult: 1.0,
    meleeMult: 1.03,
    rangedMult: 1.0,
    sorceryMult: 1.09,
    maxHpMult: 0.98,
    armorBonus: 0,
    accBonus: 3,
    critBonus: 0.04,
    lifestealPct: 0.1,
    dropLuckBonus: 0.03,
    gatherSpeedBonus: 0,
    smithMineBonus: 0,
    runRegenBonus: 0.15,
  },
  dwarf: {
    id: 'dwarf',
    name: 'Stoneborn Dwarf',
    title: 'Deepforge Artisan',
    lore: 'Unbreakable bastion crafters whose armor and hammer-work rival ancient relics.',
    bonusSummary: '+14 Armor · +10% Max HP · +15% Mining & Smithing Bonus',
    defaultSkin: '#d9a473',
    defaultEar: 'human',
    defaultNose: 'broad',
    defaultLipStyle: 'natural',
    defaultLipColor: '#b5725e',
    defaultEyeColor: '#d97706',
    xpMult: 1.0,
    meleeMult: 1.05,
    rangedMult: 1.0,
    sorceryMult: 1.0,
    maxHpMult: 1.1,
    armorBonus: 14,
    accBonus: 2,
    critBonus: 0,
    lifestealPct: 0,
    dropLuckBonus: 0.04,
    gatherSpeedBonus: 0,
    smithMineBonus: 0.15,
    runRegenBonus: 0,
  },
  dragonkin: {
    id: 'dragonkin',
    name: 'Drakari Dragonkin',
    title: 'Horned Scalebound',
    lore: 'Proud horned descendants of elder wyrms bearing draconic irises and innate fortune.',
    bonusSummary: '+7% All Combat Dmg · +8 Armor · +10% Rare Drop Luck',
    defaultSkin: '#c86058',
    defaultEar: 'vampire',
    defaultNose: 'aquiline',
    defaultLipStyle: 'smirk',
    defaultLipColor: '#7f1d1d',
    defaultEyeColor: '#facc15',
    xpMult: 1.02,
    meleeMult: 1.07,
    rangedMult: 1.07,
    sorceryMult: 1.07,
    maxHpMult: 1.06,
    armorBonus: 8,
    accBonus: 2,
    critBonus: 0.03,
    lifestealPct: 0,
    dropLuckBonus: 0.1,
    gatherSpeedBonus: 0,
    smithMineBonus: 0.05,
    runRegenBonus: 0,
  },
};

export const APPEARANCE_PALETTES = {
  bodyTypes: [
    { id: 'female' as const, name: 'Female' },
    { id: 'male' as const, name: 'Male' },
  ],
  races: Object.values(RACES_DEF),
  skins: [
    { name: 'Porcelain', hex: '#fde2c8' },
    { name: 'Warm Ivory', hex: '#f4c7a1' },
    { name: 'Golden Olive', hex: '#d9a473' },
    { name: 'Rich Tan', hex: '#b67d52' },
    { name: 'Umber', hex: '#855336' },
    { name: 'Deep Ebony', hex: '#523222' },
    { name: 'Vampire Pale', hex: '#e7e5f2' },
    { name: 'Sylvan Pale', hex: '#e2ece9' },
    { name: 'Frost Elf', hex: '#9dc4e8' },
    { name: 'Moonlit Blue', hex: '#7e99d6' },
    { name: 'Orcish Moss', hex: '#6c9a5f' },
    { name: 'Iron Orc', hex: '#4f774a' },
    { name: 'Crimson Drakari', hex: '#c86058' },
    { name: 'Obsidian Kin', hex: '#5c4b6e' },
  ],
  earStyles: [
    { id: 'human' as const, name: 'Normal' },
    { id: 'elf' as const, name: 'Elf' },
    { id: 'high_elf' as const, name: 'High Elf' },
    { id: 'vampire' as const, name: 'Vampire' },
    { id: 'orc' as const, name: 'Orcish' },
    { id: 'fae' as const, name: 'Fae' },
  ],
  faceShapes: [
    { id: 'classic' as const, name: 'Classic' },
    { id: 'round' as const, name: 'Round' },
    { id: 'heart' as const, name: 'Heart' },
    { id: 'square' as const, name: 'Square' },
  ],
  noseStyles: [
    { id: 'straight' as const, name: 'Straight' },
    { id: 'button' as const, name: 'Button' },
    { id: 'upturned' as const, name: 'Upturned' },
    { id: 'aquiline' as const, name: 'Aquiline' },
    { id: 'broad' as const, name: 'Broad' },
  ],
  lipStyles: [
    { id: 'natural' as const, name: 'Natural' },
    { id: 'full' as const, name: 'Full' },
    { id: 'thin' as const, name: 'Thin' },
    { id: 'smirk' as const, name: 'Smirk' },
    { id: 'fanged' as const, name: 'Fanged' },
  ],
  lipColors: [
    { name: 'Natural Rose', hex: '#c97b74' },
    { name: 'Soft Coral', hex: '#e0867e' },
    { name: 'Petal Pink', hex: '#e288a4' },
    { name: 'Berry Wine', hex: '#a63458' },
    { name: 'Crimson', hex: '#9f1239' },
    { name: 'Deep Plum', hex: '#581c52' },
    { name: 'Warm Clay', hex: '#a86552' },
    { name: 'Nocturne Black', hex: '#272038' },
    { name: 'Moss Tone', hex: '#56754b' },
  ],
  eyeColors: [
    { name: 'Sapphire', hex: '#3b82f6' },
    { name: 'Emerald', hex: '#10b981' },
    { name: 'Amber Gold', hex: '#f59e0b' },
    { name: 'Crimson', hex: '#dc2626' },
    { name: 'Amethyst', hex: '#9333ea' },
    { name: 'Ice Cyan', hex: '#38bdf8' },
    { name: 'Hazel Brown', hex: '#854d0e' },
    { name: 'Silver Moon', hex: '#cbd5e1' },
  ],
  hairStyles: [
    { id: 'short', name: 'Short Crop' },
    { id: 'wavy', name: 'Wavy Locks' },
    { id: 'long', name: 'Long Flowing' },
    { id: 'spiky', name: 'Spiky' },
    { id: 'ponytail', name: 'Ponytail' },
    { id: 'braids', name: 'Braids' },
    { id: 'hooded', name: 'Hooded' },
    { id: 'bald', name: 'Bald' },
  ],
  hairColors: ['#130d1d', '#5c3a21', '#a16207', '#eab308', '#b91c1c', '#e2e8f0', '#3b82f6', '#a855f7', '#16a34a', '#ec4899'],
  facialHairs: [
    { id: 'none', name: 'None' },
    { id: 'handlebar', name: 'Handlebar' },
    { id: 'pencil', name: 'Pencil' },
    { id: 'fullbeard', name: 'Full Beard' },
    { id: 'goatee', name: 'Goatee' },
    { id: 'muttonchops', name: 'Muttonchops' },
  ],
  outfitStyles: [
    { id: 'adventurer' as const, name: 'Adventurer' },
    { id: 'noble' as const, name: 'Noble Tunic' },
    { id: 'ranger' as const, name: 'Ranger Coat' },
    { id: 'mystic' as const, name: 'Arcane Vestment' },
    { id: 'corsair' as const, name: 'Corsair' },
    { id: 'moonlit' as const, name: 'Moonlit' },
  ],
  outfits: ['#2563eb', '#b91c1c', '#15803d', '#7e22ce', '#b45309', '#334155', '#be185d', '#0f766e', '#e2e8f0'],
};

export const FANTASY_FIRST_NAMES = ['Alden', 'Kaelen', 'Lyra', 'Veyra', 'Bram', 'Elara', 'Rowan', 'Seraphina', 'Thorne', 'Caspian', 'Freya', 'Garrick', 'Isolde', 'Draven', 'Mira', 'Orin'];
export const FANTASY_SURNAMES = ['Stormborn', 'Swiftbow', 'Ashrune', 'Ironwall', 'Sunweaver', 'Oakenshield', 'Dawnblade', 'Frostveil', 'Emberheart', 'Starfall', 'Meadowbrook', 'Riftwalker'];

export const WAYPOINTS_DEF = [
  { id: 'haven', name: 'Haven Capital (Start)', x: TOWN_CENTERS.haven.x, y: TOWN_CENTERS.haven.y - 3, color: '#4ade80' },
  { id: 'westwood', name: 'Westwood Hamlet (Lv.12)', ...TOWN_CENTERS.westwood, color: '#84cc16' },
  { id: 'eastbridge', name: 'Eastbridge Market (Bottom Road Lv.25)', ...TOWN_CENTERS.eastbridge, color: '#facc15' },
  { id: 'northwatch', name: 'Northwatch Crossing (Left Road Lv.22)', ...TOWN_CENTERS.northwatch, color: '#93c5fd' },
  { id: 'southwatch', name: 'Southwatch Causeway (Lv.28)', ...TOWN_CENTERS.southwatch, color: '#a3e635' },
  { id: 'duskwatch', name: 'Duskwatch Outpost (Left Road Lv.34)', ...TOWN_CENTERS.duskwatch, color: '#94a3b8' },
  { id: 'frostveil', name: 'Frostveil Hold (Midlands Lv.40)', ...TOWN_CENTERS.frostveil, color: '#38bdf8' },
  { id: 'reedhaven', name: 'Reedhaven Camp (Left Road Lv.60)', ...TOWN_CENTERS.reedhaven, color: '#22c55e' },
  { id: 'emberforge', name: 'Emberforge Bastion (Bottom Road Lv.48)', ...TOWN_CENTERS.emberforge, color: '#f97316' },
  { id: 'abyssal_fen', name: 'Abyssal Fen (East Edge Lv.80+)', ...FRONTIER_CENTERS.abyssal_fen, color: '#14b8a6' },
  { id: 'celestial_peaks', name: 'Celestial Peaks (Endgame Lv.90+)', ...FRONTIER_CENTERS.celestial_peaks, color: '#60a5fa' },
  { id: 'obsidian_caldera', name: 'Obsidian Caldera (SE Corner Lv.80+)', ...FRONTIER_CENTERS.obsidian_caldera, color: '#ef4444' },
  { id: 'astral_rift', name: 'Astral Rift (NW Corner Lv.80+)', ...FRONTIER_CENTERS.astral_rift, color: '#c084fc' },
];

export const BOUNTIES_DEF: BountyDef[] = [
  { id: 'b_cows', name: 'Capital Pasture Cull', target: 'pasture_cow', targetName: 'Pasture Cow', count: 5, gold: 140, shards: 3, xpSkill: 'melee', xp: 180, regionId: 'haven', reqLvl: 1, desc: 'Clear overgrazed pasture cattle outside Haven Capital.' },
  { id: 'b_goblins', name: 'Meadow Goblin Raid', target: 'cave_goblin', targetName: 'Cave Goblin', count: 6, gold: 280, shards: 5, xpSkill: 'melee', xp: 340, regionId: 'haven', reqLvl: 4, desc: 'Drive goblin scouts back from the outer meadow walls.' },
  { id: 'b_dusk_cult', name: 'Duskwatch: Cult Purge', target: 'shadow_cultist', targetName: 'Shadow Cultist', count: 5, gold: 520, shards: 8, xpSkill: 'sorcery', xp: 620, regionId: 'duskwatch', reqLvl: 18, desc: 'Duskwatch Outpost Quest: disrupt shadow cultists in the NW ruins.' },
  { id: 'b_warlord', name: 'Duskwatch: Warlord Fall', target: 'ruin_warlord', targetName: 'Ruin Warlord', count: 2, gold: 980, shards: 14, xpSkill: 'devotion', xp: 1050, regionId: 'duskwatch', reqLvl: 22, desc: 'Slay the Ruin Warlord commanding the NW broken keep.' },
  { id: 'b_frost_golem', name: 'Frostveil: Ice Breakers', target: 'glacier_golem', targetName: 'Glacier Golem', count: 5, gold: 1350, shards: 16, xpSkill: 'melee', xp: 1450, regionId: 'frostveil', reqLvl: 30, desc: 'Frostveil Hold Quest: shatter encroaching Glacier Golems in the NE.' },
  { id: 'b_yeti', name: 'Frostveil: Yeti Menace', target: 'frostfang_yeti', targetName: 'Frostfang Yeti', count: 2, gold: 1750, shards: 22, xpSkill: 'defence', xp: 1950, regionId: 'frostveil', reqLvl: 35, desc: 'Hunt the Frostfang Yeti prowling the northern snow pass.' },
  { id: 'b_crocs', name: 'Reedhaven: Swamp Patrol', target: 'mire_croc', targetName: 'Mire Croc', count: 6, gold: 1950, shards: 24, xpSkill: 'defence', xp: 2200, regionId: 'reedhaven', reqLvl: 40, desc: 'Reedhaven Camp Quest: clear armored Mire Crocs near SW docks.' },
  { id: 'b_matriarch', name: 'Reedhaven: Bog Matriarch', target: 'bog_matriarch', targetName: 'Bog Matriarch', count: 2, gold: 2450, shards: 28, xpSkill: 'sorcery', xp: 2700, regionId: 'reedhaven', reqLvl: 44, desc: 'End the Bog Matriarch poisoning the Reedhaven waters.' },
  { id: 'b_drakes', name: 'Emberforge: Drake Skies', target: 'volcanic_drake', targetName: 'Volcanic Drake', count: 5, gold: 2900, shards: 32, xpSkill: 'ranged', xp: 3200, regionId: 'emberforge', reqLvl: 50, desc: 'Emberforge Bastion Quest: shoot down Volcanic Drakes over SE ridges.' },
  { id: 'b_ashhound', name: 'Emberforge: Alpha Hunt', target: 'ashhound_alpha', targetName: 'Ashhound Alpha', count: 2, gold: 3400, shards: 38, xpSkill: 'melee', xp: 3900, regionId: 'emberforge', reqLvl: 54, desc: 'Defeat the Ashhound Alpha prowling outside Emberforge walls.' },
  { id: 'b_hydra', name: 'Frontier: Hydra Bane', target: 'dread_hydra', targetName: 'Dread Hydra', count: 4, gold: 5200, shards: 48, xpSkill: 'sorcery', xp: 5600, regionId: 'abyssal_fen', reqLvl: 70, desc: 'Outer SW Frontier Quest: slay Dread Hydras in the Abyssal Fen.' },
  { id: 'b_wyvern', name: 'Frontier: Storm Talons', target: 'storm_wyvern', targetName: 'Storm Wyvern', count: 4, gold: 6200, shards: 54, xpSkill: 'ranged', xp: 6600, regionId: 'celestial_peaks', reqLvl: 76, desc: 'Outer NE Frontier Quest: hunt Storm Wyverns atop Celestial Peaks.' },
  { id: 'b_sovereign', name: 'Caldera: Sovereign Vanquisher', target: 'crimson_sovereign', targetName: 'Crimson Sovereign', count: 1, gold: 8800, shards: 75, xpSkill: 'devotion', xp: 9400, regionId: 'obsidian_caldera', reqLvl: 85, desc: 'Conquer the Crimson Sovereign deep inside the SE Obsidian Caldera.' },
  { id: 'b_rift', name: 'Rift: Seal the Cosmos', target: 'astral_rift_guardian', targetName: 'Astral Rift Guardian', count: 1, gold: 12000, shards: 110, xpSkill: 'sorcery', xp: 14000, regionId: 'astral_rift', reqLvl: 92, desc: 'Defeat the Lv.95 Astral Rift Guardian at the farthest NW tear.' },
];

export const SQUAD_CLASSES: Record<
  string,
  {
    label: string;
    style: 'melee' | 'ranged' | 'sorcery';
    lockedSkill: 'melee' | 'ranged' | 'sorcery' | 'defence' | 'devotion';
    color: string;
    role: string;
  }
> = {
  vanguard: { label: 'Vanguard', style: 'melee', lockedSkill: 'melee', color: '#dc2626', role: 'Melee Striker' },
  marksman: { label: 'Marksman', style: 'ranged', lockedSkill: 'ranged', color: '#22c55e', role: 'Ranged DPS' },
  arcanist: { label: 'Arcanist', style: 'sorcery', lockedSkill: 'sorcery', color: '#3b82f6', role: 'Sorcery Caster' },
  bulwark: { label: 'Bulwark', style: 'melee', lockedSkill: 'defence', color: '#94a3b8', role: 'Frontline Tank' },
  cleric: { label: 'Cleric', style: 'sorcery', lockedSkill: 'devotion', color: '#eab308', role: 'Squad Healer' },
};
