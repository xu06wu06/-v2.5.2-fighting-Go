
export interface DiceRoll {
  sides: number;
  count: number;
  rolls: number[];
  total: number;
}

export interface CheckResult {
  statName: string;
  baseStat: number;
  roll: number;
  modifier: number; // e.g. from equipment or buffs
  total: number;
  dc: number;
  isSuccess: boolean;
  isCritical: boolean;
  isFumble: boolean;
}

export const rollDice = (sides: number, count: number = 1): DiceRoll => {
  const rolls = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const roll = Math.floor(Math.random() * sides) + 1;
    rolls.push(roll);
    total += roll;
  }
  return { sides, count, rolls, total };
};

export const rollD20 = (): number => {
  return Math.floor(Math.random() * 20) + 1;
};

export const calculateModifier = (statValue: number): number => {
  // Standard D&D modifier: (Stat - 10) / 2
  return Math.floor((statValue - 10) / 2);
};
