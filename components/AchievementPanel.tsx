import React from 'react';
import { Achievement, AchievementReward } from '../types';
import { Award, Lock, Calendar, Sword, Heart, Zap, Coins, Map, Skull, Crown, Hammer, Star, Shield, Book, Flag, Backpack, CheckCircle, Gift, ArrowUpCircle, Flame, Droplets, Wind, Mountain, CloudLightning, Sun, Moon, Snowflake, Ghost, UserPlus, Users, HeartHandshake, Frown, Scroll, Dices, AlertTriangle, CheckCheck, Trophy, Sparkles } from 'lucide-react';

export const ACHIEVEMENTS_DATA: { id: string; title: string; description: string; icon: string; reward: AchievementReward }[] = [
    { id: 'first_step', title: '旅程的開始', description: '完成第一次行動。', icon: 'Star', reward: { type: 'gold', value: 100 } },
    { id: 'social_star', title: '萬人迷', description: '與任意 NPC 的好感度達到 100。', icon: 'Heart', reward: { type: 'skill_point', value: 1 } },
    { id: 'skill_master', title: '技藝巔峰', description: '將任意技能提升至等級 5 (大師)。', icon: 'Zap', reward: { type: 'stat', value: 2, statName: 'intelligence' } },
    { id: 'rich_man', title: '第一桶金', description: '持有金幣超過 5000 G。', icon: 'Coins', reward: { type: 'item', value: 'lucky-coin', itemName: '幸運金幣' } },
    { id: 'explorer', title: '開拓者', description: '探索過 5 個不同的地點。', icon: 'Map', reward: { type: 'stat', value: 2, statName: 'endurance' } },
    { id: 'survivor', title: '死裡逃生', description: '在 HP 低於 10% 的情況下贏得戰鬥。', icon: 'Skull', reward: { type: 'stat', value: 2, statName: 'luck' } },
    { id: 'legendary_hero', title: '傳說之人', description: '獲得一件傳說級 (Legendary) 物品。', icon: 'Crown', reward: { type: 'gold', value: 10000 } },
    { id: 'crafter', title: '造物主', description: '成功合成或重構一件物品。', icon: 'Hammer', reward: { type: 'item', value: 'crafting-material-pack', itemName: '工匠素材包' } },
    { id: 'full_gear', title: '全副武裝', description: '同時裝備頭部、身體、腿部、主手與副手/飾品。', icon: 'Shield', reward: { type: 'stat', value: 2, statName: 'endurance' } },
    { id: 'polymath', title: '博學多聞', description: '解鎖 8 個不同的技能。', icon: 'Book', reward: { type: 'skill_point', value: 2 } },
    { id: 'faction_leader', title: '派系領袖', description: '在任意派系聲望達到 500 點。', icon: 'Flag', reward: { type: 'gold', value: 2000 } },
    { id: 'hoarder', title: '倉鼠症', description: '背包中持有超過 20 件物品。', icon: 'Backpack', reward: { type: 'item', value: 'bag-expansion', itemName: '背包擴充卷軸' } },
    { id: 'quest_master', title: '任務達人', description: '完成 3 個任務。', icon: 'CheckCircle', reward: { type: 'gold', value: 500 } },
    { id: 'level_5', title: '初出茅廬', description: '達到等級 5。', icon: 'ArrowUpCircle', reward: { type: 'stat', value: 1, statName: 'strength' } },
    { id: 'level_10', title: '獨當一面', description: '達到等級 10。', icon: 'ArrowUpCircle', reward: { type: 'stat', value: 2, statName: 'agility' } },
    { id: 'level_20', title: '英雄崛起', description: '達到等級 20。', icon: 'ArrowUpCircle', reward: { type: 'skill_point', value: 3 } },
    { id: 'level_50', title: '傳奇誕生', description: '達到等級 50。', icon: 'Crown', reward: { type: 'skill_point', value: 5 } },
    { id: 'millionaire', title: '百萬富翁', description: '持有金幣超過 100,000 G。', icon: 'Coins', reward: { type: 'title', value: 'title-tycoon', itemName: '稱號：大富豪' } },
    { id: 'globetrotter', title: '環遊世界', description: '探索過 20 個不同的地點。', icon: 'Map', reward: { type: 'item', value: 'teleport-stone', itemName: '傳送石' } },
    { id: 'monster_hunter', title: '魔物獵人', description: '擊殺 10 隻怪物。', icon: 'Sword', reward: { type: 'gold', value: 200 } },
    { id: 'slayer', title: '屠戮者', description: '擊殺 50 隻怪物。', icon: 'Sword', reward: { type: 'stat', value: 2, statName: 'strength' } },
    { id: 'boss_killer', title: '弒神者', description: '擊敗一個 Boss 級敵人。', icon: 'Skull', reward: { type: 'item', value: 'boss-soul', itemName: 'Boss 之魂' } },
    { id: 'skill_novice', title: '技能新手', description: '解鎖 3 個技能。', icon: 'Zap', reward: { type: 'gold', value: 100 } },
    { id: 'skill_expert', title: '技能專家', description: '解鎖 15 個技能。', icon: 'Zap', reward: { type: 'skill_point', value: 2 } },
    { id: 'combo_novice', title: '連擊入門', description: '成功發動一次技能連擊。', icon: 'Sparkles', reward: { type: 'gold', value: 150 } },
    { id: 'combo_master', title: '連擊大師', description: '成功發動 100 次技能連擊。', icon: 'Sparkles', reward: { type: 'stat', value: 3, statName: 'agility' } },
    { id: 'critical_striker', title: '致命一擊', description: '發動一次暴擊。', icon: 'Zap', reward: { type: 'gold', value: 50 } },
    { id: 'dodge_master', title: '幻影步', description: '成功閃避一次攻擊。', icon: 'Wind', reward: { type: 'gold', value: 50 } },
    { id: 'tank', title: '銅牆鐵壁', description: '累計承受 1000 點傷害。', icon: 'Shield', reward: { type: 'stat', value: 2, statName: 'endurance' } },
    { id: 'glass_cannon', title: '玻璃大砲', description: '單次攻擊造成超過 1000 點傷害。', icon: 'Flame', reward: { type: 'stat', value: 2, statName: 'strength' } },
    { id: 'alchemist', title: '煉金術士', description: '製作 10 瓶藥水。', icon: 'Droplets', reward: { type: 'item', value: 'alchemy-kit', itemName: '高級煉金工具' } },
    { id: 'chef', title: '特級廚師', description: '烹飪 10 道料理。', icon: 'Flame', reward: { type: 'item', value: 'chef-hat', itemName: '廚師帽' } },
    { id: 'blacksmith', title: '鍛造大師', description: '鍛造 10 件裝備。', icon: 'Hammer', reward: { type: 'item', value: 'rare-ore', itemName: '稀有礦石' } },
    { id: 'pet_owner', title: '鏟屎官', description: '獲得一隻寵物。', icon: 'Ghost', reward: { type: 'item', value: 'pet-food', itemName: '高級寵物糧' } },
    { id: 'pet_trainer', title: '訓練師', description: '將寵物提升至等級 10。', icon: 'Ghost', reward: { type: 'stat', value: 2, statName: 'charisma' } },
    { id: 'social_butterfly', title: '社交名流', description: '結識 10 位 NPC。', icon: 'UserPlus', reward: { type: 'stat', value: 1, statName: 'charisma' } },
    { id: 'heartbreaker', title: '萬人迷', description: '與 3 位 NPC 的好感度達到 100。', icon: 'HeartHandshake', reward: { type: 'title', value: 'title-charmer', itemName: '稱號：萬人迷' } },
    { id: 'nemesis', title: '全民公敵', description: '與一位 NPC 的好感度降至 -100。', icon: 'Frown', reward: { type: 'stat', value: 2, statName: 'strength' } },
    { id: 'bookworm', title: '書蟲', description: '閱讀 10 篇傳說條目。', icon: 'Book', reward: { type: 'stat', value: 1, statName: 'intelligence' } },
    { id: 'historian', title: '歷史學家', description: '收集所有傳說條目。', icon: 'Scroll', reward: { type: 'title', value: 'title-historian', itemName: '稱號：歷史學家' } },
    { id: 'gambler', title: '賭徒', description: '贏得一次擲骰檢定。', icon: 'Dices', reward: { type: 'gold', value: 50 } },
    { id: 'lucky_star', title: '幸運星', description: '擲出大成功 (Critical Success)。', icon: 'Star', reward: { type: 'stat', value: 1, statName: 'luck' } },
    { id: 'unlucky', title: '倒霉蛋', description: '擲出大失敗 (Critical Failure)。', icon: 'AlertTriangle', reward: { type: 'item', value: 'clover', itemName: '四葉草' } },
    { id: 'completionist', title: '完美主義者', description: '完成所有主線任務。', icon: 'CheckCheck', reward: { type: 'title', value: 'title-savior', itemName: '稱號：救世主' } },
    { id: 'collector', title: '收藏家', description: '收集 50 種不同的物品。', icon: 'Backpack', reward: { type: 'item', value: 'storage-chest', itemName: '魔法儲物箱' } },
    { id: 'speedster', title: '神速', description: '敏捷屬性達到 50。', icon: 'Wind', reward: { type: 'skill_point', value: 1 } },
    { id: 'genius', title: '天才', description: '智力屬性達到 50。', icon: 'Zap', reward: { type: 'skill_point', value: 1 } },
    { id: 'hercules', title: '大力士', description: '力量屬性達到 50。', icon: 'Hammer', reward: { type: 'skill_point', value: 1 } },
    { id: 'immortal', title: '不死之身', description: '耐力屬性達到 50。', icon: 'Shield', reward: { type: 'skill_point', value: 1 } },
    { id: 'lucky_dog', title: '幸運兒', description: '幸運屬性達到 50。', icon: 'Star', reward: { type: 'skill_point', value: 1 } }
];

interface AchievementPanelProps {
    unlockedAchievements: Achievement[];
    onClose?: () => void;
    onClaimReward: (achievementId: string) => void;
}

export const AchievementPanel: React.FC<AchievementPanelProps> = ({ unlockedAchievements, onClose, onClaimReward }) => {
    
    const getIcon = (iconName: string) => {
        switch(iconName) {
            case 'Sword': return <Sword size={24} />;
            case 'Heart': return <Heart size={24} />;
            case 'Zap': return <Zap size={24} />;
            case 'Coins': return <Coins size={24} />;
            case 'Map': return <Map size={24} />;
            case 'Skull': return <Skull size={24} />;
            case 'Crown': return <Crown size={24} />;
            case 'Hammer': return <Hammer size={24} />;
            case 'Star': return <Star size={24} />;
            case 'Shield': return <Shield size={24} />;
            case 'Book': return <Book size={24} />;
            case 'Flag': return <Flag size={24} />;
            case 'Backpack': return <Backpack size={24} />;
            case 'CheckCircle': return <CheckCircle size={24} />;
            case 'ArrowUpCircle': return <ArrowUpCircle size={24} />;
            case 'Flame': return <Flame size={24} />;
            case 'Droplets': return <Droplets size={24} />;
            case 'Wind': return <Wind size={24} />;
            case 'Mountain': return <Mountain size={24} />;
            case 'CloudLightning': return <CloudLightning size={24} />;
            case 'Sun': return <Sun size={24} />;
            case 'Moon': return <Moon size={24} />;
            case 'Snowflake': return <Snowflake size={24} />;
            case 'Ghost': return <Ghost size={24} />;
            case 'UserPlus': return <UserPlus size={24} />;
            case 'Users': return <Users size={24} />;
            case 'HeartHandshake': return <HeartHandshake size={24} />;
            case 'Frown': return <Frown size={24} />;
            case 'Scroll': return <Scroll size={24} />;
            case 'Dices': return <Dices size={24} />;
            case 'AlertTriangle': return <AlertTriangle size={24} />;
            case 'CheckCheck': return <CheckCheck size={24} />;
            case 'Trophy': return <Trophy size={24} />;
            case 'Sparkles': return <Sparkles size={24} />;
            default: return <Award size={24} />;
        }
    };

    const sortedAchievements = [...ACHIEVEMENTS_DATA].sort((a, b) => {
        const aUnlocked = unlockedAchievements.find(ua => ua.id === a.id);
        const bUnlocked = unlockedAchievements.find(ub => ub.id === b.id);

        // Sort order: Unlocked & Unclaimed -> Unlocked & Claimed -> Locked
        if (aUnlocked && !aUnlocked.rewardClaimed && (!bUnlocked || bUnlocked.rewardClaimed)) return -1;
        if ((!aUnlocked || aUnlocked.rewardClaimed) && bUnlocked && !bUnlocked.rewardClaimed) return 1;
        
        if (aUnlocked && !bUnlocked) return -1;
        if (!aUnlocked && bUnlocked) return 1;
        
        return 0;
    });

    const unlockedCount = unlockedAchievements.length;
    const totalCount = ACHIEVEMENTS_DATA.length;
    const progress = (unlockedCount / totalCount) * 100;

    const renderReward = (reward: AchievementReward) => {
        switch (reward.type) {
            case 'gold': return <span className="text-yellow-400 flex items-center gap-1"><Coins size={12} /> {reward.value} G</span>;
            case 'skill_point': return <span className="text-cyan-400 flex items-center gap-1"><Zap size={12} /> {reward.value} SP</span>;
            case 'stat': return <span className="text-green-400 flex items-center gap-1"><ArrowUpCircle size={12} /> +{reward.value} {reward.statName}</span>;
            case 'item': return <span className="text-purple-400 flex items-center gap-1"><Gift size={12} /> {reward.itemName}</span>;
            case 'title': return <span className="text-orange-400 flex items-center gap-1"><Crown size={12} /> {reward.itemName}</span>;
            default: return null;
        }
    };

    return (
        <div className="h-full flex flex-col gap-6 p-4 animate-fade-in">
            <div className="bg-slate-900/80 p-6 rounded-[2rem] border border-yellow-500/30 shadow-lg shrink-0">
                <div className="flex justify-between items-end mb-2">
                    <h2 className="text-2xl font-black text-yellow-400 uppercase tracking-widest flex items-center gap-3">
                        <Award size={28} /> 成就系統
                    </h2>
                    <span className="text-xl font-mono font-bold text-yellow-200">{unlockedCount} / {totalCount}</span>
                </div>
                <div className="h-3 bg-slate-950 rounded-full overflow-hidden border border-white/10 shadow-inner">
                    <div 
                        className="h-full bg-gradient-to-r from-yellow-600 to-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.5)] transition-all duration-1000" 
                        style={{ width: `${progress}%` }}
                    ></div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar grid grid-cols-1 md:grid-cols-2 gap-4 pb-20">
                {sortedAchievements.map(achievement => {
                    const unlocked = unlockedAchievements.find(ua => ua.id === achievement.id);
                    const isClaimed = unlocked?.rewardClaimed;

                    return (
                        <div 
                            key={achievement.id} 
                            className={`p-5 rounded-3xl border flex items-center gap-5 transition-all relative overflow-hidden group ${unlocked ? 'bg-yellow-900/20 border-yellow-500/40 shadow-[0_0_20px_rgba(234,179,8,0.1)]' : 'bg-slate-900/40 border-white/5 opacity-60 grayscale'}`}
                        >
                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 border-2 shadow-lg ${unlocked ? 'bg-gradient-to-br from-yellow-600 to-orange-600 border-yellow-300 text-white' : 'bg-slate-800 border-slate-700 text-slate-500'}`}>
                                {unlocked ? getIcon(achievement.icon) : <Lock size={24} />}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className={`text-lg font-black uppercase tracking-tight mb-1 ${unlocked ? 'text-yellow-100' : 'text-slate-500'}`}>
                                    {achievement.title}
                                </h3>
                                <p className="text-xs font-serif italic text-slate-400 leading-relaxed mb-2">
                                    {achievement.description}
                                </p>
                                
                                <div className="flex items-center justify-between mt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold bg-slate-950/50 px-2 py-1 rounded-lg border border-white/10">
                                        <span className="text-slate-400 uppercase text-[10px]">獎勵:</span>
                                        {renderReward(achievement.reward)}
                                    </div>

                                    {unlocked && (
                                        <div className="flex items-center gap-2">
                                            {!isClaimed ? (
                                                <button 
                                                    onClick={() => onClaimReward(achievement.id)}
                                                    className="px-3 py-1 bg-yellow-500 hover:bg-yellow-400 text-slate-900 text-xs font-bold rounded-full shadow-lg transition-all active:scale-95 animate-pulse"
                                                >
                                                    領取獎勵
                                                </button>
                                            ) : (
                                                <span className="text-[10px] font-mono text-green-400 uppercase tracking-widest flex items-center gap-1">
                                                    <CheckCircle size={10} /> 已領取
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {unlocked && (
                                    <div className="mt-2 flex items-center gap-1 text-[9px] font-mono text-yellow-500/60 uppercase tracking-widest">
                                        <Calendar size={10} />
                                        {new Date(unlocked.unlockedAt).toLocaleDateString()} 解鎖
                                    </div>
                                )}
                            </div>
                            {unlocked && !isClaimed && (
                                <div className="absolute top-0 right-0 p-10 bg-yellow-500/10 blur-2xl rounded-full pointer-events-none group-hover:bg-yellow-500/20 transition-colors"></div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
