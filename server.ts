import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';

const app = express();
const PORT = 3000;

// Create HTTP server
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocketServer({ server });

interface PlayerState {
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

const players: Map<string, PlayerState> = new Map();

wss.on('connection', (ws: WebSocket) => {
  console.log('Client connected');
  let playerId: string | null = null;

  ws.on('message', (message: string) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'player:join':
          playerId = data.payload.id;
          players.set(playerId!, data.payload);
          // Broadcast new player to others
          broadcast({ type: 'player:joined', payload: data.payload }, ws);
          // Send existing players to new player
          ws.send(JSON.stringify({ type: 'players:sync', payload: Array.from(players.values()) }));
          break;

        case 'player:update':
          if (playerId) {
            const existing = players.get(playerId) || {};
            const newState = { ...existing, ...data.payload };
            players.set(playerId, newState);
            // Broadcast update to others (exclude sender)
            broadcast({ type: 'player:updated', payload: newState }, ws);
          }
          break;
          
        case 'player:attack':
            if (playerId) {
                broadcast({ type: 'player:attacked', payload: { id: playerId, ...data.payload } }, ws);
            }
            break;
      }
    } catch (e) {
      console.error('Error parsing message:', e);
    }
  });

  ws.on('close', () => {
    if (playerId) {
      players.delete(playerId);
      broadcast({ type: 'player:left', payload: { id: playerId } });
      console.log(`Player ${playerId} disconnected`);
    }
  });
});

function broadcast(data: any, exclude?: WebSocket) {
  const message = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client !== exclude && client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

async function startServer() {
  // API routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', players: players.size });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve static files
    app.use(express.static('dist'));
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
