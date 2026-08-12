import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1').replace(/\/api\/v1\/?$/, '');

export interface LiveNotification {
  id: string;
  title: string;
  message: string;
  isRead?: boolean;
  createdAt?: string;
  type?: string;
  data?: Record<string, unknown> | null;
}

/**
 * Connects to API Socket.io with JWT and invokes onNotification for `notification` events.
 * Reconnects when accessToken changes; cleans up on unmount.
 */
export function useNotificationSocket(
  accessToken: string | null | undefined,
  onNotification: (payload: LiveNotification) => void,
) {
  const handlerRef = useRef(onNotification);
  handlerRef.current = onNotification;

  useEffect(() => {
    if (!accessToken) return;

    const socket: Socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
    });

    socket.on('notification', (payload: LiveNotification) => {
      handlerRef.current(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [accessToken]);
}
