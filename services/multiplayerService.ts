import { Player } from '../types';

export interface PlayerState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: string;
  direction: number;
  name: string;
  hp: number;
  maxHp: number;
  activePetId?: string;
}

class MultiplayerService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, ((data: any) => void)[]> = new Map();
  private playerId: string | null = null;
  private isConnected: boolean = false;

  connect(player: Player, activePetId?: string) {
    if (this.ws) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}`;
    
    this.ws = new WebSocket(url);
    this.playerId = player.id;

    this.ws.onopen = () => {
      console.log('Connected to multiplayer server');
      this.isConnected = true;
      this.send('player:join', {
        id: player.id,
        name: player.name,
        x: 100,
        y: 300,
        vx: 0,
        vy: 0,
        state: 'idle',
        direction: 1,
        hp: player.hp,
        maxHp: player.maxHp,
        activePetId: activePetId
      });
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.emit(message.type, message.payload);
      } catch (e) {
        console.error('Error parsing message:', e);
      }
    };

    this.ws.onclose = () => {
      console.log('Disconnected from multiplayer server');
      this.isConnected = false;
      this.ws = null;
    };
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  send(type: string, payload: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  updatePlayer(state: Partial<PlayerState>) {
    if (this.playerId) {
      this.send('player:update', { id: this.playerId, ...state });
    }
  }

  on(event: string, callback: (data: any) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  off(event: string, callback: (data: any) => void) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event)!;
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private emit(event: string, data: any) {
    if (this.listeners.has(event)) {
      this.listeners.get(event)!.forEach(cb => cb(data));
    }
  }
}

export const multiplayerService = new MultiplayerService();
