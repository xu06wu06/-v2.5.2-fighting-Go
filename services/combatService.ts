import { Player, NPC, Stats, Item, SkillNode, EnemyCombatAction, StructuredSkill, DamageType, ElementType, SkillCombo, StatusEffect, StatusEffectType } from '../types';

export interface CombatResult {
    log: string;
    playerDamageTaken: number;
    enemyDamageTaken: number;
    enemyHealed: number;
    playerHealed: number;
    isHit: boolean;
    isCrit: boolean;
    playerDodge: boolean;
    staminaCost: number;
    manaCost: number;
    comboTriggered?: string;
    comboBonusDamage?: number;
    playerStatusEffects: StatusEffect[];
    enemyStatusEffects: StatusEffect[];
    playerStatusDamage: number;
    enemyStatusDamage: number;
}

const rollDice = (sides: number) => Math.floor(Math.random() * sides) + 1;

const getStatModifier = (stat: number) => Math.floor((stat - 10) / 2);

// 屬性相剋表 (Attacker -> Defender: Multiplier)
const ELEMENTAL_CHART: Record<ElementType, Partial<Record<ElementType, number>>> = {
    'Fire': { 'Water': 0.5, 'Wind': 1.5, 'Ice': 2.0, 'Earth': 0.8 },
    'Water': { 'Fire': 2.0, 'Lightning': 0.5, 'Earth': 1.5 },
    'Wind': { 'Earth': 0.5, 'Fire': 0.8, 'Lightning': 1.2 },
    'Earth': { 'Wind': 2.0, 'Water': 0.8, 'Lightning': 1.5 },
    'Lightning': { 'Water': 2.0, 'Earth': 0.5, 'Wind': 0.8 },
    'Ice': { 'Fire': 0.5, 'Water': 0.8, 'Wind': 1.2 },
    'Holy': { 'Dark': 2.0, 'Holy': 0.5 },
    'Dark': { 'Holy': 2.0, 'Dark': 0.5 },
    'Neutral': {}
};

const getElementalMultiplier = (attackElement: ElementType, defendElement: ElementType): number => {
    if (attackElement === 'Neutral' || defendElement === 'Neutral') return 1.0;
    return ELEMENTAL_CHART[attackElement]?.[defendElement] || 1.0;
};

// 處理狀態效果 (DoT & Duration)
const processStatusEffects = (entity: Player | NPC): { damage: number, effects: StatusEffect[], logs: string[] } => {
    let damage = 0;
    const logs: string[] = [];
    const currentEffects = entity.statusEffects || [];
    const nextEffects: StatusEffect[] = [];

    for (const effect of currentEffects) {
        let effectDamage = 0;
        const maxHp = entity.maxHp || 100;

        switch (effect.type) {
            case 'poison':
                effectDamage = Math.floor(maxHp * 0.05);
                logs.push(`[中毒] ${entity.name} 受到 ${effectDamage} 點毒素傷害。`);
                break;
            case 'burn':
                effectDamage = Math.floor(maxHp * 0.03);
                logs.push(`[燃燒] ${entity.name} 受到 ${effectDamage} 點火焰傷害。`);
                break;
            case 'bleed':
                effectDamage = Math.floor(maxHp * 0.04);
                logs.push(`[流血] ${entity.name} 受到 ${effectDamage} 點流血傷害。`);
                break;
            case 'freeze':
                logs.push(`[凍結] ${entity.name} 的行動受阻。`);
                break;
            case 'stun':
                logs.push(`[暈眩] ${entity.name} 無法行動。`);
                break;
        }

        damage += effectDamage;

        // 減少持續時間
        if (effect.duration > 1) {
            nextEffects.push({ ...effect, duration: effect.duration - 1 });
        } else {
            logs.push(`[狀態解除] ${entity.name} 的 ${effect.name} 效果消失了。`);
        }
    }

    return { damage, effects: nextEffects, logs };
};

const calculateDamage = (
    attackerStats: Stats, 
    defenderStats: Stats,
    damageType: DamageType = 'blunt', 
    elementType: ElementType = 'Neutral',
    defenderElement: ElementType = 'Neutral',
    weapon?: Item, 
    isCrit: boolean = false, 
    skillMultiplier: number = 1.0,
    level: number = 1
) => {
    let logDetail = "";

    // 1. 基礎傷害 (Base Damage)
    let baseDamage = 0;
    let statBonus = 0;
    
    const isMagical = ['fire', 'ice', 'lightning', 'holy', 'dark'].includes(damageType) || elementType !== 'Neutral';

    if (isMagical) {
        // 魔法傷害公式: (Level * 2) + (INT * 2) + Random(1-6)
        baseDamage = (level * 2) + rollDice(6);
        statBonus = attackerStats.intelligence * 2;
        logDetail += `[魔法基傷 ${baseDamage}] [智力加成 ${statBonus}] `;
    } else {
        // 物理傷害公式: (Level * 1.5) + (STR * 1.5) + Weapon + Random(1-4)
        const weaponDamage = weapon?.stats?.strength ? weapon.stats.strength * 2 : (weapon ? 5 : 2); // 簡單估算武器傷害
        baseDamage = Math.floor(level * 1.5) + weaponDamage + rollDice(4);
        statBonus = Math.floor(attackerStats.strength * 1.5);
        logDetail += `[物理基傷 ${baseDamage}] [力量加成 ${statBonus}] `;
    }

    // 2. 防禦減免 (Mitigation)
    // 減傷公式: Damage * (100 / (100 + Defense))
    const defenseStat = isMagical ? defenderStats.intelligence : defenderStats.endurance;
    const defense = defenseStat * 2 + (defenderStats.evasionRate || 0); // 簡單防禦值
    const mitigationMultiplier = 100 / (100 + defense);
    
    let rawDamage = (baseDamage + statBonus) * skillMultiplier;
    
    // 3. 屬性修正 (Elemental)
    const elementMult = getElementalMultiplier(elementType, defenderElement);
    if (elementMult !== 1.0) {
        rawDamage *= elementMult;
        logDetail += `[屬性${elementMult > 1 ? '剋制' : '抵抗'} x${elementMult}] `;
    }

    // 4. 暴擊修正 (Critical)
    if (isCrit) {
        rawDamage *= 1.5; // 暴擊 1.5 倍
        logDetail += `[暴擊 x1.5] `;
    }

    // 5. 最終計算
    const finalDamage = Math.max(1, Math.floor(rawDamage * mitigationMultiplier));
    logDetail += `[防禦減免 ${((1 - mitigationMultiplier) * 100).toFixed(2)}%]`;

    return { damage: finalDamage, multiplier: elementMult, logDetail };
};

export const resolveCombatRound = (
    player: Player, 
    enemy: NPC, 
    playerAction: string, 
    usedSkill?: SkillNode, 
    enemyAction?: EnemyCombatAction,
    playerWeapon?: Item,
    combo?: SkillCombo,
    comboMultiplier: number = 1.0
): CombatResult => {
    let log = "";
    let playerDamageTaken = 0;
    let enemyDamageTaken = 0;
    let enemyHealed = 0;
    let playerHealed = 0;
    let isHit = false;
    let isCrit = false;
    let playerDodge = false;
    let staminaCost = 0;
    let manaCost = 0;
    let comboTriggered = combo?.name;
    let comboBonusDamage = 0;

    // --- 0. 狀態效果處理 (Start of Turn) ---
    const playerStatus = processStatusEffects(player);
    const enemyStatus = processStatusEffects(enemy);

    let playerCurrentStatusEffects = playerStatus.effects;
    let enemyCurrentStatusEffects = enemyStatus.effects;

    if (playerStatus.damage > 0) {
        log += `> ${playerStatus.logs.join('\n> ')}\n`;
    }
    if (enemyStatus.damage > 0) {
        log += `> ${enemyStatus.logs.join('\n> ')}\n`;
    }

    // 檢查暈眩/凍結
    const playerStunned = playerCurrentStatusEffects.some(e => e.type === 'stun' || e.type === 'freeze');
    const enemyStunned = enemyCurrentStatusEffects.some(e => e.type === 'stun' || e.type === 'freeze');

    // --- 1. 玩家行動 (Player Turn) ---
    if (!playerStunned) {
        let playerDamageType: DamageType = 'blunt';
        let playerElementType: ElementType = 'Neutral';
        let playerSkillMultiplier = 1.0;

        if (usedSkill) {
            staminaCost = usedSkill.staminaCost || 5; 
            manaCost = usedSkill.manaCost || 0;
            playerDamageType = usedSkill.damageType || 'blunt';
            playerElementType = usedSkill.elementType || 'Neutral';
            playerSkillMultiplier = (usedSkill.damageMultiplier || 1.5);
            
            log += `\n[玩家行動] 使用技能: ${usedSkill.name} (消耗 ${staminaCost} 體力, ${manaCost} 魔力)\n`;
            log += `> 屬性: ${playerElementType} | 類型: ${playerDamageType}\n`;
        } else {
            staminaCost = 2;
            if (playerWeapon) {
                playerDamageType = playerWeapon.damageType || 'slash';
                playerElementType = playerWeapon.elementType || 'Neutral';
                log += `\n[玩家行動] 使用武器攻擊: ${playerWeapon.name} (消耗 ${staminaCost} 體力)\n`;
            } else {
                playerDamageType = 'blunt';
                log += `\n[玩家行動] 徒手攻擊 (消耗 ${staminaCost} 體力)\n`;
            }
        }

        // 命中判定
        const playerRoll = rollDice(20);
        const playerHitMod = getStatModifier(player.stats.agility) + getStatModifier(player.stats.luck) + (player.stats.hitRate || 0);
        const playerTotalHit = playerRoll + playerHitMod;

        // 敵方 AC
        const enemyStats = enemy.stats || { strength: 10, intelligence: 10, agility: 10, charisma: 10, luck: 10, endurance: 10, perception: 10 };
        let enemyAC = 10 + getStatModifier(enemyStats.agility);
        if (enemyAction?.type === 'Defend') {
            enemyAC += 5;
            log += `> [敵方防禦] ${enemy.name} 採取了防禦姿態 (AC +5)。\n`;
        }

        log += `> [命中判定] 1d20(${playerRoll}) + ${playerHitMod} = ${playerTotalHit} (vs AC ${enemyAC}) `;

        if (playerRoll === 20) {
            isHit = true;
            isCrit = true;
            log += "-> **暴擊!**\n";
        } else if (playerRoll === 1) {
            isHit = false;
            log += "-> **大失敗!**\n";
        } else {
            isHit = playerTotalHit >= enemyAC;
            log += isHit ? "-> 命中\n" : "-> 未命中\n";
        }

        if (isHit) {
            const { damage, multiplier, logDetail } = calculateDamage(
                player.stats, 
                enemyStats,
                playerDamageType, 
                playerElementType,
                enemy.elementalAffinity || 'Neutral',
                playerWeapon, 
                isCrit, 
                playerSkillMultiplier * comboMultiplier,
                player.level
            ); 
            
            enemyDamageTaken = damage;
            log += `> [傷害計算] ${logDetail}\n`;
            if (comboMultiplier > 1) log += `> [Combo 加成] x${comboMultiplier.toFixed(2)}\n`;
            log += `> **造成 ${damage} 點${playerDamageType}傷害**`;
            if (multiplier > 1) log += " (效果拔群!)";
            if (multiplier < 1) log += " (效果不佳...)";
            log += "\n";

            // Combo Bonus Logic
            if (combo) {
                comboBonusDamage = Math.floor(damage * ((combo.damageMultiplier || 1.5) - 1));
                enemyDamageTaken += comboBonusDamage;
                log += `\n*** 觸發連擊：${combo.name}! ***\n`;
                log += `> 效果: ${combo.bonusEffect}\n`;
                log += `> 連擊加成傷害: +${comboBonusDamage}\n`;
            }

            // 技能附加狀態 (機率)
            if (usedSkill?.statusEffect && Math.random() < 0.3) {
                const effectType = usedSkill.statusEffect;
                const effectName = effectType === 'burn' ? '燃燒' : effectType === 'poison' ? '中毒' : effectType === 'stun' ? '暈眩' : effectType;
                enemyCurrentStatusEffects.push({
                    type: effectType,
                    name: effectName,
                    duration: 3,
                    description: `來自 ${usedSkill.name} 的效果`
                });
                log += `> [狀態附加] ${enemy.name} 陷入了 ${effectName} 狀態！\n`;
            }
        } else {
            log += `> 未命中 (被閃避)。\n`;
        }
    } else {
        log += `\n[玩家行動] 因狀態異常無法行動！\n`;
    }

    // --- 2. 敵方行動 (Enemy Turn) ---
    if (!enemyStunned && enemy.hp && enemy.hp > enemyDamageTaken) { // 確保敵人還活著
        if (enemyAction) {
            log += `\n[敵方行動] ${enemyAction.description || enemyAction.type} `;
            
            switch (enemyAction.type) {
                case 'Attack':
                case 'Skill': 
                    const enemyRoll = rollDice(20);
                    const enemyHitMod = getStatModifier(enemy.stats?.agility || 10) + (enemy.stats?.hitRate || 0);
                    const enemyTotalHit = enemyRoll + enemyHitMod;

                    const playerAC = 10 + getStatModifier(player.stats.agility) + getStatModifier(player.stats.endurance); 

                    log += `\n> [命中判定] 1d20(${enemyRoll}) + ${enemyHitMod} = ${enemyTotalHit} (vs AC ${playerAC}) `;

                    let enemyIsHit = false;
                    if (enemyRoll === 20) {
                        enemyIsHit = true;
                        log += "-> **敵方暴擊!**\n";
                    } else if (enemyRoll === 1) {
                        enemyIsHit = false;
                        log += "-> **敵方失誤!**\n";
                    } else {
                        enemyIsHit = enemyTotalHit >= playerAC;
                        log += enemyIsHit ? "-> 命中\n" : "-> 未命中\n";
                    }

                    if (enemyIsHit) {
                        let enemySkillMultiplier = 1.0;
                        let enemyDamageType: DamageType = 'blunt';
                        let enemyElementType: ElementType = 'Neutral';
                        
                        if (enemyAction.type === 'Skill' && enemyAction.skillId) {
                            enemySkillMultiplier = 1.5;
                            if (enemy.elementalAffinity && enemy.elementalAffinity !== 'Neutral') {
                                enemyElementType = enemy.elementalAffinity;
                                enemyDamageType = 'magical' as any; 
                                if (enemyElementType === 'Fire') enemyDamageType = 'fire';
                                else if (enemyElementType === 'Water') enemyDamageType = 'ice';
                                else if (enemyElementType === 'Lightning') enemyDamageType = 'lightning';
                                else if (enemyElementType === 'Holy') enemyDamageType = 'holy';
                                else if (enemyElementType === 'Dark') enemyDamageType = 'dark';
                            }
                        } else {
                            enemyDamageType = 'slash';
                        }

                        const { damage: enemyDamage, multiplier: enemyMultiplier, logDetail: enemyLogDetail } = calculateDamage(
                            enemy.stats || { strength: 10, intelligence: 10, agility: 10, charisma: 10, luck: 10, endurance: 10, perception: 10 },
                            player.stats,
                            enemyDamageType, 
                            enemyElementType,
                            player.elementalAffinity || 'Neutral',
                            undefined, 
                            enemyRoll === 20, 
                            enemySkillMultiplier,
                            Math.max(1, Math.floor(player.level * 0.8)) // 假設敵人等級接近玩家
                        );
                        playerDamageTaken = enemyDamage;
                        log += `> [傷害計算] ${enemyLogDetail}\n`;
                        log += `> **玩家受到 ${enemyDamage} 點${enemyDamageType}傷害**`;
                        if (enemyMultiplier > 1) log += " (效果拔群!)";
                        if (enemyMultiplier < 1) log += " (效果不佳...)";
                        log += "\n";
                    } else {
                        playerDodge = true;
                        log += `> 玩家成功閃避!`;
                    }
                    break;

                case 'Defend':
                    log += `(本回合未發動攻擊)`;
                    break;

                case 'Heal':
                    const healAmount = rollDice(8) + getStatModifier(enemy.stats?.intelligence || 10) * 2;
                    enemyHealed = healAmount;
                    log += `恢復了 ${healAmount} 點生命值。`;
                    break;

                case 'Flee':
                    log += `(敵方試圖逃離戰場...)`;
                    break;
                    
                case 'PhaseTransition':
                    log += `\n*** ${enemy.name} 進入了新的階段！ ***`;
                    break;
            }
        } else {
            // Fallback Basic Attack
            const enemyRoll = rollDice(20);
            const enemyHitMod = getStatModifier(enemy.stats?.agility || 10);
            const playerAC = 10 + getStatModifier(player.stats.agility);
            
            if (enemyRoll + enemyHitMod >= playerAC) {
                 const { damage } = calculateDamage(
                    enemy.stats || { strength: 10, intelligence: 10, agility: 10, charisma: 10, luck: 10, endurance: 10, perception: 10 },
                    player.stats,
                    'blunt', 'Neutral', 'Neutral', undefined, false, 1.0, player.level
                );
                playerDamageTaken = damage;
                log += `\n> [反擊] 敵方命中，造成 ${damage} 點傷害。`;
            } else {
                playerDodge = true;
                log += `\n> [反擊] 敵方未命中。`;
            }
        }
    } else if (enemyStunned) {
        log += `\n[敵方行動] ${enemy.name} 因狀態異常無法行動！\n`;
    }

    return {
        log,
        playerDamageTaken,
        enemyDamageTaken,
        enemyHealed,
        playerHealed,
        isHit,
        isCrit,
        playerDodge,
        staminaCost,
        manaCost,
        comboTriggered,
        comboBonusDamage,
        playerStatusEffects: playerCurrentStatusEffects,
        enemyStatusEffects: enemyCurrentStatusEffects,
        playerStatusDamage: playerStatus.damage,
        enemyStatusDamage: enemyStatus.damage
    };
};

