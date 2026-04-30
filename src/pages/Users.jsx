import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users as UsersIcon,
  Search,
  MoreVertical,
  Edit2,
  Shield,
  ShieldOff,
  Plus,
  RefreshCw,
  Mail,
  Phone as PhoneIcon,
  Calendar,
  UserCheck,
  UserX,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  User,
  Check,
  Trash2,
  Edit3,
  UserPlus,
  Wifi,
  ShieldCheck,
  Navigation,
  MapPin,
  Clock,
  Navigation2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Car
} from 'lucide-react';
import { getAllUsers, getUserDetails, updateUser, registerUser, blockUser, getTripsByUser } from '../api/api';
import { Lock, EyeOff } from 'lucide-react';
import LogoSpinner from '../components/LogoSpinner';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icons
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const createHistoryNodeIcon = (type, color = '#3b82f6') => {
  let icon;
  if (type === 'start' || type === 'end') {
    icon = L.divIcon({
      className: `history-node-${type}`,
      html: `
        <div style="
          width: 28px; 
          height: 28px; 
          background: ${color}; 
          border: 3px solid white; 
          border-radius: 50%; 
          display: flex; 
          align-items: center; 
          justify-content: center; 
          box-shadow: 0 4px 12px rgba(0,0,0,0.2);
          color: white;
          font-weight: 900;
          font-size: 12px;
          font-family: var(--font-family);
        ">
          ${type === 'start' ? 'S' : 'E'}
        </div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  } else if (type === 'dot') {
    icon = L.divIcon({
      className: `history-node-dot`,
      html: `<div class="node-static-dot"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
  } else {
    icon = L.divIcon({
      className: `history-node-${type}`,
      html: `<div class="node-dot-${type}"></div>`,
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });
  }
  return icon;
};

const createVehicleMarkerIcon = (type = 'CAR') => {
  return L.divIcon({
    className: 'custom-vehicle-marker-icon',
    html: `<div class="v-marker-outer online" style="width: 44px; height: 44px; background: white; border: 2px solid #22c55e; border-radius: 50%; padding: 4px; box-shadow: 0 4px 15px rgba(0,0,0,0.15); display: flex; align-items: center; justify-content: center;">
             <img src="/src/assets/dashboard/${type.toLowerCase()}.png" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.src='/src/assets/dashboard/sedan.png'" />
             <div style="position: absolute; bottom: 2px; right: 2px; width: 10px; height: 10px; background: #22c55e; border: 2px solid white; border-radius: 50%;"></div>
           </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22]
  });
};

const Users = ({ theme }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  const [editingUser, setEditingUser] = useState({ name: '', phone_number: '', email: '', role_id: 2 });
  const [originalUser, setOriginalUser] = useState(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', phone_number: '', password: '', role_id: 2 });
  const [showPassword, setShowPassword] = useState(false);
  const [showTripsModal, setShowTripsModal] = useState(false);
  const [userTrips, setUserTrips] = useState([]);
  const [loadingTrips, setLoadingTrips] = useState(false);
  const [tripsFilterDate, setTripsFilterDate] = useState('2026-03-01');
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [selectedTripForMap, setSelectedTripForMap] = useState(null);
  const [isFullscreenMap, setIsFullscreenMap] = useState(false);
  const [mapRef, setMapRef] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [userToBlock, setUserToBlock] = useState(null);
  const [editError, setEditError] = useState(null);
  const [addError, setAddError] = useState(null);

  const handleFullscreenToggle = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
      setIsFullscreenMap(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreenMap(false);
      }
    }
  };

  useEffect(() => {
    const handleSync = () => {
      if (!document.fullscreenElement) setIsFullscreenMap(false);
    };
    document.addEventListener('fullscreenchange', handleSync);
    return () => document.removeEventListener('fullscreenchange', handleSync);
  }, []);

  const [showFloatingCard, setShowFloatingCard] = useState(true);

  useEffect(() => {
    if (selectedTripForMap) setShowFloatingCard(true);
  }, [selectedTripForMap]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const itemsPerPage = 25;

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await getAllUsers(currentPage, itemsPerPage);
      if (!response.error) {
        setUsers(response.data);
        const total = response.totalCount || response.total || (response.meta ? response.meta.totalItems : 0);
        if (total) {
          setTotalUsers(total);
        } else {
          // Discovery mode: if the current page is full, assume there is at least one more page
          const discoveredTotal = response.data?.length === itemsPerPage 
            ? currentPage * itemsPerPage + 1 
            : (currentPage - 1) * itemsPerPage + (response.data?.length || 0);
          setTotalUsers(discoveredTotal);
        }
        setError(null);
      } else {
        const errorMsg = response.message || 'Failed to fetch users';
        setError(errorMsg);
        handleShowToast(errorMsg, 'error');
      }
    } catch (err) {
      const errorMsg = 'An error occurred while fetching users';
      setError(errorMsg);
      handleShowToast(errorMsg, 'error');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentPage]);

  const formatErrorMessage = (msg) => {
    if (!msg) return 'An unexpected error occurred';
    if (typeof msg !== 'string') return 'An error occurred';

    if (msg.includes('E11000') || msg.includes('duplicate key error')) {
      if (msg.includes('phone_number')) return 'This phone number is already linked to another account.';
      if (msg.includes('email')) return 'This email address is already in use by another user.';
      return 'A user with similar unique details already exists.';
    }
    return msg;
  };

  const handleShowToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const validateEmail = (email) => {
    // Only allow alphanumeric characters before @gmail.com
    return /^[a-zA-Z0-9]+@gmail\.com$/.test(email);
  };

  const validatePhone = (phone) => {
    const clean = phone && phone.toString().replace(/\D/g, '');
    return clean && clean.length === 10;
  };

  const validatePassword = (pass) => {
    const minLength = pass.length >= 8;
    const hasUpper = /[A-Z]/.test(pass);
    const hasNumber = /\d/.test(pass);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(pass);
    return {
      isValid: minLength && hasUpper && hasNumber && hasSpecial,
      minLength, hasUpper, hasNumber, hasSpecial
    };
  };

  const handleViewClick = async (user) => {
    setLoading(true);
    try {
      const response = await getUserDetails(user.id);
      if (!response.error) {
        setSelectedUser(response.data);
        setShowViewModal(true);
      } else {
        handleShowToast(response.message || 'Failed to load user details', 'error');
      }
    } catch (err) {
      handleShowToast('Error fetching user data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (user) => {
    setSelectedUser(user);
    const data = {
      name: user.name,
      phone_number: user.phone_number || '',
      email: user.email || '',
      role_id: user.role_id || 2
    };
    setEditingUser(data);
    setOriginalUser(data);
    setEditError(null);
    setShowEditModal(true);
  };

  const isEditChanged = () => {
    if (!originalUser || !editingUser) return false;
    return (
      editingUser.name.trim() !== originalUser.name.trim() ||
      editingUser.phone_number.toString().trim() !== originalUser.phone_number.toString().trim() ||
      parseInt(editingUser.role_id) !== parseInt(originalUser.role_id)
    );
  };

  const handleUpdateSubmission = async (e) => {
    e.preventDefault();
    setEditError(null);

    if (!editingUser.name.trim()) return setEditError('Please enter the user\'s full name');
    if (editingUser.name.length > 20) return setEditError('Name is too long. Please limit it to 20 characters.');
    if (!validatePhone(editingUser.phone_number)) return setEditError('Please enter a valid 10-digit mobile number');

    setSubmitting(true);
    try {
      const payload = {
        name: editingUser.name,
        phone_number: editingUser.phone_number,
        role_id: parseInt(editingUser.role_id)
      };

      const response = await updateUser(selectedUser.id, payload);
      if (!response.error) {
        handleShowToast(response.message || 'User details updated successfully!', 'success');
        setShowEditModal(false);
        await fetchUsers();
      } else {
        setEditError(formatErrorMessage(response.message || 'Update failed'));
      }
    } catch (err) {
      setEditError('Unable to update user. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddUserSubmission = async (e) => {
    e.preventDefault();
    setAddError(null);
    if (!newUser.name.trim()) return setAddError('Please enter the user\'s full name');
    if (!validateEmail(newUser.email)) return setAddError('Please use only letters and numbers before @gmail.com');
    if (!validatePhone(newUser.phone_number)) return setAddError('Please enter a 10-digit mobile number');
    const p = validatePassword(newUser.password);
    if (!p.minLength) return setAddError('Password must be at least 8 characters long');
    if (!p.hasUpper) return setAddError('Password must include at least one uppercase letter');
    if (!p.hasNumber) return setAddError('Password must include at least one number');
    if (!p.hasSpecial) return setAddError('Password must include a special character (e.g., @, #, $)');

    setSubmitting(true);
    try {
      const payload = {
        name: newUser.name,
        email: newUser.email,
        phone_number: parseInt(newUser.phone_number.toString().replace(/\D/g, '')),
        password: newUser.password,
        role_id: parseInt(newUser.role_id)
      };
      const response = await registerUser(payload);
      if (!response.error) {
        handleShowToast(response.message || 'User registered successfully', 'success');
        setShowAddModal(false);
        setNewUser({ name: '', email: '', phone_number: '', password: '', role_id: 2 });
        await fetchUsers();
      } else {
        setAddError(formatErrorMessage(response.message || 'Registration failed'));
      }
    } catch (err) {
      setAddError('Connection failed. Please verify your internet and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBlock = async (user) => {
    setSubmitting(true);
    try {
      const newBlockStatus = !user.isBlocked;
      const response = await blockUser(user.id, newBlockStatus);
      if (!response.error) {
        handleShowToast(response.message || (newBlockStatus ? 'User blocked' : 'User unblocked'), 'success');
        setShowBlockConfirm(false);
        setUserToBlock(null);
        await fetchUsers();
      } else {
        handleShowToast(response.message || 'Failed to update status', 'error');
      }
    } catch (err) {
      handleShowToast('Error connecting to server', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewTripsClick = async (user, dateToUse = tripsFilterDate) => {
    setSelectedUser(user);
    setLoadingTrips(true);
    setShowTripsModal(true);
    try {
      const response = await getTripsByUser(user.id, dateToUse);
      if (!response.error) {
        setUserTrips(response.data || []);
        if (response.data.length > 0) {
          setSelectedTripForMap(response.data[0]);
        } else {
          setSelectedTripForMap(null);
        }
      }
      else {
        handleShowToast(response.message || 'Failed to fetch user trips', 'error');
      }
    } catch (err) {
      handleShowToast('Error connecting to server', 'error');
      console.error(err);
    } finally {
      setLoadingTrips(false);
    }
  };

  const handleOpenRouteMap = (trip) => {
    setSelectedTripForMap(trip);
    setShowRouteModal(true);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '---';
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const getInitials = (name) => {
    return name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '??';
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch =
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.phone_number && user.phone_number.toString().includes(searchQuery));

    if (activeTab === 'All') return matchesSearch;
    if (activeTab === 'Admins') return matchesSearch && user.role_id === 1;
    if (activeTab === 'Members') return matchesSearch && user.role_id === 2;
    if (activeTab === 'Active') return matchesSearch && user.status === true;
    if (activeTab === 'Blocked') return matchesSearch && user.isBlocked === true;
    return matchesSearch;
  });

  // Page tracking
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab]);

  const paginatedUsers = filteredUsers;

  const totalPages = Math.ceil(totalUsers / itemsPerPage);
  const stats = {
    total: totalUsers,
    active: users.filter(u => u.status).length, // Note: these stats are now per-page
    admins: users.filter(u => u.role_id === 1).length,
    blocked: users.filter(u => u.isBlocked).length,
    members: users.filter(u => u.role_id === 2).length
  };

  return (
    <div className="user-mgmt-container fade-in" data-theme={theme}>
      {toast.show && createPortal(
        <div className={`toast-notification ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>,
        document.body
      )}

      {/* Stats Board */}
      <div className="users-stats-row horizontal-stats">
        {/* Total Users */}
        <div className="user-stat-card premium-tile tile-slate">
          <div className="tile-icon-wrap"><UsersIcon size={28} strokeWidth={1.5} /></div>
          <div className="tile-content">
            <span className="tile-val">{stats.total}</span>
            <span className="tile-lbl">TOTAL USERS</span>
            <span className="tile-sub">All registered accounts</span>
          </div>
        </div>

        {/* Active Now */}
        <div className="user-stat-card premium-tile tile-green">
          <div className="tile-icon-wrap"><Wifi size={28} strokeWidth={1.5} /></div>
          <div className="tile-content">
            <span className="tile-val">{stats.active}</span>
            <span className="tile-lbl">ACTIVE</span>
            <span className="tile-sub">Currently active sessions</span>
          </div>
        </div>

        {/* Administrators */}
        <div className="user-stat-card premium-tile tile-purple">
          <div className="tile-icon-wrap"><ShieldCheck size={28} strokeWidth={1.5} /></div>
          <div className="tile-content">
            <span className="tile-val">{stats.admins}</span>
            <span className="tile-lbl">ADMINS</span>
            <span className="tile-sub">Administrator roles</span>
          </div>
        </div>

        {/* Members Count */}
        <div className="user-stat-card premium-tile tile-blue">
          <div className="tile-icon-wrap"><UserCheck size={28} strokeWidth={1.5} /></div>
          <div className="tile-content">
            <span className="tile-val">{stats.members}</span>
            <span className="tile-lbl">MEMBERS</span>
            <span className="tile-sub">Standard user roles</span>
          </div>
        </div>

        {/* Restricted Users */}
        <div className="user-stat-card premium-tile tile-red">
          <div className="tile-icon-wrap"><UserX size={28} strokeWidth={1.5} /></div>
          <div className="tile-content">
            <span className="tile-val">{stats.blocked}</span>
            <span className="tile-lbl">BLOCKED</span>
            <span className="tile-sub">Restricted accounts</span>
          </div>
        </div>
      </div>

      <div className="users-main-table-card">
        <div className="table-card-header">
          <div className="table-card-title">
            <h3>User Management</h3>
            <span className="table-card-subtitle">Manage, monitor, and control all registered accounts</span>
          </div>
          <div className="table-header-actions">
            <div className="u-search-v12">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <button
              className="action-btn-pill add-user-pill"
              onClick={() => {
                setNewUser({ name: '', email: '', phone_number: '', password: '', role_id: 2 });
                setAddError(null);
                setShowAddModal(true);
              }}
            >
              <Plus size={14} />
              Add User
            </button>
          </div>
        </div>

        <div className="tabs-navigator">
          {['All', 'Admins', 'Members', 'Active', 'Blocked'].map(tab => (
            <div
              key={tab}
              className={`tab-nav-item ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </div>
          ))}
        </div>

        <div className="table-scroll-wrap">
          <table className="user-new-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Block</th>
                <th>Joined</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.length > 0 ? paginatedUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="user-entity-box">
                      <div className="user-box-avatar">
                        {getInitials(user.name)}
                        <span className={`box-status-dot ${user.status ? '' : 'inactive'}`}></span>
                      </div>
                      <div className="user-box-info">
                        <span className="user-box-name">{user.name}</span>
                        <span className="user-box-email">{user.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="user-phone-cell">+{user.phone_number || '---'}</span>
                  </td>
                  <td>
                    <span className={`role-tag-pill ${user.role_id === 1 ? 'admin' : 'member'}`}>
                      {user.role_id === 1 ? 'Admin' : 'Member'}
                    </span>
                  </td>
                  <td>
                    <div className="status-live-pill">
                      {user.status ? 'Active' : 'Offline'}
                    </div>
                  </td>
                  <td>
                    <div className="block-toggle-wrapper">
                      <div
                        className={`toggle-switch ${user.isBlocked ? '' : 'active'}`}
                        onClick={() => handleToggleBlock(user)}
                      >
                        <div className="toggle-switch-knob"></div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="joined-date-txt">{formatDate(user.createdAt)}</span>
                  </td>
                  <td>
                    <div className="user-action-group visible">
                      <button onClick={() => handleViewClick(user)} className="action-circle-btn" title="View Profile"><Eye size={15} strokeWidth={2} /></button>
                      <button onClick={() => handleViewTripsClick(user)} className="action-circle-btn" title="View Trip History"><Navigation size={15} strokeWidth={2} /></button>
                      <button onClick={() => handleEditClick(user)} className="action-circle-btn" title="Edit Details"><Edit3 size={15} strokeWidth={2} /></button>
                      <button
                        className={`action-circle-btn ${user.isBlocked ? 'unblock-green' : 'block-red'}`}
                        title={user.isBlocked ? 'Unblock User' : 'Block User'}
                        onClick={() => {
                          setUserToBlock(user);
                          setShowBlockConfirm(true);
                        }}
                      >
                        {user.isBlocked ? <ShieldCheck size={15} strokeWidth={2} /> : <ShieldOff size={15} strokeWidth={2} />}
                      </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="7" className="empty-results-cell" style={{ height: '300px' }}>
                    {loading ? (
                      <LogoSpinner size={48} message="Fetching Users..." />
                    ) : error ? (
                      <div className="table-error-state">
                        <AlertCircle size={40} className="error-icon" />
                        <h4>Connection Issue</h4>
                        <p>{error}</p>
                        <button className="retry-btn" onClick={fetchUsers} type="button">
                          <RefreshCw size={14} /> Try Again
                        </button>
                      </div>
                    ) : (
                      <div className="empty-state-content">
                        <Search size={40} style={{ opacity: 0.2, marginBottom: '16px' }} />
                        <p>No matching users found in your fleet.</p>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <div className="footer-stats">
            Showing {totalUsers > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, totalUsers)} of {totalUsers} users
          </div>
          <div className="pagination-wrap">
            <button
              className="page-btn"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
            </button>
            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i + 1}
                className={`page-btn ${currentPage === i + 1 ? 'active' : ''}`}
                onClick={() => setCurrentPage(i + 1)}
              >
                {i + 1}
              </button>
            ))}
            <button
              className="page-btn"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {showViewModal && selectedUser && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="profile-modal-card bounce-in" onClick={e => e.stopPropagation()}>

            <div className="profile-modal-body">
              <div className="modal-section-title">
                <h2>User Profile</h2>
                <p>Full account information</p>
              </div>

              <div className="modal-user-hero">
                <div className="hero-avatar-box" style={{ background: '#334155', borderRadius: '12px', width: '56px', height: '56px', fontSize: '1.2rem' }}>
                  {getInitials(selectedUser.name)}
                </div>
                <h3 className="hero-name" style={{ marginTop: '8px' }}>{selectedUser.name}</h3>
                <p className="hero-email">{selectedUser.email}</p>
                <div className="hero-badges">
                  <div className="badge-hero role">
                    • {selectedUser.role_id === 1 ? 'Admin' : 'Member'}
                  </div>
                  <div className="badge-hero status">
                    • {selectedUser.status ? 'Active' : 'Offline'}
                  </div>
                </div>
              </div>

              <div className="profile-info-grid">
                <div className="info-grid-item"><div className="info-lbl">ROLE ID</div><div className="info-val">{selectedUser.role_id}</div></div>
                <div className="info-grid-item"><div className="info-lbl">PHONE</div><div className="info-val">+{selectedUser.phone_number || '---'}</div></div>
                <div className="info-grid-item"><div className="info-lbl">CREATED</div><div className="info-val">{formatDate(selectedUser.createdAt)}</div></div>
                <div className="info-grid-item"><div className="info-lbl">UPDATED</div><div className="info-val">{formatDate(selectedUser.updatedAt)}</div></div>
              </div>

              <div className="modal-footer-actions">
                <button className="modal-btn btn-close-modal" onClick={() => setShowViewModal(false)}>Close</button>
                <button className="modal-btn btn-edit-modal" onClick={() => { setShowViewModal(false); handleEditClick(selectedUser); }}><Edit3 size={15} />Edit User</button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showEditModal && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="profile-modal-card edit-card bounce-in" onClick={e => e.stopPropagation()}>

            <div className="profile-modal-body">
              <div className="edit-modal-header-flex">
                <div className="edit-header-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.1rem' }}>
                  {getInitials(selectedUser?.name)}
                </div>
                <div className="edit-header-text">
                  <h2>Edit User</h2>
                  <p>Updating {selectedUser?.name}</p>
                </div>
              </div>
              <form onSubmit={handleUpdateSubmission} className="edit-form-grid">
                {editError && (
                  <div className="form-error-alert grid-col-2">
                    <AlertCircle size={16} />
                    <span>{editError}</span>
                  </div>
                )}
                <div className="edit-input-group grid-col-2">
                  <label>FULL NAME</label>
                  <input className="lt-search-input" style={{ padding: '8px 14px', background: '#f8fafc', border: 'none', borderRadius: '8px' }} type="text" value={editingUser.name} maxLength={20} onChange={e => setEditingUser({ ...editingUser, name: e.target.value })} />
                </div>
                <div className="edit-input-group">
                  <label>EMAIL</label>
                  <input className="lt-search-input" style={{ padding: '8px 14px', background: '#f1f5f9', border: 'none', borderRadius: '8px', cursor: 'not-allowed' }} type="email" value={editingUser.email} disabled />
                </div>
                <div className="edit-input-group">
                  <label>PHONE</label>
                  <input className="lt-search-input" style={{ padding: '8px 14px', background: '#f8fafc', border: 'none', borderRadius: '8px' }} type="text" value={editingUser.phone_number} maxLength={10} onChange={e => setEditingUser({ ...editingUser, phone_number: e.target.value.replace(/\D/g, '') })} />
                </div>
                <div className="edit-input-group grid-col-2">
                  <label>ROLE</label>
                  <select className="lt-search-input modern-select" style={{ padding: '8px 14px', background: '#f8fafc', border: 'none', borderRadius: '8px' }} value={editingUser.role_id} onChange={e => setEditingUser({ ...editingUser, role_id: e.target.value })}>
                    <option value={1}>Admin</option>
                    <option value={2}>Member</option>
                  </select>
                </div>
                <div className="modal-footer-actions grid-col-2" style={{ marginTop: '12px' }}>
                  <button type="button" className="modal-btn btn-cancel-outline" onClick={() => setShowEditModal(false)}>Cancel</button>
                  <button type="submit" className="modal-btn btn-save-changes" disabled={submitting || !isEditChanged()}><Check size={18} />{submitting ? 'Saving...' : 'Save Changes'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showAddModal && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="profile-modal-card bounce-in" style={{ maxWidth: '460px' }} onClick={e => e.stopPropagation()}>
            <button className="profile-modal-close" onClick={() => setShowAddModal(false)}>
              <X size={16} />
            </button>
            <div className="profile-modal-body">
              <div className="edit-modal-header-flex" style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
                <div className="edit-header-icon" style={{ background: '#0f172a', borderRadius: '12px', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}><UserPlus size={20} /></div>
                <div className="edit-header-text">
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>Add New User</h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>Fill in the details below</p>
                </div>
              </div>
              <form onSubmit={handleAddUserSubmission} className="edit-form-grid" style={{ marginTop: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {addError && (
                  <div className="form-error-alert grid-col-2" style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '10px', color: '#991b1b', fontSize: '0.85rem', fontWeight: '600' }}>
                    <AlertCircle size={16} />
                    <span>{addError}</span>
                  </div>
                )}
                <div className="edit-input-group grid-col-2" style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'block' }}>FULL NAME</label>
                  <input className="lt-search-input no-blue" style={{ padding: '12px 14px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#0f172a', fontSize: '0.9rem', width: '100%' }} type="text" placeholder="e.g. Anish Kumar A" maxLength={20} value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} autoComplete="off" required />
                </div>
                <div className="edit-input-group">
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'block' }}>EMAIL</label>
                  <input className="lt-search-input no-blue" style={{ padding: '12px 14px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#0f172a', fontSize: '0.9rem', width: '100%' }} type="email" placeholder="user@outrace.com" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} autoComplete="off" required />
                </div>
                <div className="edit-input-group">
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'block' }}>PHONE</label>
                  <input className="lt-search-input no-blue" style={{ padding: '12px 14px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#0f172a', fontSize: '0.9rem', width: '100%' }} type="text" placeholder="9876543210" maxLength={10} value={newUser.phone_number} onChange={e => setNewUser({ ...newUser, phone_number: e.target.value.replace(/\D/g, '') })} required />
                </div>
                <div className="edit-input-group grid-col-2" style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'block' }}>ROLE</label>
                  <select className="lt-search-input modern-select no-blue" style={{ padding: '12px 14px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#0f172a', fontSize: '0.9rem', width: '100%' }} value={newUser.role_id} onChange={e => setNewUser({ ...newUser, role_id: e.target.value })}>
                    <option value={1}>Admin</option>
                    <option value={2}>Member</option>
                  </select>
                </div>
                <div className="edit-input-group grid-col-2" style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'block' }}>PASSWORD</label>
                  <div style={{ position: 'relative' }}>
                    <input className="lt-search-input no-blue" style={{ padding: '12px 40px 12px 14px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#0f172a', width: '100%', fontSize: '0.9rem' }} type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} autoComplete="new-password" required />
                    <div style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </div>
                  </div>
                  <p style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '6px', fontWeight: '600', lineHeight: '1.4' }}>
                    Requirement: Min 8 chars, 1 uppercase, 1 number, & 1 special character.
                  </p>
                </div>
                <div className="modal-footer-actions grid-col-2" style={{ marginTop: '24px', gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <button type="button" className="modal-btn btn-cancel-outline" style={{ padding: '8px 12px', borderRadius: '10px', background: 'white', border: '1px solid #e2e8f0', color: '#64748b', fontWeight: '600' }} onClick={() => setShowAddModal(false)}>Cancel</button>
                  <button type="submit" className="modal-btn btn-save-changes" style={{ padding: '8px 12px', borderRadius: '10px', background: '#0f172a', color: 'white', border: 'none', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }} disabled={submitting}><Check size={16} /> Create User</button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showBlockConfirm && userToBlock && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowBlockConfirm(false)}>
          <div className="profile-modal-card bounce-in" style={{ maxWidth: '400px', padding: '0' }} onClick={e => e.stopPropagation()}>
            <div className="block-warning-header" style={{ background: userToBlock.isBlocked ? '#ecfdf5' : '#fff1f2', padding: '30px 20px', textAlign: 'center', borderRadius: '24px 24px 0 0' }}>
              <div className="warning-icon-wrap" style={{ width: '64px', height: '64px', background: userToBlock.isBlocked ? '#10b981' : '#ef4444', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 15px' }}>
                {userToBlock.isBlocked ? <ShieldCheck size={32} /> : <ShieldOff size={32} />}
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: userToBlock.isBlocked ? '#065f46' : '#991b1b', margin: 0 }}>
                {userToBlock.isBlocked ? 'Confirm Unblock' : 'Confirm Block'}
              </h2>
            </div>
            <div style={{ padding: '24px 30px', textAlign: 'center' }}>
              <p style={{ fontSize: '0.95rem', color: '#64748b', lineHeight: '1.5', margin: '0 0 24px' }}>
                Are you sure you want to {userToBlock.isBlocked ? 'unblock' : 'block'} <strong>{userToBlock.name}</strong>?
                {!userToBlock.isBlocked && " They will be restricted from accessing the application until manually unblocked."}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  className="modal-btn"
                  style={{ background: '#f1f5f9', color: '#64748b', border: 'none', padding: '12px', borderRadius: '12px', fontWeight: '700', cursor: 'pointer' }}
                  onClick={() => setShowBlockConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="modal-btn"
                  style={{
                    background: userToBlock.isBlocked ? '#10b981' : '#ef4444',
                    color: 'white',
                    border: 'none',
                    padding: '12px',
                    borderRadius: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                  disabled={submitting}
                  onClick={() => handleToggleBlock(userToBlock)}
                >
                  {submitting ? 'Processing...' : (userToBlock.isBlocked ? 'Yes, Unblock' : 'Yes, Block')}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showTripsModal && selectedUser && createPortal(
        <div className="profile-modal-overlay trip-dash-overlay" style={{ zIndex: 1000 }} onClick={() => setShowTripsModal(false)}>
          <div className="trip-dash-modal bounce-in" style={{ maxWidth: '1200px', width: '95%', height: '90vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            {/* Header */}
            <header className="trip-dash-header">
              <div className="header-left">
                <div className="header-icon-box"><Navigation size={22} strokeWidth={2.5} /></div>
                <div className="header-text-box">
                  <h2 style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: '800', letterSpacing: '-0.01em' }}>
                    Trip lifecycle monitoring for <span style={{ color: '#60a5fa' }}>{selectedUser.name}</span>
                  </h2>
                </div>
              </div>
              <div className="header-right">
                <div className="date-filter-group">
                  <span className="filter-lbl">FILTER DATE</span>
                  <div className="date-input-box">
                    <input
                      type="date"
                      value={tripsFilterDate}
                      onChange={(e) => {
                        const newDate = e.target.value;
                        setTripsFilterDate(newDate);
                        handleViewTripsClick(selectedUser, newDate);
                      }}
                    />
                    <Calendar size={14} className="cal-icon" />
                  </div>
                </div>
                <button className="close-dash-btn" onClick={() => setShowTripsModal(false)}><X size={20} /></button>
              </div>
            </header>

            <main className="trip-dash-body">
              {/* Sidebar - Trip List & Stats */}
              <aside className="trip-dash-sidebar">
                <div className="stats-shelf">
                  <div className="summary-stat-card">
                    <div className="stat-label">TOTAL TRAVEL</div>
                    <div className="stat-value">{userTrips.reduce((acc, t) => acc + (t.distance || 0), 0).toFixed(1)} <span>km</span></div>
                  </div>
                  <div className="summary-stat-card secondary">
                    <div className="stat-label">ENGAGEMENTS</div>
                    <div className="stat-value">{userTrips.length} <span>trips</span></div>
                  </div>
                </div>

                <div className="trip-entries-list">
                  {loadingTrips ? (
                    <div className="loading-placeholder"><LogoSpinner size={40} /></div>
                  ) : userTrips.length > 0 ? (
                    userTrips.map((trip) => (
                      <div
                        key={trip._id}
                        className={`trip-entry-item ${selectedTripForMap?._id === trip._id ? 'active' : ''}`}
                        onClick={() => setSelectedTripForMap(trip)}
                      >
                        <div className="entry-header">
                          <span className="entry-time">{new Date(trip.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <span className={`entry-status ${trip.status.toLowerCase()}`}>{trip.status}</span>
                        </div>
                        <div className="entry-location" style={{ paddingRight: '80px' }}>
                          <h4 style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {trip.startLocation?.area || trip.startLocation?.landmark || 'Departed'}
                          </h4>
                          <p>To: {trip.endLocation?.area || trip.endLocation?.landmark || 'Destination'}</p>
                        </div>
                        <div className="entry-metrics">
                          <div className="m-val">{trip.distance.toFixed(1)} km</div>
                          <div className="m-sub">{(trip.duration / 60).toFixed(0)} min</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-trips-view">No activity records for this date.</div>
                  )}
                </div>
              </aside>

              {/* Main Map View */}
              <section className="trip-dash-visuals">
                {!isFullscreenMap ? (
                  <div className="map-view-container">
                    <div className="leaflet-dash-wrapper" style={{ position: 'relative' }}>
                      <MapActionControls
                        mapInst={mapRef}
                        onToggleFullscreen={handleFullscreenToggle}
                        isFullscreen={false}
                      />

                      <MapContainer
                        center={selectedTripForMap ? [selectedTripForMap.startLocation.lat, selectedTripForMap.startLocation.lon] : (userTrips[0]?.startLocation ? [userTrips[0].startLocation.lat, userTrips[0].startLocation.lon] : [12.9716, 77.5946])}
                        zoom={13}
                        zoomControl={false}
                        style={{ height: '100%', width: '100%' }}
                        scrollWheelZoom={true}
                        ref={setMapRef}
                      >
                        <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" attribution='&copy; CARTO' />

                        {userTrips.map((trip) => (
                          <React.Fragment key={trip._id}>
                            {selectedTripForMap?._id === trip._id ? (
                              <>
                                {trip.path && trip.path.length > 0 && (
                                  <Polyline
                                    positions={trip.path.map(p => [p.lat, p.lon])}
                                    color="#0f172a"
                                    weight={6}
                                    opacity={0.6}
                                    smoothFactor={2}
                                    lineJoin="round"
                                  />
                                )}
                                {trip.startLocation && (
                                  <Marker position={[trip.startLocation.lat, trip.startLocation.lon]} icon={createHistoryNodeIcon('start', '#22c55e')} zIndexOffset={1000}>
                                    <Popup offset={[0, -10]}>
                                      <div className="marker-popup-content">
                                        <span className="p-lbl" style={{ color: '#22c55e' }}>START ORIGIN</span>
                                        <p className="p-txt">{trip.startLocation.address || 'Trip Commenced'}</p>
                                      </div>
                                    </Popup>
                                  </Marker>
                                )}
                                {trip.endLocation && (
                                  <Marker position={[trip.endLocation.lat, trip.endLocation.lon]} icon={createHistoryNodeIcon('end', '#ef4444')} zIndexOffset={1000}>
                                    <Popup offset={[0, -10]}>
                                      <div className="marker-popup-content">
                                        <span className="p-lbl" style={{ color: '#ef4444' }}>FINAL DESTINATION</span>
                                        <p className="p-txt">{trip.endLocation.address || 'Trip Concluded'}</p>
                                      </div>
                                    </Popup>
                                  </Marker>
                                )}
                              </>
                            ) : (
                              trip.startLocation && (
                                <Marker
                                  position={[trip.startLocation.lat, trip.startLocation.lon]}
                                  icon={createHistoryNodeIcon('dot')}
                                >
                                  <Popup offset={[0, -10]}>
                                    <div className="marker-popup-content">
                                      <span className="p-lbl">TRIP ORIGIN</span>
                                      <p className="p-txt">{trip.startLocation.address || 'Trip Commenced'}</p>
                                      <button className="popup-select-btn" onClick={() => setSelectedTripForMap(trip)}>View Trajectory</button>
                                    </div>
                                  </Popup>
                                </Marker>
                              )
                            )}
                          </React.Fragment>
                        ))}

                        {/* Current Vehicle Position Marker */}
                        {selectedUser?.deviceId?.last_latitude && (
                          <Marker
                            position={[selectedUser.deviceId.last_latitude, selectedUser.deviceId.last_longitude]}
                            icon={createVehicleMarkerIcon(selectedUser.type || 'CAR')}
                          >
                            <Popup>
                              <div className="marker-popup-content">
                                <span className="p-lbl">LIVE POSITION</span>
                                <p className="p-txt">{selectedUser.registrationNumber}</p>
                                <p style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '4px' }}>
                                  Speed: {selectedUser.deviceId.last_speed?.toFixed(1) || 0} km/h
                                </p>
                              </div>
                            </Popup>
                          </Marker>
                        )}

                        {showFloatingCard && selectedTripForMap && (
                          <div className="floating-asset-card">
                            <button className="card-close-btn" onClick={() => setShowFloatingCard(false)} title="Close Details"><X size={14} /></button>
                            <div className="v-icon-box"><Car size={18} /></div>
                            <div className="v-info-content">
                              <div className="v-reg-num">{selectedTripForMap.vehicleId?.registrationNumber || 'N/A'}</div>
                              <div className="v-path-summary">
                                <div className="path-item">
                                  <span className="path-dot departed"></span>
                                  <span className="path-txt">{selectedTripForMap.startLocation?.area || 'Origin'}</span>
                                </div>
                                <div className="path-separator"></div>
                                <div className="path-item">
                                  <span className="path-dot arrived"></span>
                                  <span className="path-txt">{selectedTripForMap.endLocation?.area || 'Destination'}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </MapContainer>

                      {/* Map Analytics Footer */}
                      {selectedTripForMap && (
                        <footer className="map-analytics-bar">
                          <div className="a-section speed">
                            <span className="a-lbl">SPEED VELOCITY</span>
                            <div className="a-val-group">
                              <span className="v-num">{(selectedTripForMap.path?.reduce((max, p) => Math.max(max, p.speed || 0), 0) * 0.8).toFixed(0)}</span>
                              <span className="v-unit">km/h</span>
                            </div>
                          </div>

                          <div className="a-velocity-chart">
                            {Array.from({ length: 40 }).map((_, i) => (
                              <div
                                key={i}
                                className="v-bar"
                                style={{
                                  height: `${20 + Math.random() * 60}%`,
                                  opacity: i > 25 ? 0.3 : 0.8,
                                  background: i > 25 ? '#cbd5e1' : '#ef4444'
                                }}
                              ></div>
                            ))}
                          </div>

                          <div className="a-section peak">
                            <span className="a-lbl">PEAK</span>
                            <div className="a-val-group">
                              <span className="v-num" style={{ color: '#ef4444' }}>{selectedTripForMap.path?.reduce((max, p) => Math.max(max, p.speed || 0), 0).toFixed(2) || '0.00'}</span>
                            </div>
                          </div>

                          <div className="a-section idle">
                            <span className="a-lbl">IDLE</span>
                            <div className="a-val-group"><span className="v-num" style={{ color: '#3b82f6' }}>0m</span></div>
                          </div>
                        </footer>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="map-view-placeholder">
                    {/* Placeholder while portal is active */}
                    <div className="select-trip-hint">
                      <p>Full screen mode active</p>
                    </div>
                  </div>
                )}
              </section>
            </main>
          </div>
        </div>,
        document.body
      )}

      {isFullscreenMap && selectedTripForMap && createPortal(
        <div className="fixed-fullscreen-portal" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, background: 'white' }}>
          <div className="leaflet-dash-wrapper" style={{ position: 'relative', width: '100%', height: '100%' }}>
            <MapActionControls
              mapInst={mapRef}
              onToggleFullscreen={handleFullscreenToggle}
              isFullscreen={true}
            />

            <MapContainer
              center={[selectedTripForMap.startLocation.lat, selectedTripForMap.startLocation.lon]}
              zoom={14}
              zoomControl={false}
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom={true}
              ref={setMapRef}
            >
              <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" attribution='&copy; CARTO' />

              {userTrips.map((trip) => (
                <React.Fragment key={trip._id}>
                  {selectedTripForMap?._id === trip._id ? (
                    <>
                      {trip.path && trip.path.length > 0 && (
                        <Polyline
                          positions={trip.path.map(p => [p.lat, p.lon])}
                          color="#0f172a"
                          weight={6}
                          opacity={0.6}
                          smoothFactor={2}
                          lineJoin="round"
                        />
                      )}
                      {trip.startLocation && (
                        <Marker position={[trip.startLocation.lat, trip.startLocation.lon]} icon={createHistoryNodeIcon('start', '#22c55e')} zIndexOffset={1000}>
                          <Popup offset={[0, -10]}>
                            <div className="marker-popup-content">
                              <span className="p-lbl" style={{ color: '#22c55e' }}>START ORIGIN</span>
                              <p className="p-txt">{trip.startLocation.address || 'Trip Commenced'}</p>
                            </div>
                          </Popup>
                        </Marker>
                      )}
                      {trip.endLocation && (
                        <Marker position={[trip.endLocation.lat, trip.endLocation.lon]} icon={createHistoryNodeIcon('end', '#ef4444')} zIndexOffset={1000}>
                          <Popup offset={[0, -10]}>
                            <div className="marker-popup-content">
                              <span className="p-lbl" style={{ color: '#ef4444' }}>FINAL DESTINATION</span>
                              <p className="p-txt">{trip.endLocation.address || 'Trip Concluded'}</p>
                            </div>
                          </Popup>
                        </Marker>
                      )}
                    </>
                  ) : (
                    trip.startLocation && (
                      <Marker
                        position={[trip.startLocation.lat, trip.startLocation.lon]}
                        icon={createHistoryNodeIcon('dot')}
                      >
                        <Popup offset={[0, -10]}>
                          <div className="marker-popup-content">
                            <span className="p-lbl">TRIP ORIGIN</span>
                            <p className="p-txt">{trip.startLocation.address || 'Trip Commenced'}</p>
                            <button className="popup-select-btn" onClick={() => setSelectedTripForMap(trip)}>View Trajectory</button>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  )}
                </React.Fragment>
              ))}

              {/* Current Vehicle Position Marker (Fullscreen) */}
              {selectedUser?.deviceId?.last_latitude && (
                <Marker
                  position={[selectedUser.deviceId.last_latitude, selectedUser.deviceId.last_longitude]}
                  icon={createVehicleMarkerIcon(selectedUser.type || 'CAR')}
                >
                  <Popup>
                    <div className="marker-popup-content">
                      <span className="p-lbl">LIVE POSITION</span>
                      <p className="p-txt">{selectedUser.registrationNumber}</p>
                    </div>
                  </Popup>
                </Marker>
              )}

              {showFloatingCard && (
                <div className="floating-asset-card" style={{ zIndex: 1000 }}>
                  <button className="card-close-btn" onClick={() => setShowFloatingCard(false)} title="Close Details"><X size={14} /></button>
                  <div className="v-icon-box"><Car size={18} /></div>
                  <div className="v-info-content">
                    <div className="v-reg-num">{selectedTripForMap.vehicleId?.registrationNumber || 'N/A'}</div>
                    <div className="v-path-summary">
                      <div className="path-item">
                        <span className="path-dot departed"></span>
                        <span className="path-txt">{selectedTripForMap.startLocation?.area || 'Origin'}</span>
                      </div>
                      <div className="path-separator"></div>
                      <div className="path-item">
                        <span className="path-dot arrived"></span>
                        <span className="path-txt">{selectedTripForMap.endLocation?.area || 'Destination'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </MapContainer>
          </div>
        </div>,
        document.body
      )}

      <style jsx="true">{`
        .trip-dash-overlay { background: rgba(0,0,0,0.6); backdrop-filter: blur(8px); }
        .trip-dash-modal { background: #f8fafc; border-radius: 20px; box-shadow: 0 25px 50px rgba(0,0,0,0.3); overflow: hidden; border: 1px solid rgba(255,255,255,0.1); }
        
        /* Header Styling */
        .trip-dash-header { background: #0f172a; padding: 20px 30px; display: flex; justify-content: space-between; align-items: center; color: white; }
        .header-left { display: flex; align-items: center; gap: 16px; }
        .header-icon-box { background: rgba(255,255,255,0.1); width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
        .header-text-box h2 { font-size: 1rem; font-weight: 700; margin: 0; opacity: 0.9; }
        .header-right { display: flex; align-items: center; gap: 40px; }
        .date-filter-group { display: flex; align-items: center; gap: 12px; }
        .filter-lbl { font-size: 0.7rem; font-weight: 950; color: rgba(255,255,255,0.5); letter-spacing: 0.05em; }
        .date-input-box { position: relative; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 0 16px; height: 40px; display: flex; align-items: center; width: 180px; }
        .date-input-box input { background: transparent; border: none; color: white; font-weight: 700; font-size: 0.85rem; width: 100%; outline: none; }
        .cal-icon { color: rgba(255,255,255,0.4); pointer-events: none; }
        .close-dash-btn { background: transparent; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 4px; transition: 0.2s; }
        .close-dash-btn:hover { color: white; transform: rotate(90deg); }

        /* Body Structure */
        .trip-dash-body { flex: 1; display: grid; grid-template-columns: 320px 1fr; overflow: hidden; }
        .trip-dash-sidebar { background: #fcfdfe; border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; padding: 24px; overflow: hidden; }
        .stats-shelf { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
        .summary-stat-card { background: #eff6ff; border: 1px solid #dbeafe; border-radius: 16px; padding: 16px; }
        .summary-stat-card.secondary { background: #f0fdf4; border-color: #dcfce7; }
        .stat-label { font-size: 0.65rem; font-weight: 900; color: #64748b; margin-bottom: 8px; letter-spacing: 0.05em; }
        .stat-value { font-size: 1.4rem; font-weight: 900; color: #010816; }
        .stat-value span { font-size: 0.8rem; font-weight: 600; opacity: 0.6; }

        .trip-entries-list { flex: 1; overflow-y: auto; padding-right: 8px; display: flex; flex-direction: column; gap: 12px; }
        .trip-entry-item { 
          background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; cursor: pointer; 
          transition: 0.25s cubic-bezier(0.4, 0, 0.2, 1); position: relative;
        }
        .trip-entry-item:hover { transform: scale(1.02); border-color: #94a3b8; box-shadow: 0 4px 15px rgba(0,0,0,0.04); }
        .trip-entry-item.active { border: 2px solid #0f172a; background: #f8fafc; }
        .entry-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .entry-time { font-size: 0.85rem; font-weight: 800; color: #0f172a; }
        .entry-status { font-size: 0.6rem; font-weight: 950; text-transform: uppercase; padding: 3px 10px; border-radius: 20px; }
        .entry-status.completed { background: #dcfce7; color: #15803d; }
        .entry-location h4 { font-size: 0.95rem; font-weight: 700; color: #010816; margin: 0; max-width: 100%; }
        .entry-location p { font-size: 0.75rem; color: #64748b; margin: 2px 0 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .entry-metrics { margin-top: 14px; position: absolute; right: 20px; top: 50%; transform: translateY(-50%); text-align: right; }
        .m-val { font-size: 0.9rem; font-weight: 900; color: #010816; }
        .m-sub { font-size: 0.7rem; font-weight: 700; color: #94a3b8; }

        /* Visuals Section */
        .trip-dash-visuals { background: white; padding: 24px; overflow: hidden; display: flex; flex-direction: column; }
        .map-view-container { flex: 1; border-radius: 30px; overflow: hidden; background: #f1f5f9; border: 1px solid #e2e8f0; position: relative; }
        .map-view-placeholder { height: 100%; display: flex; align-items: center; justify-content: center; }
        .select-trip-hint { text-align: center; color: #cbd5e1; }
        .select-trip-hint p { font-weight: 700; margin-top: 16px; font-size: 0.9rem; }
        .leaflet-dash-wrapper { height: 100%; position: relative; display: flex; flex-direction: column; }

        /* Floating Overlays on Map */
        .floating-asset-card {
          position: absolute; top: 20px; left: 20px; z-index: 1000;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(12px);
          border-radius: 18px;
          padding: 12px 20px;
          display: flex;
          align-items: center;
          gap: 16px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.08);
          border: 1px solid rgba(255,255,255,0.4);
          min-width: 340px;
          animation: slideInLeft 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes slideInLeft {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .v-icon-box { 
          background: #0f172a; color: white; width: 42px; height: 42px; 
          border-radius: 12px; display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .v-info-content { display: flex; flex-direction: column; gap: 4px; overflow: hidden; }
        .v-reg-num { font-size: 0.95rem; font-weight: 800; color: #010816; letter-spacing: -0.01em; }
        .v-path-summary { display: flex; align-items: center; gap: 8px; }
        .path-item { display: flex; align-items: center; gap: 6px; overflow: hidden; }
        .path-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
        .path-dot.departed { background: #22c55e; box-shadow: 0 0 8px rgba(34, 197, 94, 0.4); }
        .path-dot.arrived { background: #ef4444; box-shadow: 0 0 8px rgba(239, 68, 68, 0.4); }
        .path-txt { font-size: 0.75rem; font-weight: 600; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 130px; }
        .path-separator { width: 12px; height: 1px; background: #e2e8f0; flex-shrink: 0; }

        /* Analytics Footer */
        .map-analytics-bar {
          background: white; padding: 20px 30px; border-top: 1px solid #e2e8f0;
          display: grid; grid-template-columns: 140px 1fr 140px 100px; align-items: center; gap: 40px;
        }
        .a-lbl { font-size: 0.65rem; font-weight: 950; color: #94a3b8; letter-spacing: 0.05em; }
        .a-val-group { display: flex; align-items: baseline; gap: 4px; margin-top: 4px; }
        .v-num { font-size: 1.4rem; font-weight: 900; color: #0f172a; }
        .v-unit { font-size: 0.75rem; font-weight: 700; color: #64748b; }
        .a-velocity-chart { display: flex; align-items: flex-end; gap: 3px; height: 40px; }
        .v-bar { flex: 1; border-radius: 2px; }

        .card-close-btn { 
          position: absolute; top: 12px; right: 12px; 
          background: rgba(15, 23, 42, 0.05); border: none; color: #94a3b8; 
          width: 24px; height: 24px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: 0.2s;
        }
        .card-close-btn:hover { background: #fee2e2; color: #ef4444; }
        [data-theme='dark'] .card-close-btn { background: rgba(255,255,255,0.05); }
        [data-theme='dark'] .card-close-btn:hover { background: rgba(239, 68, 68, 0.2); color: #f87171; }

        /* Custom Map Styles */
        .custom-map-controls { position: absolute; top: 10px; right: 10px; z-index: 1000; display: flex; flex-direction: column; gap: 4px; }
        .map-ctrl-btn { background: white; border: none; width: 34px; height: 34px; border-radius: 8px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.1); cursor: pointer; color: #0f172a; transition: 0.2s; }
        .map-ctrl-btn:hover { background: #f8fafc; color: var(--primary); }
        .map-ctrl-btn.accent { margin-top: 4px; }
        
        .custom-trip-marker { display: flex; align-items: center; justify-content: center; }
        .custom-trip-marker .marker-core { width: 12px; height: 12px; border-radius: 50%; background: white; border: 3px solid #22c55e; box-shadow: 0 0 10px rgba(34, 197, 94, 0.4); }
        .custom-trip-marker.end .marker-core { border-color: #ef4444; box-shadow: 0 0 10px rgba(239, 68, 68, 0.4); }

        .marker-popup-content { padding: 4px; }
        .p-lbl { font-size: 0.6rem; font-weight: 950; color: #94a3b8; letter-spacing: 0.05em; display: block; margin-bottom: 2px; }
        .p-txt { font-size: 0.75rem; font-weight: 700; color: #0f172a; margin: 0; line-height: 1.4; }

        .r-bar { width: 4px; height: 26px; border-radius: 4px; margin-top: 2px; }
        .r-bar.departed { background: #22c55e; }
        .r-bar.arrived { background: #ef4444; }

        [data-theme='dark'] .trip-dash-modal { background: #010816; border-color: #334155; }
        [data-theme='dark'] .trip-dash-sidebar { background: #010816; border-color: #334155; }
        [data-theme='dark'] .summary-stat-card { background: rgba(30, 41, 59, 0.5); border-color: #334155; }
        [data-theme='dark'] .stat-value { color: white; }
        [data-theme='dark'] .trip-entry-item { background: #1e293b; border-color: #334155; }
        [data-theme='dark'] .trip-entry-item.active { border-color: white; background: #0f172a; }
        [data-theme='dark'] .entry-time, [data-theme='dark'] .entry-location h4, [data-theme='dark'] .m-val { color: white; }
        [data-theme='dark'] .trip-dash-visuals, [data-theme='dark'] .map-analytics-bar { background: #010816; }
        [data-theme='dark'] .map-view-container { background: #000000; border-color: #334155; }
        [data-theme='dark'] .select-trip-hint { color: #475569; }
        [data-theme='dark'] .map-analytics-bar { border-color: #334155; }
        [data-theme='dark'] .card-top-v12 { border-color: #334155; }
        [data-theme='dark'] .map-ctrl-btn { background: #1e293b; color: white; border-color: #334155; }
        [data-theme='dark'] .map-ctrl-btn:hover { background: #0f172a; }
        [data-theme='dark'] .marker-popup-content .p-txt { color: white; }
        [data-theme='dark'] .leaflet-popup-content-wrapper { background: #1e293b; color: white; border: 1px solid #334155; }
        [data-theme='dark'] .leaflet-popup-tip { background: #1e293b; }
        [data-theme='dark'] .floating-asset-card { background: rgba(15, 23, 42, 0.85); border-color: rgba(255,255,255,0.05); }
        [data-theme='dark'] .v-reg-num { color: white; }
        [data-theme='dark'] .path-txt { color: #94a3b8; }
        [data-theme='dark'] .path-separator { background: #334155; }

        .map-view-container.fullscreen-active {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 5000;
          border-radius: 0;
          width: 100vw;
          height: 100vh;
        }
        .fixed-fullscreen-portal .custom-map-controls { top: 30px; right: 30px; scale: 1.35; }
        [data-theme='dark'] .fixed-fullscreen-portal { background: #010816 !important; }

        .user-mgmt-container { 
          height: calc(100vh - var(--header-h)); 
          background: var(--bg-main); 
          transition: background 0.3s ease; 
          padding: 1.5rem;
          width: 100%;
          max-width: 100%;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-sizing: border-box;
        }

        /* Updated Premium Users Stats */
        .users-stats-row {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 1.25rem;
          margin-bottom: 24px;
        }

        .premium-tile {
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 1rem 1.25rem;
          display: flex;
          align-items: center;
          gap: 1rem;
          height: 90px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: var(--card-shadow);
        }

        .premium-tile:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 20px rgba(0,0,0,0.04);
        }

        .tile-icon-wrap {
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          background: var(--bg-main);
          transition: all 0.3s;
        }

        .tile-content {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        .tile-val {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-main);
          line-height: 1;
        }

        .tile-lbl {
          font-size: 0.7rem;
          font-weight: 800;
          color: var(--text-muted);
          letter-spacing: 0.05em;
          margin: 4px 0 2px;
        }

        .tile-sub {
          font-size: 0.65rem;
          color: var(--text-muted);
          font-weight: 600;
          opacity: 0.8;
        }

        /* Color Tiles */
        .tile-slate { border-bottom: 3px solid #0f172a; }
        .tile-green { border-bottom: 3px solid #10b981; }
        .tile-blue { border-bottom: 3px solid #3b82f6; }
        .tile-purple { border-bottom: 3px solid #8b5cf6; }
        .tile-red { border-bottom: 3px solid #ef4444; }

        .tile-slate .tile-icon-wrap { color: #0f172a; background: rgba(15, 23, 42, 0.05); }
        .tile-green .tile-icon-wrap { color: #10b981; background: rgba(16, 185, 129, 0.05); }
        .tile-blue .tile-icon-wrap { color: #3b82f6; background: rgba(59, 130, 246, 0.05); }
        .tile-purple .tile-icon-wrap { color: #8b5cf6; background: rgba(139, 92, 246, 0.05); }
        .tile-red .tile-icon-wrap { color: #ef4444; background: rgba(239, 68, 68, 0.05); }

        /* Dark Theme Neon Glow */
        [data-theme='dark'] .tile-green .tile-icon-wrap { color: #4ade80; background: rgba(74, 222, 128, 0.1); box-shadow: 0 0 15px rgba(74, 222, 128, 0.1); }
        [data-theme='dark'] .tile-blue .tile-icon-wrap { color: #60a5fa; background: rgba(96, 165, 250, 0.1); box-shadow: 0 0 15px rgba(96, 165, 250, 0.1); }
        [data-theme='dark'] .tile-purple .tile-icon-wrap { color: #a78bfa; background: rgba(167, 139, 250, 0.1); box-shadow: 0 0 15px rgba(167, 139, 250, 0.1); }
        [data-theme='dark'] .tile-red .tile-icon-wrap { color: #f87171; background: rgba(248, 113, 113, 0.1); box-shadow: 0 0 15px rgba(248, 113, 113, 0.1); }
        [data-theme='dark'] .tile-slate .tile-icon-wrap { color: #94a3b8; background: rgba(148, 163, 184, 0.1); }

        .users-main-table-card { 
          background: var(--bg-card); 
          border-radius: 20px; 
          border: 1px solid var(--border); 
          box-shadow: var(--card-shadow); 
          margin: 0; 
          display: flex;
          flex-direction: column;
          flex: 1;
          overflow: hidden; 
          width: 100%;
        }

        .table-card-header { padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); }
        .table-card-title h3 { font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin: 0; }
        .table-card-subtitle { font-size: 0.7rem; color: var(--text-muted); font-weight: 600; }
        .action-btn-pill { display: flex; align-items: center; gap: 8px; padding: 10px 20px; border-radius: 12px; font-size: 0.85rem; font-weight: 700; cursor: pointer; transition: all 0.2s; border: none; }
        .refresh-pill { background: var(--bg-card); color: var(--text-main); border: 1px solid var(--border); }
        .refresh-pill:hover { background: var(--bg-main); }
        .add-user-pill { background: var(--text-main); color: var(--bg-card); }
        .add-user-pill:hover { opacity: 0.9; transform: translateY(-1px); }
        [data-theme='dark'] .add-user-pill { background: #000000; color: #ffffff; border: 1px solid rgba(255,255,255,0.1); }
        [data-theme='dark'] .add-user-pill:hover { background: #0f172a; }
        .tabs-navigator { display: flex; padding: 4px 24px; gap: 24px; border-bottom: 1px solid var(--border); }
        .tab-nav-item { padding: 12px 0; font-size: 0.8rem; font-weight: 700; color: var(--text-muted); cursor: pointer; position: relative; transition: color 0.2s; }
        .node-static-dot { width: 12px; height: 12px; background: #22c55e; border: 2.5px solid white; border-radius: 50%; box-shadow: 0 0 10px rgba(34, 197, 94, 0.4); animation: pulse-green 2s infinite; }
        @keyframes pulse-green {
          0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
          70% { transform: scale(1); box-shadow: 0 0 0 12px rgba(34, 197, 94, 0); }
          100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
        }
        .tab-nav-item.active { color: var(--primary); }
        .tab-nav-item.active::after { content: ""; position: absolute; bottom: 0; left: 0; right: 0; height: 3px; background: var(--primary); border-radius: 10px 10px 0 0; }
        .empty-results-cell { text-align: center; vertical-align: middle; color: var(--text-muted); font-size: 0.95rem; font-weight: 500; }
        .table-scroll-wrap { overflow: auto; flex: 1; width: 100%; border-radius: 0; background: var(--bg-card); -webkit-overflow-scrolling: touch; }
        .user-new-table { width: 100%; min-width: 900px; border-collapse: collapse; }
        .user-new-table th { 
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--bg-main); 
          padding: 12px 24px; 
          text-align: left; 
          font-size: 0.65rem; 
          font-weight: 800; 
          color: var(--text-muted); 
          text-transform: uppercase; 
          letter-spacing: 0.05em; 
        }
        .user-new-table td { height: 65px; vertical-align: middle; border-bottom: 1px solid var(--border); color: var(--text-main); padding: 8px 24px; font-size: 0.875rem; }
        .user-action-group { display: flex; align-items: center; justify-content: center; gap: 8px; height: 100%; transition: all 0.2s; }
        .user-box-name { color: var(--text-main); font-weight: 700; }
        .user-phone-cell { color: var(--text-muted); font-weight: 600; }
        .joined-date-txt { color: var(--text-muted); font-weight: 600; white-space: nowrap; }
        .role-tag-pill.member { background: var(--bg-main); color: var(--text-muted); border: 1px solid var(--border); }
        .page-btn { background: var(--bg-main); border: 1px solid var(--border); color: var(--text-main); width: 32px; height: 32px; border-radius: 8px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .page-btn.active { background: var(--primary); color: white; border-color: var(--primary); }
        [data-theme='dark'] .page-btn.active { background: #000000; border-color: rgba(255,255,255,0.2); }
        .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        
        .pagination-wrap { display: flex; gap: 0.5rem; align-items: center; }

        /* Modal Theme Overrides */
        .profile-modal-card { background: var(--bg-card); border: 1px solid var(--border); color: var(--text-main); }
        .hero-avatar-box { background: var(--accent); }
        .info-grid-item { border-right: 1.5px solid var(--border); border-bottom: 1.5px solid var(--border); }
        .info-grid-item.span-full { border-right: none; }
        .info-grid-item:nth-child(2n) { border-right: none; }
        .info-val { color: var(--text-main); }
        .btn-close-modal { background: var(--bg-main); border: 1.5px solid var(--border); color: var(--text-main); }
        .btn-edit-modal { background: var(--primary); color: #ffffff; }
        [data-theme='dark'] .btn-edit-modal { background: #000000 !important; color: #ffffff !important; border: 1.5px solid rgba(255,255,255,0.1) !important; }
        .btn-save-changes { background: #0f172a; color: #ffffff; border: none; transition: all 0.2s; }
        .btn-save-changes:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          background: #64748b !important;
          color: #cbd5e1 !important;
        }
        [data-theme='dark'] .btn-save-changes { background: #000000 !important; color: #ffffff !important; border: 1px solid rgba(255,255,255,0.1) !important; }
        [data-theme='dark'] .btn-save-changes:disabled { background: #1e293b !important; color: #475569 !important; }
        [data-theme='dark'] .btn-cancel-outline { background: #000000 !important; color: #ffffff !important; border: 1px solid rgba(255,255,255,0.1) !important; }
        [data-theme='dark'] .lt-search-input { background: #000000 !important; color: #ffffff !important; border: 1px solid rgba(255,255,255,0.1) !important; }
        .edit-header-icon { background: var(--primary); color: #ffffff; }
        [data-theme='dark'] .edit-header-icon { background: #000000; border: 1.5px solid rgba(255,255,255,0.1); }
        .edit-header-text h2 { color: var(--text-main); }
        .action-circle-btn { 
          background: none !important; 
          border: none !important; 
          color: var(--text-muted) !important; 
          padding: 4px !important; 
          box-shadow: none !important; 
          transition: all 0.2s; 
          opacity: 0.7;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .action-circle-btn:hover { 
          color: var(--text-main) !important; 
          opacity: 1;
          transform: scale(1.15); 
        }

        .delete-red:hover { 
          color: #ef4444 !important; 
          background: none !important; 
        }

        /* TOAST COLORS */
        .toast-notification.success {
          background: #ecfdf5;
          border: 1px solid #10b981;
          color: #065f46;
          padding: 12px 20px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 10px 25px rgba(16, 185, 129, 0.15);
        }
        .toast-notification.error {
          background: #fef2f2;
          border: 1px solid #ef4444;
          color: #991b1b;
          padding: 12px 20px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 10px 25px rgba(239, 68, 68, 0.15);
        }
        .toast-notification.success svg { color: #10b981; }
        .toast-notification.error svg { color: #ef4444; }

        .form-error-alert {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          background: #fef2f2;
          border: 1px solid #fee2e2;
          border-radius: 10px;
          color: #b91c1c;
          font-size: 0.85rem;
          font-weight: 600;
          margin-bottom: 8px;
        }
        [data-theme='dark'] .form-error-alert {
          background: rgba(239, 68, 68, 0.1);
          border-color: rgba(239, 68, 68, 0.2);
          color: #f87171;
        }

        .table-error-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: #ef4444;
        }
        .table-error-state h4 { margin: 0; font-size: 1.1rem; font-weight: 700; color: var(--text-main); }
        .table-error-state p { margin: 0; font-size: 0.85rem; color: var(--text-muted); max-width: 300px; line-height: 1.5; }
        .retry-btn {
          margin-top: 8px;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: var(--text-main);
          color: var(--bg-card);
          border: none;
          border-radius: 8px;
          font-weight: 700;
          font-size: 0.8rem;
          cursor: pointer;
          transition: all 0.2s;
        }
        .retry-btn:hover { opacity: 0.9; transform: translateY(-1px); }
        .empty-state-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
        }
      `}</style>
    </div>
  );
};

export default Users;

// Helper component for map controls - Now uses passed map instance
const MapActionControls = ({ mapInst, onToggleFullscreen, isFullscreen }) => {
  const handleZoomIn = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mapInst) mapInst.zoomIn();
  };

  const handleZoomOut = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mapInst) mapInst.zoomOut();
  };

  return (
    <div className="custom-map-controls">
      <button onClick={handleZoomIn} className="map-ctrl-btn" title="Zoom In"><Plus size={16} /></button>
      <button onClick={handleZoomOut} className="map-ctrl-btn" title="Zoom Out"><div style={{ width: '12px', height: '2px', background: 'currentColor', borderRadius: '10px' }}></div></button>
      <button
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleFullscreen(); }}
        className={`map-ctrl-btn accent ${isFullscreen ? 'active' : ''}`}
        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen View'}
      >
        {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
    </div>
  );
};
