import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext();

export const SocketProvider = ({ children, token }) => {
  const [fleetStatus, setFleetStatus] = useState({}); // Stores ALL vehicles by their ID
  const socketRef = useRef();

  useEffect(() => {
    if (!token) return;

    // 1. Connect with Admin Token
    socketRef.current = io('http://172.235.29.67:4000', {
      transports: ['websocket'],
      query: { token: token }
    });

    // 2. Listen for Global 'Fleet_Update' (High Visibility)
    socketRef.current.on('fleet_update', (data) => {
      const logTime = new Date().toLocaleString();
      console.log(`${logTime} [Websocket]: [BROADCAST] -> 🟢 LIVE Move Received | Vehicle: ${data.registrationNumber} | Frame:`, data);
      setFleetStatus((prev) => ({
        ...prev,
        [data.deviceId]: data // Updates specific vehicle, keeps others
      }));
    });

    socketRef.current.on('connect', () => console.log('🟢 Admin Monitoring Connected!'));
    socketRef.current.on('disconnect', () => console.log('🔴 Admin Monitoring Disconnected!'));

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [token]);

  return (
    <SocketContext.Provider value={{ fleetStatus, socket: socketRef.current }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
