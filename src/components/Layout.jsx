import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import LogoutConfirm from './LogoutConfirm';

// Lazy loading all pages
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Tracking = lazy(() => import('../pages/Tracking'));
const Devices = lazy(() => import('../pages/Devices'));
const Users = lazy(() => import('../pages/Users'));
const Trips = lazy(() => import('../pages/Trips'));
const Reports = lazy(() => import('../pages/Reports'));
const Settings = lazy(() => import('../pages/Settings'));
const LiveTracking = lazy(() => import('../pages/LiveTracking'));
const Profile = lazy(() => import('../pages/Profile'));
const Vehicles = lazy(() => import('../pages/Vehicles'));

import LogoSpinner from './LogoSpinner';

const LoadingState = () => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    width: '100%',
    padding: '100px 0'
  }}>
    <LogoSpinner size={64} message="Initializing..." />
  </div>
);



const Layout = ({ onLogout }) => {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    return saved === 'true';
  });
  const [focusedVehicleId, setFocusedVehicleId] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', isSidebarCollapsed);
  }, [isSidebarCollapsed]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  const toggleSidebar = () => setIsSidebarCollapsed(prev => !prev);
  const toggleMobileMenu = () => setIsMobileMenuOpen(prev => !prev);
  
  const handleLogoutTrigger = () => {
    setShowLogoutModal(true);
  };

  // Mapping paths to internal state IDs for Titles and Sidebar
  const pathMap = {
    '/': 'tracking',
    '/live-tracking': 'livetracking',
    '/manage-device': 'devices',
    '/manage-user': 'users',
    '/manage-vehicle': 'vehicles',
    '/trips-history': 'trips',
    '/logs-report': 'reports',
    '/system-settings': 'settings',
    '/profile': 'profile'
  };

  const activeTab = pathMap[location.pathname] || 'tracking';

  const handleTabChange = (newPath, data = null) => {
    // If we receive an ID instead of a path, map it back
    // (Legacy support for bits that still call setActiveTab with ID)
    const idToPath = {
      'tracking': '/',
      'livetracking': '/live-tracking',
      'devices': '/manage-device',
      'users': '/manage-user',
      'vehicles': '/manage-vehicle',
      'trips': '/trips-history',
      'reports': '/logs-report',
      'settings': '/system-settings',
      'profile': '/profile'
    };

    const targetPath = idToPath[newPath] || newPath;
    navigate(targetPath);

    if (data && data.vehicleId) {
      setFocusedVehicleId(data.vehicleId);
    }
  };

  const titles = {
    tracking: 'Dashboard',
    livetracking: 'Live Tracking',
    devices: 'Manage Device',
    users: 'Manage User',
    vehicles: 'Manage Vehicle',
    trips: 'Trips and History',
    reports: 'Logs and Report',
    settings: 'System Settings',
    profile: 'Profile',
  };

  return (
    <div className={`layout-wrapper fade-in ${isSidebarCollapsed ? 'sidebar-collapsed' : ''} ${isMobileMenuOpen ? 'mobile-menu-open' : ''}`}>
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onLogout={handleLogoutTrigger}
        theme={theme}
        isCollapsed={isSidebarCollapsed}
        toggleSidebar={toggleSidebar}
        isMobileMenuOpen={isMobileMenuOpen}
        toggleMobileMenu={toggleMobileMenu}
      />
      <div className="main-content">
        <Header
          title={titles[activeTab] || 'Dashboard'}
          setSearchQuery={setSearchQuery}
          searchQuery={searchQuery}
          onLogout={handleLogoutTrigger}
          setActiveTab={handleTabChange}
          theme={theme}
          toggleTheme={toggleTheme}
          toggleSidebar={toggleSidebar}
          isSidebarCollapsed={isSidebarCollapsed}
          toggleMobileMenu={toggleMobileMenu}
        />
        <main className="content-area">
          <Suspense fallback={<LoadingState />}>
            <Routes>
              <Route path="/" element={<Tracking setActiveTab={handleTabChange} searchQuery={searchQuery} theme={theme} />} />
              <Route path="/live-tracking" element={<LiveTracking focusedVehicleId={focusedVehicleId} setFocusedVehicleId={setFocusedVehicleId} searchQuery={searchQuery} theme={theme} />} />
              <Route path="/manage-device" element={<Devices theme={theme} />} />
              <Route path="/manage-user" element={<Users theme={theme} />} />
              <Route path="/manage-vehicle" element={<Vehicles theme={theme} />} />
              <Route path="/trips-history" element={<Trips theme={theme} />} />
              <Route path="/logs-report" element={<Reports theme={theme} />} />
              <Route path="/system-settings" element={<Settings theme={theme} />} />
              <Route path="/profile" element={<Profile theme={theme} />} />
              {/* Catch-all to redirect to dashboard */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

      </div>
      
      <LogoutConfirm 
        isOpen={showLogoutModal} 
        onConfirm={() => {
          setShowLogoutModal(false);
          onLogout();
        }} 
        onCancel={() => setShowLogoutModal(false)} 
      />
    </div>
  );
};

export default Layout;
