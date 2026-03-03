import React, { useEffect, useState, useRef } from 'react';
import { GameState, Item, NPC, SkillNode, Location, Player, Pet, BestiaryEntry } from '../types';
import * as GeminiService from '../services/geminiService';
import { apiMonitor } from '../services/apiMonitorService';

interface ImageAutoFillerProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  forceScanTrigger?: number;
}

type TaskType = 'npc' | 'item' | 'skill' | 'location' | 'player' | 'pet' | 'bestiary';

interface ImageTask {
  type: TaskType;
  id: string;
  prompt: string;
  style: string;
  imageType: 'scene' | 'portrait' | 'icon' | 'background' | 'map';
  name: string; // For logging
  retries?: number;
}

export const ImageAutoFiller: React.FC<ImageAutoFillerProps> = ({ gameState, setGameState, forceScanTrigger }) => {
  const [queue, setQueue] = useState<ImageTask[]>([]);
  const processingRef = useRef(false);

  // 1. Scan for missing images
  useEffect(() => {
    const performScan = () => {
      // If auto-generation is disabled AND this isn't a forced scan (triggered by button), skip
      // We check forceScanTrigger inside the effect that calls this, but for the interval, we need to check.
      // Actually, let's just check generateStoryImages here, and handle force scan separately or allow it to bypass.
      // But we can't easily distinguish caller here without passing args.
      // Let's just make this function do the work, and the caller decides when to call.
      
      setQueue(currentQueue => {
        const newTasks: ImageTask[] = [];
        const style = gameState.player.appearance?.stylePrompt || "Anime Light Novel Style";

        // Helper to check if task already exists
        const isQueued = (id: string, type: TaskType) => {
          return currentQueue.some(t => t.id === id && t.type === type);
        };

        // Scan Player
        if (!gameState.player.avatarUrl && !isQueued('player-avatar', 'player')) {
           newTasks.push({ 
             type: 'player', 
             id: 'player-avatar', 
             name: gameState.player.name,
             prompt: `Character portrait of ${gameState.player.name}, ${gameState.player.description}, ${gameState.player.appearance?.clothingStyle}, ${gameState.player.appearance?.hairstyle}, ${gameState.player.appearance?.eyeColor} eyes`, 
             style, 
             imageType: 'portrait' 
           });
        }

        // Scan NPCs
        gameState.npcs.forEach(npc => {
          if (!npc.avatarUrl && !isQueued(npc.id, 'npc')) {
             newTasks.push({ 
               type: 'npc', 
               id: npc.id, 
               name: npc.name,
               prompt: `Character portrait of ${npc.name}, ${npc.description}, ${npc.faction || ''}`, 
               style, 
               imageType: 'portrait' 
             });
          }
        });

        // Scan Items
        gameState.inventory.forEach(item => {
          if (!item.iconUrl && !isQueued(item.id, 'item')) {
             newTasks.push({ 
               type: 'item', 
               id: item.id, 
               name: item.name,
               prompt: `Icon for item ${item.name}, ${item.description}, ${item.type}`, 
               style, 
               imageType: 'icon' 
             });
          }
        });

        // Scan Skills
        gameState.skills.forEach(skill => {
          if (skill.unlocked && !skill.iconUrl && !isQueued(skill.id, 'skill')) {
             newTasks.push({ 
               type: 'skill', 
               id: skill.id, 
               name: skill.name,
               prompt: `Skill icon for ${skill.name}, ${skill.description}, visual: ${skill.visualEffect || 'magic effect'}`, 
               style, 
               imageType: 'icon' 
             });
          }
        });

        // Scan Locations
        // Current location
        if (!gameState.currentLocation.mapImageUrl && !isQueued(gameState.currentLocation.id, 'location')) {
            newTasks.push({ 
              type: 'location', 
              id: gameState.currentLocation.id, 
              name: gameState.currentLocation.name,
              prompt: `Fantasy landscape of ${gameState.currentLocation.name}, ${gameState.currentLocation.description}, ${gameState.currentLocation.atmosphere || ''}`, 
              style, 
              imageType: 'scene' 
            });
        }
        // Visited locations
        gameState.visitedLocations.forEach(loc => {
            if (!loc.mapImageUrl && !isQueued(loc.id, 'location')) {
                newTasks.push({ 
                  type: 'location', 
                  id: loc.id, 
                  name: loc.name,
                  prompt: `Fantasy landscape of ${loc.name}, ${loc.description}`, 
                  style, 
                  imageType: 'scene' 
                });
            }
        });

        // Scan Bestiary
        gameState.bestiary.forEach(entry => {
            if (!entry.image && !isQueued(entry.id, 'bestiary')) {
                newTasks.push({ 
                  type: 'bestiary', 
                  id: entry.id, 
                  name: entry.name,
                  prompt: `Monster illustration of ${entry.name}, ${entry.description}`, 
                  style, 
                  imageType: 'portrait' 
                });
            }
        });

        if (newTasks.length > 0) {
          console.log(`[ImageAutoFiller] Found ${newTasks.length} missing images. Adding to queue.`);
          return [...currentQueue, ...newTasks];
        }
        return currentQueue;
      });
    };

    // Auto-scan interval
    const scanInterval = setInterval(() => {
      if (gameState.generateStoryImages) {
        performScan();
      }
    }, 5000);

    // Force scan trigger
    if (forceScanTrigger && forceScanTrigger > 0) {
      console.log("[ImageAutoFiller] Force scan triggered manually");
      performScan();
    }

    return () => clearInterval(scanInterval);
  }, [gameState.generateStoryImages, gameState.player, gameState.npcs, gameState.inventory, gameState.skills, gameState.currentLocation, gameState.visitedLocations, gameState.bestiary, forceScanTrigger]);

  // 2. Process Queue
  useEffect(() => {
    const processNext = async () => {
      if (queue.length === 0 || processingRef.current) return;

      // Check API limit
      const check = apiMonitor.canRequest('image');
      if (!check.allowed) {
        // Wait a bit before trying again
        return;
      }

      processingRef.current = true;
      const task = queue[0];
      
      try {
        console.log(`[ImageAutoFiller] Generating image for ${task.type}: ${task.name} (${task.id})`);
        const imageUrl = await GeminiService.generateImage(task.prompt, task.imageType, task.style);

        if (imageUrl) {
          // Update GameState
          setGameState(prev => {
             let newState = { ...prev };
             
             if (task.type === 'player') {
                 newState.player = { ...newState.player, avatarUrl: imageUrl };
             } else if (task.type === 'npc') {
                 newState.npcs = newState.npcs.map(n => n.id === task.id ? { ...n, avatarUrl: imageUrl } : n);
             } else if (task.type === 'item') {
                 newState.inventory = newState.inventory.map(i => i.id === task.id ? { ...i, iconUrl: imageUrl } : i);
             } else if (task.type === 'skill') {
                 newState.skills = newState.skills.map(s => s.id === task.id ? { ...s, iconUrl: imageUrl } : s);
             } else if (task.type === 'location') {
                 if (newState.currentLocation.id === task.id) {
                     newState.currentLocation = { ...newState.currentLocation, mapImageUrl: imageUrl };
                 }
                 newState.visitedLocations = newState.visitedLocations.map(l => l.id === task.id ? { ...l, mapImageUrl: imageUrl } : l);
             } else if (task.type === 'bestiary') {
                 newState.bestiary = newState.bestiary.map(b => b.id === task.id ? { ...b, image: imageUrl } : b);
             }

             return newState;
          });
          
          // Remove from queue ONLY if successful
          setQueue(prev => prev.slice(1));
        } else {
           // Failed to generate (empty string), handle retry
           console.warn(`[ImageAutoFiller] Failed to generate image for ${task.name}.`);
           const retries = (task.retries || 0) + 1;
           if (retries < 3) {
               console.log(`[ImageAutoFiller] Retrying task ${task.name} (${retries}/3) later.`);
               setQueue(prev => [...prev.slice(1), { ...task, retries }]);
           } else {
               console.error(`[ImageAutoFiller] Task ${task.name} failed max retries. Dropping.`);
               setQueue(prev => prev.slice(1));
           }
        }

      } catch (e) {
        console.error("[ImageAutoFiller] Error:", e);
        // Handle retry on error too
        const retries = (task.retries || 0) + 1;
        if (retries < 3) {
            setQueue(prev => [...prev.slice(1), { ...task, retries }]);
        } else {
            setQueue(prev => prev.slice(1));
        }
      } finally {
        processingRef.current = false;
      }
    };

    const interval = setInterval(processNext, 12000); // Process every 12 seconds (5 per minute)
    return () => clearInterval(interval);
  }, [queue, setGameState]);

  return null;
};
