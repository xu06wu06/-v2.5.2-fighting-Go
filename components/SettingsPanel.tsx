
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings, Globe, Shield, Zap, Save, Trash2, Download, Upload, 
  Lock, RefreshCcw, Gauge, ImageIcon, Sparkles, ChevronRight,
  Sliders, Database, Cpu, Layout, Info, Brain,
  PanelLeftClose, PanelLeftOpen, Play, FilePlus
} from 'lucide-react';
import { Button } from './Layout';
import { GameState } from '../types';

interface SettingsPanelProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  vacuumLogs: () => void;
  handleRegenerateSkillIcons: () => void;
  handleForceImageScan: () => void;
  exportSave: () => void;
  triggerImport: () => void;
  resetGame: () => void;
  restartStory: () => void;
  setShowGodMode: (show: boolean) => void;
  gameModeDescriptions: Record<string, string>;
}

type SettingsCategory = 'general' | 'gameplay' | 'ai' | 'data';

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  gameState,
  setGameState,
  vacuumLogs,
  handleRegenerateSkillIcons,
  handleForceImageScan,
  exportSave,
  triggerImport,
  resetGame,
  restartStory,
  setShowGodMode,
  gameModeDescriptions
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const categories = [
    { id: 'general', label: '一般設定', icon: <Settings size={18} />, desc: '語言、介面與基本系統選項' },
    { id: 'gameplay', label: '遊戲機制', icon: <Sliders size={18} />, desc: '難度、模式與自動存檔設定' },
    { id: 'ai', label: 'AI 與視覺', icon: <Cpu size={18} />, desc: '模型選擇、圖片生成與效能優化' },
    { id: 'data', label: '數據管理', icon: <Database size={18} />, desc: '存檔匯出匯入、日誌壓縮與重置' },
  ];

  const updateState = (updates: Partial<GameState>) => {
    setGameState(prev => ({ ...prev, ...updates }));
  };

  const renderSlider = (
    label: string, 
    value: number, 
    min: number, 
    max: number, 
    step: number, 
    onChange: (val: number) => void,
    unit: string = ''
  ) => (
    <div className="flex flex-col gap-3 group">
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium text-slate-400 group-hover:text-cyan-400 transition-colors">{label}</span>
        <span className="text-xs font-mono text-cyan-500 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">{value}{unit}</span>
      </div>
      <input 
        type="range" 
        min={min} 
        max={max} 
        step={step} 
        value={value} 
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 hover:accent-cyan-400 transition-all"
      />
    </div>
  );

  const renderToggle = (label: string, checked: boolean, onChange: (val: boolean) => void, icon?: React.ReactNode) => (
    <div className="flex items-center justify-between p-4 bg-slate-900/40 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all group">
      <div className="flex items-center gap-3">
        {icon && <div className="text-slate-500 group-hover:text-cyan-400 transition-colors">{icon}</div>}
        <span className="text-sm font-medium text-slate-300">{label}</span>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input 
          type="checkbox" 
          className="sr-only peer"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-400 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
      </label>
    </div>
  );

  const renderSelect = (label: string, value: string | number, options: {label: string, value: any}[], onChange: (val: any) => void, icon?: React.ReactNode) => (
    <div className="flex flex-col gap-2 p-4 bg-slate-900/40 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all group">
      <div className="flex items-center gap-3 mb-1">
        {icon && <div className="text-slate-500 group-hover:text-cyan-400 transition-colors">{icon}</div>}
        <span className="text-sm font-medium text-slate-300">{label}</span>
      </div>
      <select 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-sm focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 outline-none transition-all"
      >
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-200 overflow-hidden">
      {/* Header */}
      <div className="shrink-0 p-8 border-b border-slate-900 bg-slate-950/50 backdrop-blur-xl flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-black tracking-tighter text-white uppercase italic flex items-center gap-3">
            <Settings className="text-cyan-500" size={32} />
            System Control
          </h2>
          <p className="text-slate-500 text-xs font-mono mt-1 uppercase tracking-[0.3em]">Advanced Configuration Interface v2.0</p>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">Status</div>
          <div className="flex items-center gap-2 text-emerald-500 font-mono text-sm">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            Operational
          </div>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <motion.div 
          animate={{ width: isCollapsed ? 80 : 320 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="border-r border-slate-900 bg-slate-950 p-4 flex flex-col gap-2 relative overflow-hidden"
        >
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="self-end p-2 text-slate-500 hover:text-cyan-400 transition-colors mb-4"
          >
            {isCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>

          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id as SettingsCategory)}
              className={`flex flex-col gap-1 p-4 rounded-2xl transition-all text-left group relative overflow-hidden ${
                activeCategory === cat.id 
                ? 'bg-cyan-500/10 border border-cyan-500/30' 
                : 'hover:bg-slate-900 border border-transparent'
              }`}
            >
              {activeCategory === cat.id && (
                <motion.div 
                  layoutId="active-cat"
                  className="absolute inset-y-0 left-0 w-1 bg-cyan-500"
                />
              )}
              <div className="flex items-center gap-3">
                <div className={`${activeCategory === cat.id ? 'text-cyan-400' : 'text-slate-500 group-hover:text-slate-300'}`}>
                  {cat.icon}
                </div>
                {!isCollapsed && (
                  <motion.span 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className={`font-bold tracking-tight whitespace-nowrap ${activeCategory === cat.id ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`}
                  >
                    {cat.label}
                  </motion.span>
                )}
              </div>
              {!isCollapsed && (
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[10px] text-slate-600 leading-tight mt-1 group-hover:text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis"
                >
                  {cat.desc}
                </motion.p>
              )}
            </button>
          ))}

          <div className="mt-auto pt-6 border-t border-slate-900">
            <button 
              onClick={() => setShowGodMode(true)}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} p-4 bg-red-500/5 border border-red-500/20 rounded-2xl hover:bg-red-500/10 transition-all group`}
            >
              <div className="flex items-center gap-3">
                <Lock size={16} className="text-red-500/50 group-hover:text-red-500 transition-colors" />
                {!isCollapsed && (
                  <motion.span 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-xs font-bold text-red-500/70 group-hover:text-red-500 uppercase tracking-widest whitespace-nowrap"
                  >
                    God Mode
                  </motion.span>
                )}
              </div>
              {!isCollapsed && <ChevronRight size={14} className="text-red-500/30 group-hover:text-red-500" />}
            </button>
          </div>
        </motion.div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.03),transparent_40%)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeCategory}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-3xl mx-auto space-y-8"
            >
              {activeCategory === 'general' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-cyan-500/10 rounded-2xl border border-cyan-500/20">
                      <Settings className="text-cyan-400" size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">一般設定</h3>
                      <p className="text-slate-500 text-sm">調整系統語言與基本介面行為</p>
                    </div>
                  </div>

                  {renderSelect(
                    '系統語言', 
                    gameState.language, 
                    [
                      { label: '繁體中文', value: 'Traditional Chinese' },
                      { label: 'English', value: 'English' },
                      { label: '日本語', value: 'Japanese' }
                    ],
                    (val) => updateState({ language: val }),
                    <Globe size={18} />
                  )}

                  <div className="grid grid-cols-1 gap-4">
                    {renderToggle(
                      '通知系統', 
                      gameState.notificationsEnabled ?? true, 
                      (val) => updateState({ notificationsEnabled: val }),
                      <Info size={18} />
                    )}

                    <div className="flex flex-col">
                        {renderToggle(
                        '解除內容限制 (NSFW)', 
                        gameState.nsfwOptions?.enabled ?? false, 
                        (val) => updateState({ nsfwOptions: { ...gameState.nsfwOptions, enabled: val } }),
                        <Shield size={18} className="text-red-500" />
                        )}

                        {gameState.nsfwOptions?.enabled && (
                            <div className="pl-4 pr-4 pb-4 space-y-4 bg-slate-900/20 rounded-b-2xl -mt-2 pt-4 border-x border-b border-slate-800">
                                {([
                                    { label: '暴力 (Violence)', value: gameState.nsfwOptions.violence, key: 'violence' },
                                    { label: '色情 (Sexual)', value: gameState.nsfwOptions.sexual, key: 'sexual' },
                                    { label: '血腥 (Gore)', value: gameState.nsfwOptions.gore, key: 'gore' },
                                    { label: '粗俗 (Profanity)', value: gameState.nsfwOptions.profanity, key: 'profanity' },
                                ] as const).map((item) => (
                                    renderSlider(
                                        item.label,
                                        item.value,
                                        0, 3, 1,
                                        (val) => updateState({ nsfwOptions: { ...gameState.nsfwOptions, [item.key]: val } }),
                                        [' (None)', ' (Mild)', ' (Explicit)', ' (Extreme)'][item.value]
                                    )
                                ))}
                            </div>
                        )}
                    </div>

                    {renderToggle(
                      '中二病全開 (Chunibyo Style)', 
                      gameState.chunibyoMode ?? true, 
                      (val) => updateState({ chunibyoMode: val }),
                      <Sparkles size={18} className="text-purple-500" />
                    )}

                    <div className="pt-4">
                      <button 
                        onClick={restartStory}
                        className="w-full py-4 bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 hover:text-cyan-400 hover:border-cyan-500/50 transition-all flex items-center justify-center gap-3 group"
                      >
                        <Play size={18} className="group-hover:scale-110 transition-transform" />
                        <div className="text-left">
                          <div className="text-sm font-bold">開啟新遊戲</div>
                          <div className="text-[10px] opacity-50">重置角色與進度，保留成就系統</div>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeCategory === 'gameplay' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20">
                      <Sliders className="text-amber-400" size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">遊戲機制</h3>
                      <p className="text-slate-500 text-sm">自定義你的冒險難度與自動化流程</p>
                    </div>
                  </div>

                  <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl space-y-8">
                    {renderSelect(
                      '遊戲難度', 
                      gameState.difficulty, 
                      [
                        { label: '簡單 (Easy)', value: 'Easy' },
                        { label: '普通 (Medium)', value: 'Medium' },
                        { label: '困難 (Hard)', value: 'Hard' },
                        { label: '不可能 (Impossible)', value: 'Impossible' },
                        { label: '沒救了 (Hopeless)', value: 'Hopeless' }
                      ],
                      (val) => updateState({ difficulty: val }),
                      <Shield size={18} />
                    )}

                    {renderSelect(
                      '遊戲模式', 
                      gameState.gameMode, 
                      Object.keys(gameModeDescriptions).map(mode => ({ label: mode, value: mode })),
                      (val) => updateState({ gameMode: val }),
                      <Layout size={18} />
                    )}
                    
                    <div className="px-4 py-3 bg-slate-950/50 border-l-2 border-amber-500/50 rounded-r-xl">
                      <p className="text-xs text-slate-400 italic leading-relaxed">
                        {gameModeDescriptions[gameState.gameMode]}
                      </p>
                    </div>
                  </div>

                  <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl space-y-6">
                    <div className="flex items-center gap-3 mb-2">
                      <Save className="text-emerald-400" size={18} />
                      <span className="text-sm font-bold text-slate-200 uppercase tracking-widest">存檔系統</span>
                    </div>
                    
                    {renderToggle(
                      '啟用自動存檔', 
                      gameState.autoSaveEnabled, 
                      (val) => updateState({ autoSaveEnabled: val })
                    )}

                    {gameState.autoSaveEnabled && (
                      <div className="px-4 py-2">
                        {renderSlider(
                          '存檔頻率', 
                          gameState.autoSaveInterval / 60000, 
                          1, 60, 1, 
                          (val) => updateState({ autoSaveInterval: val * 60000 }),
                          ' 分鐘'
                        )}
                      </div>
                    )}

                    <div className="h-px bg-slate-800 my-2"></div>

                    <div className="px-4">
                      <button 
                        onClick={restartStory}
                        className="w-full py-3 bg-cyan-500/10 border border-cyan-500/30 rounded-2xl text-cyan-400 font-bold text-sm hover:bg-cyan-500 hover:text-white transition-all flex items-center justify-center gap-2 group"
                      >
                        <RefreshCcw size={16} className="group-hover:rotate-180 transition-transform duration-500" />
                        開啟新遊戲 (保留成就)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeCategory === 'ai' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-purple-500/10 rounded-2xl border border-purple-500/20">
                      <Cpu className="text-purple-400" size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">AI 與視覺</h3>
                      <p className="text-slate-500 text-sm">配置神經網絡模型與視覺生成選項</p>
                    </div>
                  </div>

                  <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl space-y-6">
                    <div className="flex items-center gap-3 mb-2">
                      <Sparkles className="text-purple-400" size={18} />
                      <span className="text-sm font-bold text-slate-200 uppercase tracking-widest">核心模型</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={() => updateState({ selectedModel: 'gemini-3-flash-preview' })}
                        className={`p-6 rounded-2xl border-2 transition-all text-left relative overflow-hidden group ${
                          gameState.selectedModel === 'gemini-3-flash-preview' 
                          ? 'bg-cyan-500/10 border-cyan-500 shadow-[0_0_20px_rgba(6,182,212,0.1)]' 
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className={`p-2 rounded-xl ${gameState.selectedModel === 'gemini-3-flash-preview' ? 'bg-cyan-500 text-white' : 'bg-slate-800 text-slate-500'}`}>
                            <Zap size={20} />
                          </div>
                          {gameState.selectedModel === 'gemini-3-flash-preview' && (
                            <div className="text-[10px] font-bold bg-cyan-500 text-white px-2 py-0.5 rounded-full uppercase tracking-widest">Active</div>
                          )}
                        </div>
                        <h4 className="font-bold text-lg text-white">Gemini Flash</h4>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">極速響應，適合流暢的劇情推進與即時戰鬥。</p>
                      </button>

                      <button 
                        onClick={() => updateState({ selectedModel: 'gemini-3.1-pro-preview' })}
                        className={`p-6 rounded-2xl border-2 transition-all text-left relative overflow-hidden group ${
                          gameState.selectedModel === 'gemini-3.1-pro-preview' 
                          ? 'bg-purple-500/10 border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.1)]' 
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className={`p-2 rounded-xl ${gameState.selectedModel === 'gemini-3.1-pro-preview' ? 'bg-purple-500 text-white' : 'bg-slate-800 text-slate-500'}`}>
                            <Brain size={20} />
                          </div>
                          {gameState.selectedModel === 'gemini-3.1-pro-preview' && (
                            <div className="text-[10px] font-bold bg-purple-500 text-white px-2 py-0.5 rounded-full uppercase tracking-widest">Active</div>
                          )}
                        </div>
                        <h4 className="font-bold text-lg text-white">Gemini Pro</h4>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">深度推理，適合複雜的解謎與史詩級敘事。</p>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {renderToggle(
                      'AI 故事插圖', 
                      gameState.generateStoryImages ?? true, 
                      (val) => updateState({ generateStoryImages: val }),
                      <ImageIcon size={18} />
                    )}
                    {renderToggle(
                      '極速模式', 
                      gameState.fastMode ?? true, 
                      (val) => updateState({ fastMode: val }),
                      <Gauge size={18} />
                    )}
                  </div>

                  <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <ImageIcon className="text-pink-400" size={18} />
                        <div>
                          <span className="text-sm font-bold text-white">補全缺失圖片</span>
                          <p className="text-[10px] text-slate-500">掃描並為沒有圖片的項目生成插圖</p>
                        </div>
                      </div>
                      <Button onClick={handleForceImageScan} variant="secondary" size="sm" className="px-6 rounded-xl bg-pink-900/20 border-pink-500/30 text-pink-400 hover:bg-pink-500 hover:text-white">立即掃描</Button>
                    </div>
                  </div>
                </div>
              )}

              {activeCategory === 'data' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-red-500/10 rounded-2xl border border-red-500/20">
                      <Database className="text-red-400" size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">數據管理</h3>
                      <p className="text-slate-500 text-sm">維護你的冒險紀錄與系統完整性</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button 
                      onClick={restartStory}
                      className="flex flex-col items-center justify-center p-8 bg-slate-900/40 border border-slate-800 rounded-3xl hover:border-purple-500/50 hover:bg-purple-500/5 transition-all group"
                    >
                      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 group-hover:border-purple-500/30 mb-4 transition-all">
                        <FilePlus className="text-purple-400" size={24} />
                      </div>
                      <span className="font-bold text-white">開啟新存檔</span>
                      <span className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest">Start New</span>
                    </button>

                    <button 
                      onClick={exportSave}
                      className="flex flex-col items-center justify-center p-8 bg-slate-900/40 border border-slate-800 rounded-3xl hover:border-cyan-500/50 hover:bg-cyan-500/5 transition-all group"
                    >
                      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 group-hover:border-cyan-500/30 mb-4 transition-all">
                        <Download className="text-cyan-400" size={24} />
                      </div>
                      <span className="font-bold text-white">匯出存檔</span>
                      <span className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest">Download .json</span>
                    </button>

                    <button 
                      onClick={triggerImport}
                      className="flex flex-col items-center justify-center p-8 bg-slate-900/40 border border-slate-800 rounded-3xl hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all group"
                    >
                      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 group-hover:border-emerald-500/30 mb-4 transition-all">
                        <Upload className="text-emerald-400" size={24} />
                      </div>
                      <span className="font-bold text-white">匯入存檔</span>
                      <span className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest">Upload .json</span>
                    </button>
                  </div>

                  <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Trash2 className="text-red-400" size={18} />
                        <div>
                          <span className="text-sm font-bold text-white">日誌壓縮</span>
                          <p className="text-[10px] text-slate-500">清理冗餘數據以提升效能</p>
                        </div>
                      </div>
                      <Button onClick={vacuumLogs} variant="danger" size="sm" className="px-6 rounded-xl">執行壓縮</Button>
                    </div>

                    <div className="h-px bg-slate-800 my-2"></div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <RefreshCcw className="text-orange-400" size={18} />
                        <div>
                          <span className="text-sm font-bold text-white">重繪圖標</span>
                          <p className="text-[10px] text-slate-500">重新生成所有技能視覺元素</p>
                        </div>
                      </div>
                      <Button onClick={handleRegenerateSkillIcons} variant="secondary" size="sm" className="px-6 rounded-xl bg-orange-900/20 border-orange-500/30 text-orange-400 hover:bg-orange-500 hover:text-white">執行重繪</Button>
                    </div>
                  </div>

                  <div className="pt-10">
                    <div className="mb-2 text-center text-[10px] text-red-500/50 font-mono uppercase tracking-widest">Danger Zone</div>
                    <button 
                      onClick={resetGame}
                      className="w-full py-4 bg-red-950/20 border border-red-900/30 rounded-2xl text-red-500 font-black text-sm hover:bg-red-600 hover:text-white hover:border-red-500 transition-all shadow-lg flex items-center justify-center gap-2"
                    >
                      <Trash2 size={16} />
                      重置所有遊戲數據 (Reset Game)
                    </button>
                    <p className="text-center text-[10px] text-slate-500 mt-2">
                      這將清除瀏覽器中的所有本地存檔並重新載入應用程式。此操作無法撤銷。
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
