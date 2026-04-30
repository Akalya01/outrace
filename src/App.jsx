import React, { useState, Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

const Layout = lazy(() => import('./components/Layout'));
const Login = lazy(() => import('./pages/Login'));
import LogoSpinner from './components/LogoSpinner';
import { SocketProvider } from './context/SocketProvider';
import { preloadAllModules, clearCache } from './api/api';

const LoadingFallback = () => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    width: '100%',
    backgroundColor: '#f8fafc'
  }}>
    <LogoSpinner size={80} message="Syncing with Outrace..." />
  </div>
);



function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    // Initial state from sessionStorage for a "Session Wise" behavior
    return sessionStorage.getItem('isLoggedIn') === 'true';
  });

  const handleLogin = () => {
    setIsLoggedIn(true);
    sessionStorage.setItem('isLoggedIn', 'true');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    sessionStorage.removeItem('isLoggedIn');
    sessionStorage.removeItem('activeTab');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    clearCache();
    window.location.reload(); // Hard refresh to clear state
  };

  // Preload data for all modules when logged in
  React.useEffect(() => {
    if (isLoggedIn) {
      preloadAllModules();
    }
  }, [isLoggedIn]);

  React.useEffect(() => {
    const handleAuthFailure = () => {
      handleLogout();
    };

    window.addEventListener('outrace-unauthorized', handleAuthFailure);
    return () => {
      window.removeEventListener('outrace-unauthorized', handleAuthFailure);
    };
  }, []);

  const accessToken = sessionStorage.getItem('accessToken');

  return (
    <div className="app">
      <SocketProvider token={accessToken}>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* If not logged in, show Login. If already logged in, redirect away from /login */}
            <Route 
              path="/login" 
              element={!isLoggedIn ? <Login onLogin={handleLogin} /> : <Navigate to="/" replace />} 
            />
            
            {/* Catch-all route: If logged in, show Layout. If not, redirect to /login */}
            <Route 
              path="/*" 
              element={isLoggedIn ? <Layout onLogout={handleLogout} /> : <Navigate to="/login" replace />} 
            />
          </Routes>
        </Suspense>
      </SocketProvider>
    </div>
  );


}

export default App;
