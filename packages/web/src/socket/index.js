import { io } from 'socket.io-client';

let socket = null;

export function connectSocket(token) {
  if (socket) return socket;
  socket = io('/', {
    path: '/socket.io',
    auth: { token },
    transports: ['websocket', 'polling']
  });
  socket.on('connect', () => {
    console.log('[socket] connected', socket.id);
  });
  socket.on('connect_error', (err) => {
    console.error('[socket] connect error', err.message);
  });
  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
