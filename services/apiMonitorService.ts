
import { ApiUsage, API_LIMITS } from "../types";

class ApiMonitorService {
  private usage: ApiUsage = {
    textRequests: 0,
    imageRequests: 0,
    lastReset: Date.now(),
    history: []
  };

  private listeners: ((usage: ApiUsage) => void)[] = [];
  private modelHealth: Record<string, { status: 'healthy' | 'unhealthy'; lastError?: number; isFatal?: boolean }> = {};
  private quotaExceeded: { text: boolean; image: boolean } = { text: false, image: false };

  constructor() {
    // Load from localStorage if available
    const saved = localStorage.getItem('aether_chronicles_api_usage');
    if (saved) {
      try {
        this.usage = JSON.parse(saved);
        this.checkReset();
      } catch (e) {
        console.error("Failed to parse saved API usage", e);
      }
    }
  }

  private checkReset() {
    const now = Date.now();
    const lastReset = new Date(this.usage.lastReset);
    const today = new Date(now);

    // Reset daily counts if it's a new day
    if (lastReset.getDate() !== today.getDate() || 
        lastReset.getMonth() !== today.getMonth() || 
        lastReset.getFullYear() !== today.getFullYear()) {
      this.usage.textRequests = 0;
      this.usage.imageRequests = 0;
      this.usage.lastReset = now;
      this.quotaExceeded = { text: false, image: false }; // Reset quota flags on new day
      this.save();
    }
  }

  public reportQuotaExceeded(type: 'text' | 'image') {
    this.quotaExceeded[type] = true;
    console.warn(`API Quota Exceeded for ${type} requests. Disabling ${type} generation for this session.`);
    this.notify();
  }

  public isQuotaExceeded(type: 'text' | 'image'): boolean {
    return this.quotaExceeded[type];
  }

  private save() {
    localStorage.setItem('aether_chronicles_api_usage', JSON.stringify(this.usage));
    this.notify();
  }

  private notify() {
    this.listeners.forEach(l => l({ ...this.usage }));
  }

  public subscribe(listener: (usage: ApiUsage) => void) {
    this.listeners.push(listener);
    listener({ ...this.usage });
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public getUsage() {
    return { ...this.usage };
  }

  public canRequest(type: 'text' | 'image'): { allowed: boolean; reason?: string } {
    this.checkReset();

    if (this.quotaExceeded[type]) {
      return { allowed: false, reason: `API Quota Exceeded for ${type} requests. Please try again later or upgrade your plan.` };
    }

    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    
    const recentRequests = this.usage.history.filter(h => h.timestamp > oneMinuteAgo && h.type === type);

    if (type === 'text') {
      if (recentRequests.length >= API_LIMITS.TEXT_PER_MINUTE) {
        return { allowed: false, reason: `每分鐘文字請求限制為 ${API_LIMITS.TEXT_PER_MINUTE} 次。請稍候。` };
      }
      if (this.usage.textRequests >= API_LIMITS.TEXT_PER_DAY) {
        return { allowed: false, reason: `每日文字請求限制為 ${API_LIMITS.TEXT_PER_DAY} 次。` };
      }
    } else {
      if (recentRequests.length >= API_LIMITS.IMAGE_PER_MINUTE) {
        return { allowed: false, reason: `每分鐘圖片請求限制為 ${API_LIMITS.IMAGE_PER_MINUTE} 次。請稍候。` };
      }
      if (this.usage.imageRequests >= API_LIMITS.IMAGE_PER_DAY) {
        return { allowed: false, reason: `每日圖片請求限制為 ${API_LIMITS.IMAGE_PER_DAY} 次。` };
      }
    }

    return { allowed: true };
  }

  public trackRequest(type: 'text' | 'image', endpoint: string) {
    if (type === 'text') {
      this.usage.textRequests++;
    } else {
      this.usage.imageRequests++;
    }

    this.usage.history.push({
      timestamp: Date.now(),
      type,
      endpoint
    });

    // Keep history manageable (last 100 requests)
    if (this.usage.history.length > 100) {
      this.usage.history.shift();
    }

    this.save();
  }

  public reportModelError(model: string, isFatal: boolean = false) {
    this.modelHealth[model] = {
      status: 'unhealthy',
      lastError: Date.now(),
      isFatal: isFatal
    };
    console.warn(`Model ${model} reported an error and is marked as unhealthy.${isFatal ? ' (Fatal)' : ''}`);
    this.notify();
  }

  public reportModelSuccess(model: string) {
    if (this.modelHealth[model]?.status === 'unhealthy') {
      console.info(`Model ${model} is now healthy again.`);
    }
    this.modelHealth[model] = {
      status: 'healthy'
    };
    this.notify();
  }

  public isModelHealthy(model: string): boolean {
    const health = this.modelHealth[model];
    if (!health) return true;
    if (health.status === 'healthy') return true;
    
    // If fatal, never retry automatically
    if (health.isFatal) return false;

    // Auto-retry after 5 minutes
    if (health.lastError && Date.now() - health.lastError > 300000) {
      return true;
    }
    
    return false;
  }

  public getModelHealth() {
    return { ...this.modelHealth };
  }
}

export const apiMonitor = new ApiMonitorService();
