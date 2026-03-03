
import React, { useState, useEffect } from 'react';
import { apiMonitor } from '../services/apiMonitorService';
import { ApiUsage, API_LIMITS } from '../types';
import { Activity, AlertTriangle, BarChart3, Clock, Image as ImageIcon, MessageSquare, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const ApiMonitorPanel: React.FC = () => {
  const [usage, setUsage] = useState<ApiUsage>(apiMonitor.getUsage());

  useEffect(() => {
    const unsubscribe = apiMonitor.subscribe(setUsage);
    return unsubscribe;
  }, []);

  const now = Date.now();
  const oneMinuteAgo = now - 60000;
  
  const textMinute = usage.history.filter(h => h.timestamp > oneMinuteAgo && h.type === 'text').length;
  const imageMinute = usage.history.filter(h => h.timestamp > oneMinuteAgo && h.type === 'image').length;

  const textMinutePercent = Math.min(100, (textMinute / API_LIMITS.TEXT_PER_MINUTE) * 100);
  const textDayPercent = Math.min(100, (usage.textRequests / API_LIMITS.TEXT_PER_DAY) * 100);
  const imageMinutePercent = Math.min(100, (imageMinute / API_LIMITS.IMAGE_PER_MINUTE) * 100);
  const imageDayPercent = Math.min(100, (usage.imageRequests / API_LIMITS.IMAGE_PER_DAY) * 100);

  const getStatusColor = (percent: number) => {
    if (percent >= 90) return 'bg-red-500';
    if (percent >= 70) return 'bg-yellow-500';
    return 'bg-cyan-500';
  };

  const getTextColor = (percent: number) => {
    if (percent >= 90) return 'text-red-400';
    if (percent >= 70) return 'text-yellow-400';
    return 'text-cyan-400';
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/80 backdrop-blur-md border border-slate-700/50 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="p-4 border-bottom border-slate-700/50 bg-slate-800/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-slate-100 tracking-tight">API 即時監控系統</h2>
        </div>
        <div className="px-2 py-1 rounded bg-slate-900/50 border border-slate-700 text-[10px] font-mono text-slate-400">
          v1.0.0 ACTIVE
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        {/* Alerts */}
        <AnimatePresence>
          {(textMinutePercent >= 90 || imageMinutePercent >= 90 || textDayPercent >= 90 || imageDayPercent >= 90) && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-3 bg-red-900/30 border border-red-500/50 rounded-lg flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-red-200">使用量警告</p>
                <p className="text-xs text-red-300/80">部分 API 端點已接近或超過速率限制。請求可能會被暫時攔截。</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Text API */}
          <div className="p-4 bg-slate-800/30 border border-slate-700/30 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-medium text-slate-300">文字生成 (Text)</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-500">每分鐘限制 ({textMinute}/{API_LIMITS.TEXT_PER_MINUTE})</span>
                  <span className={getTextColor(textMinutePercent)}>{Math.round(textMinutePercent)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${textMinutePercent}%` }}
                    className={`h-full ${getStatusColor(textMinutePercent)} shadow-[0_0_8px_rgba(6,182,212,0.5)]`}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-500">每日限制 ({usage.textRequests}/{API_LIMITS.TEXT_PER_DAY})</span>
                  <span className={getTextColor(textDayPercent)}>{Math.round(textDayPercent)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${textDayPercent}%` }}
                    className={`h-full ${getStatusColor(textDayPercent)} shadow-[0_0_8px_rgba(6,182,212,0.5)]`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Image API */}
          <div className="p-4 bg-slate-800/30 border border-slate-700/30 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-medium text-slate-300">圖片生成 (Image)</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-500">每分鐘限制 ({imageMinute}/{API_LIMITS.IMAGE_PER_MINUTE})</span>
                  <span className={getTextColor(imageMinutePercent)}>{Math.round(imageMinutePercent)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${imageMinutePercent}%` }}
                    className={`h-full ${getStatusColor(imageMinutePercent)} shadow-[0_0_8px_rgba(168,85,247,0.5)]`}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-500">每日限制 ({usage.imageRequests}/{API_LIMITS.IMAGE_PER_DAY})</span>
                  <span className={getTextColor(imageDayPercent)}>{Math.round(imageDayPercent)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${imageDayPercent}%` }}
                    className={`h-full ${getStatusColor(imageDayPercent)} shadow-[0_0_8px_rgba(168,85,247,0.5)]`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* History */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-bold text-slate-200">最近請求歷史</h3>
          </div>
          <div className="bg-slate-900/50 rounded-lg border border-slate-700/50 overflow-hidden">
            <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
              {usage.history.length === 0 ? (
                <div className="p-8 text-center text-slate-600 text-xs italic">
                  尚無請求紀錄
                </div>
              ) : (
                <table className="w-full text-left text-[10px]">
                  <thead className="bg-slate-800/80 text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-medium">時間</th>
                      <th className="px-3 py-2 font-medium">類型</th>
                      <th className="px-3 py-2 font-medium">端點</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {[...usage.history].reverse().map((h, i) => (
                      <tr key={i} className="hover:bg-slate-800/50 transition-colors">
                        <td className="px-3 py-2 text-slate-500 font-mono">
                          {new Date(h.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${h.type === 'text' ? 'bg-cyan-900/30 text-cyan-400 border border-cyan-500/20' : 'bg-purple-900/30 text-purple-400 border border-purple-500/20'}`}>
                            {h.type}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-300 font-mono truncate max-w-[150px]">
                          {h.endpoint}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Documentation Section */}
        <div className="p-4 bg-slate-800/20 border border-slate-700/50 rounded-xl space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-200">速率限制說明</h3>
          </div>
          <div className="space-y-2 text-xs text-slate-400 leading-relaxed">
            <p>
              為了確保系統穩定性並符合 API 提供商的規範，我們實施了以下限制：
            </p>
            <ul className="list-disc list-inside space-y-1 ml-1">
              <li><span className="text-slate-300">文字生成：</span>每分鐘最多 {API_LIMITS.TEXT_PER_MINUTE} 次，每日上限 {API_LIMITS.TEXT_PER_DAY} 次。</li>
              <li><span className="text-slate-300">圖片生成：</span>每分鐘最多 {API_LIMITS.IMAGE_PER_MINUTE} 次，每日上限 {API_LIMITS.IMAGE_PER_DAY} 次。</li>
            </ul>
            <div className="mt-3 p-2 bg-amber-900/20 border border-amber-500/30 rounded text-amber-200/80">
              <p className="font-bold mb-1">超過限制時：</p>
              <p>系統將自動攔截新的請求並拋出錯誤。您需要等待冷卻時間（通常為一分鐘）或等到隔日重置。</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
