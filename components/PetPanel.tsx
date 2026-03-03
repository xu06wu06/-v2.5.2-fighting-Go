import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    Heart, Sword, Shield, Zap, Brain, Activity, 
    Sparkles, Utensils, Moon, Sun, Star, 
    ChevronRight, ChevronLeft, ChevronDown, ChevronUp, Award, Crown,
    Dna, Fingerprint, RefreshCcw, Hand,
    Gamepad2, Compass, ArrowUpCircle, Loader2, X, Package, Shirt, Gem
} from 'lucide-react';
import { Pet, GameState, Stats, PetEquipmentSlots, Item } from '../types';
import * as GeminiService from '../services/geminiService';


interface PetPanelProps {
    gameState: GameState;
    onUpdateGameState: (newState: Partial<GameState>) => void;
}

export const PetPanel: React.FC<PetPanelProps> = ({ gameState, onUpdateGameState }) => {
    const [selectedPetId, setSelectedPetId] = useState<string | null>(gameState.activePetId || (gameState.pets.length > 0 ? gameState.pets[0].id : null));
    const [isGenerating, setIsGenerating] = useState(false);
    const [interactionLog, setInteractionLog] = useState<string[]>([]);
    const [viewMode, setViewMode] = useState<'stats' | 'skills' | 'training' | 'equipment'>('stats');
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [showCreationModal, setShowCreationModal] = useState(false);
    const [creationMode, setCreationMode] = useState<'random' | 'custom'>('random');
    const [customPrompt, setCustomPrompt] = useState('');
    
    // Equipment State
    const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<keyof PetEquipmentSlots | null>(null);
    const [isRenaming, setIsRenaming] = useState(false);
    const [newName, setNewName] = useState('');

    const selectedPet = gameState.pets.find(p => p.id === selectedPetId);

    const handleEquip = (itemId: string) => {
        if (!selectedPet || !selectedSlot) return;
        
        const updatedPets = gameState.pets.map(p => {
            if (p.id === selectedPet.id) {
                // Ensure equipment object exists
                const currentEquipment = p.equipment || { accessory: null, charm: null, support: null };
                return {
                    ...p,
                    equipment: {
                        ...currentEquipment,
                        [selectedSlot]: itemId
                    }
                };
            }
            return p;
        });

        onUpdateGameState({ pets: updatedPets });
        setEquipmentModalOpen(false);
        setSelectedSlot(null);
    };

    const handleUnequip = (slot: keyof PetEquipmentSlots) => {
        if (!selectedPet) return;

        const updatedPets = gameState.pets.map(p => {
            if (p.id === selectedPet.id) {
                const currentEquipment = p.equipment || { accessory: null, charm: null, support: null };
                return {
                    ...p,
                    equipment: {
                        ...currentEquipment,
                        [slot]: null
                    }
                };
            }
            return p;
        });

        onUpdateGameState({ pets: updatedPets });
    };

    const getAvailableItems = (slot: keyof PetEquipmentSlots) => {
        // Filter items that match the slot and are not equipped by player or other pets
        // Note: We assume items with 'accessory' slot can go to pet 'accessory' slot.
        // 'charm' and 'support' are new slots.
        
        const playerEquippedIds = Object.values(gameState.player.equipment);
        const petEquippedIds = gameState.pets.flatMap(p => p.equipment ? Object.values(p.equipment) : []);
        
        return gameState.inventory.filter(item => {
            const isEquipped = playerEquippedIds.includes(item.id) || petEquippedIds.includes(item.id);
            if (isEquipped) return false;

            // Slot matching logic
            if (slot === 'accessory') return item.slot === 'accessory';
            if (slot === 'charm') return item.slot === 'charm';
            if (slot === 'support') return item.slot === 'support';
            
            return false;
        });
    };

    const renderPetEquipSlot = (slot: keyof PetEquipmentSlots, label: string, icon: React.ReactNode) => {
        if (!selectedPet) return null;
        const equipment = selectedPet.equipment || { accessory: null, charm: null, support: null };
        const equippedItemId = equipment[slot];
        const equippedItem = equippedItemId ? gameState.inventory.find(i => i.id === equippedItemId) : null;

        return (
            <div className="flex items-center gap-3 sm:gap-4 p-3 bg-slate-950/50 rounded-2xl border border-slate-800">
                <div 
                    className={`w-12 h-12 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center border-2 transition-all cursor-pointer relative group shrink-0 ${equippedItem ? 'border-cyan-500/50 bg-slate-900' : 'border-slate-800 border-dashed hover:border-slate-600 bg-slate-900/50'}`}
                    onClick={() => { setSelectedSlot(slot); setEquipmentModalOpen(true); }}
                >
                    {equippedItem ? (
                        <img src={equippedItem.iconUrl} className="w-full h-full object-cover rounded-lg" />
                    ) : (
                        <div className="text-slate-600 group-hover:text-slate-400 transition-colors">{icon}</div>
                    )}
                    {equippedItem && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); handleUnequip(slot); }}
                            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-widest mb-1 truncate">{label}</div>
                    {equippedItem ? (
                        <div>
                            <div className="text-xs sm:text-sm font-bold text-cyan-400 truncate">{equippedItem.name}</div>
                            <div className="text-[10px] text-slate-400 line-clamp-1">{equippedItem.description}</div>
                        </div>
                    ) : (
                        <div className="text-xs sm:text-sm text-slate-600 italic">未裝備</div>
                    )}
                </div>
                <button 
                    onClick={() => { setSelectedSlot(slot); setEquipmentModalOpen(true); }}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] sm:text-xs font-bold transition-colors shrink-0 whitespace-nowrap"
                >
                    {equippedItem ? '更換' : '裝備'}
                </button>
            </div>
        );
    };

    const petsRef = useRef(gameState.pets);

    useEffect(() => {
        petsRef.current = gameState.pets;
    }, [gameState.pets]);

    const handleGeneratePet = async () => {
        setIsGenerating(true);
        setShowCreationModal(false); // Close modal on start
        try {
            // 1. Generate Pet Data (Text) - Fast
            const promptToSend = creationMode === 'custom' ? customPrompt : undefined;
            const newPet = await GeminiService.generatePet(
                gameState.worldSetting, 
                gameState.player.level, 
                gameState.currentLocation,
                promptToSend
            );
            
            // 2. Update State Immediately (Show Pet without Image)
            const petsWithNew = [...petsRef.current, newPet];
            onUpdateGameState({ pets: petsWithNew });
            setSelectedPetId(newPet.id);
            setInteractionLog(prev => [`發現了新的夥伴：${newPet.name}！(正在繪製肖像...)`, ...prev]);
            
            // Unlock UI immediately
            setIsGenerating(false);

            // 3. Generate Image in Background - Slow
            const imagePrompt = `Fantasy creature, ${newPet.type}, ${newPet.rarity}, ${newPet.description}, ${newPet.personality}, cute, detailed, masterpiece`;
            
            GeminiService.generateImage(imagePrompt, 'portrait', 'Anime Light Novel Style').then(imageUrl => {
                if (!imageUrl) return;
                
                // Update the specific pet with the generated image
                // Use ref to get the latest state to avoid race conditions
                const currentPets = petsRef.current;
                const updatedPets = currentPets.map(p => p.id === newPet.id ? { ...p, avatarUrl: imageUrl } : p);
                onUpdateGameState({ pets: updatedPets });
                setInteractionLog(prev => [`${newPet.name} 的肖像繪製完成！`, ...prev]);
            }).catch(e => {
                console.error("Background image generation failed:", e);
            });

        } catch (error) {
            console.error("Failed to generate pet:", error);
            setInteractionLog(prev => ["尋找夥伴失敗，請稍後再試。", ...prev]);
            setIsGenerating(false);
        }
    };

    const handleTrainPet = async (type: string) => {
        if (!selectedPet || isGenerating) return;
        setIsGenerating(true);
        try {
            const result = await GeminiService.trainPet(selectedPet, type, gameState.worldSetting);
            
            // Update pet stats
            const updatedPet = { ...selectedPet };
            updatedPet.exp += result.expGained;
            updatedPet.mood = result.moodChange;
            
            // Apply stat gains
            if (result.statsGained) {
                Object.entries(result.statsGained).forEach(([key, value]) => {
                    const k = key as keyof Stats;
                    if (updatedPet.stats[k] !== undefined) {
                        updatedPet.stats[k] = (updatedPet.stats[k] || 0) + (value as number);
                    }
                });
            }

            // Level up logic
            if (updatedPet.exp >= updatedPet.maxExp) {
                updatedPet.level += 1;
                updatedPet.exp -= updatedPet.maxExp;
                updatedPet.maxExp = Math.floor(updatedPet.maxExp * 1.2);
                setInteractionLog(prev => [`${updatedPet.name} 升級了！等級 ${updatedPet.level}`, ...prev]);
            }

            // Update game state
            const updatedPets = gameState.pets.map(p => p.id === updatedPet.id ? updatedPet : p);
            onUpdateGameState({ pets: updatedPets });
            setInteractionLog(prev => [result.narrative, ...prev]);

        } catch (error) {
            console.error("Training failed:", error);
        }
        setIsGenerating(false);
    };

    const handleDeployPet = (petId: string) => {
        const isCurrentlyDeployed = gameState.activePetId === petId;
        const newActiveId = isCurrentlyDeployed ? null : petId;
        
        const updatedPets = gameState.pets.map(p => ({
            ...p,
            isDeployed: p.id === newActiveId
        }));
        
        onUpdateGameState({ 
            pets: updatedPets,
            activePetId: newActiveId
        });
    };

    const handleRename = () => {
        if (!selectedPet || !newName.trim()) return;
        
        const updatedPets = gameState.pets.map(p => p.id === selectedPet.id ? { ...p, name: newName.trim() } : p);
        onUpdateGameState({ pets: updatedPets });
        setIsRenaming(false);
        setNewName('');
        setInteractionLog(prev => [`${selectedPet.name} 更名為 ${newName.trim()}`, ...prev]);
    };

    const getRarityColor = (rarity: string) => {
        switch (rarity) {
            case 'legendary': return 'text-yellow-400 border-yellow-500/50 bg-yellow-950/30';
            case 'epic': return 'text-purple-400 border-purple-500/50 bg-purple-950/30';
            case 'rare': return 'text-blue-400 border-blue-500/50 bg-blue-950/30';
            default: return 'text-slate-400 border-slate-500/50 bg-slate-950/30';
        }
    };

    const getGrowthColor = (grade: string) => {
        switch (grade) {
            case 'S': return 'text-yellow-400';
            case 'A': return 'text-purple-400';
            case 'B': return 'text-blue-400';
            case 'C': return 'text-green-400';
            default: return 'text-slate-400';
        }
    };

    const getPetTotalStats = (pet: Pet) => {
        const totalStats = { ...pet.stats };
        const bonuses: Partial<Stats> = {};

        if (pet.equipment) {
            Object.values(pet.equipment).forEach(itemId => {
                if (!itemId) return;
                const item = gameState.inventory.find(i => i.id === itemId);
                if (item && item.stats) {
                    Object.entries(item.stats).forEach(([key, value]) => {
                         const k = key as keyof Stats;
                         totalStats[k] = (totalStats[k] || 0) + (value as number);
                         bonuses[k] = (bonuses[k] || 0) + (value as number);
                    });
                }
            });
        }
        return { totalStats, bonuses };
    };

    const { totalStats, bonuses } = selectedPet ? getPetTotalStats(selectedPet) : { totalStats: {} as Stats, bonuses: {} as Partial<Stats> };

    return (
        <div className="h-full flex flex-col md:flex-row gap-4 md:gap-6 p-2 md:p-6 bg-slate-950 text-slate-200 overflow-hidden font-sans">
            {/* Sidebar: Pet List */}
            <div className={`flex flex-col gap-4 shrink-0 transition-all duration-300 ${isSidebarOpen ? 'w-full md:w-80 h-[35vh] md:h-auto' : 'w-full md:w-20 h-auto md:h-auto'}`}>
                <div className="flex justify-between items-center mb-2 px-2 md:px-0">
                    <h2 className={`text-xl md:text-2xl font-black uppercase tracking-widest text-white flex items-center gap-2 ${!isSidebarOpen && 'hidden md:flex md:scale-0'}`}>
                        <Crown size={24} className="text-amber-500"/> <span className="whitespace-nowrap">靈獸契約</span>
                    </h2>
                    <div className="flex gap-2">
                        <button 
                            onClick={() => setShowCreationModal(true)}
                            disabled={isGenerating}
                            className={`p-2 rounded-full bg-cyan-600/20 text-cyan-400 hover:bg-cyan-600 hover:text-white transition-all border border-cyan-500/30 ${!isSidebarOpen && 'hidden'}`}
                            title="尋找新夥伴"
                        >
                            {isGenerating ? <Loader2 className="animate-spin" size={20}/> : <RefreshCcw size={20}/>}
                        </button>
                        <button 
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                        >
                            {isSidebarOpen ? (
                                <>
                                    <ChevronLeft size={20} className="hidden md:block"/>
                                    <ChevronUp size={20} className="md:hidden"/>
                                </>
                            ) : (
                                <>
                                    <ChevronRight size={20} className="hidden md:block"/>
                                    <ChevronDown size={20} className="md:hidden"/>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {isSidebarOpen && (
                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2 pb-2">
                        {gameState.pets.length === 0 ? (
                            <div className="text-center p-8 border-2 border-dashed border-slate-800 rounded-3xl text-slate-600">
                                <p className="text-sm">尚未締結任何契約</p>
                                <p className="text-xs mt-2">點擊上方按鈕尋找夥伴</p>
                            </div>
                        ) : (
                            gameState.pets.map(pet => (
                                <motion.div
                                    key={pet.id}
                                    layoutId={`pet-card-${pet.id}`}
                                    onClick={() => setSelectedPetId(pet.id)}
                                    className={`relative p-3 rounded-2xl border-2 cursor-pointer transition-all group overflow-hidden ${selectedPetId === pet.id ? 'border-cyan-500 bg-cyan-950/20' : 'border-slate-800 bg-slate-900/40 hover:border-slate-600'}`}
                                >
                                    <div className="flex items-center gap-3 relative z-10">
                                        <div className={`w-12 md:w-14 h-12 md:h-14 rounded-xl overflow-hidden border-2 shrink-0 ${selectedPetId === pet.id ? 'border-cyan-400' : 'border-slate-700'}`}>
                                            {pet.avatarUrl ? (
                                                <img src={pet.avatarUrl} className="w-full h-full object-cover"/>
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                                    <Loader2 size={20} className="animate-spin text-cyan-500/50"/>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-center mb-1">
                                                <h3 className={`font-bold truncate text-sm md:text-base ${selectedPetId === pet.id ? 'text-white' : 'text-slate-300'}`}>{pet.name}</h3>
                                                {pet.isDeployed && <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded border border-green-500/30 whitespace-nowrap">出戰中</span>}
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                                <span className={`px-1.5 rounded text-[10px] font-black uppercase ${getRarityColor(pet.rarity)}`}>{pet.rarity}</span>
                                                <span>Lv.{pet.level}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {selectedPetId === pet.id && (
                                        <motion.div 
                                            layoutId="active-glow"
                                            className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-transparent pointer-events-none"
                                        />
                                    )}
                                </motion.div>
                            ))
                        )}
                    </div>
                )}
            </div>

            {/* Main Content: Selected Pet Details */}
            <div className="flex-1 flex flex-col relative rounded-2xl md:rounded-[2.5rem] overflow-hidden border border-slate-800 bg-slate-900/50 backdrop-blur-sm min-h-0">
                {selectedPet ? (
                    <>
                        {/* Header / Visuals */}
                        <div className="relative h-48 md:h-80 w-full shrink-0 group">
                            <div className="absolute inset-0 bg-slate-950 flex items-center justify-center overflow-hidden">
                                {selectedPet.avatarUrl ? (
                                    <img src={selectedPet.avatarUrl} className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-700"/>
                                ) : (
                                    <div className="flex flex-col items-center gap-4 opacity-50 animate-pulse">
                                         <Loader2 size={48} className="animate-spin text-cyan-500"/>
                                         <span className="text-xs font-black uppercase tracking-widest text-cyan-500">靈魂具現中...</span>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent"/>
                            </div>
                            
                            <div className="absolute bottom-0 left-0 right-0 p-4 md:p-8 flex flex-col md:flex-row justify-between items-end gap-4 z-10">
                                <div className="w-full md:w-auto">
                                    <div className="flex items-center gap-2 md:gap-3 mb-2 flex-wrap">
                                        <span className={`px-2 md:px-3 py-1 rounded-full text-[10px] md:text-xs font-black uppercase tracking-widest border backdrop-blur-md ${getRarityColor(selectedPet.rarity)}`}>
                                            {selectedPet.type} • {selectedPet.rarity}
                                        </span>
                                        <span className="px-2 md:px-3 py-1 rounded-full bg-black/40 border border-white/10 text-slate-300 text-[10px] md:text-xs backdrop-blur-md flex items-center gap-1">
                                            <Fingerprint size={12}/> {selectedPet.personality}
                                        </span>
                                    </div>
                                    <h1 className="text-3xl md:text-6xl font-black text-white tracking-tighter uppercase drop-shadow-2xl truncate w-full">
                                        {selectedPet.name}
                                    </h1>
                                </div>
                                
                                <div className="flex gap-3 w-full md:w-auto">
                                    <button 
                                        onClick={() => handleDeployPet(selectedPet.id)}
                                        className={`flex-1 md:flex-none justify-center px-4 md:px-6 py-2 md:py-3 rounded-xl md:rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg backdrop-blur-md flex items-center gap-2 text-xs md:text-sm ${selectedPet.isDeployed ? 'bg-red-500/20 border-red-500 text-red-400 hover:bg-red-500 hover:text-white' : 'bg-cyan-500/20 border-cyan-500 text-cyan-400 hover:bg-cyan-500 hover:text-white'}`}
                                    >
                                        {selectedPet.isDeployed ? <><ArrowUpCircle size={16} className="rotate-180"/> 召回</> : <><ArrowUpCircle size={16}/> 出戰</>}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Content Tabs */}
                        <div className="flex-1 overflow-hidden flex flex-col">
                            <div className="flex border-b border-white/5 px-4 md:px-8 overflow-x-auto no-scrollbar shrink-0">
                                <button onClick={() => setViewMode('stats')} className={`py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm font-bold uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${viewMode === 'stats' ? 'border-cyan-500 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>屬性</button>
                                <button onClick={() => setViewMode('skills')} className={`py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm font-bold uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${viewMode === 'skills' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>技能</button>
                                <button onClick={() => setViewMode('training')} className={`py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm font-bold uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${viewMode === 'training' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>訓練</button>
                                <button onClick={() => setViewMode('equipment')} className={`py-3 md:py-4 px-4 md:px-6 text-xs md:text-sm font-bold uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${viewMode === 'equipment' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>裝備</button>
                            </div>

                            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8">
                                <AnimatePresence mode="wait">
                                    {viewMode === 'stats' && (
                                        <motion.div 
                                            key="stats"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="grid grid-cols-1 md:grid-cols-2 gap-8"
                                        >
                                            <div className="space-y-6">
                                                <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm">
                                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Activity size={16}/> 基礎狀態</h3>
                                                    <div className="space-y-4">
                                                        <div className="space-y-1">
                                                            <div className="flex justify-between text-xs font-bold uppercase">
                                                                <span className="text-slate-400 flex items-center gap-1"><Award size={12}/> Experience</span>
                                                                <span className="text-cyan-400">{selectedPet.exp} / {selectedPet.maxExp}</span>
                                                            </div>
                                                            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                                <div className="h-full bg-cyan-500" style={{ width: `${Math.min(100, (selectedPet.exp / selectedPet.maxExp) * 100)}%` }}/>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <div className="flex justify-between text-xs font-bold uppercase">
                                                                <span className="text-slate-400 flex items-center gap-1"><Heart size={12}/> Affection</span>
                                                                <span className="text-pink-400">{selectedPet.affection} / {selectedPet.maxAffection}</span>
                                                            </div>
                                                            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                                <div className="h-full bg-pink-500" style={{ width: `${Math.min(100, (selectedPet.affection / selectedPet.maxAffection) * 100)}%` }}/>
                                                            </div>
                                                        </div>
                                                        
                                                        <div className="grid grid-cols-1 gap-3 pt-2">
                                                            <div className="space-y-1">
                                                                <div className="flex justify-between text-xs font-bold uppercase">
                                                                    <span className="text-slate-400 flex items-center gap-1"><Utensils size={12}/> Hunger</span>
                                                                    <span className="text-orange-400">{selectedPet.hunger} / 100</span>
                                                                </div>
                                                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                                    <div className="h-full bg-orange-500" style={{ width: `${Math.min(100, selectedPet.hunger)}%` }}/>
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <div className="flex justify-between text-xs font-bold uppercase">
                                                                    <span className="text-slate-400 flex items-center gap-1"><Zap size={12}/> Energy</span>
                                                                    <span className="text-yellow-400">{selectedPet.energy} / 100</span>
                                                                </div>
                                                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                                    <div className="h-full bg-yellow-500" style={{ width: `${Math.min(100, selectedPet.energy)}%` }}/>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center justify-between p-2 rounded-xl bg-black/20 border border-white/5">
                                                                <span className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1"><Activity size={12}/> Mood</span>
                                                                <span className="text-sm font-bold text-white">{selectedPet.mood}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm">
                                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Dna size={16}/> 成長潛力</h3>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        {Object.entries(selectedPet.growthPotential).map(([stat, grade]) => (
                                                            <div key={stat} className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                                                                <span className="text-xs font-bold uppercase text-slate-400">{stat.substring(0,3)}</span>
                                                                <span className={`text-xl font-black font-serif ${getGrowthColor(grade as string)}`}>{grade}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm flex flex-col">
                                                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Activity size={16}/> 戰鬥屬性</h3>
                                                <div className="flex-1 grid grid-cols-2 gap-x-8 gap-y-4 content-start">
                                                    {Object.entries(totalStats).map(([key, value]) => {
                                                        const bonus = bonuses[key as keyof Stats] || 0;
                                                        return (
                                                            <div key={key} className="flex justify-between items-center border-b border-white/5 pb-2">
                                                                <span className="text-xs font-bold uppercase text-slate-500">{key}</span>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-lg font-mono font-bold text-white">{value}</span>
                                                                    {bonus > 0 && <span className="text-xs font-bold text-emerald-400">(+{bonus})</span>}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div className="mt-6 pt-6 border-t border-white/10">
                                                    <div className={`relative transition-all duration-300 ${isDescriptionExpanded ? '' : 'max-h-24 overflow-hidden'}`}>
                                                        <p className="text-sm text-slate-400 italic font-serif leading-relaxed">
                                                            "{selectedPet.description}"
                                                        </p>
                                                        {!isDescriptionExpanded && (
                                                            <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-slate-900/90 to-transparent pointer-events-none"/>
                                                        )}
                                                    </div>
                                                    <button 
                                                        onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                                                        className="mt-2 text-xs text-cyan-500 hover:text-cyan-400 flex items-center gap-1 font-bold uppercase tracking-widest"
                                                    >
                                                        {isDescriptionExpanded ? <><ChevronUp size={12}/> 收起描述</> : <><ChevronDown size={12}/> 展開完整描述</>}
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {viewMode === 'skills' && (
                                        <motion.div 
                                            key="skills"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="space-y-8"
                                        >
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                {selectedPet.skills.map((skill, idx) => (
                                                    <div key={idx} className="p-6 rounded-3xl bg-slate-900/60 border border-slate-700 hover:border-purple-500/50 transition-all group">
                                                        <div className="flex items-start gap-4 mb-4">
                                                            <div className="w-12 h-12 rounded-xl bg-purple-900/20 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:text-white group-hover:bg-purple-500 transition-all">
                                                                <Zap size={24}/>
                                                            </div>
                                                            <div>
                                                                <h4 className="text-lg font-black text-white uppercase">{skill.name}</h4>
                                                                <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest bg-purple-950/40 px-2 py-0.5 rounded border border-purple-500/20">{skill.skillType}</span>
                                                            </div>
                                                        </div>
                                                        <p className="text-xs text-slate-400 leading-relaxed mb-4">{skill.description}</p>
                                                        {skill.tacticalAnalysis && (
                                                            <div className="text-[10px] text-slate-500 italic border-l-2 border-purple-500/30 pl-3">
                                                                {skill.tacticalAnalysis}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            {selectedPet.affixes.length > 0 && (
                                                <div>
                                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Sparkles size={16}/> 天賦特性</h3>
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                        {selectedPet.affixes.map((affix, idx) => (
                                                            <div key={idx} className={`p-4 rounded-2xl border bg-opacity-10 ${getRarityColor(affix.rarity)}`}>
                                                                <div className="font-bold text-sm mb-1">{affix.name}</div>
                                                                <div className="text-xs opacity-80">{affix.effect}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}

                                    {viewMode === 'training' && (
                                        <motion.div 
                                            key="training"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="grid grid-cols-1 md:grid-cols-3 gap-8 h-full"
                                        >
                                            <div className="md:col-span-2 space-y-6">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <button 
                                                        onClick={() => handleTrainPet('Physical Training')}
                                                        disabled={isGenerating}
                                                        className="p-6 rounded-3xl bg-red-900/20 border border-red-500/30 hover:bg-red-900/40 transition-all text-left group"
                                                    >
                                                        <div className="flex items-center gap-3 mb-2 text-red-400 group-hover:text-red-300">
                                                            <Sword size={24}/>
                                                            <span className="font-black uppercase tracking-widest">體能訓練</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500">提升力量與耐力，消耗大量體力。</p>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleTrainPet('Agility Drill')}
                                                        disabled={isGenerating}
                                                        className="p-6 rounded-3xl bg-emerald-900/20 border border-emerald-500/30 hover:bg-emerald-900/40 transition-all text-left group"
                                                    >
                                                        <div className="flex items-center gap-3 mb-2 text-emerald-400 group-hover:text-emerald-300">
                                                            <Activity size={24}/>
                                                            <span className="font-black uppercase tracking-widest">敏捷特訓</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500">提升速度與閃避，需要高度專注。</p>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleTrainPet('Mental Exercise')}
                                                        disabled={isGenerating}
                                                        className="p-6 rounded-3xl bg-blue-900/20 border border-blue-500/30 hover:bg-blue-900/40 transition-all text-left group"
                                                    >
                                                        <div className="flex items-center gap-3 mb-2 text-blue-400 group-hover:text-blue-300">
                                                            <Brain size={24}/>
                                                            <span className="font-black uppercase tracking-widest">心智磨練</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500">提升智力與感知，消耗精神力。</p>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleTrainPet('Play')}
                                                        disabled={isGenerating}
                                                        className="p-6 rounded-3xl bg-pink-900/20 border border-pink-500/30 hover:bg-pink-900/40 transition-all text-left group"
                                                    >
                                                        <div className="flex items-center gap-3 mb-2 text-pink-400 group-hover:text-pink-300">
                                                            <Heart size={24}/>
                                                            <span className="font-black uppercase tracking-widest">玩耍互動</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500">大幅提升好感度與心情，恢復少量壓力。</p>
                                                    </button>
                                                </div>

                                                <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 h-64 overflow-y-auto custom-scrollbar">
                                                    <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4 sticky top-0 bg-slate-950 pb-2 border-b border-slate-800">互動日誌</h3>
                                                    <div className="space-y-3">
                                                        {interactionLog.map((log, i) => (
                                                            <div key={i} className="text-xs text-slate-400 border-l-2 border-slate-800 pl-3 py-1">
                                                                {log}
                                                            </div>
                                                        ))}
                                                        {interactionLog.length === 0 && (
                                                            <div className="text-center text-slate-600 text-xs py-8 italic">暫無互動記錄</div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-slate-900/50 rounded-3xl p-6 border border-slate-800 flex flex-col items-center justify-center text-center space-y-4">
                                                <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center text-slate-600">
                                                    <Gamepad2 size={40}/>
                                                </div>
                                                <div>
                                                    <h4 className="font-black text-white uppercase tracking-widest mb-1">探險模式</h4>
                                                    <p className="text-xs text-slate-500">派遣寵物進行獨立探索 (Coming Soon)</p>
                                                </div>
                                                <button disabled className="px-6 py-2 rounded-xl bg-slate-800 text-slate-500 text-xs font-bold uppercase cursor-not-allowed">
                                                    未解鎖
                                                </button>
                                            </div>
                                        </motion.div>
                                    )}
                                    {viewMode === 'equipment' && (
                                        <motion.div 
                                            key="equipment"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="space-y-6"
                                        >
                                            <div className="bg-slate-900/50 p-6 rounded-3xl border border-slate-800">
                                                <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                                                    <Package size={16} /> 靈獸裝備槽位
                                                </h3>
                                                
                                                <div className="grid grid-cols-1 gap-4">
                                                    {renderPetEquipSlot('accessory', '飾品 (Accessory)', <Gem size={20} />)}
                                                    {renderPetEquipSlot('charm', '護符 (Charm)', <Sparkles size={20} />)}
                                                    {renderPetEquipSlot('support', '輔助道具 (Support)', <Package size={20} />)}
                                                </div>
                                            </div>
                                            
                                            <div className="bg-slate-900/50 p-6 rounded-3xl border border-slate-800">
                                                 <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                    <Shirt size={16} /> 外觀自訂
                                                </h3>
                                                <p className="text-xs text-slate-400 mb-4">為您的靈獸更換造型或重新生成外觀。</p>
                                                
                                                {isRenaming ? (
                                                    <div className="flex gap-2 mb-4">
                                                        <input 
                                                            type="text" 
                                                            value={newName}
                                                            onChange={(e) => setNewName(e.target.value)}
                                                            placeholder="輸入新名字..."
                                                            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                                                            autoFocus
                                                            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                                                        />
                                                        <button onClick={handleRename} className="px-4 py-2 bg-cyan-600 text-white rounded-xl text-xs font-bold hover:bg-cyan-500 transition-colors">確認</button>
                                                        <button onClick={() => setIsRenaming(false)} className="px-4 py-2 bg-slate-800 text-slate-400 rounded-xl text-xs font-bold hover:bg-slate-700 transition-colors">取消</button>
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-4">
                                                         <button onClick={() => { setIsRenaming(true); setNewName(selectedPet.name); }} className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors border border-slate-700">
                                                            重命名
                                                         </button>
                                                         <button className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors border border-slate-700 opacity-50 cursor-not-allowed">
                                                            重新生成外觀 (開發中)
                                                         </button>
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-4">
                        <Compass size={64} className="opacity-20"/>
                        <p className="text-sm font-black uppercase tracking-widest opacity-50">選擇或尋找你的靈獸夥伴</p>
                    </div>
                )}
            </div>

            {/* Creation Modal */}
            <AnimatePresence>
                {showCreationModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"
                        >
                            <div className="flex justify-between items-center p-6 border-b border-slate-800">
                                <h3 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
                                    <Sparkles className="text-cyan-400" /> 靈獸召喚儀式
                                </h3>
                                <button 
                                    onClick={() => setShowCreationModal(false)}
                                    className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            
                            <div className="p-6 space-y-6">
                                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                                    <button
                                        onClick={() => setCreationMode('random')}
                                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${creationMode === 'random' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
                                    >
                                        隨機召喚 (Random)
                                    </button>
                                    <button
                                        onClick={() => setCreationMode('custom')}
                                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${creationMode === 'custom' ? 'bg-cyan-900/30 text-cyan-400 shadow-sm border border-cyan-500/20' : 'text-slate-500 hover:text-slate-300'}`}
                                    >
                                        定向召喚 (Custom)
                                    </button>
                                </div>

                                <div className="min-h-[120px]">
                                    {creationMode === 'random' ? (
                                        <div className="text-center py-8 text-slate-400 space-y-2">
                                            <Compass size={48} className="mx-auto opacity-20 mb-4" />
                                            <p className="text-sm">感應周圍環境的靈力流動...</p>
                                            <p className="text-xs opacity-60">將隨機召喚一隻符合當前區域生態的靈獸。</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-cyan-400 uppercase tracking-widest block">召喚咒文 (Prompt)</label>
                                            <textarea
                                                value={customPrompt}
                                                onChange={(e) => setCustomPrompt(e.target.value)}
                                                placeholder="描述你想要召喚的靈獸特徵... (例如：一隻全身燃燒著藍色火焰的幼狼，性格孤傲，擅長冰火雙重魔法)"
                                                className="w-full h-32 bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-300 focus:outline-none focus:border-cyan-500/50 transition-colors resize-none placeholder:text-slate-700"
                                            />
                                            <p className="text-[10px] text-slate-500 flex items-center gap-1">
                                                <Sparkles size={10} /> AI 將根據你的描述生成獨特的靈獸。
                                            </p>
                                        </div>
                                    )}
                                </div>

                                <button
                                    onClick={handleGeneratePet}
                                    disabled={isGenerating || (creationMode === 'custom' && !customPrompt.trim())}
                                    className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black uppercase tracking-widest shadow-lg shadow-cyan-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                                >
                                    {isGenerating ? (
                                        <>
                                            <Loader2 className="animate-spin" /> 召喚儀式進行中...
                                        </>
                                    ) : (
                                        <>
                                            <Sparkles /> 開始召喚
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
            {/* Equipment Selection Modal */}
            <AnimatePresence>
                {equipmentModalOpen && selectedSlot && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                        onClick={() => setEquipmentModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl max-h-[80vh] flex flex-col"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                                <h3 className="text-sm font-black text-white uppercase tracking-widest">選擇裝備</h3>
                                <button onClick={() => setEquipmentModalOpen(false)}><X size={20} className="text-slate-500 hover:text-white" /></button>
                            </div>
                            <div className="p-4 overflow-y-auto custom-scrollbar flex-1">
                                {getAvailableItems(selectedSlot).length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 italic">沒有可用的裝備</div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2">
                                        {getAvailableItems(selectedSlot).map(item => (
                                            <div key={item.id} onClick={() => handleEquip(item.id)} className="flex items-center gap-3 p-2 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700 cursor-pointer transition-colors">
                                                <img src={item.iconUrl} className="w-10 h-10 rounded-lg object-cover bg-black" />
                                                <div>
                                                    <div className="text-sm font-bold text-cyan-400">{item.name}</div>
                                                    <div className="text-[10px] text-slate-400">{item.description}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};


