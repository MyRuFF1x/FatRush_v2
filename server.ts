import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { RoomManager } from './src/server/RoomManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);

  const httpServer = createHttpServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  const roomManager = new RoomManager();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.getRoomCount() });
  });

  io.on('connection', (socket) => {
    socket.on('ping:check', (cb?: () => void) => {
      if (typeof cb === 'function') cb();
    });

    socket.on(
      'identity:register',
      (
        payload: {
          nickname?: unknown;
          characterId?: unknown;
          skinId?: unknown;
          clanTag?: unknown;
          trophies?: unknown;
          modeLabel?: unknown;
        },
        cb?: (res: unknown) => void,
      ) => {
        const res = roomManager.registerIdentity(socket.id, payload ?? {});
        if (res.ok && res.party) {
          for (const m of res.party.members) {
            io.to(m.socketId).emit('party:state', res.party);
          }
        }
        if (typeof cb === 'function') cb(res);
      },
    );

    socket.on('party:get', (cb?: (res: unknown) => void) => {
      if (typeof cb === 'function') cb({ party: roomManager.getPartyBySocket(socket.id) });
    });

    socket.on('party:invite', (payload: { targetNickname?: unknown }, cb?: (res: unknown) => void) => {
      const res = roomManager.inviteToParty(socket.id, payload?.targetNickname);
      if (res.ok) {
        io.to(res.targetSocketId).emit('party:invite', res.invite);
        for (const sid of res.memberSockets) {
          io.to(sid).emit('party:state', res.party);
        }
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('party:accept', (payload: { partyId?: unknown }, cb?: (res: unknown) => void) => {
      const res = roomManager.acceptPartyInvite(socket.id, payload?.partyId);
      if (res.ok) {
        for (const old of res.oldPartyUpdates) {
          for (const sid of old.memberSockets) {
            io.to(sid).emit('party:state', old.party);
          }
        }
        for (const sid of res.memberSockets) {
          io.to(sid).emit('party:state', res.party);
        }
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('party:leave', (cb?: (res: unknown) => void) => {
      const res = roomManager.leaveParty(socket.id);
      if (res) {
        for (const sid of res.notifySockets) {
          io.to(sid).emit('party:state', res.party);
        }
      }
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on('online:queue', (payload, cb?: (res: unknown) => void) => {
      const res = roomManager.queueOnlineTeamMatch(socket.id, payload ?? {});
      if (res.ok) {
        for (const b of res.memberBindings) {
          const memberSock = io.sockets.sockets.get(b.socketId);
          if (memberSock) {
            for (const roomName of memberSock.rooms) {
              if (roomName !== memberSock.id) memberSock.leave(roomName);
            }
            memberSock.join(res.code);
            if (b.socketId !== socket.id) {
              memberSock.emit('party:match_found', {
                code: res.code,
                playerId: b.playerId,
                playerToken: b.playerToken,
                snapshot: res.snapshot,
              });
            }
          }
        }
        io.to(res.code).emit('room:state', res.snapshot);
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('room:create', (payload, cb?: (res: unknown) => void) => {
      const prev = roomManager.getSocketBinding(socket.id);
      const res = roomManager.createRoom(socket.id, payload ?? {});
      if (res.ok) {
        if (prev) socket.leave(prev.code);
        socket.join(res.code);
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('room:join', (payload, cb?: (res: unknown) => void) => {
      const prev = roomManager.getSocketBinding(socket.id);
      const res = roomManager.joinRoom(socket.id, payload ?? {});
      if (res.ok) {
        if (prev) socket.leave(prev.code);
        socket.join(res.code);
        socket.to(res.code).emit('room:state', res.snapshot);
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('room:reconnect', (payload, cb?: (res: unknown) => void) => {
      const res = roomManager.reconnectPlayer(socket.id, payload ?? {});
      if (res.ok) {
        socket.join(res.code);
        io.to(res.code).emit('room:state', res.snapshot);
        const results = roomManager.getLastResults(res.code);
        if (res.snapshot.phase === 'results' && results) {
          socket.emit('match:results', results);
        }
      }
      if (typeof cb === 'function') cb(res);
    });

    socket.on('room:leave', (cb?: (res: unknown) => void) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const res = roomManager.leaveBySocket(socket.id);
      if (binding) socket.leave(binding.code);
      if (res && !res.deleted && res.snapshot) {
        io.to(res.code).emit('room:state', res.snapshot);
      }
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on('room:kick', (payload: { targetPlayerId?: string }, cb?: (res: unknown) => void) => {
      if (!payload || typeof payload.targetPlayerId !== 'string') {
        if (typeof cb === 'function') cb({ ok: false });
        return;
      }
      const res = roomManager.kickPlayer(socket.id, payload.targetPlayerId);
      if (res.ok && res.code && res.kickedSocketId && res.snapshot) {
        const kickedSocket = io.sockets.sockets.get(res.kickedSocketId);
        if (kickedSocket) {
          kickedSocket.leave(res.code);
          kickedSocket.emit('room:kicked', { code: res.code });
        }
        io.to(res.code).emit('room:state', res.snapshot);
      }
      if (typeof cb === 'function') cb({ ok: res.ok });
    });

    socket.on('room:update_profile', (payload) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.updatePlayerProfile(socket.id, payload ?? {});
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
    });

    socket.on('room:set_ready', (payload: { ready?: boolean }) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.setReady(socket.id, Boolean(payload?.ready));
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
    });

    socket.on('room:set_settings', (payload) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.setRoomSettings(socket.id, payload ?? {});
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
    });

    socket.on(
      'room:assign_team',
      (payload: { targetPlayerId?: string; team?: string }, cb?: (res: unknown) => void) => {
        const binding = roomManager.getSocketBinding(socket.id);
        const snapshot = roomManager.assignPlayerTeam(
          socket.id,
          payload?.targetPlayerId,
          payload?.team,
        );
        if (binding && snapshot) {
          io.to(binding.code).emit('room:state', snapshot);
        }
        if (typeof cb === 'function') cb({ ok: Boolean(snapshot) });
      },
    );

    socket.on('room:add_bot', (payload: { team?: string }, cb?: (res: unknown) => void) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.addBot(socket.id, payload?.team);
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
      if (typeof cb === 'function') cb({ ok: Boolean(snapshot) });
    });

    socket.on('room:remove_bot', (payload: { botId?: string }, cb?: (res: unknown) => void) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.removeBot(socket.id, payload?.botId);
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
      if (typeof cb === 'function') cb({ ok: Boolean(snapshot) });
    });

    socket.on('room:vote', (payload: { optionId?: string }, cb?: (res: unknown) => void) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.submitVote(socket.id, payload?.optionId);
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
      if (typeof cb === 'function') cb({ ok: Boolean(snapshot) });
    });

    socket.on(
      'room:start',
      (
        payloadOrCb?: { fillBots?: boolean } | ((res: unknown) => void),
        maybeCb?: (res: unknown) => void,
      ) => {
        const cb = typeof payloadOrCb === 'function' ? payloadOrCb : maybeCb;
        const opts =
          typeof payloadOrCb === 'object' && payloadOrCb !== null
            ? { fillBots: Boolean(payloadOrCb.fillBots) }
            : undefined;
        const res = roomManager.startCountdown(socket.id, opts);
        if (res.ok && res.code && res.snapshot) {
          io.to(res.code).emit('room:state', res.snapshot);
        }
        if (typeof cb === 'function') cb(res);
      },
    );

    socket.on('room:rematch', (cb?: (res: unknown) => void) => {
      const binding = roomManager.getSocketBinding(socket.id);
      const snapshot = roomManager.rematch(socket.id);
      if (binding && snapshot) {
        io.to(binding.code).emit('room:state', snapshot);
      }
      if (typeof cb === 'function') cb({ ok: Boolean(snapshot) });
    });

    socket.on('room:chat', (payload: { text?: unknown }) => {
      const res = roomManager.addChatMessage(socket.id, payload?.text, false);
      if (res) {
        io.to(res.code).emit('room:chat_message', res.message);
      }
    });

    socket.on('room:emote', (payload: { text?: unknown }) => {
      const res = roomManager.addChatMessage(socket.id, payload?.text, true);
      if (res) {
        io.to(res.code).emit('room:chat_message', res.message);
        const snapshot = roomManager.getRoomSnapshot(res.code);
        if (snapshot) io.to(res.code).emit('room:state', snapshot);
      }
    });

    socket.on('room:anim_emote', (payload: { emoteId?: unknown }) => {
      const res = roomManager.triggerAnimEmote(socket.id, payload?.emoteId);
      if (res) {
        io.to(res.code).emit('room:anim_emote', {
          playerId: res.playerId,
          emoteId: res.emoteId,
        });
      }
    });

    socket.on('player:input', (payload) => {
      roomManager.setPlayerInput(socket.id, payload ?? {});
    });

    socket.on('disconnect', () => {
      const res = roomManager.handleDisconnect(socket.id);
      if (res && res.snapshot) {
        io.to(res.code).emit('room:state', res.snapshot);
      }
      const partyRes = roomManager.unregisterSocketIdentity(socket.id);
      if (partyRes) {
        for (const sid of partyRes.notifySockets) {
          io.to(sid).emit('party:state', partyRes.party);
        }
      }
    });
  });

  // 20Hz authoritative room simulation loop
  const TICK_MS = 50;
  setInterval(() => {
    const updates = roomManager.stepAllRooms(TICK_MS / 1000);
    for (const u of updates) {
      if (u.snapshot) {
        io.to(u.code).emit('room:state', u.snapshot);
      }
      if (u.phaseChanged === 'results' && u.results) {
        io.to(u.code).emit('match:results', u.results);
      }
    }

    for (const code of roomManager.getActiveRoomCodes()) {
      const tick = roomManager.getMatchTickPayload(code);
      if (tick && tick.phase === 'playing') {
        io.to(code).emit('match:tick', tick);
      }
      const events = roomManager.consumePendingEvents(code);
      if (events.length > 0) {
        io.to(code).emit('match:events', events);
      }
    }
  }, TICK_MS);

  // Prune expired 30s disconnect grace windows
  setInterval(() => {
    const pruned = roomManager.pruneExpiredDisconnects();
    for (const item of pruned) {
      if (!item.deleted && item.snapshot) {
        io.to(item.code).emit('room:state', item.snapshot);
      }
    }
  }, 2000);

  if (IS_PROD) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FAT RUSH server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
