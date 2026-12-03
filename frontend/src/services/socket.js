// frontend/src/services/socket.js
import { io } from 'socket.io-client';

const PROD_BACKEND_URL = 'https://proyecto-pis-814769346481.europe-southwest1.run.app';
const SOCKET_URL = (
    import.meta.env.VITE_BACKEND_URL
    || (import.meta.env.DEV ? 'http://localhost:8080' : PROD_BACKEND_URL)
).replace(/\/$/, '');

let socketInstance = null;

export function conectarSocket(token) {
    if (!token) return null;

    if (socketInstance) {
        if (socketInstance.auth?.token === token) {
            if (!socketInstance.connected) {
                socketInstance.connect();
            }
            return socketInstance;
        }
        socketInstance.disconnect();
    }

    socketInstance = io(SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling']
    });

    return socketInstance;
}

export function obtenerSocket() {
    return socketInstance;
}

export function desconectarSocket() {
    if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
    }
}

export function suscribirSalaSocket(codigo, callback) {
    if (!socketInstance) return;
    socketInstance.emit('room:subscribe', { codigo }, callback);
}

export function desuscribirSalaSocket(codigo) {
    if (!socketInstance) return;
    socketInstance.emit('room:unsubscribe', { codigo });
}

export function jugarCartaSocket(datos, callback) {
    if (!socketInstance) return;
    socketInstance.emit('game:play_card', datos, callback);
}

export function robarCartaSocket(datos, callback) {
    if (!socketInstance) return;
    socketInstance.emit('game:draw_card', datos, callback);
}

export function reinsertarBombaSocket(datos, callback) {
    if (!socketInstance) return;
    socketInstance.emit('game:insert_bomb', datos, callback);
}

export function jugarNopeSocket(datos, callback) {
    if (!socketInstance) return;
    socketInstance.emit('game:nope', datos, callback);
}

export function abandonarPartidaSocket(datos, callback) {
    if (!socketInstance) return;
    socketInstance.emit('game:leave', datos, callback);
}
