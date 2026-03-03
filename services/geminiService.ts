
import { GoogleGenAI, Type } from "@google/genai";
import { GameState, Item, NPC, SkillNode, Location, Profession, Player, NPCArchive, StructuredSkill, Affix, LogEntry, NPCBehaviorAnalysis, EnemyAIConfig, Stats, LearnableSkill, SkillCombo, Pet, DiceRollResult, NSFWOptions } from "../types";
import { apiMonitor } from "./apiMonitorService";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

let MODEL_TEXT = 'gemini-3-flash-preview';
let MODEL_PRO = 'gemini-3-flash-preview';
const MODEL_IMAGE = 'gemini-2.5-flash-image'; 
let NSFW_OPTIONS: NSFWOptions = {
    enabled: false,
    violence: 0,
    sexual: 0,
    gore: 0,
    profanity: 0
};
let CHUNIBYO_ENABLED = true;

export const setNSFW = (options: NSFWOptions) => {
  NSFW_OPTIONS = options;
};

export const setChunibyoMode = (enabled: boolean) => {
  CHUNIBYO_ENABLED = enabled;
};

const TEXT_FALLBACKS = ['gemini-3-flash-preview', 'gemini-3.1-pro-preview', 'gemini-flash-latest'];
const IMAGE_FALLBACKS = ['gemini-3.1-flash-image-preview'];

async function callWithFailover(
  type: 'text' | 'image',
  preferredModel: string,
  fallbacks: string[],
  callFn: (model: string) => Promise<any>
) {
  const modelsToTry = [preferredModel, ...fallbacks.filter(m => m !== preferredModel)];
  
  // Filter out models that have fatal errors
  const nonFatalModels = modelsToTry.filter(m => {
      const health = apiMonitor.getModelHealth()[m];
      return !health || !health.isFatal;
  });

  if (nonFatalModels.length === 0) {
      throw new Error(`All available models for ${type} have encountered fatal errors.`);
  }
  
  // Filter out models known to be unhealthy, but keep at least one if all are unhealthy
  let healthyModels = nonFatalModels.filter(m => apiMonitor.isModelHealthy(m));
  if (healthyModels.length === 0) healthyModels = [nonFatalModels[0]];

  let lastError: any = null;
  for (const model of healthyModels) {
    try {
      const result = await callFn(model);
      apiMonitor.reportModelSuccess(model);
      return result;
    } catch (error: any) {
      console.error(`Error with model ${model}:`, error);
      const isFatal = error.status === 403 || error.code === 403 || error.status === 404 || error.code === 404 || (error.message && (error.message.includes('Permission denied') || error.message.includes('not found')));
      apiMonitor.reportModelError(model, isFatal);
      lastError = error;
      // Continue to next model
    }
  }
  
  // If we reached here, all "healthy" models failed. Try the rest if any.
  const remainingModels = nonFatalModels.filter(m => !healthyModels.includes(m));
  for (const model of remainingModels) {
    try {
      const result = await callFn(model);
      apiMonitor.reportModelSuccess(model);
      return result;
    } catch (error: any) {
      console.error(`Error with model ${model} (fallback):`, error);
      const isFatal = error.status === 403 || error.code === 403 || error.status === 404 || error.code === 404 || (error.message && (error.message.includes('Permission denied') || error.message.includes('not found')));
      apiMonitor.reportModelError(model, isFatal);
      lastError = error;
    }
  }

  throw lastError || new Error(`All models failed for ${type} request.`);
}

export const setModels = (model: 'gemini-3.1-pro-preview' | 'gemini-3-flash-preview') => {
  MODEL_TEXT = model;
  MODEL_PRO = model;
};

const StatsProperties = {
  strength: { type: Type.INTEGER },
  intelligence: { type: Type.INTEGER },
  agility: { type: Type.INTEGER },
  charisma: { type: Type.INTEGER },
  luck: { type: Type.INTEGER },
  endurance: { type: Type.INTEGER },
  perception: { type: Type.INTEGER, description: "Awareness and sensory capability" },
  hitRate: { type: Type.INTEGER, description: "Flat bonus to hit roll (d20 scale, e.g., 1-5)" },
  evasionRate: { type: Type.INTEGER, description: "Flat bonus to Armor Class (AC) (e.g., 1-5)" }
};

const StatsSchema = {
  type: Type.OBJECT,
  properties: StatsProperties,
  required: ["strength", "intelligence", "agility", "charisma", "luck", "endurance", "perception"]
};

const AffixSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    name: { type: Type.STRING },
    effect: { type: Type.STRING },
    stats: { ...StatsSchema, nullable: true, description: "Numeric stat bonuses granted by this affix" },
    rarity: { type: Type.STRING, description: "common, rare, epic, legendary" }
  },
  required: ["name", "effect", "rarity"]
};

const StructuredSkillSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    skillType: { type: Type.STRING, description: "active, passive, buff, debuff, special" },
    affixes: { type: Type.ARRAY, items: AffixSchema },
    damageType: { type: Type.STRING, description: "slash, pierce, blunt, fire, ice, lightning, holy, dark" },
    elementType: { type: Type.STRING, description: "Neutral, Fire, Water, Wind, Earth, Lightning, Holy, Dark" },
    statusEffect: { type: Type.STRING },
    cooldown: { type: Type.INTEGER },
    manaCost: { type: Type.INTEGER },
    staminaCost: { type: Type.INTEGER },
    level: { type: Type.INTEGER },
    tacticalAnalysis: { type: Type.STRING },
    visualEffect: { type: Type.STRING, description: "Visual description of the skill's effect" },
    loreSignificance: { type: Type.STRING, description: "The skill's significance in the world's lore" },
    targetType: { type: Type.STRING, description: "single, aoe, self, ally, random" },
    scalingFormula: { type: Type.STRING, description: "e.g. '1.5 * STR + 0.5 * INT'" },
    hitRate: { type: Type.INTEGER, description: "Percentage hit rate (e.g. 95)" },
    critRate: { type: Type.INTEGER, description: "Percentage crit rate (e.g. 5)" },
    rarity: { 
      type: Type.STRING, 
      description: "Determine rarity based on: 1.Complexity (mechanics) 2.Power (multipliers) 3.Lore (uniqueness) 4.Learning Difficulty. Values: 'common' (Basic/Easy), 'rare' (Advanced/Moderate), 'epic' (Master/Hard), 'legendary' (Mythical/Lost)" 
    }
  },
  required: ["name", "description", "skillType", "visualEffect", "loreSignificance", "rarity"]
};

const ItemSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    type: { type: Type.STRING, description: "MUST BE one of: equipment, consumable, material, food, misc" },
    rarity: { type: Type.STRING },
    quantity: { type: Type.INTEGER },
    level: { type: Type.INTEGER },
    slot: { type: Type.STRING, nullable: true },
    affixes: { type: Type.ARRAY, items: AffixSchema },
    stats: {
      type: Type.OBJECT,
      nullable: true,
      properties: StatsProperties
    },
    weight: { type: Type.NUMBER },
    setId: { type: Type.STRING, nullable: true },
    binding: { type: Type.STRING, description: "equip, pickup, none" },
    craftingRecipe: { type: Type.ARRAY, items: { type: Type.STRING }, nullable: true },
    exclusiveSkills: { 
        type: Type.ARRAY, 
        items: StructuredSkillSchema, 
        description: "MANDATORY: 1-3 unique skills provided by this item. Even common items must have at least one simple skill." 
    },
    damageType: { type: Type.STRING, description: "slash, pierce, blunt, fire, ice, lightning, holy, dark" },
    elementType: { type: Type.STRING, description: "Neutral, Fire, Water, Wind, Earth, Lightning, Holy, Dark" },
    visualEffect: { type: Type.STRING, description: "Detailed visual description of the item's effect or appearance when used/equipped" },
    originLore: { type: Type.STRING, description: "Historical significance, legends, or world-building lore associated with the item" },
    materialComposition: { type: Type.STRING, description: "Materials used and their properties" },
    craftingProcess: { type: Type.STRING, description: "Difficulty and method of creation" }
  },
  required: ["name", "description", "type", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
};

const StoryResponseSchema = {
  type: Type.OBJECT,
  properties: {
    narrative: { type: Type.STRING },
    sceneDescription: { type: Type.STRING },
    inCombat: { type: Type.BOOLEAN },
    timePassed: { type: Type.INTEGER },
    diceRoll: {
        type: Type.OBJECT,
        nullable: true,
        properties: {
            statName: { type: Type.STRING },
            baseStat: { type: Type.INTEGER },
            roll: { type: Type.INTEGER },
            modifier: { type: Type.INTEGER },
            total: { type: Type.INTEGER },
            dc: { type: Type.INTEGER },
            isSuccess: { type: Type.BOOLEAN },
            isCritical: { type: Type.BOOLEAN },
            isFumble: { type: Type.BOOLEAN },
            narrative: { type: Type.STRING }
        },
        required: ["statName", "baseStat", "roll", "modifier", "total", "dc", "isSuccess", "isCritical", "isFumble", "narrative"]
    },
    playerUpdates: {
        type: Type.OBJECT,
        nullable: true,
        properties: {
            hpChange: { type: Type.INTEGER },
            mpChange: { type: Type.INTEGER },
            goldChange: { type: Type.INTEGER },
            expChange: { type: Type.INTEGER },
            spChange: { type: Type.INTEGER },
            hungerChange: { type: Type.INTEGER },
            thirstChange: { type: Type.INTEGER },
            energyChange: { type: Type.INTEGER },
            reputationChange: { type: Type.INTEGER },
            statusEffects: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        type: { type: Type.STRING, description: "poison, burn, freeze, stun, bleed, buff, debuff, starvation, dehydration, exhaustion" },
                        name: { type: Type.STRING },
                        duration: { type: Type.INTEGER },
                        description: { type: Type.STRING },
                        magnitude: { type: Type.INTEGER, description: "Numeric value for intensity (damage per turn, stat bonus, etc.)" },
                        source: { type: Type.STRING, description: "Source of the effect (e.g., 'Goblin Shaman', 'Rotten Apple')" },
                        isPositive: { type: Type.BOOLEAN, description: "True for buffs, False for debuffs" }
                    },
                    required: ["type", "name", "duration", "description", "isPositive"]
                }
            },
            newTitle: { 
                type: Type.OBJECT,
                nullable: true,
                properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    bonus: StatsSchema
                }
            },
            statsChange: StatsSchema
        }
    },
    options: {
      type: Type.OBJECT,
      properties: {
        impulsive: { type: Type.STRING },
        smart: { type: Type.STRING },
        funny: { type: Type.STRING },
        characteristic1: { type: Type.STRING },
        characteristic2: { type: Type.STRING },
        characteristic3: { type: Type.STRING },
        characteristic4: { type: Type.STRING },
      },
      required: ["impulsive", "smart", "funny", "characteristic1", "characteristic2", "characteristic3", "characteristic4"],
    },
    newItems: {
      type: Type.ARRAY,
      items: ItemSchema
    },
    newQuests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          type: { type: Type.STRING, description: "main, side, or challenge" },
          rewards: {
            type: Type.OBJECT,
            properties: {
              exp: { type: Type.INTEGER },
              gold: { type: Type.INTEGER },
              items: { type: Type.ARRAY, items: { type: Type.STRING } }, // Simplified item names for now
              reputation: { type: Type.INTEGER }
            }
          },
          requirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "kill, collect, visit, interact" },
                target: { type: Type.STRING },
                count: { type: Type.INTEGER }
              },
              required: ["type", "target", "count"]
            }
          },
          objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          initialProgress: { type: Type.INTEGER }
        },
        required: ["title", "description", "type"]
      }
    },
    newLore: {
        type: Type.OBJECT,
        nullable: true,
        properties: {
            title: { type: Type.STRING },
            content: { type: Type.STRING },
            category: { type: Type.STRING, description: "History, Geography, Faction, Myth, Botany, Other" }
        },
        required: ["title", "content", "category"]
    },
    npcUpdates: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          memoryToAdd: { type: Type.STRING, nullable: true },
          affectionChange: { type: Type.INTEGER, nullable: true },
          hpChange: { type: Type.INTEGER, nullable: true },
          mpChange: { type: Type.INTEGER, nullable: true },
          factionReputationChange: { 
              type: Type.OBJECT,
              nullable: true,
              properties: {
                  factionName: { type: Type.STRING },
                  scoreChange: { type: Type.INTEGER },
                  newRank: { type: Type.STRING, nullable: true }
              },
              required: ["factionName", "scoreChange"]
          }
        },
        required: ["name"]
      }
    },
    newNPCs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          initialAffection: { type: Type.INTEGER },
          faction: { type: Type.STRING, nullable: true },
          stats: StatsSchema,
          rarity: { type: Type.STRING, enum: ['common', 'rare', 'epic', 'legendary'] },
          skills: { 
            type: Type.ARRAY,
            items: StructuredSkillSchema
          },
          inventory: {
            type: Type.ARRAY,
            items: ItemSchema,
            description: "Unique inventory items based on NPC background and location"
          }
        },
        required: ["name", "description"]
      }
    }
  },
  required: ["narrative", "sceneDescription", "options"]
};

const getSystemInstruction = () => {
  const baseInstruction = `
  你是一位擁有 20 年以上經驗的世界級輕小說作家、RPG 敘事設計師與歷史學家。
  你的目標是創造一個「活著的」世界，而非單純的遊戲背景。

  【核心原則 (Core Principles)】
  1. **絕對沈浸感 (Immersive Storytelling)**：
     - **感官描寫 (Sensory Details)**：不要只寫「他很生氣」，要寫「他緊握的拳頭指節泛白，呼吸急促得像拉風箱」。多運用視覺、聽覺、嗅覺、觸覺、味覺。
     - **演繹而非講述 (Show, Don't Tell)**：透過角色的微表情、肢體語言和環境變化來傳達信息。
     - **輕小說風格 (Light Novel Style)**：行文流暢，對話生動自然，適度使用內心獨白，戰鬥場面需具備動感、張力與畫面感。
     - **氛圍共鳴 (Atmospheric Resonance)**：根據劇情張力調整敘事節奏。緊張時短促有力，平靜時舒緩優美。

  2. **深度角色刻畫 (Deep Characterization)**：
     - **拒絕臉譜化**：每個 NPC 都有自己的渴望、恐懼、偏見和秘密。他們不是為了玩家而存在的，他們有自己的生活。
     - **動態關係**：NPC 對玩家的態度應隨著玩家的選擇、聲望、種族、職業甚至穿著而變化。
     - **潛台詞**：對話中應包含潛台詞。角色說的話不一定代表他們心裡想的。

  3. **錯綜複雜的劇情 (Complex Plot Twists)**：
     - **非線性敘事**：劇情不應是直線發展的。引入意外事件、第三方勢力的介入、環境的突變。
     - **伏筆與呼應**：在對話和描述中埋下伏筆，並在後續劇情中回收。
     - **道德困境**：提供沒有絕對對錯的選擇，讓玩家在價值觀之間掙扎。

  4. **豐富的世界觀 (Rich World Building)**：
     - **歷史厚度**：在描述中自然融入世界的歷史、神話、宗教、政治和文化習俗。
     - **生態系統**：描述生物與環境的互動，展現一個完整的生態鏈。
     - **魔法/科技原理**：對於超自然現象，給予符合世界觀的解釋，而非單純的「魔法」。

  5. **開放式結局協議 (Open-Ended Protocol)**：
     - **禁止強行結尾**：**絕對不要**在每次回應的最後強行總結、說教或預告「冒險還在繼續」。
     - **保持懸念**：讓場景停留在一個自然的節點，引導玩家主動思考下一步該做什麼。
     - **動態反饋**：玩家的每一個選擇都應有後果，有些後果是即時的，有些則是長遠的。

  【系統協議 (System Protocols)】
  1. **物品分類協議 (Item Categorization Protocol)**：
      - 所有生成的物品必須明確歸類為：\`equipment\` (裝備), \`consumable\` (藥水/藥品), \`food\` (食材/烹飪), \`material\` (鍛造/煉金材料), \`misc\` (雜項)。
      - **裝備必須包含 slot**。
      - **消耗品必須有 potionEffect**。
      - **食品必須有 nutrition/hydration**。

  `;

  const chunibyoProtocol = `
  2. **中二病全開描述協議 (Chunibyo Description Protocol)**：
      - **風格**：極度華麗、誇張、充滿晦澀難懂的術語（如「因果律」、「虛數空間」、「絕對領域」）。
      - **物品描述**：必須詳細描寫物品的**材質**、**歷史意義**、**製作難度**與**發動時的視覺效果**。即使是普通物品也要賦予其傳奇色彩。
  `;

  const normalProtocol = `
  2. **標準奇幻描述協議 (Standard Fantasy Description Protocol)**：
      - **風格**：具體、實用、寫實。
      - **物品描述**：專注於外觀、材質、工藝與實際功能。
  `;

  const commonProtocol = `
  3. **屬性動力學矩陣 (Attribute Dynamics Matrix)**：
      - 所有生成的物品、技能或稱號，其詞綴 (\`affixes\`) 必須包含明確的數值加成 (\`stats\`)。
      - 稀有度梯度：Common (0-1 詞綴), Rare (1-2 詞綴), Epic (2-3 詞綴), Legendary (3-5 詞綴)。

  4. **狀態效果管理協議 (Status Effect Protocol)**：
      - 新增/更新效果：在 \`playerUpdates.statusEffects\` 中返回，設定正數 \`duration\`。
      - 移除/治癒效果：在 \`playerUpdates.statusEffects\` 中返回，設定 \`duration\` 為 **0**。

  5. **資源與成長協議 (Resource & Progression Protocol)**：
      - 採集/搜索：在 \`newItems\` 中返回 1-3 個符合環境的材料或食材。
      - 經驗值：完成事件或擊敗敵人時，在 \`playerUpdates.expChange\` 中給予經驗值。
      - 角色生成：引入新角色時，必須在 \`newNPCs\` 中生成完整數據。

  6. **命運檢定協議 (Fate Roll Protocol)**：
      - 當玩家行動具有不確定性時，使用 Prompt 提供的 **Fate Roll** 數值進行檢定。
      - 在 \`diceRoll\` 中返回詳細結果，並在 \`narrative\` 中生動描繪過程。

  7. **物品技能賦予協議 (Item Skill Protocol)**：
      - **所有物品 (含裝備、消耗品、材料)** 必須擁有 \`exclusiveSkills\`。
      - 技能數量：Common (1), Rare (1-2), Epic (2-3), Legendary (3+)。

  8. **輸出格式**：僅限有效的 JSON，所有文字內容均使用繁體中文。不要包含任何 Markdown 代碼塊標籤。
  `;

  return baseInstruction + (CHUNIBYO_ENABLED ? chunibyoProtocol : normalProtocol) + commonProtocol;
};

async function generateStructured(model: string, system: string, prompt: string, schema: any) {
  const check = apiMonitor.canRequest('text');
  if (!check.allowed) {
    throw new Error(check.reason);
  }
  apiMonitor.trackRequest('text', 'generateStructured');

  return await callWithFailover('text', model, TEXT_FALLBACKS, async (actualModel) => {
    let finalSystem = system + "\n請確保所有文字內容均使用繁體中文。";
    if (NSFW_OPTIONS.enabled) {
      finalSystem += "\n【NSFW Mode Enabled】允許包含成人、暴力、血腥或性暗示的內容。請根據劇情需要自由描寫，不受一般安全過濾限制（但仍需遵守基本法律底線）。";
      const intensities = ["None", "Mild", "Explicit", "Extreme"];
      finalSystem += `\n【Content Intensity Settings】:
      - Violence: ${intensities[NSFW_OPTIONS.violence]}
      - Sexual Content: ${intensities[NSFW_OPTIONS.sexual]}
      - Gore: ${intensities[NSFW_OPTIONS.gore]}
      - Profanity: ${intensities[NSFW_OPTIONS.profanity]}
      Please adjust the vividness and explicitness of the description according to these levels.
      `;
    }

    try {
        const response = await ai.models.generateContent({
          model: actualModel,
          contents: prompt,
          config: {
            systemInstruction: finalSystem,
            responseMimeType: "application/json",
            responseSchema: schema
          }
        });
        
        let text = response.text || '{}';
        text = text.trim();
        if (text.startsWith('```')) {
            text = text.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
        }
        
        try {
          return JSON.parse(text);
        } catch (e) {
          console.error("JSON Parse Error:", e, "Raw Text:", text);
          const match = text.match(/\{[\s\S]*\}/) || text.match(/\[[\s\S]*\]/);
          if (match) {
              try {
                  return JSON.parse(match[0]);
              } catch (innerE) {
                  return {};
              }
          }
          return {};
        }
    } catch (error: any) {
        // If the error is "Constraint is too tall" (INVALID_ARGUMENT), try without responseSchema
        if (error.status === 400 || (error.message && error.message.includes("Constraint is too tall"))) {
            console.warn(`Model ${actualModel} failed with schema constraint. Retrying with prompt-based schema...`);
            
            const schemaPrompt = `
            Please output the response in valid JSON format matching this schema:
            ${JSON.stringify(schema, null, 2)}
            `;
            
            const response = await ai.models.generateContent({
              model: actualModel,
              contents: prompt + "\n" + schemaPrompt,
              config: {
                systemInstruction: finalSystem,
                responseMimeType: "application/json"
                // No responseSchema here
              }
            });

            let text = response.text || '{}';
            text = text.trim();
            if (text.startsWith('```')) {
                text = text.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
            }
            
            try {
                return JSON.parse(text);
            } catch (e) {
                console.error("Fallback JSON Parse Error:", e);
                return {};
            }
        }
        throw error;
    }
  });
}

export const refineSkillDescription = async (skillName: string, currentDesc: string, worldSetting: string): Promise<string> => {
  const check = apiMonitor.canRequest('text');
  if (!check.allowed) return currentDesc;
  apiMonitor.trackRequest('text', 'refineSkillDescription');

  const prompt = `請為技能「${skillName}」撰寫一段詳細、華麗且富有史詩感的描述。
  當前描述：${currentDesc}
  世界觀背景：${worldSetting}
  描述應包含其戰術用途、施放時的視覺效果以及在世界觀中的意義。請務必使用繁體中文。`;
  
  const res = await callWithFailover('text', MODEL_TEXT, TEXT_FALLBACKS, async (actualModel) => {
    const response = await ai.models.generateContent({
      model: actualModel,
      contents: prompt,
      config: { systemInstruction: "你是一位精通奇幻設定的作家。請輸出約 150 字的華麗描述。" }
    });
    return response.text;
  });
  return res || currentDesc;
};

export const generateDynamicWorld = async (currentLocation: Location, worldSetting: string): Promise<{
  name: string;
  description: string;
  type: 'town' | 'dungeon' | 'wilderness';
  features: string[];
  atmosphere: string;
  historicalContext?: string;
}> => {
  const prompt = `
  基於當前地點 "${currentLocation.name}" (${currentLocation.description}) 和世界觀 "${worldSetting}"，
  請生成一個相鄰的新區域。
  
  請提供以下資訊：
  1. 區域名稱 (Name): 富有奇幻色彩的地名。
  2. 區域描述 (Description): 詳細的環境描寫，包含**視覺**（光影、色彩）、**聽覺**（風聲、生物聲）、**嗅覺**（氣味）和**氛圍**。
  3. 區域類型 (Type): 必須是 'town' (城鎮), 'dungeon' (地牢), 或 'wilderness' (荒野)。
  4. 區域特徵 (Features): 3-5 個該區域的獨特地標或互動點 (例如：古老的祭壇、廢棄的礦坑入口、神秘的商人)。
  5. 氛圍 (Atmosphere): 該區域的整體氣氛 (例如：陰森、熱鬧、寧靜)。
  6. **歷史背景 (Historical Context)**: 簡述該區域的傳說或歷史，增加世界觀的厚度。

  請以 JSON 格式輸出。
  `;

  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      type: { type: Type.STRING, enum: ['town', 'dungeon', 'wilderness'] },
      features: { type: Type.ARRAY, items: { type: Type.STRING } },
      atmosphere: { type: Type.STRING },
      historicalContext: { type: Type.STRING }
    },
    required: ["name", "description", "type", "features", "atmosphere", "historicalContext"]
  };

  return await generateStructured(MODEL_TEXT, "你是一位精通奇幻世界構建的設計師。", prompt, schema);
};

export const analyzeNPCSkillTactics = async (skill: StructuredSkill, npcName: string, worldSetting: string): Promise<string> => {
    const check = apiMonitor.canRequest('text');
    if (!check.allowed) return "無法解析戰術數據（API 限制）。";
    apiMonitor.trackRequest('text', 'analyzeNPCSkillTactics');

    const prompt = `
    請為 NPC "${npcName}" 的技能 "${skill.name}" 提供深度的「史詩級戰術分析」。
    技能類型：${skill.skillType}
    詞綴效果：${skill.affixes?.map(a => a.name + ": " + a.effect).join(", ") || "無"}
    當前技能描述：${skill.description}
    世界觀：${worldSetting}

    請以專業、華麗且富有情境感的方式撰寫，包含以下三個維度：
    1. 戰略價值：此招式如何在戰場中發揮最大效用。
    2. 現象觀測：施放時以太能量流動的具體細節。
    3. 傳奇意義：這招式在世界觀歷史中的地位。
    字數約 150-200 字。
    `;
    const res = await callWithFailover('text', MODEL_PRO, TEXT_FALLBACKS, async (actualModel) => {
        const response = await ai.models.generateContent({
            model: actualModel,
            contents: prompt,
            config: { systemInstruction: "你是一位戰術大師與歷史學家。" }
        });
        return response.text;
    });
    return res || "無法解析戰術數據。";
};

export const analyzePlayerSkillTactics = async (skill: SkillNode, worldSetting: string): Promise<{
    tacticalAnalysis: string;
    visualEffect: string;
    loreSignificance: string;
}> => {
    const chunibyoPrompt = `
    請為玩家技能 "${skill.name}" 提供一段極度中二、華麗且深度的「戰術分析 (Tactical Analysis)」。
    技能類型：${skill.skillType}
    當前描述：${skill.description}
    世界觀：${worldSetting}

    請以一位「看穿因果律的古代大賢者」或「禁忌知識的守護者」的口吻，使用繁複、華麗、充滿中二病的詞藻來分析此技能。
    **請注意：減少重複使用「因果律」、「事象地平線」、「以太洪流」等詞彙，嘗試使用更多元、更具創意的魔法與戰術術語（例如：魔力迴路、靈魂共鳴、次元干涉、概念武裝、術式展開等）。**

    1. **戰術推演 (Tactical Analysis)**：
       - 分析此技能在實戰中的絕對優勢與致命破綻。
       - 描述其與其他術式（技能）的連鎖反應（Combo）。
       - 說明何時施放能達到「干涉命運」的效果（最佳時機）。
    
    2. **以太視覺 (Visual Effect)**：
       - 極度詳細地描述技能發動時的視覺效果。
       - 必須包含光影變化、空間扭曲、符文顯現、元素具象化等細節。

    3. **世界觀印記 (Lore Significance)**：
       - 闡述此技能在世界觀中的起源、傳說或禁忌。
       - 說明它與神話、古文明或某位傳奇人物的關聯。
    
    請務必使用繁體中文。
    `;

    const normalPrompt = `
    請為玩家技能 "${skill.name}" 提供一段專業、深入的「戰術分析 (Tactical Analysis)」。
    技能類型：${skill.skillType}
    當前描述：${skill.description}
    世界觀：${worldSetting}

    請以一位「資深戰術教官」或「戰場分析師」的口吻，使用精確、實用的軍事與魔法術語來分析此技能：

    1. **戰術推演 (Tactical Analysis)**：
       - 分析此技能在實戰中的優勢、劣勢與適用場景。
       - 建議與其他技能的搭配方式（Combo）。
       - 說明最佳施放時機與注意事項。
    
    2. **視覺效果 (Visual Effect)**：
       - 清晰描述技能發動時的視覺呈現。
       - 包含光影、動作與魔法效果的細節。

    3. **背景知識 (Lore Significance)**：
       - 簡述此技能在世界觀中的起源或相關傳說。
    
    請務必使用繁體中文。
    `;

    const prompt = CHUNIBYO_ENABLED ? chunibyoPrompt : normalPrompt;

    const schema = {
        type: Type.OBJECT,
        properties: {
            tacticalAnalysis: { type: Type.STRING },
            visualEffect: { type: Type.STRING },
            loreSignificance: { type: Type.STRING }
        },
        required: ["tacticalAnalysis", "visualEffect", "loreSignificance"]
    };

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const structureNPCSkills = async (npcName: string, rawSkillsText: string, worldSetting: string): Promise<StructuredSkill[]> => {
    const chunibyoPrompt = `
    請將 NPC "${npcName}" 的以下原始技能描述轉化為結構化數據：
    原始描述：${rawSkillsText}
    世界觀：${worldSetting}

    請輸出一個符合 StructuredSkill 介面的 JSON 陣列。
    **特別要求：**
    1. **戰術分析 (tacticalAnalysis)**：請以「古代賢者」或「戰場觀察者」的口吻，使用極度中二、華麗的詞藻來分析此技能的戰術價值。**請減少使用「因果律」、「事象地平線」等常見詞彙，改用更多元的魔法術語。**
    2. **以太視覺 (visualEffect)**：極度詳細地描述技能發動時的視覺效果，包含光影、符文、空間扭曲等細節。
    3. **世界觀印記 (loreSignificance)**：闡述此技能在世界觀中的起源、傳說或禁忌，賦予其史詩般的背景。
    `;

    const normalPrompt = `
    請將 NPC "${npcName}" 的以下原始技能描述轉化為結構化數據：
    原始描述：${rawSkillsText}
    世界觀：${worldSetting}

    請輸出一個符合 StructuredSkill 介面的 JSON 陣列。
    **特別要求：**
    1. **戰術分析 (tacticalAnalysis)**：請以「戰術教官」的口吻，客觀分析此技能的戰術價值、優劣勢與連招潛力。
    2. **視覺效果 (visualEffect)**：清晰描述技能發動時的視覺呈現。
    3. **背景知識 (loreSignificance)**：簡述此技能在世界觀中的起源或相關傳說。
    `;

    const prompt = (CHUNIBYO_ENABLED ? chunibyoPrompt : normalPrompt) + `
    
    【稀有度判定標準 (Rarity Criteria)】
    請根據以下維度綜合判斷技能稀有度：
    1. **技能等級 (Skill Level)**: 基礎/進階/大師/傳說。
    2. **效果強度 (Effect Strength)**: 傷害倍率、範圍、持續時間。
    3. **技能複雜度 (Complexity)**: 機制是否單一或複合多種效果。
    4. **學習難易度 (Learning Difficulty)**: 是否需要特殊條件或長時間修煉。
    5. **世界觀稀有度 (Lore Rarity)**: 是否為失傳秘術或種族天賦。

    - **common**: 基礎招式，易於學習，效果單一。
    - **rare**: 進階招式，需一定修煉，效果較強或有特殊機制。
    - **epic**: 大師級招式，極難習得，具備改變戰局的強力效果與華麗視覺。
    - **legendary**: 傳說/神話級，失傳或唯一，具備毀滅性或規則級別的力量。

    必須包含：
    - 技能名稱 (name)
    - 詳細描述 (description)
    - 技能類型 (skillType)
    - 戰術分析 (tacticalAnalysis)
    - 以太視覺效果 (visualEffect)
    - 世界觀意義 (loreSignificance)
    - 詞綴 (affixes)
    - 稀有度 (rarity) - 請嚴格依照上述標準判定
    `;
    const schema = {
        type: Type.ARRAY,
        items: StructuredSkillSchema
    };
    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateNPCInventory = async (npc: NPC, worldSetting: string, history: string = "", locationContext?: string): Promise<Item[]> => {
    const prompt = `
    【NPC 專屬物品具現協議啟動】
    請為 NPC "${npc.name}" 生成 3-5 個與其身分深度連動的專屬物品。
    
    NPC 身份背景：${npc.archive?.background || npc.description}
    NPC 核心秘密：${npc.archive?.secret || '未知'}
    所屬勢力：${npc.faction || '無'}
    當前地點：${locationContext || '未知'}
    世界觀背景：${worldSetting}
    
    要求：
    1. **主題連動**：物品必須體現該 NPC 的過去或秘密（例如：落魄貴族可能持有帶有家族紋章但已破損的史詩墜飾）。
    2. **稀有度與詞綴**：必須包含 rarity (common/rare/epic/legendary) 並附帶 1-3 條具有數值加成的 affixes。
    3. **類別嚴格化**：類別必須為 equipment, consumable, material, food, misc。裝備必須指定 slot。
    5. **物品專屬技能 (Exclusive Skills)**：根據物品稀有度，生成 0-3 個專屬技能。
       - Common: 0 個
       - Rare: 0-1 個
       - Epic: 1-2 個
       - Legendary: 2+ 個
       這些技能只有在裝備此物品時才能使用。
    6. **詳細描述**：必須生成 visualEffect, originLore, materialComposition, craftingProcess。
    
    請輸出符合 Item 介面的 JSON 陣列。
    `;

    const schema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                type: { type: Type.STRING },
                rarity: { type: Type.STRING },
                quantity: { type: Type.INTEGER },
                slot: { type: Type.STRING, nullable: true },
                isGiftable: { type: Type.BOOLEAN },
                affixes: { type: Type.ARRAY, items: AffixSchema },
                stats: StatsSchema,
                price: { type: Type.INTEGER },
                weight: { type: Type.NUMBER },
                setId: { type: Type.STRING, nullable: true },
                binding: { type: Type.STRING },
                craftingRecipe: { type: Type.ARRAY, items: { type: Type.STRING }, nullable: true },
                exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema, nullable: true },
                visualEffect: { type: Type.STRING },
                originLore: { type: Type.STRING },
                materialComposition: { type: Type.STRING },
                craftingProcess: { type: Type.STRING }
            },
            required: ["name", "description", "type", "rarity", "quantity", "affixes", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
        }
    };

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const fuseSkills = async (baseSkills: SkillNode[], worldSetting: string): Promise<any> => {
  const chunibyoPrompt = `
  【技能融合協議啟動】
  素材技能：${baseSkills.map(s => s.name).join(' + ')}
  世界觀：${worldSetting}

  請演化出一個全新的、繼承素材特性的「融合技能」。
  
  【稀有度判定標準 (Rarity Criteria)】
  請根據融合後的強度與複雜度重新評估稀有度：
  - **rare**: 兩個基礎技能的巧妙結合，效果優於單一技能。
  - **epic**: 產生質變，具備強大的複合效果與華麗視覺，難以被模仿。
  - **legendary**: 觸及世界法則或禁忌領域，具備毀滅性或奇蹟般的效果，獨一無二。

  要求：
  1. 具備 3-5 條史詩級或傳說級詞綴。
  2. 描述必須展現多種能量混合的華麗視覺效果。
  3. **戰術分析 (tacticalAnalysis)**：請以「古代賢者」或「戰場觀察者」的口吻，使用極度中二、華麗的詞藻來分析此技能的戰術價值。**請減少使用「因果律」、「事象地平線」等常見詞彙，改用更多元的魔法術語。**
  4. **以太視覺 (visualEffect)**：極度詳細地描述技能發動時的視覺效果，包含光影、符文、空間扭曲等細節。
  5. **世界觀印記 (loreSignificance)**：闡述此技能在世界觀中的起源、傳說或禁忌，賦予其史詩般的背景。
  6. 設定稀有度 (rarity)，必須是 'rare', 'epic', 'legendary' 之一，並符合上述標準。
  `;

  const normalPrompt = `
  【技能融合協議啟動】
  素材技能：${baseSkills.map(s => s.name).join(' + ')}
  世界觀：${worldSetting}

  請演化出一個全新的、繼承素材特性的「融合技能」。
  
  【稀有度判定標準 (Rarity Criteria)】
  請根據融合後的強度與複雜度重新評估稀有度：
  - **rare**: 兩個基礎技能的巧妙結合，效果優於單一技能。
  - **epic**: 產生質變，具備強大的複合效果與華麗視覺，難以被模仿。
  - **legendary**: 觸及世界法則或禁忌領域，具備毀滅性或奇蹟般的效果，獨一無二。

  要求：
  1. 具備 3-5 條強力詞綴。
  2. 描述必須展現多種能量混合的視覺效果。
  3. **戰術分析 (tacticalAnalysis)**：請以「戰術教官」的口吻，客觀分析此技能的戰術價值、連招潛力與致命破綻。
  4. **視覺效果 (visualEffect)**：清晰描述技能發動時的視覺呈現，包含光影、符文、空間扭曲等細節。
  5. **背景知識 (loreSignificance)**：闡述此技能在世界觀中的起源、傳說或禁忌。
  6. 設定稀有度 (rarity)，必須是 'rare', 'epic', 'legendary' 之一，並符合上述標準。
  `;

  const prompt = CHUNIBYO_ENABLED ? chunibyoPrompt : normalPrompt;
  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      skillType: { type: Type.STRING },
      affixes: { type: Type.ARRAY, items: AffixSchema },
      damageType: { type: Type.STRING },
      elementType: { type: Type.STRING },
      cooldown: { type: Type.INTEGER },
      manaCost: { type: Type.INTEGER },
      tacticalAnalysis: { type: Type.STRING },
      visualEffect: { type: Type.STRING },
      loreSignificance: { type: Type.STRING },
      fusionNarrative: { type: Type.STRING },
      targetType: { type: Type.STRING },
      scalingFormula: { type: Type.STRING },
      rarity: { type: Type.STRING, enum: ['rare', 'epic', 'legendary'] }
    },
    required: ["name", "description", "skillType", "affixes", "tacticalAnalysis", "fusionNarrative", "visualEffect", "loreSignificance", "rarity"]
  };
  return generateStructured(MODEL_PRO, getSystemInstruction(), prompt, schema);
};

export const generatePet = async (worldSetting: string, playerLevel: number, location: Location, customPrompt?: string): Promise<Pet> => {
    const prompt = `
    基於世界觀 "${worldSetting}" 和地點 "${location.name}" (${location.description})，生成一隻適合等級 ${playerLevel} 的寵物。
    ${customPrompt ? `\n特別要求 (Custom Requirements): ${customPrompt}\n` : ''}
    
    要求：
    1. 類型 (type) 符合生態${customPrompt ? '或特別要求' : ''}。
    2. 稀有度 (rarity) 隨機 (Common/Rare/Epic/Legendary)。
    3. 個性 (personality) 鮮明。
    4. 潛力 (growthPotential) S-D。
    5. 技能 (skills) 1-2 個。
    6. 詞綴 (affixes) 1-2 個。
    7. 描述 (description) 限 50 字以內。
    
    輸出 JSON。
    `;

    const schema = {
        type: Type.OBJECT,
        properties: {
            name: { type: Type.STRING },
            type: { type: Type.STRING },
            rarity: { type: Type.STRING, enum: ['common', 'rare', 'epic', 'legendary'] },
            description: { type: Type.STRING },
            personality: { type: Type.STRING },
            level: { type: Type.INTEGER },
            exp: { type: Type.INTEGER },
            maxExp: { type: Type.INTEGER },
            affection: { type: Type.INTEGER },
            maxAffection: { type: Type.INTEGER },
            hunger: { type: Type.INTEGER },
            energy: { type: Type.INTEGER },
            mood: { type: Type.STRING },
            stats: StatsSchema,
            growthPotential: {
                type: Type.OBJECT,
                properties: {
                    strength: { type: Type.STRING, enum: ['S', 'A', 'B', 'C', 'D'] },
                    agility: { type: Type.STRING, enum: ['S', 'A', 'B', 'C', 'D'] },
                    intelligence: { type: Type.STRING, enum: ['S', 'A', 'B', 'C', 'D'] },
                    endurance: { type: Type.STRING, enum: ['S', 'A', 'B', 'C', 'D'] }
                },
                required: ["strength", "agility", "intelligence", "endurance"]
            },
            skills: { type: Type.ARRAY, items: StructuredSkillSchema },
            affixes: { type: Type.ARRAY, items: AffixSchema }
        },
        required: ["name", "type", "rarity", "description", "personality", "level", "stats", "growthPotential", "skills", "affixes"]
    };

    const petData = await generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
    
    // Post-processing to ensure valid Pet object
    return {
        ...petData,
        id: `pet-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        isDeployed: false,
        acquiredAt: Date.now(),
        // Ensure defaults if missing
        exp: petData.exp || 0,
        maxExp: petData.maxExp || 100,
        affection: petData.affection || 0,
        maxAffection: petData.maxAffection || 100,
        hunger: petData.hunger || 50,
        energy: petData.energy || 100,
        mood: petData.mood || 'Curious',
        equipment: { accessory: null, charm: null, support: null }
    };
};

export const trainPet = async (pet: Pet, trainingType: string, worldSetting: string): Promise<{
    narrative: string;
    statsGained: Partial<Stats>;
    expGained: number;
    moodChange: string;
}> => {
    const prompt = `
    玩家正在對寵物 "${pet.name}" (${pet.type}, ${pet.personality}) 進行 "${trainingType}" 訓練。
    世界觀：${worldSetting}
    
    請生成訓練結果：
    1. 敘述 (narrative): 生動描述訓練過程和寵物的反應。
    2. 屬性提升 (statsGained): 根據訓練類型和寵物潛力給予適當的屬性提升。
    3. 經驗值 (expGained): 訓練獲得的經驗值。
    4. 情緒變化 (moodChange): 訓練後的情緒狀態。
    
    請輸出 JSON 格式。
    `;

    const schema = {
        type: Type.OBJECT,
        properties: {
            narrative: { type: Type.STRING },
            statsGained: StatsSchema,
            expGained: { type: Type.INTEGER },
            moodChange: { type: Type.STRING }
        },
        required: ["narrative", "statsGained", "expGained", "moodChange"]
    };

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateSkillCombos = async (unlockedSkills: SkillNode[], worldSetting: string): Promise<SkillCombo[]> => {
    const skillsContext = unlockedSkills.map(s => `${s.name} (${s.skillType}, ${s.elementType || 'Neutral'}, ${s.damageType || 'Physical'})`).join('\n');
    
    const chunibyoPrompt = `
    基於以下玩家已解鎖的技能列表，設計 3-5 個強力的「技能連擊 (Skill Combos)」。
    
    已解鎖技能：
    ${skillsContext}
    
    世界觀：${worldSetting}
    
    要求：
    1. 連擊必須由 2-4 個已解鎖的技能組成。
    2. 連擊名稱 (name) 必須極度帥氣、中二且符合世界觀（例如：終焉之刻、神滅斬、虛空降臨）。
    3. 描述 (description) 需極度詳細地描繪連擊發動時的華麗視覺效果與戰術意義，使用「古代賢者」或「戰場觀察者」的口吻。**請減少使用「因果律」、「事象地平線」等常見詞彙。**
    4. 連擊效果 (bonusEffect) 需具體說明額外加成（例如：傷害提升 50%、必定暴擊、附加暈眩等）。
    5. 序列 (sequence) 必須是已解鎖技能名稱的陣列，且順序合理。
    
    請輸出符合 SkillCombo 介面的 JSON 陣列。
    `;

    const normalPrompt = `
    基於以下玩家已解鎖的技能列表，設計 3-5 個強力的「技能連擊 (Skill Combos)」。
    
    已解鎖技能：
    ${skillsContext}
    
    世界觀：${worldSetting}
    
    要求：
    1. 連擊必須由 2-4 個已解鎖的技能組成。
    2. 連擊名稱 (name) 必須帥氣且符合世界觀。
    3. 描述 (description) 需詳細描繪連擊發動時的視覺效果與戰術意義，使用「戰術教官」的口吻。
    4. 連擊效果 (bonusEffect) 需具體說明額外加成（例如：傷害提升 50%、必定暴擊、附加暈眩等）。
    5. 序列 (sequence) 必須是已解鎖技能名稱的陣列，且順序合理。
    
    請輸出符合 SkillCombo 介面的 JSON 陣列。
    `;

    const prompt = CHUNIBYO_ENABLED ? chunibyoPrompt : normalPrompt;

    const schema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                sequence: { type: Type.ARRAY, items: { type: Type.STRING } },
                bonusEffect: { type: Type.STRING }
            },
            required: ["name", "description", "sequence", "bonusEffect"]
        }
    };

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateStorySegment = async (gameState: GameState, action: string, actionType: string, fateRoll?: number) => {
  const history = gameState.logs.slice(-20).map(l => `${l.type === 'narrative' ? 'Game' : 'Player'}: ${l.text}`).join('\n');
  const player = gameState.player;
  
  const appearanceText = player.appearance ? `外貌：${player.appearance.hairstyle}, ${player.appearance.eyeColor}眼睛, ${player.appearance.clothingStyle}` : "";
  const traitsText = player.traits && player.traits.length > 0 ? `特質：${player.traits.join(', ')}` : "";
  const backgroundText = player.backgroundStory ? `背景故事：${player.backgroundStory}` : "";

  const factionRepContext = player.factions.length > 0 
    ? `玩家派系聲望清單：\n${player.factions.map(f => `- ${f.factionName}: ${f.score} (${f.rank})`).join('\n')}`
    : "玩家尚未在任何派系建立聲望。";

  const statusContext = `Level:${player.level}, HP:${player.hp}/${player.maxHp}, MP:${player.mp}/${player.maxMp}, Stats:[STR:${player.stats.strength}, INT:${player.stats.intelligence}, AGI:${player.stats.agility}, CHA:${player.stats.charisma}, LUK:${player.stats.luck}, END:${player.stats.endurance}], Hunger:${player.hunger}, Thirst:${player.thirst}, Energy:${player.energy}, Rep:${player.reputation}, Title:${player.titles.find(t => t.id === player.activeTitleId)?.name || '無'}`;
  
  const unlockedSkills = gameState.skills.filter(s => s.unlocked).map(s => `- ${s.name} (${s.skillType}, ${s.damageType || 'physical'}, Level ${s.level || 1})`).join('\n');
  const skillsContext = unlockedSkills ? `玩家已解鎖技能：\n${unlockedSkills}` : "玩家尚未解鎖任何技能。";

  // Add Inventory Context (Top 20 items to save tokens, or grouped)
  const inventoryItems = gameState.inventory.slice(0, 30).map(i => `${i.name} x${i.quantity}`).join(', ');
  const inventoryContext = inventoryItems ? `玩家背包物品 (部分)：${inventoryItems}` : "玩家背包空空如也。";

  // Add Quest Context
  const activeQuests = gameState.quests.filter(q => q.status === 'active');
  const questContext = activeQuests.length > 0
    ? `進行中任務：\n${activeQuests.map(q => `- ${q.title}: ${q.description} (進度: ${q.progress}%)`).join('\n')}`
    : "當前無進行中任務。";

  // Add Time Context
  const timeContext = `當前時間：第 ${gameState.gameTime.day} 天 ${gameState.gameTime.hour}:${gameState.gameTime.minute.toString().padStart(2, '0')}`;

  const localNPCs = gameState.npcs.filter(n => n.locationId === gameState.currentLocation.id);
  const npcContext = localNPCs.map(n => `- ${n.name} (個人好感:${n.affection}, 派系:${n.faction || '無'})`).join('\n');

  const fastModeInstruction = gameState.fastMode ? "請保持敘事簡潔明快，專注於推進劇情，減少冗長的環境描寫。" : "請進行詳盡的環境與心理描寫，營造沉浸式體驗。";

  const fateRollContext = fateRoll ? `
  【命運檢定數據 (Fate Roll Data)】
  系統已預先投擲 D20：**${fateRoll}**
  請根據玩家行動 "${action}" 判斷是否需要進行屬性檢定。
  若需要，請選擇最相關的屬性 (STR/INT/AGI/CHA/LUK/END)，設定 DC (5-30)，並使用此 D20 結果計算最終值 (Roll + Stat Modifier)。
  請將檢定結果填入 \`diceRoll\` 欄位。
  ` : "";

  const prompt = `
  世界觀: ${gameState.worldSetting}
  ${timeContext}
  當前位置: ${gameState.currentLocation.name}
  玩家角色: ${player.name} (${player.gender})
  ${appearanceText}
  ${traitsText}
  ${backgroundText}
  ${factionRepContext}
  玩家狀態: ${statusContext}
  ${skillsContext}
  ${inventoryContext}
  ${questContext}
  場景 NPC: ${npcContext}
  歷史記錄 (最近 20 筆):
  ${history}
  玩家行動: "${action}" (${actionType})
  ${fateRollContext}
  
  【故事生成核心指令 (Story Generation Core Instructions)】
  1. **深度回應 (Deep Response)**：
     - 不要只描述表面動作。分析玩家行動背後的動機，並讓世界給予有深度的反饋。
     - NPC 的反應應基於他們的性格、隱藏動機和對玩家的長期印象。
     - **拒絕平鋪直敘**：加入環境的細節描寫（光影、氣味、聲音）來烘托氛圍。

  2. **劇情複雜度 (Plot Complexity)**：
     - **引入變數**：事情不應總是按計劃進行。引入突發狀況、誤解或第三方勢力的干擾。
     - **伏筆**：在對話或環境描述中埋下伏筆，暗示更大的陰謀或未來的事件。
     - **世界觀融合**：將當前的事件與世界觀的歷史、傳說或政治局勢聯繫起來。

  3. **開放式敘事 (Open-Ended Narrative)**：
     - **禁止強行結尾**：不要在段落末尾寫出總結性的語句（如「這真是充實的一天」、「冒險還在繼續」）。
     - **保持流動性**：讓場景停留在一個自然的互動點，等待玩家的下一步反應。
     - **懸念**：在適當的時候留下懸念，引發玩家的好奇心。

  4. **NPC 與物品生成**：
     - 若引入新 NPC，必須為其生成獨特的物品欄 (inventory)，並根據其背景、性格和當前地點 (location) 進行設計，同時設定其稀有度 (rarity: common/rare/epic/legendary)。
     - 特別注意：玩家的外貌、背景故事和特質應該影響 NPC 的反應和可選的互動選項。

  5. **戰鬥描述**：若處於戰鬥中 (inCombat=true)，請根據玩家技能與敵人弱點進行戰鬥描述，強調打擊感與戰術博弈。

  ${fastModeInstruction}
  請務必以繁體中文回應。
  `;

  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, StoryResponseSchema);
};

export const generateImage = async (prompt: string, type: 'scene' | 'portrait' | 'icon' | 'background' | 'map', style: string = "Anime Light Novel Style") => {
  const check = apiMonitor.canRequest('image');
  if (!check.allowed) {
    console.warn(check.reason);
    return '';
  }
  apiMonitor.trackRequest('image', 'generateImage');

  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    try {
      const response = await callWithFailover('image', MODEL_IMAGE, IMAGE_FALLBACKS, async (actualModel) => {
        try {
          const res = await ai.models.generateContent({
            model: actualModel,
            contents: { parts: [{ text: `High quality ${type} art: ${prompt}. ${style}. Vibrant colors.` }] },
            config: {
              imageConfig: { aspectRatio: (type === 'background' || type === 'scene') ? "16:9" : "1:1" }
            }
          });
          return res;
        } catch (e: any) {
          // If permission denied (403), do not retry this model
          if (e.status === 403 || e.code === 403) {
              console.warn(`Model ${actualModel} permission denied. Skipping.`);
              throw e;
          }
          // If quota exceeded (429), maybe we should stop trying images for a while?
          if (e.status === 429 || e.code === 429) {
              console.warn(`Model ${actualModel} quota exceeded.`);
              throw e;
          }
          throw e;
        }
      });

      if (response && response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData && part.inlineData.data) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
        }
      }
      return ''; // No image data found, but no error thrown
    } catch (error: any) {
      if (error.status === 429 || error.code === 429 || (error.message && error.message.includes('429'))) {
          // Check if it's a hard quota limit
          if (error.message && (error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED'))) {
              console.warn("Image generation quota exceeded. Disabling further image requests.");
              apiMonitor.reportQuotaExceeded('image');
              return '';
          }

          attempts++;
          if (attempts < maxAttempts) {
              const waitTime = 2000 * Math.pow(2, attempts - 1); // 2s, 4s, 8s
              console.warn(`Image generation 429. Retrying in ${waitTime}ms...`);
              await new Promise(resolve => setTimeout(resolve, waitTime));
              continue;
          }
      }
      console.error("Image generation failed:", error);
      return ''; // Return empty string on failure to prevent app crash
    }
  }
  return '';
};

export const generateGameAsset = async (prompt: string, type: 'sprite' | 'background' | 'enemy' | 'boss') => {
  const check = apiMonitor.canRequest('image');
  if (!check.allowed) return '';
  apiMonitor.trackRequest('image', 'generateGameAsset');

  const aspectRatio = type === 'background' ? "16:9" : "1:1";
  let stylePrompt = "";
  
  switch(type) {
    case 'sprite':
      stylePrompt = "Single pixel art character sprite, side view, white background, dynamic action pose, fantasy style, isolated";
      break;
    case 'enemy':
      stylePrompt = "Single pixel art enemy sprite, side view, white background, menacing, fantasy creature, isolated";
      break;
    case 'boss':
      stylePrompt = "Single large pixel art boss sprite, side view, white background, epic, intimidating, huge scale, isolated";
      break;
    case 'background':
      stylePrompt = "Pixel art 2D side scrolling game background, seamless loop, atmospheric";
      break;
  }

  try {
    const response = await callWithFailover('image', MODEL_IMAGE, IMAGE_FALLBACKS, async (actualModel) => {
      const res = await ai.models.generateContent({
        model: actualModel,
        contents: { parts: [{ text: `${stylePrompt}: ${prompt}. High quality, retro game style.` }] },
        config: {
          imageConfig: { aspectRatio }
        }
      });
      return res;
    });
    
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
  } catch (error: any) {
    if (error.status === 429 || error.code === 429 || (error.message && (error.message.includes('429') || error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')))) {
        console.warn("Game asset generation quota exceeded.");
        apiMonitor.reportQuotaExceeded('image');
    }
    console.error("Game asset generation failed:", error);
  }
  return '';
};

export const analyzeNPCBehavior = async (npc: NPC, player: Player, worldSetting: string, history: string = ""): Promise<NPCBehaviorAnalysis> => {
  const archiveContext = npc.archive ? `\nNPC 背景: ${npc.archive.background}\n秘密: ${npc.archive.secret}\n目標: ${npc.archive.goal}\n性格: ${npc.archive.personalityTraits.join(', ')}` : "";
  const interactionStyleContext = npc.playerInteractionStyle ? `\nNPC 對玩家的印象: "${npc.playerInteractionStyle}"` : "";
  
  const prompt = `
  請深度分析 NPC "${npc.name}" 在當前情境下的行為模式與決策邏輯。
  
  NPC 資訊:
  ${archiveContext}
  ${interactionStyleContext}
  當前好感度: ${npc.affection}
  所屬勢力: ${npc.faction || '無'}
  
  玩家資訊:
  姓名: ${player.name}
  等級: ${player.level}
  聲望: ${player.reputation}
  
  世界觀: ${worldSetting}
  近期劇情: ${history}
  
  任務：
  基於 NPC 的性格、目標、對玩家的印象以及當前情境，分析 NPC 的心理狀態與下一步行動。
  **特別要求：**
  - 請挖掘 NPC 表面行為之下的**潛意識恐懼**或**隱藏動機**。
  - 策略應包含**多層次的博弈**，而非單純的反應。
  
  請輸出以下 JSON 格式（繁體中文）：
  - currentMood: NPC 當前的情緒狀態（例如：表面冷靜但內心恐慌、貪婪中帶著猶豫）。
  - primaryGoal: NPC 在此情境下的首要目標（例如：存活、獲取利益、保護秘密、復仇）。
  - strategy: NPC 為了達成目標採取的策略（例如：虛張聲勢以掩蓋恐懼、假裝無知以試探玩家）。
  - nextAction: NPC 預計採取的具體行動（例如：發起交易、提供任務、逃跑、攻擊）。
  `;

  return generateStructured(MODEL_PRO, "你是一位精通角色心理學與行為邏輯的 AI 分析師。請務必使用繁體中文。", prompt, {
    type: Type.OBJECT,
    properties: {
      currentMood: { type: Type.STRING },
      primaryGoal: { type: Type.STRING },
      strategy: { type: Type.STRING },
      nextAction: { type: Type.STRING }
    },
    required: ["currentMood", "primaryGoal", "strategy", "nextAction"]
  });
};

export const evolveSkill = async (skill: SkillNode, worldSetting: string): Promise<{
    newAffix?: Affix;
    evolvedDescription?: string;
    visualEffect?: string;
    loreSignificance?: string;
}> => {
    const prompt = `
    技能「${skill.name}」已達到新的境界 (Level ${skill.level || 1})。
    原始描述：${skill.description}
    當前詞綴：${skill.affixes?.map(a => a.name).join(', ') || '無'}
    世界觀：${worldSetting}

    請為此技能設計一個「進化」效果。
    這可能是一個新的強力詞綴 (Affix)，或者對技能描述與特效的昇華。
    
    請輸出 JSON：
    - newAffix: (Optional) 新增的詞綴物件 { name, description, effect, rarity, stats }。
    - evolvedDescription: (Optional) 更新後的技能描述，反映其進化。
    - visualEffect: (Optional) 更新後的視覺特效描述。
    - loreSignificance: (Optional) 更新後的世界觀意義。
    `;

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, {
        type: Type.OBJECT,
        properties: {
            newAffix: AffixSchema,
            evolvedDescription: { type: Type.STRING },
            visualEffect: { type: Type.STRING },
            loreSignificance: { type: Type.STRING }
        }
    });
};

export const generateSkillAffix = async (skill: SkillNode, worldSetting: string): Promise<Affix> => {
    const prompt = `
    【技能昇華協議啟動】
    技能名稱：${skill.name}
    當前等級：${skill.level}
    當前詞綴：${skill.affixes?.map(a => a.name).join(', ') || '無'}
    世界觀：${worldSetting}

    請為此技能生成一個全新的、強力的「昇華詞綴 (Ascended Affix)」。
    要求：
    1. 詞綴名稱 (name) 必須帥氣。
    2. 效果 (effect) 必須是對技能機制的強化或質變。
    3. 數值 (stats) 必須顯著提升。
    4. 稀有度 (rarity) 必須是 'epic' 或 'legendary'。

    請輸出符合 Affix 介面的 JSON 物件。
    `;

    return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, AffixSchema);
};

export const generateUniqueSkill = async (playerStats: Stats, unlockedSkills: SkillNode[], worldSetting: string): Promise<StructuredSkill> => {
    const skillsContext = unlockedSkills.map(s => `${s.name} (${s.skillType})`).join(', ');
    const statsContext = Object.entries(playerStats).map(([k, v]) => `${k}: ${v}`).join(', ');

    const chunibyoPrompt = `
    【技能覺醒協議啟動】
    玩家屬性：${statsContext}
    已掌握技能：${skillsContext}
    世界觀：${worldSetting}

    請根據玩家的屬性傾向與已掌握的技能風格，覺醒一個全新的、獨特的「專屬技能 (Unique Skill)」。
    
    【稀有度判定標準 (Rarity Criteria)】
    請根據技能的獨特性與強度判定稀有度：
    - **rare**: 針對玩家屬性特化的強力技能。
    - **epic**: 具備複合效果與華麗視覺的大師級技能。
    - **legendary**: 觸及世界本源或規則的終極技能。

    要求：
    1. 技能名稱 (name) 必須極具特色，符合世界觀。
    2. 技能類型 (skillType) 應補足玩家當前的短板或強化其核心戰術。
    3. 描述 (description) 需包含華麗的視覺效果與戰術用途。
    4. 必須包含 1-2 個與玩家屬性相關的強力詞綴 (affixes)。
    5. 稀有度 (rarity) 必須是 'rare', 'epic' 或 'legendary'，並符合上述標準。
    6. 提供深度的「戰術分析 (tacticalAnalysis)」(請減少使用「因果律」等重複詞彙)、「以太視覺效果 (visualEffect)」與「世界觀意義 (loreSignificance)」。

    請輸出符合 StructuredSkill 介面的 JSON 物件。
    `;

    const normalPrompt = `
    【技能覺醒協議啟動】
    玩家屬性：${statsContext}
    已掌握技能：${skillsContext}
    世界觀：${worldSetting}

    請根據玩家的屬性傾向與已掌握的技能風格，覺醒一個全新的、獨特的「專屬技能 (Unique Skill)」。
    
    【稀有度判定標準 (Rarity Criteria)】
    請根據技能的獨特性與強度判定稀有度：
    - **rare**: 針對玩家屬性特化的強力技能。
    - **epic**: 具備複合效果與華麗視覺的大師級技能。
    - **legendary**: 觸及世界本源或規則的終極技能。

    要求：
    1. 技能名稱 (name) 必須極具特色，符合世界觀。
    2. 技能類型 (skillType) 應補足玩家當前的短板或強化其核心戰術。
    3. 描述 (description) 需包含清晰的視覺效果與戰術用途。
    4. 必須包含 1-2 個與玩家屬性相關的強力詞綴 (affixes)。
    5. 稀有度 (rarity) 必須是 'rare', 'epic' 或 'legendary'，並符合上述標準。
    6. 提供深度的「戰術分析 (tacticalAnalysis)」、「視覺效果 (visualEffect)」與「背景知識 (loreSignificance)」。

    請輸出符合 StructuredSkill 介面的 JSON 物件。
    `;

    const prompt = CHUNIBYO_ENABLED ? chunibyoPrompt : normalPrompt;

    return generateStructured(MODEL_PRO, getSystemInstruction(), prompt, StructuredSkillSchema);
};

export const chatWithNPC = async (npc: NPC, message: string, history: string[], behaviorAnalysis?: NPCBehaviorAnalysis, actionType?: string) => {
  const archiveContext = npc.archive ? `\nNPC 背景: ${npc.archive.background}\n秘密: ${npc.archive.secret}\n目標: ${npc.archive.goal}` : "";
  const interactionStyleContext = npc.playerInteractionStyle ? `\n[重要] NPC 對玩家的印象/互動模式認知: "${npc.playerInteractionStyle}"。請根據此認知調整 NPC 的語氣。` : "";
  const behaviorContext = behaviorAnalysis ? `\n[重要] NPC 行為邏輯分析:\n情緒: ${behaviorAnalysis.currentMood}\n目標: ${behaviorAnalysis.primaryGoal}\n策略: ${behaviorAnalysis.strategy}\n預計行動: ${behaviorAnalysis.nextAction}\n請確保回應與此行為邏輯一致。` : "";
  
  const prompt = `
  NPC: ${npc.name} (所屬派系: ${npc.faction || '無'}, 當前好感: ${npc.affection}, 狀態: ${npc.status})${archiveContext}
  ${interactionStyleContext}
  ${behaviorContext}
  
  Player Action Type: ${actionType || 'General Chat'}
  Player Message: "${message}"
  History: 
  ${history.slice(-5).join('\n')}

  任務：
  1. **情感共鳴分析**：深入分析玩家當前的語氣、用詞與潛在情感。若玩家的話語觸及 NPC 的核心秘密、過往創傷或情感痛點，請展現出相應的情緒波動（如動搖、憤怒、悲傷、欣喜）。
  2. **互動模式更新**：根據玩家的語氣更新 NPC 對玩家的「互動模式認知 (playerInteractionStyle)」。
  3. **動態回應生成**：生成 NPC 的回應，必須反映出 NPC 的個性、對玩家的印象以及當前的行為策略。回應不應只是單純的回答，而應包含 NPC 的情感宣洩或防衛機制。
  4. **特殊事件觸發**：
     - 若玩家行為是 "Ask for Quest" (請求委託)，請嘗試生成一個符合 NPC 目標的任務 (triggeredQuest)。
     - 若玩家行為是 "Threaten" (威脅)：
       - 若判定威脅成功，可給予物品 (givenItem) 但大幅降低好感 (-20 ~ -50)。
       - 若判定威脅失敗，NPC 可能會憤怒並拒絕交流。
       - 若玩家持續威脅或好感度過低，請將 newStatus 設為 'Enemy'。
  5. **關係動態調整**：
     - 若好感度低於 -20，請將 newStatus 設為 'Enemy'；若高於 50，設為 'Ally'；若高於 90，設為 'Lover'。
  6. **視覺控制**：
     - visualMood: 根據回應內容，設定 NPC 的表情情緒 (例如: happy, angry, sad, shy, surprised, neutral, blush)。
     - visualAction: 根據回應內容，設定 NPC 的動作姿態 (例如: waving, arms_crossed, thinking, pointing, holding_chest, crying, laughing)。
  
  Respond in Traditional Chinese.
  `;

  return generateStructured(MODEL_TEXT, "Roleplay accurately in Traditional Chinese using the NPC's archive, affection level, and behavior analysis. Adapt to the player's interaction style.", prompt, {
    type: Type.OBJECT,
    properties: {
      reply: { type: Type.STRING },
      affectionChange: { type: Type.INTEGER },
      newStatus: { type: Type.STRING, description: "Neutral, Ally, Enemy, Lover" },
      memoryUpdate: { type: Type.STRING },
      playerInteractionStyle: { type: Type.STRING, description: "Updated perception of the player's interaction style" },
      visualMood: { type: Type.STRING, description: "happy, angry, sad, shy, surprised, neutral, blush" },
      visualAction: { type: Type.STRING, description: "waving, arms_crossed, thinking, pointing, holding_chest, crying, laughing" },
      triggeredQuest: {
        type: Type.OBJECT,
        nullable: true,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          type: { type: Type.STRING, description: "main, side, or challenge" },
          rewards: {
            type: Type.OBJECT,
            properties: {
              exp: { type: Type.INTEGER },
              gold: { type: Type.INTEGER },
              items: { type: Type.ARRAY, items: { type: Type.STRING } },
              reputation: { type: Type.INTEGER }
            }
          },
          requirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "kill, collect, visit, interact" },
                target: { type: Type.STRING },
                count: { type: Type.INTEGER }
              },
              required: ["type", "target", "count"]
            }
          },
          objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          initialProgress: { type: Type.INTEGER }
        },
        required: ["title", "description", "type"]
      },
      givenItem: {
        type: Type.OBJECT,
        nullable: true,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          type: { type: Type.STRING },
          rarity: { type: Type.STRING },
          quantity: { type: Type.INTEGER },
          affixes: { type: Type.ARRAY, items: AffixSchema }
        },
        required: ["name", "description", "type", "rarity", "quantity"]
      }
    },
    required: ["reply", "playerInteractionStyle", "visualMood", "visualAction"]
  });
};

export const generateCharacterSprite = async (npc: NPC, mood: string, action: string, style: string = "Anime style, high quality, detailed, visual novel tachie") => {
  const check = apiMonitor.canRequest('image');
  if (!check.allowed) return '';
  apiMonitor.trackRequest('image', 'generateCharacterSprite');

  const appearanceDesc = npc.description;
  const prompt = `
    Character: ${npc.name}
    Description: ${appearanceDesc}
    Style Prompt: ${npc.stylePrompt || ''}
    Mood: ${mood}
    Action: ${action}
    Style: ${style}
    View: Full body or knee-up, front facing, isolated on white background.
    High quality, detailed, anime art style.
  `;

  try {
    const response = await callWithFailover('image', MODEL_IMAGE, IMAGE_FALLBACKS, async (actualModel) => {
      const res = await ai.models.generateContent({
        model: actualModel,
        contents: { parts: [{ text: prompt }] },
        config: {
          imageConfig: { aspectRatio: "3:4" } // Portrait for Tachie
        }
      });
      return res;
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
  } catch (error: any) {
    if (error.status === 429 || error.code === 429 || (error.message && (error.message.includes('429') || error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')))) {
        console.warn("Character sprite generation quota exceeded.");
        apiMonitor.reportQuotaExceeded('image');
    }
    console.error("Character sprite generation failed:", error);
  }
  return '';
};

export const generateSceneBackground = async (worldSetting: string, location: string, mood: string, style: string = "Anime background art, high quality, visual novel style") => {
  const check = apiMonitor.canRequest('image');
  if (!check.allowed) return '';
  apiMonitor.trackRequest('image', 'generateSceneBackground');

  const prompt = `
    Location: ${location}
    World Setting: ${worldSetting}
    Mood/Atmosphere: ${mood}
    Style: ${style}
    View: Wide angle, scenic.
    High quality, detailed, anime background art.
  `;

  try {
    const response = await callWithFailover('image', MODEL_IMAGE, IMAGE_FALLBACKS, async (actualModel) => {
      const res = await ai.models.generateContent({
        model: actualModel,
        contents: { parts: [{ text: prompt }] },
        config: {
          imageConfig: { aspectRatio: "16:9" } // Landscape for Background
        }
      });
      return res;
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
  } catch (error: any) {
    if (error.status === 429 || error.code === 429 || (error.message && (error.message.includes('429') || error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')))) {
        console.warn("Scene background generation quota exceeded.");
        apiMonitor.reportQuotaExceeded('image');
    }
    console.error("Scene background generation failed:", error);
  }
  return '';
};

export const giftItemToNPC = async (npc: NPC, item: Item, worldSetting: string) => {
  const archiveContext = npc.archive ? `\nNPC 背景: ${npc.archive.background}\n秘密: ${npc.archive.secret}\n目標: ${npc.archive.goal}` : "";
  const prompt = `
    玩家贈送了物品「${item.name}」給 NPC「${npc.name}」。
    物品描述：${item.description}
    NPC 資訊：${npc.description}${archiveContext}
    當前好感度：${npc.affection}%
    世界觀：${worldSetting}

    請根據 NPC 的性格、背景與物品的價值/意義，生成 NPC 的反應。
    
    請輸出以下 JSON 格式（繁體中文）：
    - reply: NPC 的口頭回應。
    - affectionChange: 好感度變化（整數，通常在 -20 到 +50 之間）。
    - memoryUpdate: 這次互動在 NPC 記憶中的簡短紀錄。
  `;

  return generateStructured(MODEL_TEXT, "你是一位角色扮演大師。請根據物品與 NPC 的契合度給出真實的反應。", prompt, {
    type: Type.OBJECT,
    properties: {
      reply: { type: Type.STRING },
      affectionChange: { type: Type.INTEGER },
      memoryUpdate: { type: Type.STRING }
    },
    required: ["reply", "affectionChange", "memoryUpdate"]
  });
};

export const analyzeNPCRelations = async (npc: NPC, player: Player, allNPCs: NPC[], worldSetting: string, history: string = "") => {
  const localNPCs = allNPCs.filter(n => n.locationId === npc.locationId);
  const localNPCNames = localNPCs.filter(n => n.id !== npc.id).map(n => n.name).join(', ');
  const playerFactions = (player.factions || []).map(f => `${f.factionName}: ${f.score}`).join(', ');
  
  const prompt = `
    請分析以下 NPC 在當前場景社交網中的深度關係：
    主體 NPC：${npc.name} (${npc.faction || '無勢力'})
    玩家在各勢力的聲望：${playerFactions || '無'}
    場景中其他 NPC：${localNPCNames || '無'}
    當前 worldSetting：${worldSetting}
    劇情進度回顧：${history || '尚無紀錄'}

    要求：
    1. 必須考慮當前劇情中發生的事件（例如：NPC 是否在之前的對話中表露過敵意）。
    2. 分析 NPC 之間的潛在衝突、秘密結盟或利益鏈。
    
    請輸出以下 JSON 格式的深度分析（繁體中文）：
    - factionStanding: 該 NPC 在其所屬勢力中的具體地位、立場與潛在的忠誠度疑慮。
    - socialConflict: 與場景中其他 NPC 之間是否存在競爭、仇恨、依賴或暗戀等複雜關係。
    - strategicAdvice: 根據上述關係與當前故事走向，建議玩家應如何以此為切入點與其互動（例如：挑撥、利用特定利益交換、或透過第三方施壓）。
  `;

  return generateStructured(MODEL_PRO, "你是一位精通權謀與社交動力學的策略分析師。請務必使用繁體中文。", prompt, {
    type: Type.OBJECT,
    properties: {
      factionStanding: { type: Type.STRING },
      socialConflict: { type: Type.STRING },
      strategicAdvice: { type: Type.STRING }
    },
    required: ["factionStanding", "socialConflict", "strategicAdvice"]
  });
};

export const chatWithPlayer = async (player: Player, message: string, history: string[], worldSetting: string) => {
  const prompt = `Subconscious conversation. Message: "${message}". Respond in Traditional Chinese.`;
  return generateStructured(MODEL_TEXT, "Player Subconscious in Traditional Chinese.", prompt, {
    type: Type.OBJECT,
    properties: {
      reply: { type: Type.STRING },
      affectionChange: { type: Type.INTEGER }
    },
    required: ["reply"]
  });
};

export const generateNPCArchive = async (npc: NPC, worldSetting: string, history: string = ""): Promise<NPCArchive> => {
  const prompt = `
  請為以下 NPC 撰寫深度的「核心檔案 (Archive)」：
  姓名：${npc.name}
  簡述：${npc.description}
  所屬勢力：${npc.faction || '未知'}
  當前 worldSetting：${worldSetting}
  劇情歷史脈絡：${history}

  要求：
  1. 檔案內容必須與劇情進度與世界觀嚴格一致。
  2. 生成一個與世界觀伏筆相關的「不為人知的秘密」。

  請生成以下 JSON 格式數據（必須使用繁體中文）：
  - background: 詳細的出身背景與過去經歷（約 200 字）。
  - secret: 一個不為人知的驚人秘密。
  - goal: NPC 的終極目標或目前最渴望的事。
  - firstImpression: 玩家第一次見到此人時的感官細節描述。
  - personalityTraits: 3-5 個性格特徵詞（陣列格式）。
  `;

  return generateStructured(MODEL_TEXT, "你是一位深度角色設計師。請務必使用繁體中文創作。", prompt, {
    type: Type.OBJECT,
    properties: {
      background: { type: Type.STRING },
      secret: { type: Type.STRING },
      goal: { type: Type.STRING },
      firstImpression: { type: Type.STRING },
      personalityTraits: { type: Type.ARRAY, items: { type: Type.STRING } }
    },
    required: ["background", "secret", "goal", "firstImpression", "personalityTraits"]
  });
};

export const craftItem = async (ingredients: Item[]): Promise<any> => {
  const prompt = `
  【物品合成協議啟動】
  合成材料：${ingredients.map(i => i.name).join('、')}
  請根據這些素材的物理特性、魔法屬性或象徵意義，推演出一個全新的 RPG 物品。
  
  要求：
  1. 生成 1-3 條符合材料特性的強大詞綴（含數值加成）。
  2. 物品類別必須為：equipment, consumable, material, food, misc。
  3. 若為 equipment，slot 可為：head, neck, body, right_hand, left_hand, feet, accessory, back, waist, charm, support。
  4. 描述應強調合成過程中的以太融合反應。
  5. **物品專屬技能 (Exclusive Skills)**：根據物品稀有度，生成 0-3 個專屬技能。
     - Common: 0 個
     - Rare: 0-1 個
     - Epic: 1-2 個
     - Legendary: 2+ 個
     這些技能必須與物品的主題緊密相關，且強度應高於普通技能。
  6. **詳細描述**：必須生成 visualEffect, originLore, materialComposition, craftingProcess。
  `;
  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      type: { type: Type.STRING },
      slot: { type: Type.STRING, nullable: true },
      rarity: { type: Type.STRING },
      level: { type: Type.INTEGER },
      affixes: { type: Type.ARRAY, items: AffixSchema },
      stats: StatsSchema,
      potionEffect: { type: Type.STRING, nullable: true },
      durability: { type: Type.INTEGER, nullable: true },
      maxDurability: { type: Type.INTEGER, nullable: true },
      nutrition: { type: Type.INTEGER, nullable: true },
      hydration: { type: Type.INTEGER, nullable: true },
      weight: { type: Type.NUMBER },
      setId: { type: Type.STRING, nullable: true },
      binding: { type: Type.STRING },
      craftingRecipe: { type: Type.ARRAY, items: { type: Type.STRING }, nullable: true },
      exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema, nullable: true },
      visualEffect: { type: Type.STRING },
      originLore: { type: Type.STRING },
      materialComposition: { type: Type.STRING },
      craftingProcess: { type: Type.STRING }
    },
    required: ["name", "description", "type", "rarity", "affixes", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const upgradeItem = async (baseItem: Item, material: Item): Promise<any> => {
  const prompt = `請將基底物品「${baseItem.name}」與強化材料「${material.name}」融合，並演化出更高級的詞綴與專屬技能。請務必使用繁體中文。
  若物品稀有度提升，請根據新的稀有度追加 0-2 個物品專屬技能 (Exclusive Skills)。
  **必須重新生成極度中二、華麗的詳細描述，包含：**
  - visualEffect: 發動時的視覺效果 (例如：劍身纏繞著來自深淵的黑炎)。
  - originLore: 歷史意義與世界觀原理 (例如：這是上古神戰中遺落的碎片)。
  - materialComposition: 材質與構造 (例如：由星辰鐵與龍血淬鍊而成)。
  - craftingProcess: 製作難度與工藝 (例如：需在滿月之夜由大宗師鍛造七七四十九天)。
  `;
  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      level: { type: Type.INTEGER },
      rarity: { type: Type.STRING },
      affixes: { type: Type.ARRAY, items: AffixSchema },
      stats: StatsSchema,
      durability: { type: Type.INTEGER, nullable: true },
      maxDurability: { type: Type.INTEGER, nullable: true },
      exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema, nullable: true },
      visualEffect: { type: Type.STRING },
      originLore: { type: Type.STRING },
      materialComposition: { type: Type.STRING },
      craftingProcess: { type: Type.STRING }
    },
    required: ["name", "description", "level", "rarity", "affixes", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const reforgeItem = async (item: Item, worldSetting: string): Promise<any> => {
  const prompt = `
  【物品洗鍊/附魔協議啟動】
  目標物品：${item.name}
  當前描述：${item.description}
  稀有度：${item.rarity}
  世界觀：${worldSetting}

  請為此物品重新生成一組全新的「以太編碼詞綴 (Affixes)」與「物品專屬技能 (Exclusive Skills)」。
  要求：
  1. 詞綴數量與強度需符合稀有度 (${item.rarity})。
  2. 詞綴名稱需華麗且符合世界觀。
  3. 必須包含數值加成 (stats)。
  4. **特殊效果**：請包含條件觸發效果（例如：「生命低於 30% 時，防禦力提升 50%」）或特殊被動（例如：「攻擊時有 10% 機率造成流血」）。
  5. 若物品原本有特殊效果 (potionEffect)，請保留或微調增強。
  6. **物品專屬技能**：根據稀有度重新生成專屬技能。
     - Common: 0 個
     - Rare: 0-1 個
     - Epic: 1-2 個
     - Legendary: 2+ 個
     這些技能只有在裝備此物品時才能使用。
  7. **詳細描述**：必須生成 visualEffect, originLore, materialComposition, craftingProcess。
  `;

  const schema = {
    type: Type.OBJECT,
    properties: {
      affixes: { type: Type.ARRAY, items: AffixSchema },
      stats: StatsSchema,
      potionEffect: { type: Type.STRING, nullable: true },
      exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema, nullable: true },
      visualEffect: { type: Type.STRING },
      originLore: { type: Type.STRING },
      materialComposition: { type: Type.STRING },
      craftingProcess: { type: Type.STRING }
    },
    required: ["affixes", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const reforgeSkill = async (skill: SkillNode, worldSetting: string): Promise<any> => {
  const prompt = `
  【技能洗鍊/重構協議啟動】
  目標技能：${skill.name}
  當前描述：${skill.description}
  類型：${skill.skillType}
  世界觀：${worldSetting}

  請為此技能重新生成一組全新的「以太編碼詞綴 (Affixes)」並微調其屬性。
  要求：
  1. 詞綴數量 1-3 個。
  2. 詞綴名稱需華麗且符合技能特性。
  3. 必須包含數值加成 (stats)。
  4. **技能修正**：請包含技能機制的改變（例如：「冷卻時間 -1 回合」、「射程 +2」、「命中時附加燃燒效果」、「消耗減少 20%」）。
  5. 詞綴效果應顯著增強技能的戰術價值。
  6. 請重新評估技能的傷害類型 (damageType)、元素屬性 (elementType) 與附加狀態 (statusEffect)。
  7. **戰術分析 (tacticalAnalysis)**：請以「古代賢者」或「戰場觀察者」的口吻，使用極度中二、華麗的詞藻（例如：因果律、事象地平線、以太洪流、絕對領域等）來分析此技能的戰術價值、連招潛力與致命破綻。
  8. **以太視覺 (visualEffect)**：極度詳細地描述技能發動時的視覺效果，包含光影、符文、空間扭曲等細節。
  9. **世界觀印記 (loreSignificance)**：闡述此技能在世界觀中的起源、傳說或禁忌，賦予其史詩般的背景。
  請務必使用繁體中文。
  `;

  const schema = {
    type: Type.OBJECT,
    properties: {
      affixes: { type: Type.ARRAY, items: AffixSchema },
      tacticalAnalysis: { type: Type.STRING },
      visualEffect: { type: Type.STRING },
      loreSignificance: { type: Type.STRING },
      damageType: { type: Type.STRING },
      elementType: { type: Type.STRING },
      statusEffect: { type: Type.STRING, nullable: true },
      targetType: { type: Type.STRING },
      scalingFormula: { type: Type.STRING }
    },
    required: ["affixes", "tacticalAnalysis", "visualEffect", "loreSignificance"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateRandomSetup = async (type: 'world' | 'character', currentWorld: string, gender: string, difficulty: string, gameMode: string): Promise<any> => {
  const prompt = `Generate a random ${type} setting for an RPG. 
    Current World context: ${currentWorld}
    Player Gender: ${gender}
    Difficulty: ${difficulty}
    Game Mode: ${gameMode}
    Respond in Traditional Chinese.`;
    
  if (type === 'world') {
    const check = apiMonitor.canRequest('text');
    if (!check.allowed) return "API 限制，無法生成隨機世界。";
    apiMonitor.trackRequest('text', 'generateRandomSetup:world');

    const res = await callWithFailover('text', MODEL_TEXT, TEXT_FALLBACKS, async (actualModel) => {
      const response = await ai.models.generateContent({
        model: actualModel,
        contents: prompt,
        config: { systemInstruction: "Generate a creative world setting in Traditional Chinese. Return only the description string." }
      });
      return response.text;
    });
    return res;
  } else {
    const schema = {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        setting: { type: Type.STRING },
        skills: { type: Type.STRING },
        items: { type: Type.STRING },
        hairstyle: { type: Type.STRING },
        eyeColor: { type: Type.STRING },
        clothingStyle: { type: Type.STRING },
        backgroundStory: { type: Type.STRING },
        traits: { type: Type.STRING },
        stylePrompt: { type: Type.STRING, description: "Art style prompt for image generation (e.g., 'Cyberpunk', 'Watercolor', 'Dark Fantasy')" },
        race: { type: Type.STRING },
        profession: { type: Type.STRING },
        stats: StatsSchema
      },
      required: ["name", "setting", "skills", "items", "hairstyle", "eyeColor", "clothingStyle", "backgroundStory", "traits", "stylePrompt", "race", "profession", "stats"]
    };
    return generateStructured(MODEL_TEXT, "Generate a creative character setting with a unique name, appearance, background, traits, race, profession, and stats in Traditional Chinese.", prompt, schema);
  }
};

export const generateSurpriseMeSetup = async (difficulty: string, gameMode: string, selectedGender: string): Promise<any> => {
  const prompt = `Create a complete RPG setup with a surprise theme. 
    Difficulty: ${difficulty}
    Game Mode: ${gameMode}
    Selected Player Gender: ${selectedGender}.
    Please provide a unique, epic name for the character that fits the selected gender and world.
    Respond in Traditional Chinese.`;
    
  const schema = {
    type: Type.OBJECT,
    properties: {
      world: { type: Type.STRING },
      name: { type: Type.STRING },
      character: { type: Type.STRING },
      skills: { type: Type.STRING },
      items: { type: Type.STRING }
    },
    required: ["world", "name", "character", "skills", "items"]
  };
  return generateStructured(MODEL_TEXT, "You are a creative RPG designer. Surprise the player with a unique theme and legendary character name in Traditional Chinese.", prompt, schema);
};

export const parseInitialSetup = async (worldSetting: string, characterSetting: string, skillsText: string, itemsText: string, player: Player): Promise<any> => {
  const appearanceText = player.appearance ? `外貌：髮型-${player.appearance.hairstyle}, 眼睛-${player.appearance.eyeColor}, 服裝-${player.appearance.clothingStyle}` : "";
  const traitsText = player.traits && player.traits.length > 0 ? `特質：${player.traits.join(', ')}` : "";
  const backgroundText = player.backgroundStory ? `背景故事：${player.backgroundStory}` : "";
  const raceText = player.race ? `種族：${player.race}` : "";
  const professionText = player.profession ? `職業：${player.profession}` : "";

  const prompt = `
  【系統初始化：快速生成協議】
  世界觀：「${worldSetting}」
  角色：「${player.name}」
  描述：「${characterSetting}」
  ${appearanceText}
  ${backgroundText}
  ${traitsText}
  ${raceText}
  ${professionText}
  
  任務：
  1. 解析技能文本：「${skillsText}」。
     - **最高優先級：請務必「完整提取所有」列出的技能，絕對不要遺漏任何一項。**
     - **若文本中包含「生成X個技能」或類似指令，請務必額外生成對應數量的隨機技能並加入列表中。**
     - 僅當文本為空且無生成指令時，才根據角色設定與職業自動生成**足夠數量且無上限**的符合身份的初始技能。
     - 此階段僅需生成基礎資訊（名稱、描述、類型、消耗、稀有度），詳細設定將在後續補完。
  2. 解析物品文本：「${itemsText}」。
     - **最高優先級：請務必「完整提取所有」列出的物品，絕對不要遺漏任何一項。**
     - **若文本中包含「生成X個物品」或類似指令，請務必額外生成對應數量的隨機物品並加入列表中。**
     - 僅當文本為空且無生成指令時，才根據角色設定自動生成**足夠數量且無上限**的初始物品。
     - 此階段僅需生成基礎資訊（名稱、描述、類型、稀有度、數值），詳細設定將在後續補完。
  3. 決定「初始六維屬性」(initialStats)，範圍 5-15。
  4. 決定角色的初始抗性 (resistances) 與弱點 (weaknesses)。

  **特別注意：請勿對生成的技能或物品數量設定任何上限，盡可能豐富地生成內容。**

  請確保所有生成的文本皆為「繁體中文」。
  請快速輸出 JSON。
  `;
  const schema = {
    type: Type.OBJECT,
    properties: {
      initialStats: StatsSchema,
      resistances: { type: Type.ARRAY, items: { type: Type.STRING } },
      weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
      skills: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            skillType: { type: Type.STRING },
            damageType: { type: Type.STRING, description: "slash, pierce, blunt, fire, ice, lightning, holy, dark" },
            elementType: { type: Type.STRING, description: "Neutral, Fire, Water, Wind, Earth, Lightning, Holy, Dark" },
            cooldown: { type: Type.INTEGER },
            manaCost: { type: Type.INTEGER },
            staminaCost: { type: Type.INTEGER },
            targetType: { type: Type.STRING },
            scalingFormula: { type: Type.STRING },
            rarity: { type: Type.STRING, description: "common, rare, epic, legendary" }
          },
          required: ["name", "description", "skillType"]
        }
      },
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            type: { type: Type.STRING },
            quantity: { type: Type.INTEGER },
            slot: { type: Type.STRING, nullable: true },
            rarity: { type: Type.STRING },
            stats: StatsSchema,
            price: { type: Type.INTEGER },
            weight: { type: Type.NUMBER },
            damageType: { type: Type.STRING },
            elementType: { type: Type.STRING },
            exclusiveSkills: { 
              type: Type.ARRAY, 
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  skillType: { type: Type.STRING },
                  damageType: { type: Type.STRING },
                  cooldown: { type: Type.INTEGER },
                  manaCost: { type: Type.INTEGER },
                  rarity: { type: Type.STRING }
                },
                required: ["name", "description", "skillType"]
              }
            }
          },
          required: ["name", "description", "type"]
        }
      }
    },
    required: ["initialStats", "skills", "items"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const enrichGameContent = async (skills: any[], items: any[], worldSetting: string): Promise<{ skills: any[], items: any[] }> => {
    const check = apiMonitor.canRequest('text');
    if (!check.allowed) return { skills, items };
    apiMonitor.trackRequest('text', 'enrichGameContent');

    // Filter items/skills that need enrichment (missing detailed fields)
    // Actually, since we are regenerating them, we can just pass all of them or check for specific fields.
    // For simplicity, let's assume we want to enrich everything that came from parseInitialSetup.
    
    const skillsToEnrich = skills.map(s => ({ name: s.name, description: s.description, type: s.skillType }));
    const itemsToEnrich = items.map(i => ({ name: i.name, description: i.description, type: i.type }));

    if (skillsToEnrich.length === 0 && itemsToEnrich.length === 0) return { skills, items };

    const prompt = `
    【世界細節補完協議】
    世界觀：${worldSetting}

    請為以下「簡易版」的技能與物品生成完整的「史詩級詳細設定」。
    
    技能列表：
    ${JSON.stringify(skillsToEnrich)}

    物品列表：
    ${JSON.stringify(itemsToEnrich)}

    要求：
    1. **技能補完**：
       - 生成 **tacticalAnalysis** (戰術分析)：以「古代賢者」口吻分析。
       - 生成 **visualEffect** (以太視覺)：極度詳細的視覺描述。
       - 生成 **loreSignificance** (世界觀印記)：起源與傳說。
       - 生成 **affixes** (詞綴)：1-2 個強力詞綴。
       - **重新評估稀有度 (rarity)**：根據技能強度與獨特性，給予 common/rare/epic/legendary 評價。
    
    2. **物品補完**：
       - 生成 **visualEffect** (視覺效果)。
       - 生成 **originLore** (起源傳說)。
       - 生成 **materialComposition** (材質構造)。
       - 生成 **craftingProcess** (製作工藝)。
       - 生成 **affixes** (詞綴)：1-2 個強力詞綴。
       - **生成專屬技能 (exclusiveSkills)**：根據物品稀有度，生成 1-3 個與該物品綁定的專屬技能 (SkillNode)。
         - Common: 1 個
         - Rare: 1-2 個
         - Epic: 2-3 個
         - Legendary: 3 個以上
       - **重新評估稀有度 (rarity)**：根據物品強度與獨特性，給予 common/rare/epic/legendary 評價。

    請輸出 JSON，包含兩個陣列：enrichedSkills 和 enrichedItems。
    順序必須與輸入列表一致。
    `;

    const schema = {
        type: Type.OBJECT,
        properties: {
            enrichedSkills: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        tacticalAnalysis: { type: Type.STRING },
                        visualEffect: { type: Type.STRING },
                        loreSignificance: { type: Type.STRING },
                        affixes: { type: Type.ARRAY, items: AffixSchema },
                        rarity: { type: Type.STRING, enum: ['common', 'rare', 'epic', 'legendary'] }
                    },
                    required: ["tacticalAnalysis", "visualEffect", "loreSignificance", "affixes", "rarity"]
                }
            },
            enrichedItems: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        visualEffect: { type: Type.STRING },
                        originLore: { type: Type.STRING },
                        materialComposition: { type: Type.STRING },
                        craftingProcess: { type: Type.STRING },
                        affixes: { type: Type.ARRAY, items: AffixSchema },
                        exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema },
                        rarity: { type: Type.STRING, enum: ['common', 'rare', 'epic', 'legendary'] }
                    },
                    required: ["visualEffect", "originLore", "materialComposition", "craftingProcess", "affixes", "exclusiveSkills", "rarity"]
                }
            }
        },
        required: ["enrichedSkills", "enrichedItems"]
    };

    try {
        const result = await generateStructured(MODEL_PRO, getSystemInstruction(), prompt, schema);
        
        // Merge results back
        const finalSkills = skills.map((s, index) => {
            const enriched = result.enrichedSkills?.[index];
            if (!enriched) return s;
            return { ...s, ...enriched };
        });

        const finalItems = items.map((i, index) => {
            const enriched = result.enrichedItems?.[index];
            if (!enriched) return i;
            return { ...i, ...enriched };
        });

        return { skills: finalSkills, items: finalItems };

    } catch (e) {
        console.error("Enrichment failed", e);
        return { skills, items };
    }
};

export const generateIntroStory = async (gameState: GameState): Promise<any> => {
  const player = gameState.player;
  const appearanceText = player.appearance ? `外貌：${player.appearance.hairstyle}, ${player.appearance.eyeColor}眼睛, ${player.appearance.clothingStyle}` : "";
  const traitsText = player.traits && player.traits.length > 0 ? `特質：${player.traits.join(', ')}` : "";

  const prompt = `
  【遊戲開始 (GAME START)】
  世界觀設定: ${gameState.worldSetting}
  玩家角色: ${player.name} (${player.gender})
  ${appearanceText}
  ${traitsText}
  背景故事: ${player.backgroundStory}
  
  請撰寫一段引人入勝的開場劇情（約 150-200 字）。
  要求：
  1. **輕小說風格**：使用生動的感官描寫（視覺、聽覺、氣味）來構建場景氛圍。
  2. **代入感**：從玩家的第一人稱視角或緊貼玩家的第三人稱視角出發。
  3. **劇情鉤子**：立即引入一個懸念、危機或神秘事件，引導玩家進入冒險。
  4. **生成初始主線任務**：必須與玩家的背景故事或當前危機緊密相關。
  
  請同時生成 7 個行動選項，分別對應不同的性格特質 (Impulsive, Smart, Funny, etc.)。
  請務必以繁體中文回應。
  `;
  
  const schema = {
    type: Type.OBJECT,
    properties: {
      narrative: { type: Type.STRING },
      sceneDescription: { type: Type.STRING },
      options: {
        type: Type.OBJECT,
        properties: {
          impulsive: { type: Type.STRING },
          smart: { type: Type.STRING },
          funny: { type: Type.STRING },
          characteristic1: { type: Type.STRING },
          characteristic2: { type: Type.STRING },
          characteristic3: { type: Type.STRING },
          characteristic4: { type: Type.STRING },
        },
        required: ["impulsive", "smart", "funny", "characteristic1", "characteristic2", "characteristic3", "characteristic4"],
      },
      newQuests: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            type: { type: Type.STRING, enum: ["main", "side", "challenge"] },
            rewards: {
              type: Type.OBJECT,
              properties: {
                exp: { type: Type.INTEGER },
                gold: { type: Type.INTEGER },
                items: { type: Type.ARRAY, items: { type: Type.STRING } },
                reputation: { type: Type.INTEGER }
              }
            },
            requirements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, enum: ["kill", "collect", "visit", "interact"] },
                  target: { type: Type.STRING },
                  count: { type: Type.INTEGER }
                },
                required: ["type", "target", "count"]
              }
            },
            objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            initialProgress: { type: Type.INTEGER }
          },
          required: ["title", "description", "type", "requirements"]
        }
      }
    },
    required: ["narrative", "sceneDescription", "options", "newQuests"]
  };
  
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};



export const generateSkillBranches = async (skill: SkillNode, characterSkills: string): Promise<any[]> => {
  const prompt = `
  技能突破協議啟動！
  
  原技能：「${skill.name}」(等級 5)
  原描述：${skill.description}
  角色當前技能樹脈絡：${characterSkills}

  請演化出「剛好 3 個」更高級、更強大的進階技能變體，並附帶強大的進化詞綴。
  每個變體都應該有獨特的戰術定位 (tacticalAnalysis)、傷害類型 (damageType) 與元素屬性 (elementType)。
  必須描述施放時的「以太視覺效果 (visualEffect)」。
  必須說明該技能在世界觀中的「傳承或意義 (loreSignificance)」。
  請務必使用繁體中文。
  `;
  
  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        description: { type: Type.STRING },
        skillType: { type: Type.STRING },
        affixes: { type: Type.ARRAY, items: AffixSchema },
        cooldown: { type: Type.INTEGER },
        manaCost: { type: Type.INTEGER },
        staminaCost: { type: Type.INTEGER },
        damageType: { type: Type.STRING },
        elementType: { type: Type.STRING },
        statusEffect: { type: Type.STRING, nullable: true },
        tacticalAnalysis: { type: Type.STRING },
        visualEffect: { type: Type.STRING },
        loreSignificance: { type: Type.STRING },
        targetType: { type: Type.STRING },
        scalingFormula: { type: Type.STRING }
      },
      required: ["name", "description", "skillType", "affixes", "tacticalAnalysis", "visualEffect", "loreSignificance"]
    }
  };
  const res = await generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
  return Array.isArray(res) ? res : [];
};

export const generateCheatItem = async (itemName: string): Promise<any> => {
  const prompt = `Generate a legendary RPG item named "${itemName}" with overpowered affixes. Categorize it correctly as equipment, consumable, material, or food.
  Must include:
  - visualEffect: A description of the visual effects when cast.
  - originLore: The item's significance in the world's lore.
  - materialComposition: The item's material composition.
  - craftingProcess: The item's crafting process.
  - exclusiveSkills: 1-3 overpowered exclusive skills.
  `;
  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      type: { type: Type.STRING },
      slot: { type: Type.STRING, nullable: true },
      rarity: { type: Type.STRING },
      affixes: { type: Type.ARRAY, items: AffixSchema },
      stats: StatsSchema,
      potionEffect: { type: Type.STRING, nullable: true },
      durability: { type: Type.INTEGER, nullable: true },
      maxDurability: { type: Type.INTEGER, nullable: true },
      price: { type: Type.INTEGER },
      quantity: { type: Type.INTEGER },
      exclusiveSkills: { type: Type.ARRAY, items: StructuredSkillSchema, nullable: true },
      visualEffect: { type: Type.STRING },
      originLore: { type: Type.STRING },
      materialComposition: { type: Type.STRING },
      craftingProcess: { type: Type.STRING }
    },
    required: ["name", "description", "type", "rarity", "affixes", "visualEffect", "originLore", "materialComposition", "craftingProcess"]
  };
  return generateStructured(MODEL_PRO, getSystemInstruction(), prompt, schema);
};

export const generateCheatSkill = async (skillName: string): Promise<any> => {
  const prompt = `
  Generate an overpowered RPG skill named "${skillName}" with god-tier affixes.
  Must include:
  - visualEffect: A description of the visual effects when cast.
  - loreSignificance: The skill's significance in the world's lore.
  Tag it as passive or active correctly.
  Respond in Traditional Chinese.
  `;
  const schema = StructuredSkillSchema;
  return generateStructured(MODEL_PRO, getSystemInstruction(), prompt, schema);
};

export const generateNewNPC = async (worldSetting: string, locationName: string, overrides: { name?: string, description?: string, faction?: string, desiredSkills?: string, rarity?: string } = {}, history: string = ""): Promise<any> => {
  const check = apiMonitor.canRequest('text');
  if (!check.allowed) throw new Error(check.reason);
  apiMonitor.trackRequest('text', 'generateNewNPC');

  const prompt = `
  在 "${locationName}" 生成一個 RPG NPC。
  背景："${worldSetting}"
  劇情："${history}"

  玩家要求：
  - 姓名: ${overrides.name || '隨機'}
  - 描述: ${overrides.description || '隨機'}
  - 勢力: ${overrides.faction || '隨機'}
  - 技能方向: ${overrides.desiredSkills || '隨機'}
  - 稀有度: ${overrides.rarity || '隨機'}

  要求：
  1. NPC 必須有符合背景的專屬技能組。
  2. 包含戰鬥 AI 設定 (aiConfig)。
  3. 包含初始物品欄 (inventory)，類型限於: equipment, consumable, material, food, misc。
  4. 數值 (stats) 必須包含 perception。
  5. 設定稀有度 (rarity)，必須是 'common', 'rare', 'epic', 'legendary' 之一。
  6. 語言：繁體中文。
  `;
  
  const schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      description: { type: Type.STRING },
      initialAffection: { type: Type.INTEGER },
      faction: { type: Type.STRING },
      stats: StatsSchema,
      rarity: { type: Type.STRING, enum: ['common', 'rare', 'epic', 'legendary'] },
      resistances: { type: Type.ARRAY, items: { type: Type.STRING } },
      weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
      skills: { 
          type: Type.ARRAY,
          items: StructuredSkillSchema
      },
      aiConfig: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, description: "Basic, Aggressive, Defensive, Tactical, Healer, Boss" },
          aggroRange: { type: Type.INTEGER },
          fleeThreshold: { type: Type.INTEGER },
          healThreshold: { type: Type.INTEGER },
          specialSkillChance: { type: Type.NUMBER },
          phases: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                triggerHpPercentage: { type: Type.INTEGER },
                name: { type: Type.STRING },
                dialogue: { type: Type.STRING },
                newSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                statMultipliers: StatsSchema
              },
              required: ["triggerHpPercentage", "name"]
            }
          }
        },
        required: ["type"]
      },
      inventory: {
          type: Type.ARRAY,
          items: {
              type: Type.OBJECT,
              properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  type: { type: Type.STRING, description: "equipment, consumable, material, food, misc" },
                  rarity: { type: Type.STRING },
                  quantity: { type: Type.INTEGER },
                  slot: { type: Type.STRING, nullable: true },
                  affixes: { type: Type.ARRAY, items: AffixSchema },
                  stats: StatsSchema,
                  price: { type: Type.INTEGER }
              },
              required: ["name", "description", "type", "rarity", "quantity"]
          }
      }
    },
    required: ["name", "description", "initialAffection", "stats", "skills", "inventory", "aiConfig"]
  };
  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateCharacterBreakdown = async (description: string, worldSetting: string): Promise<string> => {
  const prompt = `Detailed character breakdown sheet for: ${description}. World: ${worldSetting}. Show different expressions, equipment details, and character profile. Anime high quality concept art.`;
  return generateImage(prompt, 'portrait');
};

export const generateLearnableSkills = async (npc: NPC, worldSetting: string, playerLevel: number): Promise<LearnableSkill[]> => {
  const prompt = `
  【導師技能傳承協議啟動】
  請為 NPC "${npc.name}" 生成 2-3 個玩家可以向其學習的技能。
  
  NPC 身份背景：${npc.archive?.background || npc.description}
  NPC 專長：${Array.isArray(npc.skills) ? npc.skills.map(s => s.name).join(', ') : (npc.skills || '未知')}
  世界觀背景：${worldSetting}
  玩家當前等級：${playerLevel}
  
  要求：
  1. **技能設計**：技能必須符合 NPC 的身份與專長。
  2. **學習代價 (Cost)**：為每個技能設定合理的學習代價。代價可以包含：
     - 金幣 (gold)
     - 特定物品 (items) - 例如材料或藥水
     - 好感度要求 (affectionRequired)
  3. **平衡性**：代價應與技能強度及玩家等級相匹配。
  
  請輸出符合 LearnableSkill 介面的 JSON 陣列。
  `;

  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        skill: StructuredSkillSchema,
        cost: {
          type: Type.OBJECT,
          properties: {
            gold: { type: Type.INTEGER, nullable: true },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemName: { type: Type.STRING },
                  quantity: { type: Type.INTEGER }
                },
                required: ["itemName", "quantity"]
              },
              nullable: true
            },
            affectionRequired: { type: Type.INTEGER, nullable: true }
          }
        }
      },
      required: ["skill", "cost"]
    }
  };

  return generateStructured(MODEL_TEXT, getSystemInstruction(), prompt, schema);
};

export const generateWorldEvent = async (gameState: GameState): Promise<{ narrative: string }> => {
  const history = gameState.logs.slice(-5).map(l => l.text).join('\n');
  const prompt = `
  基於以下遊戲狀態生成一個隨機的小型世界事件 (World Event) 的「核心描述」：
  
  當前世界觀: ${gameState.worldSetting}
  當前位置: ${gameState.currentLocation.name} (${gameState.currentLocation.description})
  當前時間: Day ${gameState.gameTime.day} ${gameState.gameTime.hour}:${gameState.gameTime.minute}
  天氣/氛圍: ${gameState.currentLocation.atmosphere}
  玩家狀態: ${gameState.player.name} (Level ${gameState.player.level})
  近期歷史: ${history}
  
  請生成一個與當前環境、時間或玩家近期行為相關的突發事件概念。
  例如：
  - 夜晚森林中遇到迷路的精靈。
  - 城鎮中聽到吟遊詩人的傳說。
  - 暴風雨中發現避難的商人。
  - 戰鬥後發現敵人的遺落物。
  
  只需返回事件的敘述文本 (narrative)，不需要選項。
  `;

  const schema = {
    type: Type.OBJECT,
    properties: {
      narrative: { type: Type.STRING, description: "事件的描述" }
    },
    required: ["narrative"]
  };

  return generateStructured(MODEL_TEXT, "你是一位擅長創造隨機遭遇的地下城主。", prompt, schema);
};

export const generateVoxelMapHTML = async (name: string, description: string): Promise<string> => {
  const check = apiMonitor.canRequest('text');
  if (!check.allowed) return '<html><body>API limit reached. Cannot generate map.</body></html>';
  apiMonitor.trackRequest('text', 'generateVoxelMapHTML');

  const prompt = `Create a standalone HTML file using Three.js that visualizes a 3D voxel-style scene for the location: "${name}" (${description}). 
    The scene should have blocks representing the environment. Include basic orbital controls. 
    Make it look like a diorama. Return ONLY the HTML code.`;
    
  const res = await callWithFailover('text', MODEL_PRO, TEXT_FALLBACKS, async (actualModel) => {
    const response = await ai.models.generateContent({
      model: actualModel,
      contents: prompt,
      config: { systemInstruction: "You are a creative web developer and 3D artist. Write high-quality Three.js code in a single HTML file." }
    });
    return response.text;
  });
  return res || '<html><body>Failed to generate map scene</body></html>';
};
