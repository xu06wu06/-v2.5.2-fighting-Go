
import { NPC, Item, Player, FactionReputation } from '../types';

export interface PriceCalculation {
  buyPrice: number;
  sellPrice: number;
  modifiers: {
    label: string;
    value: number; // percentage change, e.g., -0.1 for 10% discount
  }[];
}

export const calculateTradePrices = (
  npc: NPC,
  player: Player,
  item: Item
): PriceCalculation => {
  const basePrice = item.price || getBasePriceByRarity(item.rarity || 'common');
  const modifiers: { label: string; value: number }[] = [];

  // 1. Affection Modifier
  // Affection ranges from -100 to 100.
  // At 100 affection: 30% discount on buy, 30% bonus on sell.
  // At -100 affection: 100% markup on buy, 50% penalty on sell.
  const affection = npc.affection || 0;
  let affectionMod = 0;
  if (affection > 0) {
    affectionMod = -(affection / 100) * 0.3;
    modifiers.push({ label: `好感共鳴 (${affection}%)`, value: affectionMod });
  } else if (affection < 0) {
    affectionMod = (Math.abs(affection) / 100) * 1.0;
    modifiers.push({ label: `敵對情緒 (${affection}%)`, value: affectionMod });
  }

  // 2. Faction Modifier
  // Check if player has reputation with NPC's faction
  if (npc.faction) {
    const playerRep = player.factions?.find(f => f.factionName === npc.faction);
    if (playerRep) {
      // Score ranges from -100 to 100 (or more depending on game logic)
      // Let's assume -100 to 100 for now.
      const factionMod = -(playerRep.score / 100) * 0.2;
      if (factionMod !== 0) {
        modifiers.push({ label: `勢力聲望 (${npc.faction})`, value: factionMod });
      }
    }
  }

  // 3. Personality Traits Modifier
  const traits = npc.archive?.personalityTraits || [];
  traits.forEach(trait => {
    const t = trait.toLowerCase();
    if (t.includes('貪婪') || t.includes('greedy')) {
      modifiers.push({ label: '性格：貪婪', value: 0.25 });
    }
    if (t.includes('慷慨') || t.includes('generous')) {
      modifiers.push({ label: '性格：慷慨', value: -0.15 });
    }
    if (t.includes('精明') || t.includes('shrewd')) {
      modifiers.push({ label: '性格：精明', value: 0.1 });
    }
    if (t.includes('誠實') || t.includes('honest')) {
      modifiers.push({ label: '性格：誠實', value: -0.05 });
    }
  });

  // Calculate final multipliers
  // Buy multiplier starts at 1.0
  // Sell multiplier starts at 0.5 (base sell value is 50% of buy value)
  let buyMultiplier = 1.0;
  let sellMultiplier = 0.5;

  modifiers.forEach(mod => {
    buyMultiplier += mod.value;
    // For selling, a "discount" (negative value) usually means a better price for the player
    // So we subtract the modifier from the sell multiplier (if mod is negative, it adds to sell price)
    sellMultiplier -= mod.value * 0.5; 
  });

  // Clamp multipliers to sane values
  buyMultiplier = Math.max(0.5, buyMultiplier);
  sellMultiplier = Math.max(0.1, Math.min(0.9, sellMultiplier));

  return {
    buyPrice: Math.ceil(basePrice * buyMultiplier),
    sellPrice: Math.floor(basePrice * sellMultiplier),
    modifiers
  };
};

const getBasePriceByRarity = (rarity: string): number => {
  const rarityPrices: Record<string, number> = {
    legendary: 2000,
    epic: 500,
    rare: 150,
    common: 50
  };
  return rarityPrices[rarity] || 100;
};
