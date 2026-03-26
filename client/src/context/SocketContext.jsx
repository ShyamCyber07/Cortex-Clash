import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';

const SocketContext = createContext(null);

export const useSocket = () => useContext(SocketContext);

// Hook to subscribe to a socket event cleanly
export const useSocketEvent = (event, handler) => {
    const socket = useSocket();
    useEffect(() => {
        if (!socket || !event || !handler) return;
        socket.on(event, handler);
        return () => socket.off(event, handler);
    }, [socket, event, handler]);
};

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);

    useEffect(() => {
        const newSocket = io(import.meta.env.VITE_API_URL, {
            transports: ['websocket', 'polling'],
            reconnectionAttempts: 5,
            reconnectionDelay: 2000,
        });

        newSocket.on('connect', () => console.log('[Socket] Connected:', newSocket.id));
        newSocket.on('disconnect', () => console.log('[Socket] Disconnected'));

        setSocket(newSocket);
        return () => newSocket.close();
    }, []);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    );
};
