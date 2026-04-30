import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, ChevronDown, Monitor, User, LogOut, Settings, BellRing, Sun, Moon, Menu, Wifi, Clock, ShieldCheck, Activity, AlertTriangle, Zap, CheckCircle2, MoreHorizontal } from 'lucide-react';
import { getActiveAlerts, acknowledgeAlert } from '../api/api';
import Logo from './Logo';

const Header = ({ title, searchQuery, setSearchQuery, onLogout, setActiveTab, theme, toggleTheme, toggleMobileMenu, isSidebarCollapsed }) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || '{}'));
  const [alerts, setAlerts] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  
  const prevAlertsCount = useRef(0);
  const initialLoad = useRef(true);
  const audioRef = useRef(null);

  // Initialize audio lazily to prevent redundant network hits on every render
  if (!audioRef.current && typeof window !== 'undefined') {
    audioRef.current = new Audio('https://raw.githubusercontent.com/rafaelrinaldi/beep/master/beep.mp3');
  }

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleProfileUpdate = () => {
      const updatedUser = JSON.parse(sessionStorage.getItem('user') || '{}');
      setUser(updatedUser);
    };

    const handleClickOutside = (event) => {
      if (!event.target.closest('.notification-wrapper-v2') && !event.target.closest('.user-access-v2')) {
        setShowNotifications(false);
        setShowProfile(false);
      }
    };

    window.addEventListener('user-profile-updated', handleProfileUpdate);
    document.addEventListener('mousedown', handleClickOutside);
    
    // Initial alerting fetch
    fetchAlerts();

    // Re-fetch alerts every 2 minutes for live updates
    const alertTimer = setInterval(fetchAlerts, 120000);
    
    return () => {
      window.removeEventListener('user-profile-updated', handleProfileUpdate);
      document.removeEventListener('mousedown', handleClickOutside);
      clearInterval(alertTimer);
    };
  }, []);

  const fetchAlerts = async () => {
    setLoadingAlerts(true);
    try {
      const response = await getActiveAlerts(0, 20);
      if (!response.error) {
        const newAlertData = response.data || [];
        
        // Play sound if fleet count increases after initialization
        if (!initialLoad.current && newAlertData.length > prevAlertsCount.current) {
          audioRef.current.play().catch(e => console.log("Sound blocked by interaction policy", e));
        }
        
        setAlerts(newAlertData);
        prevAlertsCount.current = newAlertData.length;
        initialLoad.current = false;
      }
    } catch (err) {
      console.error('Failed to fetch alerts:', err);
    } finally {
      setLoadingAlerts(false);
    }
  };

  const handleAcknowledge = async (id) => {
    try {
      const resp = await acknowledgeAlert(id);
      if (!resp.error) {
        // Optimistically remove from list
        setAlerts(prev => prev.filter(a => a._id !== id));
      }
    } catch (err) {
      console.error('Failed to acknowledge alert:', err);
    }
  };

  const getTimeAgo = (timestamp) => {
    const now = new Date();
    const alertTime = new Date(timestamp);
    const diffInMs = now - alertTime;
    const diffInMins = Math.floor(diffInMs / 60000);
    
    if (diffInMins < 1) return 'Just now';
    if (diffInMins < 60) return `${diffInMins}m ago`;
    const diffInHours = Math.floor(diffInMins / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    return alertTime.toLocaleDateString();
  };

  const getAlertIcon = (type) => {
    switch (type) {
      case 'OVERSPEED':
        return <Zap size={16} className="text-yellow-500" />;
      case 'GEOFENCE_EXIT':
      case 'GEOFENCE_ENTER':
        return <Activity size={16} className="text-blue-500" />;
      case 'CRITICAL':
      case 'PANIC':
        return <AlertTriangle size={16} className="text-red-500" />;
      default:
        return <Bell size={16} className="text-gray-500" />;
    }
  };

  const getParentPath = (title) => {
    const map = {
      'Dashboard': 'Overview',
      'Live Tracking': 'Fleet Live',
      'Manage Device': 'Hardware',
      'Manage User': 'Administration',
      'Manage Vehicle': 'Fleet Assets',
      'Trips and History': 'Logistics',
      'Logs and Report': 'Intelligence',
      'System Settings': 'Environment',
      'Profile': 'Identity',
      'Account Profile': 'Identity'
    };
    return map[title] || 'Overview';
  };

  const userInitial = user.name ? user.name.charAt(0).toUpperCase() : 'U';

  return (
    <header className="header premium-header-v2">
      <div className="header-left-v2">
        <button className="mobile-menu-trigger" onClick={toggleMobileMenu}>
          <Menu size={20} />
        </button>
        
        <div className="header-logo-v2" style={{ alignItems: 'center', gap: '10px', marginRight: '20px' }}>
          <Logo size={28} />
          <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)', letterSpacing: '-0.02em', opacity: 0.9 }}>
            Out<span style={{ opacity: 0.4, fontWeight: 400 }}>race</span>
          </span>
          <div style={{ width: '1px', height: '24px', background: 'var(--border)', margin: '0 10px' }}></div>
        </div>

        <div className="header-breadcrumb-v2">
          <div className="breadcrumb-path">
            <span className="path-root">{getParentPath(title)}</span>
            <span className="path-slash">/</span>
            <span className="path-current">{title}</span>
          </div>
          <div className="title-pulse-group">
            <h1 className="page-heading-v2">{title}</h1>
            <div className="status-indicator-v2 moving">
              <span className="pulse-dot-v2"></span>
              <span className="status-text-v2">LIVE</span>
            </div>
          </div>
        </div>
      </div>

 

      <div className="header-right-v2">
        <div className="system-health-v2">
          <div className="health-stat-v2" title="System Latency">
            <Activity size={14} className="health-icon" />
            <span>24ms</span>
          </div>
          <div className="health-stat-v2" title="Encryption Active">
            <ShieldCheck size={14} className="health-icon active" />
            <span>Encrypted</span>
          </div>
          <div className="time-display-v2">
            <Clock size={14} />
            <span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </div>
        </div>

        <div className="header-divider-v2"></div>

        <div className="header-controls-v2">
          <button className="control-btn-v2" title="Switch Theme" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className="notification-wrapper-v2">
            <button
              className={`control-btn-v2 ${showNotifications ? 'active' : ''}`}
              onClick={(e) => { e.stopPropagation(); setShowNotifications(!showNotifications); setShowProfile(false); }}
            >
              <Bell size={18} />
              {alerts.length > 0 && <span className="alert-count-v2 bounce-subtle">{alerts.length}</span>}
            </button>

            {showNotifications && (
              <div className="dropdown-v2 notification-dropdown-v2 fade-in-up">
                <div className="dropdown-header-v2">
                  <div className="header-meta-v2">
                    <h3>Fleet Vigilance</h3>
                    <span className="active-count-v2">{alerts.length} Active Alerts</span>
                  </div>
                  <button className="clear-all-v2" onClick={fetchAlerts}>Refresh</button>
                </div>
                <div className="notification-list-v2 custom-scrollbar-v2">
                  {loadingAlerts && alerts.length === 0 ? (
                    <div className="n-empty-state-v2">
                      <Activity size={24} className="spinning-slow" />
                      <p>Scanning Fleet Pulse...</p>
                    </div>
                  ) : alerts.length === 0 ? (
                    <div className="n-empty-state-v2">
                      <CheckCircle2 size={24} className="text-green-500" />
                      <p>Fleet Secure: No active alerts found.</p>
                    </div>
                  ) : (
                    alerts.map((alert) => (
                      <div key={alert._id} className={`notification-item-v2 detailed ${alert.type.toLowerCase()}`}>
                        <div className="n-marker-v2"></div>
                        <div className="n-icon-v2">
                          {getAlertIcon(alert.type)}
                        </div>
                        <div className="n-content-v2">
                          <div className="n-title-row-v2">
                            <span className="n-title-v2">{alert.type.replace(/_/g, ' ')}</span>
                            <span className="n-time-v2">{getTimeAgo(alert.timestamp)}</span>
                          </div>
                          <div className="n-vehicle-v2">
                             <span className="v-pill-v2">{alert.vehicleId?.registrationNumber || 'Unknown'}</span>
                             <span className="v-model-v2">{alert.vehicleId?.model}</span>
                          </div>
                          <p className="n-desc-v2">{alert.message}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="dropdown-footer-v2" onClick={() => { setActiveTab('reports'); setShowNotifications(false); }}>
                  Open Command Center Reports
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="user-access-v2">
          <div
            className={`profile-trigger-v2 ${showProfile ? 'active' : ''}`}
            onClick={(e) => { e.stopPropagation(); setShowProfile(!showProfile); setShowNotifications(false); }}
          >
            <div className="profile-avatar-v2">
              <div className="avatar-orb-v2">{userInitial}</div>
              <div className="avatar-status-v2 online"></div>
            </div>
            <div className="profile-info-v2">
              <span className="user-name-v2">{user.name || 'Admin'}</span>
              <span className="user-tag-v2">{user.role_name || 'Fleet Admin'}</span>
            </div>
            <ChevronDown size={14} className={`arrow-v2 ${showProfile ? 'rotated' : ''}`} />
          </div>

          {showProfile && (
            <div className="dropdown-v2 profile-dropdown-v2 fade-in-up">
              <div className="dropdown-group-v2">
                <button className="dropdown-link-v2" onClick={() => { setActiveTab('profile'); setShowProfile(false); }}>
                  <User size={16} />
                  <span>Administrative Profile</span>
                </button>
                <button className="dropdown-link-v2" onClick={() => { setActiveTab('settings'); setShowProfile(false); }}>
                  <Settings size={16} />
                  <span>System Environment</span>
                </button>
              </div>
              <div className="dropdown-divider-v2"></div>
              <div className="dropdown-group-v2">
                <button className="dropdown-link-v2 logout-btn-v2" onClick={() => { onLogout(); setShowProfile(false); }}>
                  <LogOut size={16} />
                  <span>Suspend Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
