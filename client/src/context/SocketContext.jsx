import { createContext, useEffect, useState, useContext } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext();

export function SocketProvider({ children }) {
  const { user } = useContext(AuthContext);
  const [alert, setAlert] = useState(null);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!user) return;

    const newSocket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      newSocket.emit('join', user.id);
    });

    newSocket.on('alert', (data) => {
      setAlert(data);
    });

    return () => newSocket.disconnect();
  }, [user]);

  const clearAlert = () => setAlert(null);

  return (
    <SocketContext.Provider value={{ socket, alert, setAlert, clearAlert }}>
      {children}
    </SocketContext.Provider>
  );
}
