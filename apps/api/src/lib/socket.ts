import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { JwtPayload, SocketEvent } from '@venue-manager/types';
import { prisma } from '@venue-manager/database';
import { config } from '../config';
import { logger } from '../lib/logger';

let io: Server | null = null;

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: config.corsOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) return next();

    try {
      const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
      const user = await prisma.user.findFirst({
        where: { id: decoded.sub, deletedAt: null, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!user) {
        return next(new Error('Unauthorized'));
      }
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.user?.sub;
    logger.debug(`Socket connected: ${socket.id}${userId ? ` (user: ${userId})` : ''}`);

    if (userId) {
      socket.join(`user:${userId}`);
    }

    socket.on(SocketEvent.JOIN_ROOM, (room: string) => {
      socket.join(room);
    });

    socket.on(SocketEvent.LEAVE_ROOM, (room: string) => {
      socket.leave(room);
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

export function emitToUser(userId: string, event: string, data: unknown) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, data);
}

export function emitToRoom(room: string, event: string, data: unknown) {
  if (!io) return;
  io.to(room).emit(event, data);
}

export function broadcast(event: string, data: unknown) {
  if (!io) return;
  io.emit(event, data);
}

/**
 * Instantly end all live sessions for a user: notify clients, then drop sockets.
 * Pair with revoking refresh tokens so they cannot re-auth.
 */
export function forceLogoutUser(
  userId: string,
  payload: { reason: string; message?: string } = { reason: 'SUSPENDED' },
) {
  if (!io) return;
  io.to(`user:${userId}`).emit(SocketEvent.FORCE_LOGOUT, payload);
  // Allow the event to flush before tearing down the transport
  setTimeout(() => {
    io?.in(`user:${userId}`).disconnectSockets(true);
  }, 50);
}
