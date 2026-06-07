import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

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
    const { user } = useAuth();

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

    useEffect(() => {
        if (socket && user?._id) {
            socket.emit('join_user', user._id);
            console.log('[Socket] Emitted join_user room:', user._id);

            return () => {
                socket.emit('leave_user', user._id);
            };
        }
    }, [socket, user?._id]);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    );
};

