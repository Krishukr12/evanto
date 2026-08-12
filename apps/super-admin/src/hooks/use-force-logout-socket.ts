import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SocketEvent } from '@venue-manager/types';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1').replace(/\/api\/v1\/?$/, '');

/**
 * Listens for server `auth:force-logout` (e.g. Super Admin suspended this user)
 * and invokes onForceLogout immediately — no page refresh required.
 */
export function useForceLogoutSocket(
  accessToken: string | null | undefined,
  onForceLogout: (payload: { reason?: string; message?: string }) => void,
) {
  const handlerRef = useRef(onForceLogout);
  handlerRef.current = onForceLogout;

  useEffect(() => {
    if (!accessToken) return;

    const socket: Socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
    });

    socket.on(SocketEvent.FORCE_LOGOUT, (payload: { reason?: string; message?: string }) => {
      handlerRef.current(payload || {});
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [accessToken]);
}
