import React, { useState, useEffect } from 'react';
import {
  User, Mail, Phone, Shield,
  Check, Edit2, Key, Bell,
  Activity, Clock, Eye, EyeOff,
  MapPin, ChevronRight, Lock,
  Briefcase, CheckCircle2, AlertCircle
} from 'lucide-react';
import { getProfile, updateProfile, changePassword } from '../api/api';
import LogoSpinner from '../components/LogoSpinner';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const Profile = () => {
  const [activeTab, setActiveTab] = useState('Profile Info');
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [editData, setEditData] = useState({ name: '', phone_number: '' });
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPasswords, setShowPasswords] = useState({
    old: false,
    new: false,
    confirm: false
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ type: '', text: '' });
  const [isUpdating, setIsUpdating] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);

  // Dynamic log formatter
  const formatLogTime = (dateInput) => {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return 'Recently';

    // Check if it's today
    const today = new Date();
    if (d.toDateString() === today.toDateString()) {
      return `Today, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    }

    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  };

  const addLog = (action, details, type) => {
    const newLog = {
      id: Date.now(),
      action,
      details,
      time: formatLogTime(new Date()),
      type
    };
    setActivityLogs(prev => [newLog, ...prev]);
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const response = await getProfile();
      if (!response.error) {
        setProfileData(response.data);
        setEditData({
          name: response.data.user.name,
          phone_number: response.data.user.phone_number.toString()
        });

        // Update sessionStorage user data and notify header
        const currentUser = JSON.parse(sessionStorage.getItem('user') || '{}');
        const updatedUser = { ...currentUser, ...response.data.user };
        sessionStorage.setItem('user', JSON.stringify(updatedUser));
        window.dispatchEvent(new Event('user-profile-updated'));

        // Initialize logs with dynamic data once
        if (activityLogs.length === 0) {
          const now = new Date();
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);

          setActivityLogs([
            { id: 1, action: 'Login successful', details: 'Chrome · Windows · Current Session', time: 'Active Now', type: 'login' },
            { id: 2, action: 'Profile updated', details: 'Personal information refreshed', time: formatLogTime(response.data.user.updatedAt), type: 'edit' },
            { id: 3, action: 'Login successful', details: 'Chrome · Mac OS · IP: 192.168.4.12', time: formatLogTime(yesterday), type: 'login' },
            { id: 4, action: 'Account created', details: 'Mission access granted by Administrator', time: formatLogTime(response.data.user.createdAt), type: 'create' },
          ]);
        }
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      showTemporaryMessage('error', 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const showTemporaryMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  const validateEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const validatePhone = (phone) => {
    return /^\d{10}$/.test(phone);
  };

  const validatePassword = (password) => {
    const requirements = {
      length: password.length >= 8,
      number: /\d/.test(password),
      uppercase: /[A-Z]/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password)
    };
    return requirements;
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => ({ ...prev, [name]: value }));

    // Clear field-specific error
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm(prev => ({ ...prev, [name]: value }));

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleUpdateProfile = async () => {
    const newErrors = {};
    if (!editData.name.trim()) newErrors.name = 'Name is required';
    if (!validatePhone(editData.phone_number)) newErrors.phone_number = 'Phone must be 10 digits';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setIsUpdating(true);
      const response = await updateProfile({
        name: editData.name,
        phone_number: parseInt(editData.phone_number)
      });

      if (!response.error) {
        showTemporaryMessage('success', 'Profile updated successfully');
        addLog('Profile updated', 'Name or Contact details modified', 'edit');
        await fetchProfile(); // Refresh data
      } else {
        showTemporaryMessage('error', response.message || 'Update failed');
      }
    } catch (error) {
      showTemporaryMessage('error', 'An error occurred during update');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleChangePass = async () => {
    const newErrors = {};
    const requirements = validatePassword(passwordForm.newPassword);

    if (!passwordForm.oldPassword) newErrors.oldPassword = 'Current password is required';
    if (!requirements.length || !requirements.number || !requirements.uppercase || !requirements.special) {
      newErrors.newPassword = 'Password does not meet requirements';
    } else if (passwordForm.newPassword === passwordForm.oldPassword) {
      newErrors.newPassword = 'New password must be different from the current password.';
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setIsUpdating(true);
      const response = await changePassword({
        oldPassword: passwordForm.oldPassword,
        newPassword: passwordForm.newPassword
      });

      if (!response.error) {
        showTemporaryMessage('success', 'Password updated successfully');
        addLog('Password changed', 'Security credentials updated', 'create');
        setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      } else {
        showTemporaryMessage('error', response.message || 'Update failed');
      }
    } catch (error) {
      showTemporaryMessage('error', 'An error occurred');
    } finally {
      setIsUpdating(false);
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Activity Log Report', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
    doc.text(`User: ${profileData?.user?.name} (${profileData?.user?.email})`, 14, 37);

    const tableData = activityLogs.map(log => [
      log.time,
      log.action,
      log.details
    ]);

    autoTable(doc, {
      head: [['Time', 'Action', 'Details']],
      body: tableData,
      startY: 45,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 5 },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 50 },
        2: { cellWidth: 'auto' }
      }
    });

    doc.save(`Activity_Log_${profileData?.user?.name.replace(/\s+/g, '_')}.pdf`);
  };

  const isProfileChanged = profileData && (
    editData.name !== profileData.user.name ||
    editData.phone_number !== profileData.user.phone_number.toString()
  );

  if (loading) {
    return (
      <div className="profile-loading-container">
        <LogoSpinner size={60} message="Accessing Mission Profile..." />
      </div>
    );
  }

  const user = profileData?.user || {};
  const stats = profileData?.stats || {};
  const passReqs = validatePassword(passwordForm.newPassword);

  return (
    <div className="profile-container fade-in">
      {/* Tab Navigation */}
      <div className="profile-tabs-header">
        {['Profile Info', 'Change Password',].map(tab => (
          <button
            key={tab}
            className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {message.text && (
        <div className={`message-banner ${message.type}`}>
          {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      <div className="profile-content-scrollable">
        {activeTab === 'Profile Info' && (
          <div className="profile-info-grid">
            {/* Left Side: Summary Card */}
            <div className="summary-section">
              <div className="summary-card">
                <div className="summary-banner"></div>
                <div className="summary-content">
                  <div className="avatar-container">
                    <div className="avatar-circle">
                      {user.name?.charAt(0) || 'A'}
                      <div className="online-indicator"></div>
                    </div>
                  </div>
                  <h2 className="user-name">{user.name}</h2>
                  <p className="user-email">{user.email}</p>
                  <div className="role-badge">
                    <Shield size={14} /> Super Admin
                  </div>

                  {/* <div className="quick-stats-row">
                    <div className="q-stat">
                      <span className="q-val">{stats.totalVehicles || 0}</span>
                      <span className="q-lbl">Vehicles</span>
                    </div>
                    <div className="q-divider"></div>
                    <div className="q-stat">
                      <span className="q-val">{stats.totalTrips || 0}</span>
                      <span className="q-lbl">Trips</span>
                    </div>
                    <div className="q-divider"></div>
                    <div className="q-stat">
                      <span className="q-val">{stats.totalKm || '0.0'}</span>
                      <span className="q-lbl">km Total</span>
                    </div>
                    <div className="q-divider"></div>
                    <div className="q-stat">
                      <span className="q-val">{stats.notificationCount || 0}</span>
                      <span className="q-lbl">Alerts</span>
                    </div>
                  </div> */}

                  <div className="detail-list">
                    {/* <div className="d-item">
                      <span className="d-label">Verified Status</span>
                      <span className="d-value status-active" style={{ fontSize: '0.85rem' }}>
                        <CheckCircle2 size={12} /> Verified
                      </span>
                    </div> */}
                    <div className="d-item">
                      <span className="d-label">Phone</span>
                      <span className="d-value">+{user.phone_number}</span>
                    </div>
                    <div className="d-item">
                      <span className="d-label">Role</span>
                      <span className="d-value">Super Admin ({user.role_id})</span>
                    </div>
                    <div className="d-item">
                      <span className="d-label">Status</span>
                      <span className="d-value status-active">
                        <span className="dot"></span> Active
                      </span>
                    </div>
                    <div className="d-item">
                      <span className="d-label">Blocked</span>
                      <span className="d-value status-no">
                        <span className="dot"></span> No
                      </span>
                    </div>
                    <div className="d-item">
                      <span className="d-label">Joined</span>
                      <span className="d-value">{new Date(user.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="d-item">
                      <span className="d-label">Last updated</span>
                      <span className="d-value">{new Date(user.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, {new Date(user.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side: Forms */}
            <div className="form-section">
              <div className="settings-card">
                <div className="card-header">
                  <div className="header-icon user-icon"><User size={20} /></div>
                  <div className="header-text">
                    <h3>Personal information</h3>
                    <p>Update your name, email and contact details</p>
                  </div>
                  <div className="active-session-pill">
                    <span className="dot pulse"></span> Active Session
                  </div>
                </div>

                <div className="card-body">
                  <div className="input-row">
                    <div className="input-group">
                      <label>Full name </label>
                      <div className={`input-wrapper ${errors.name ? 'error' : ''}`}>
                        <User size={16} />
                        <input
                          type="text"
                          name="name"
                          value={editData.name}
                          onChange={handleEditChange}
                          placeholder="Outrace Admin"
                        />
                      </div>
                      {errors.name && <span className="error-text">{errors.name}</span>}
                    </div>
                    <div className="input-group">
                      <label>Email address </label>
                      <div className="input-wrapper disabled">
                        <Mail size={16} />
                        <input type="email" value={user.email || ''} readOnly />
                      </div>
                    </div>
                  </div>

                  <div className="input-row">
                    <div className="input-group">
                      <label>Phone number </label>
                      <div className={`input-wrapper ${errors.phone_number ? 'error' : ''}`}>
                        <Phone size={16} />
                        <input
                          type="text"
                          name="phone_number"
                          value={editData.phone_number}
                          onChange={(e) => {
                            if (/^\d*$/.test(e.target.value) && e.target.value.length <= 10) {
                              handleEditChange(e);
                            }
                          }}
                          placeholder="1234567890"
                        />
                      </div>
                      {errors.phone_number && <span className="error-text">{errors.phone_number}</span>}
                    </div>
                    <div className="input-group">
                      <label>Role</label>
                      <div className="input-wrapper disabled">
                        <input type="text" value="Super Admin" readOnly />
                      </div>
                      {/* <span className="helper-text">Role is managed by system</span> */}
                    </div>
                  </div>

                  <div className="input-row">

                    {/* <div className="input-group">
                      <label>Account status</label>
                      <div className="status-display-badge">
                        Active · Not Blocked
                      </div>
                    </div> */}
                  </div>
                </div>

                <div className="card-footer">
                  <span className="last-updated">
                    Last updated: {new Date(user.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, {new Date(user.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }).toLowerCase()}
                  </span>
                  <div className="footer-btns">
                    {/* <button className="btn-discard" onClick={() => setEditData({ name: user.name, phone_number: user.phone_number.toString() })}>Discard</button> */}
                    <button
                      className={`btn-save ${isProfileChanged && !isUpdating ? 'active' : ''}`}
                      disabled={!isProfileChanged || isUpdating}
                      onClick={handleUpdateProfile}
                    >
                      {isUpdating ? 'Saving...' : <><Check size={16} /> Save changes</>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Notification Preferences Section */}
              <div className="settings-card mt-24">
                <div className="card-header">
                  <div className="header-icon bell-icon"><Bell size={20} /></div>
                  <div className="header-text">
                    <h3>Notification preferences</h3>
                    <p>Choose what alerts you receive · <span className="orange-text">{stats.notificationCount || 0} unread</span></p>
                  </div>
                </div>
                <div className="pref-list">
                  <div className="pref-item">
                    <div className="pref-info">
                      <h4>Engine ON / OFF alerts</h4>
                      <p>Notify when engine state changes</p>
                    </div>
                    <label className="toggle-switch">
                      <input type="checkbox" defaultChecked />
                      <span className="slider"></span>
                    </label>
                  </div>
                  <div className="pref-item">
                    <div className="pref-info">
                      <h4>Device offline alerts</h4>
                      <p>Notify when a GPS device goes offline</p>
                    </div>
                    <label className="toggle-switch">
                      <input type="checkbox" defaultChecked />
                      <span className="slider"></span>
                    </label>
                  </div>
                  <div className="pref-item">
                    <div className="pref-info">
                      <h4>Trip summary reports</h4>
                      <p>Daily trip digest via email</p>
                    </div>
                    <label className="toggle-switch">
                      <input type="checkbox" />
                      <span className="slider"></span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Change Password' && (
          <div className="password-card-container">
            <div className="settings-card password-card">
              <div className="card-header centered">
                <div className="header-icon lock-icon"><Lock size={20} /></div>
                <div className="header-text">
                  <h3>Change password</h3>
                  <p>Use a strong password with 8+ characters</p>
                </div>
              </div>

              <div className="card-body">
                <div className="input-group full">
                  <label>Current password </label>
                  <div className={`input-wrapper ${errors.oldPassword ? 'error' : ''}`}>
                    <input
                      type={showPasswords.old ? "text" : "password"}
                      name="oldPassword"
                      value={passwordForm.oldPassword}
                      onChange={handlePasswordChange}
                      placeholder="Enter current password"
                    />
                    <button className="eye-toggle" onClick={() => togglePasswordVisibility('old')}>
                      {showPasswords.old ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.oldPassword && <span className="error-text">{errors.oldPassword}</span>}
                </div>

                <div className="input-group full">
                  <label>New password </label>
                  <div className={`input-wrapper ${errors.newPassword ? 'error' : ''}`}>
                    <input
                      type={showPasswords.new ? "text" : "password"}
                      name="newPassword"
                      value={passwordForm.newPassword}
                      onChange={handlePasswordChange}
                      placeholder="Enter new password"
                    />
                    <button className="eye-toggle" onClick={() => togglePasswordVisibility('new')}>
                      {showPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.newPassword && <span className="error-text">{errors.newPassword}</span>}
                </div>

                <div className="input-group full">
                  <label>Confirm new password </label>
                  <div className={`input-wrapper ${errors.confirmPassword ? 'error' : ''}`}>
                    <input
                      type={showPasswords.confirm ? "text" : "password"}
                      name="confirmPassword"
                      value={passwordForm.confirmPassword}
                      onChange={handlePasswordChange}
                      placeholder="Re-enter new password"
                    />
                    <button className="eye-toggle" onClick={() => togglePasswordVisibility('confirm')}>
                      {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.confirmPassword && <span className="error-text">{errors.confirmPassword}</span>}
                </div>

                <div className="password-requirements">
                  <div className="req-title">Password requirements</div>
                  <div className="req-grid">
                    <div className={`req-item ${passReqs.length ? 'met' : ''}`}>
                      <Check size={14} /> Minimum 8 characters
                    </div>
                    <div className={`req-item ${passReqs.uppercase ? 'met' : ''}`}>
                      <Check size={14} /> At least one uppercase letter
                    </div>
                    <div className={`req-item ${passReqs.number ? 'met' : ''}`}>
                      <Check size={14} /> At least one number
                    </div>
                    <div className={`req-item ${passReqs.special ? 'met' : ''}`}>
                      <Check size={14} /> At least one special character
                    </div>
                  </div>
                </div>
              </div>

              <div className="card-footer row-reverse">
                <button
                  className={`btn-update-pass ${(!isUpdating && passwordForm.newPassword) ? 'active' : ''}`}
                  disabled={isUpdating || !passwordForm.newPassword}
                  onClick={handleChangePass}
                >
                  <Lock size={16} /> Update password
                </button>
                <button
                  className="btn-clear"
                  onClick={() => setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Activity Log' && (
          <div className="activity-card-container">
            <div className="settings-card">
              <div className="card-header">
                <div className="header-icon clock-icon"><Clock size={20} /></div>
                <div className="header-text">
                  <h3>Activity log</h3>
                  <p>Recent account activity & login history</p>
                </div>
                <button className="btn-export" onClick={exportToPDF}>Export PDF</button>
              </div>

              <div className="activity-list-full">
                {activityLogs.map(log => (
                  <div key={log.id} className="act-row">
                    <div className={`act-main-icon ${log.type}-icon`}>
                      {log.type === 'login' && <User size={18} />}
                      {log.type === 'edit' && <Edit2 size={18} />}
                      {log.type === 'create' && <Lock size={18} />}
                      {log.type === 'logout' && <ChevronRight size={18} />}
                    </div>
                    <div className="act-details">
                      <h4>{log.action}</h4>
                      <p>{log.details}</p>
                    </div>
                    <div className="act-meta">{log.time}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .active-session-pill {
          margin-left: auto;
          background: rgba(34, 197, 94, 0.1);
          color: #22c55e;
          padding: 4px 12px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          display: flex;
          align-items: center;
          gap: 6px;
          gap: 6px;
          flex-shrink: 0;
        }

        .dot.pulse {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #22c55e;
          animation: dot-pulse 2s infinite;
        }

        @keyframes dot-pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.5); opacity: 0.5; }
          100% { transform: scale(1); opacity: 1; }
        }

        .profile-container {
          padding: 16px 24px;
          height: 100%;
          display: flex;
          flex-direction: column;
          color: var(--text-main);
          overflow-y: auto;
          background: var(--bg-main);
        }

        .profile-tabs-header {
          display: flex;
          gap: 24px;
          margin-bottom: 16px;
        }

        .tab-btn {
          padding: 10px 4px;
          font-weight: 700;
          color: var(--text-muted);
          border-bottom: 2px solid transparent;
          cursor: pointer;
          transition: all 0.2s;
          background: transparent;
          font-size: 0.85rem;
        }

        .tab-btn:hover { color: var(--text-main); }
        .tab-btn.active {
          color: #3b82f6;
          border-bottom-color: #3b82f6;
        }

        .message-banner {
          padding: 12px 16px;
          border-radius: 12px;
          margin-bottom: 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          font-weight: 600;
          font-size: 14px;
          animation: slideIn 0.3s ease-out;
        }

        .message-banner.success { background: #f0fdf4; color: #166534; border: 1px solid #dcfce7; }
        .message-banner.error { background: #fef2f2; color: #991b1b; border: 1px solid #fee2e2; }

        /* Dark mode overrides for message banner if needed */
        [data-theme='dark'] .message-banner.success { background: rgba(22, 101, 52, 0.2); color: #4ade80; border-color: rgba(74, 222, 128, 0.2); }
        [data-theme='dark'] .message-banner.error { background: rgba(153, 27, 27, 0.2); color: #f87171; border-color: rgba(248, 113, 113, 0.2); }

        @keyframes slideIn {
          from { transform: translateY(-10px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        .profile-content-scrollable {
          flex: 1;
        }

        .profile-info-grid {
          display: grid;
          grid-template-columns: 320px 1fr;
          gap: 24px;
        }

        .summary-card {
          background: var(--bg-card);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: var(--card-shadow);
          border: 1px solid rgba(0, 0, 0, 0.4) !important;
        }

        .summary-banner {
          height: 60px;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
        }

        .summary-content {
          padding: 0 20px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-top: -35px;
        }

        .avatar-container {
          position: relative;
          margin-bottom: 16px;
        }

        .avatar-circle {
          width: 70px;
          height: 70px;
          border-radius: 50%;
          background: #0f172a;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
          font-weight: 700;
          border: 4px solid var(--bg-card);
          position: relative;
        }

        .online-indicator {
          position: absolute;
          bottom: 4px;
          right: 4px;
          width: 14px;
          height: 14px;
          background: #22c55e;
          border: 2px solid var(--bg-card);
          border-radius: 50%;
        }

        .avatar-edit {
          position: absolute;
          top: 0;
          right: 0;
          width: 24px;
          height: 24px;
          background: #3b82f6;
          color: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border: 2px solid var(--bg-card);
        }

        .user-name { font-size: 1.1rem; font-weight: 700; margin: 0; color: var(--text-main); }
        .user-email { font-size: 13px; color: var(--text-muted); margin: 2px 0 14px; }

        .role-badge {
          background: rgba(59, 130, 246, 0.1);
          color: #3b82f6;
          padding: 6px 16px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 24px;
        }

        .quick-stats-row {
          display: flex;
          width: 100%;
          justify-content: space-between;
          padding: 14px 0;
          margin-bottom: 20px;
        }

        .q-stat { display: flex; flex-direction: column; align-items: center; }
        .q-val { font-size: 16px; font-weight: 800; color: var(--text-main); }
        .q-lbl { font-size: 10px; color: var(--text-muted); font-weight: 700; text-transform: uppercase; }
        .q-divider { width: 1px; background: var(--border); height: 25px; }

        .detail-list { width: 100%; display: flex; flex-direction: column; gap: 14px; }
        .d-item { display: flex; justify-content: space-between; font-size: 13px; }
        .d-label { color: var(--text-muted); font-weight: 600; }
        .d-value { color: var(--text-main); font-weight: 600; text-align: right; }
        .link-text { color: #3b82f6; cursor: pointer; }
        .status-active { color: #22c55e; display: flex; align-items: center; gap: 6px; }
        .status-no { color: #22c55e; display: flex; align-items: center; gap: 6px; }
        .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }

        .settings-card {
          background: var(--bg-card);
          border-radius: 16px;
          overflow: hidden;
          margin-bottom: 20px;
          border: 1px solid rgba(0, 0, 0, 0.4) !important;
        }

        .mt-24 { margin-top: 24px; }

        .card-header {
          padding: 18px 20px;
          display: flex;
          align-items: center;
          gap: 14px;
          justify-content: flex-start;
        }

        .card-header.centered { flex-direction: column; align-items: center; text-align: center; }

        .header-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .user-icon { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
        .bell-icon { background: rgba(249, 115, 22, 0.1); color: #f97316; }
        .lock-icon { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
        .clock-icon { background: var(--bg-main); color: var(--text-muted); }

        .header-text {
          flex: initial;
          min-width: 0;
        }

        .header-text h3 { margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main); }
        .header-text p { margin: 2px 0 0; font-size: 0.75rem; color: var(--text-muted); }
        .orange-text { color: #f97316; font-weight: 700; }

        .id-badge {
          margin-left: auto;
          background: var(--bg-main);
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          color: #3b82f6;
          color: #3b82f6;
          flex-shrink: 0;
        }

        .card-body { padding: 24px; }

        .input-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .input-group { display: flex; flex-direction: column; gap: 6px; }
        .input-group.full { margin-bottom: 20px; }
        .input-group label { font-size: 13px; font-weight: 700; color: var(--text-main); }
        .input-group label::after { content: " *"; color: #ef4444; }

        .input-wrapper {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 12px;
          background: var(--bg-card);
          border-radius: 10px;
          transition: all 0.2s;
        }

        .input-wrapper:focus-within { border-color: #3b82f6; box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1); }
        .input-wrapper.error { border-color: #ef4444; }
        .input-wrapper.disabled { background: var(--bg-main); cursor: not-allowed; opacity: 0.7; }
        .input-wrapper svg { color: var(--text-muted); }
        .input-wrapper input { border: none !important; outline: none !important; width: 100%; font-size: 13px; font-weight: 600; color: var(--text-main); background: transparent !important; }
        .input-wrapper.disabled input { color: var(--text-muted); }
        .input-wrapper input:-webkit-autofill,
        .input-wrapper input:-webkit-autofill:hover, 
        .input-wrapper input:-webkit-autofill:focus {
          -webkit-text-fill-color: var(--text-main) !important;
          -webkit-box-shadow: 0 0 0px 1000px transparent inset !important;
          transition: background-color 5000s ease-in-out 0s;
        }

        .error-text { font-size: 12px; color: #ef4444; margin-top: 4px; font-weight: 500; }
        .helper-text { font-size: 11px; color: var(--text-muted); margin-top: 4px; }

        .status-display-badge {
          color: #22c55e;
          font-size: 13px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 6px;
          height: 38px;
          padding: 0;
          margin: 0;
        }

        .card-footer {
          padding: 20px 24px;
          background: var(--bg-main);
          border-top: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .card-footer.row-reverse { flex-direction: row-reverse; gap: 16px; }

        .last-updated { font-size: 12px; color: var(--text-muted); font-weight: 500; }
        .footer-btns { display: flex; gap: 12px; }

        .btn-save {
          padding: 8px 20px;
          border-radius: 8px;
          font-weight: 700;
          font-size: 13px;
          background: var(--border);
          color: var(--text-muted);
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
          border: none;
        }

        .btn-save.active { background: #3b82f6; color: white; cursor: pointer; }
        .btn-save.active:hover { background: #2563eb; }

        .pref-list { padding: 0 24px; }
        .pref-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 0;
          border-bottom: 1px solid var(--border);
        }

        .pref-item:last-child { border-bottom: none; }
        .pref-info h4 { margin: 0; font-size: 14px; font-weight: 700; color: var(--text-main); }
        .pref-info p { margin: 4px 0 0; font-size: 12px; color: var(--text-muted); }

        .toggle-switch {
          position: relative;
          display: inline-block;
          width: 40px;
          height: 20px;
        }

        .toggle-switch input { opacity: 0; width: 0; height: 0; }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: var(--border);
          transition: .4s;
          border-radius: 34px;
        }

        .slider:before {
          position: absolute;
          content: "";
          height: 14px; width: 14px;
          left: 3px; bottom: 3px;
          background-color: white;
          transition: .4s;
          border-radius: 50%;
        }

        input:checked + .slider { background-color: #3b82f6; }
        input:checked + .slider:before { transform: translateX(20px); }

        /* Password Card Specifics */
        .password-card-container {
          max-width: 560px;
          margin: 0 auto;
        }

        .eye-toggle {
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 0;
          display: flex;
          align-items: center;
        }

        .password-requirements {
          background: rgba(59, 130, 246, 0.05);
          border-radius: 12px;
          padding: 18px;
          border: 1px solid rgba(59, 130, 246, 0.1);
          margin-top: 8px;
        }

        .req-title { font-size: 13px; font-weight: 700; color: #3b82f6; margin-bottom: 12px; }
        .req-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .req-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          font-weight: 600;
          color: var(--text-muted);
        }

        .req-item.met { color: #3b82f6; }
        .req-item svg { width: 14px; height: 14px; }

        .btn-update-pass {
          background: #ef4444;
          color: white;
          border: none;
          padding: 10px 24px;
          border-radius: 10px;
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          opacity: 0.5;
        }

        .btn-update-pass.active { opacity: 1; }
        .btn-update-pass:hover.active { background: #dc2626; }

        .btn-clear {
          background: transparent;
          border: 1px solid var(--border);
          padding: 10px 24px;
          border-radius: 10px;
          font-weight: 700;
          color: var(--text-muted);
          cursor: pointer;
        }

        .last-changed { font-size: 12px; color: var(--text-muted); font-weight: 600; margin-right: auto; }

        /* Activity Log */
        .activity-card-container { max-width: 800px; margin: 0 auto; }
        .btn-export {
          margin-left: auto;
          background: var(--bg-card);
          border: 1px solid var(--border);
          padding: 6px 16px;
          border-radius: 8px;
          font-weight: 700;
          font-size: 12px;
          color: var(--text-muted);
          cursor: pointer;
        }

        .activity-list-full { padding: 0; }
        .act-row {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 16px 24px;
          border-bottom: 1px solid var(--border);
        }
        .act-row:last-child { border-bottom: none; }

        .act-main-icon {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .login-icon { background: rgba(34, 197, 94, 0.1); color: #22c55e; }
        .edit-icon { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
        .create-icon { background: rgba(249, 115, 22, 0.1); color: #f97316; }
        .logout-icon { background: var(--bg-main); color: var(--text-muted); }

        .act-details { flex: 1; }
        .act-details h4 { margin: 0; font-size: 14px; font-weight: 700; color: var(--text-main); }
        .act-details p { margin: 4px 0 0; font-size: 12px; color: var(--text-muted); }
        .act-meta { font-size: 12px; color: var(--text-muted); font-weight: 500; }

        .profile-loading-container {
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--bg-main);
        }

        .fade-in { animation: fadeIn 0.4s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

    </div>
  );
};

export default Profile;
