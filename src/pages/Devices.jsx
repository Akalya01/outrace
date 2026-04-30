import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  RotateCw,
  Plus,
  Filter,
  Eye,
  Settings,
  ShieldAlert,
  Smartphone,
  Battery,
  Fuel,
  Grid,
  Edit3,
  Info,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  QrCode,
  X,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  AlertCircle,
  FileText,
  ShieldCheck,
  Hourglass,
  Activity,
  Zap,
  Shield
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  getAllDevices,
  registerDevice,
  toggleBlockDevice,
  updateDeviceMetadata,
  deactivateDevice,
  getDeviceDetails
} from '../api/api';

const Devices = ({ theme }) => {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    online: 0,
    activated: 0,
    pending: 0
  });

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [activationFilter, setActivationFilter] = useState('All Activation');
  const [blockFilter, setBlockFilter] = useState('All Blocked');

  // Modal state
  const [activeModal, setActiveModal] = useState(null); // 'register', 'view', 'edit', 'qrcode', 'block'
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalDevices, setTotalDevices] = useState(0);
  const itemsPerPage = 25;

  const [detailLoading, setDetailLoading] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    imei: '',
    tracker_id: '',
    module_model: 'FMC130',
    phone_number: '',
    firmware_version: '',
    geofence_type: 'Circle',
    overspeed_limit: '80'
  });

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [activeTab, setActiveTab] = useState('Overview');

  const handleShowToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  useEffect(() => {
    fetchDevices();
  }, [currentPage]);

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const response = await getAllDevices(currentPage, itemsPerPage);
      if (!response.error) {
        setDevices(response.data);
        const total = response.totalCount || response.total || (response.meta ? response.meta.totalItems : 0);
        if (total) {
          setTotalDevices(total);
        } else {
          // Discovery mode: if the current page is full, assume there is at least one more page
          const discoveredTotal = response.data?.length === itemsPerPage 
            ? currentPage * itemsPerPage + 1 
            : (currentPage - 1) * itemsPerPage + (response.data?.length || 0);
          setTotalDevices(discoveredTotal);
        }
        calculateStats(response.data);
      } else {
        setError(response.message);
      }
    } catch (err) {
      setError('Failed to fetch devices');
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (data) => {
    const online = data.filter(d => d.status === 'ONLINE').length;
    const activated = data.filter(d => d.isActivated).length;
    const pending = data.filter(d => !d.isActivated).length;

    setStats({
      total: data.length,
      online,
      activated,
      pending
    });
  };

  const filteredDevices = useMemo(() => {
    const filtered = devices.filter(device => {
      const matchesSearch =
        device.imei.toLowerCase().includes(searchQuery.toLowerCase()) ||
        device.tracker_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        device.module_model.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'All Status' || device.status === statusFilter.toUpperCase();
      const matchesActivation = activationFilter === 'All Activation' ||
        (activationFilter === 'Activated' ? device.isActivated : !device.isActivated);
      const matchesBlock = blockFilter === 'All Blocked' ||
        (blockFilter === 'Blocked' ? device.isBlocked : !device.isBlocked);

      return matchesSearch && matchesStatus && matchesActivation && matchesBlock;
    });

    // Reset to page 1 when filters change
    return filtered;
  }, [devices, searchQuery, statusFilter, activationFilter, blockFilter]);

  // Page tracking
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, activationFilter, blockFilter]);

  const paginatedDevices = filteredDevices;

  const totalPages = Math.ceil(totalDevices / itemsPerPage);

  const handleExportCSV = () => {
    const headers = ['Device ID', 'IMEI', 'Model', 'Status', 'Activated', 'Blocked', 'Battery', 'Fuel', 'Last Seen'];
    const rows = filteredDevices.map(d => [
      d.tracker_id,
      d.imei,
      d.module_model,
      d.status,
      d.isActivated ? 'YES' : 'NO',
      d.isBlocked ? 'YES' : 'NO',
      `${d.battery_level}%`,
      `${d.fuel_level}%`,
      new Date(d.lastSeen).toLocaleString()
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `devices_export_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatErrorMessage = (msg) => {
    if (!msg) return 'An error occurred';
    if (typeof msg !== 'string') return 'An error occurred';
    
    if (msg.includes('E11000') || msg.includes('duplicate key error')) {
      if (msg.includes('tracker_id')) return 'Tracker ID already exists. Please use a unique ID.';
      if (msg.includes('imei')) return 'This IMEI number is already registered.';
    }
    return msg;
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (formData.imei.length !== 15) return handleShowToast('IMEI must be exactly 15 digits', 'error');
    if (/^0+$/.test(formData.imei)) return handleShowToast('Invalid IMEI: All zeros not allowed', 'error');
    if (!formData.tracker_id?.trim()) return handleShowToast('Tracker ID is required', 'error');

    setSubmitting(true);
    try {
      // Body for create: { imei, tracker_id, module_model }
      const payload = {
        imei: formData.imei,
        tracker_id: formData.tracker_id.trim(),
        module_model: formData.module_model
      };
      const response = await registerDevice(payload);
      if (!response.error) {
        handleShowToast('Device registered successfully!', 'success');
        await fetchDevices();
        setActiveModal(null);
        setFormData({ imei: '', tracker_id: '', module_model: 'FMC130', phone_number: '', firmware_version: '', geofence_type: 'Circle', overspeed_limit: '80' });
      } else {
        handleShowToast(formatErrorMessage(response.message), 'error');
      }
    } catch (err) {
      handleShowToast('Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Body for update: { module_model, firmware_version }
      const payload = {
        module_model: formData.module_model,
        firmware_version: formData.firmware_version
      };
      const response = await updateDeviceMetadata(selectedDevice._id, payload);
      if (!response.error) {
        handleShowToast('Device updated successfully!', 'success');
        await fetchDevices();
        setActiveModal(null);
      } else {
        handleShowToast(response.message, 'error');
      }
    } catch (err) {
      handleShowToast('Update failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivateDevice = async () => {
    if (!window.confirm('Are you sure you want to deactivate this device? This action cannot be undone.')) return;

    setSubmitting(true);
    try {
      const response = await deactivateDevice(selectedDevice._id);
      if (!response.error) {
        await fetchDevices();
        setActiveModal(null);
      } else {
        alert(response.message);
      }
    } catch (err) {
      alert('Deactivation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!selectedDevice) return;
    setSubmitting(true);
    try {
      const response = await toggleBlockDevice(selectedDevice._id);
      if (!response.error) {
        handleShowToast(selectedDevice.isBlocked ? 'Device unblocked successfully!' : 'Device blocked successfully!', 'success');
        await fetchDevices();
        setActiveModal(null);
      } else {
        handleShowToast(response.message, 'error');
      }
    } catch (err) {
      handleShowToast('Action failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadDevicePDF = (device) => {
    try {
      const doc = new jsPDF();

      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 40, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('OUTRACE VTS', 14, 25);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Hardware Device Specification Report', 14, 32);

      // Metadata
      doc.setTextColor(50, 50, 50);
      doc.setFontSize(12);
      doc.text(`Tracker ID: ${device.tracker_id}`, 14, 55);
      doc.text(`IMEI: ${device.imei}`, 14, 62);
      doc.text(`Date: ${new Date().toLocaleString()}`, 150, 55);

      // Details Grid
      const tableData = [
        ['Property', 'Specification Details'],
        ['Module Model', device.module_model || 'N/A'],
        ['Firmware Version', device.firmware_version || 'N/A'],
        ['Status', device.status || 'N/A'],
        ['Activation Status', device.isActivated ? 'Activated' : 'Pending'],
        ['Block Status', device.isBlocked ? 'Blocked' : 'Active'],
        ['Battery Level', `${device.battery_level || 0}%`],
        ['Fuel Level', `${device.fuel_level || 0}%`],
        ['Last Communication', device.lastSeen ? new Date(device.lastSeen).toLocaleString() : 'Never'],
        ['Database ID', device._id]
      ];

      autoTable(doc, {
        startY: 75,
        head: [tableData[0]],
        body: tableData.slice(1),
        theme: 'grid',
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 10, cellPadding: 5 },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      });

      const finalY = (doc).lastAutoTable?.finalY || 180;
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text('This is an automated device report from Outrace VTS Admin Dashboard.', 14, finalY + 20);

      doc.save(`outrace_device_${device.tracker_id}.pdf`);
      handleShowToast('Device report downloaded', 'success');
    } catch (err) {
      console.error('PDF Generation error:', err);
      handleShowToast('Failed to generate PDF', 'error');
    }
  };

  const handleViewDevice = async (device, type) => {
    setSelectedDevice(device);
    setActiveModal(type);
    setDetailLoading(true);
    try {
      const response = await getDeviceDetails(device._id);
      if (!response.error) {
        setSelectedDevice(response.data);
        await fetchDevices(); // Sync list when viewing details
      }
    } catch (err) {
      console.error('Error fetching device details:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const getTimeAgo = (dateString) => {
    const seconds = Math.floor((new Date() - new Date(dateString)) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div className="devices-management-container" data-theme={theme}>
      {toast.show && (
        <div className={`toast-notification ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>
      )}
      {/* Stat Cards - Prioritized at the top */}
      <div className="stats-grid-v2">
        <div className="stat-card-v2 card-teal">
          <div className="v2-icon-box"><Smartphone size={40} strokeWidth={1.5} /></div>
          <div className="v2-content-wrap">
            <span className="v2-val">{stats.total}</span>
            <span className="v2-lbl">Total Devices</span>
            <span className="v2-sub trend">+1 this week</span>
          </div>
        </div>

        <div className="stat-card-v2 card-green">
          <div className="v2-icon-box"><Activity size={40} strokeWidth={1.5} /></div>
          <div className="v2-content-wrap">
            <span className="v2-val">{stats.online}</span>
            <span className="v2-lbl">Online Now</span>
            <span className="v2-sub">{stats.total - stats.online} Offline</span>
          </div>
        </div>

        <div className="stat-card-v2 card-purple">
          <div className="v2-icon-box"><ShieldCheck size={40} strokeWidth={1.5} /></div>
          <div className="v2-content-wrap">
            <span className="v2-val">{stats.activated}</span>
            <span className="v2-lbl">Activated</span>
            <span className="v2-sub">Assigned to users</span>
          </div>
        </div>

        <div className="stat-card-v2 card-orange">
          <div className="v2-icon-box"><Hourglass size={40} strokeWidth={1.5} /></div>
          <div className="v2-content-wrap">
            <span className="v2-val">{stats.total - stats.activated}</span>
            <span className="v2-lbl">Pending Activation</span>
            <span className="v2-sub">Not yet assigned</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="search-group">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search IMEI, tracker ID, model..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="dropdown-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>All Status</option>
            <option>Online</option>
            <option>Offline</option>
          </select>
          <select value={activationFilter} onChange={(e) => setActivationFilter(e.target.value)}>
            <option>All Activation</option>
            <option>Activated</option>
            <option>Pending</option>
          </select>
          <select value={blockFilter} onChange={(e) => setBlockFilter(e.target.value)}>
            <option>All Blocked</option>
            <option>Active</option>
            <option>Blocked</option>
          </select>
        </div>
      </div>

      {/* Table Section */}
      <div className="devices-table-wrapper">
        <div className="table-card-header">
          <div className="header-left">
            <h2>Device Management</h2>
            <p>Register, monitor and manage all VTS GPS hardware devices</p>
          </div>
          <div className="header-actions">
            <button className="export-btn" onClick={handleExportCSV}>
              <Download size={18} />
              <span>Export</span>
            </button>
            <button 
              className="register-btn" 
              onClick={() => {
                setFormData({
                  imei: '',
                  tracker_id: '',
                  module_model: 'FMC130',
                  phone_number: '',
                  firmware_version: '',
                  geofence_type: 'Circle',
                  overspeed_limit: '80'
                });
                setActiveModal('register');
              }}
            >
              <Plus size={18} />
              <span>Register New Device</span>
            </button>
          </div>
        </div>
        <div className="table-scroll-wrap">
          <table className="devices-table">
            <thead>
              <tr>
                <th>DEVICE / MODEL</th>
                <th>IMEI</th>
                <th>TRACKER ID</th>
                <th>STATUS</th>
                <th>ACTIVATED</th>
                <th>BLOCKED</th>
                <th>BATTERY</th>
                <th>FUEL</th>
                <th>LAST SEEN</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center', padding: '100px 0' }}>
                    <div className="loading-spinner"></div>
                    <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading devices...</p>
                  </td>
                </tr>
              ) : paginatedDevices.length === 0 ? (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center', padding: '100px 0' }}>
                    <p style={{ color: 'var(--text-muted)' }}>No devices found</p>
                  </td>
                </tr>
              ) : paginatedDevices.map(device => (
                <tr key={device._id}>
                  <td>
                    <div className="device-info-cell">
                      <div className="device-icon">
                        <Smartphone size={16} />
                      </div>
                      <div>
                        <div className="device-id-text">{device.tracker_id}</div>
                        <div className="device-model-text">{device.module_model}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="copyable-text" onClick={() => navigator.clipboard.writeText(device.imei)}>
                      {device.imei}
                    </span>
                  </td>
                  <td className="tracker-id-text">{device.tracker_id}</td>
                  <td>
                    <span className={`status-badge ${device.status.toLowerCase()}`}>
                      <span className="dot"></span>
                      {device.status}
                    </span>
                  </td>
                  <td>
                    <span className={`activation-badge ${device.isActivated ? 'activated' : 'pending'}`}>
                      {device.isActivated ? <><span className="dot blue-dot"></span> Activated</> : <><span className="emoji">⌛</span> Pending</>}
                    </span>
                  </td>
                  <td>
                    <span className={`block-badge ${device.isBlocked ? 'blocked' : 'active'}`}>
                      {device.isBlocked ? <><span className="emoji">❌</span> Blocked</> : <><span className="check-mark">✓</span> Active</>}
                    </span>
                  </td>
                  <td>
                    <div className="progress-cell">
                      <div className="progress-bar-container">
                        <div className="progress-bar" style={{ width: `${device.battery_level}%`, background: '#10b981' }}></div>
                      </div>
                      <span>{device.battery_level}%</span>
                    </div>
                  </td>
                  <td>
                    <div className="progress-cell">
                      <div className="progress-bar-container">
                        <div className="progress-bar" style={{ width: `${device.fuel_level}%`, background: '#22c55e' }}></div>
                      </div>
                      <span>{device.fuel_level}%</span>
                    </div>
                  </td>
                  <td className="last-seen-text">{getTimeAgo(device.lastSeen)}</td>
                  <td className="actions-cell">
                    <div className="action-buttons">
                      <button className="action-icon-btn" title="View Details" onClick={() => handleViewDevice(device, 'view')}>
                        <Eye size={16} />
                      </button>
                      <button className="action-icon-btn" title="QR Code" onClick={() => handleViewDevice(device, 'qrcode')}>
                        <Grid size={16} />
                      </button>
                      <button className="action-icon-btn" title="Edit" onClick={() => {
                        setSelectedDevice(device);
                        setFormData({
                          imei: device.imei,
                          tracker_id: device.tracker_id,
                          module_model: device.module_model,
                          phone_number: device.phone_number || '',
                          firmware_version: device.firmware_version || '',
                          geofence_type: 'Circle',
                          overspeed_limit: '80'
                        });
                        setActiveModal('edit');
                      }}>
                        <Edit3 size={16} />
                      </button>
                      <button className="action-icon-btn" title="Download Report" onClick={() => downloadDevicePDF(device)}>
                        <Info size={16} />
                      </button>
                      <button className="action-icon-btn" title="Block Device" onClick={() => {
                        setSelectedDevice(device);
                        setActiveModal('block');
                      }}>
                        <ShieldAlert size={16} className={device.isBlocked ? 'red' : ''} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {activeModal === 'edit' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-container edit-device-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="header-titles">
                <h3>Update Firmware</h3>
                <p>Modify device hardware module and version</p>
              </div>
              <button className="close-x" onClick={() => setActiveModal(null)}><X size={20} /></button>
            </div>
            <form className="modal-form" onSubmit={handleUpdate}>
              <div className="form-grid">
                <div className="input-group" style={{ gridColumn: 'span 2' }}>
                  <label>MODULE MODEL</label>
                  <select
                    value={formData.module_model}
                    onChange={e => setFormData({ ...formData, module_model: e.target.value })}
                  >
                    <option value="FMC130">FMC130</option>
                    <option value="SIM800L v2">SIM800L v2</option>
                    <option value="FMB920">FMB920</option>
                  </select>
                </div>
                <div className="input-group" style={{ gridColumn: 'span 2' }}>
                  <label>FIRMWARE VERSION</label>
                    <input
                      type="text"
                      placeholder="e.g. 1.0.4"
                      maxLength={10}
                      value={formData.firmware_version}
                      onChange={e => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        setFormData({ ...formData, firmware_version: val });
                      }}
                    />
                </div>
              </div>
              <div className="modal-actions-footer">
                <button type="button" className="cancel-btn-outline" onClick={() => setActiveModal(null)}>Cancel</button>
                <button 
                  type="submit" 
                  className="save-btn" 
                  disabled={submitting || (
                    formData.module_model === selectedDevice?.module_model && 
                    formData.firmware_version === (selectedDevice?.firmware_version || '')
                  )}
                >
                  <CheckCircle2 size={18} />
                  <span>{submitting ? 'Updating...' : 'Update Device'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pagination */}
      <div className="pagination-footer">
        <div className="pagination-info">
          Showing {totalDevices > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, totalDevices)} of {totalDevices} devices
        </div>
        <div className="pagination-controls">
          <button
            className="p-btn"
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
          >
            <ChevronLeft size={16} />
          </button>
          {[...Array(totalPages)].map((_, i) => (
            <button
              key={i + 1}
              className={`p-btn ${currentPage === i + 1 ? 'active' : ''}`}
              onClick={() => setCurrentPage(i + 1)}
            >
              {i + 1}
            </button>
          ))}
          <button
            className="p-btn"
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Modals */}
      {activeModal === 'register' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-container register-device-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="header-titles">
                <h3>Register Device</h3>
                <p>Add new hardware to the system</p>
              </div>
              <button className="close-x" onClick={() => setActiveModal(null)}><X size={20} /></button>
            </div>
            <form className="modal-form" onSubmit={handleRegister}>
              <div className="form-grid">
                <div className="input-group">
                  <label>IMEI NUMBER</label>
                  <input
                    type="text"
                    placeholder="Enter 15-digit IMEI"
                    required
                    maxLength={15}
                    value={formData.imei}
                    onChange={e => setFormData({ ...formData, imei: e.target.value.replace(/\D/g, '') })}
                  />
                </div>
                <div className="input-group">
                  <label>TRACKER ID</label>
                  <input
                    type="text"
                    placeholder="e.g. TKR-101"
                    required
                    value={formData.tracker_id}
                    onChange={e => setFormData({ ...formData, tracker_id: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label>MODULE MODEL</label>
                  <select
                    value={formData.module_model}
                    onChange={e => setFormData({ ...formData, module_model: e.target.value })}
                  >
                    <option value="FMC130">FMC130</option>
                    <option value="SIM800L v2">SIM800L v2</option>
                    <option value="FMB920">FMB920</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions-footer">
                <button type="button" className="cancel-btn-outline" onClick={() => setActiveModal(null)}>Cancel</button>
                <button type="submit" className="save-btn" disabled={submitting}>
                  <Plus size={18} />
                  <span>{submitting ? 'Registering...' : 'Complete Register'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'qrcode' && selectedDevice && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-container qr-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Device QR Code</h3>
              <button className="close-x" onClick={() => setActiveModal(null)}><X size={20} /></button>
            </div>
            <div className="qr-content">
              {detailLoading ? (
                <div className="modal-loader"><div className="spinner"></div><p>Fetching QR Code...</p></div>
              ) : (
                <>
                  <p>Scan this QR code to quickly pair the device <strong>{selectedDevice.tracker_id}</strong></p>
                  <div className="qr-box-large">
                    <img src={selectedDevice.qrCode} alt="QR Code" />
                  </div>
                  <div className="qr-meta">
                    <span>IMEI: {selectedDevice.imei}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === 'view' && selectedDevice && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-container premium-view-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="view-modal-top-header">
              <div className="top-banner">
                <div className="banner-left">
                  <div className="device-avatar">
                    <Smartphone size={24} />
                    <div className="alive-dot"></div>
                  </div>
                  <div className="banner-titles">
                    <h2>{selectedDevice.tracker_id}</h2>
                    <p>IMEI: {selectedDevice.imei}</p>
                  </div>
                </div>
                <div className="banner-right">
                  <span className={`pill-badge status ${selectedDevice.status?.toLowerCase()}`}>{selectedDevice.status}</span>
                  <span className={`pill-badge activation ${selectedDevice.isActivated ? 'activated' : 'pending'}`}>
                    {selectedDevice.isActivated ? 'Activated' : '• Pending'}
                  </span>
                </div>
                <button className="view-close-btn" onClick={() => setActiveModal(null)}><X size={20} /></button>
              </div>
              <div className="view-tabs">
                <div className={`view-tab-item ${activeTab === 'Overview' ? 'active' : ''}`} onClick={() => setActiveTab('Overview')}>Overview</div>
                <div className={`view-tab-item ${activeTab === 'Settings' ? 'active' : ''}`} onClick={() => setActiveTab('Settings')}>Settings</div>
                <div className={`view-tab-item ${activeTab === 'QR Code' ? 'active' : ''}`} onClick={() => setActiveTab('QR Code')}>QR Code</div>
              </div>
            </div>

            <div className="view-modal-content">
              {detailLoading ? (
                <div className="view-loader"><div className="spinner"></div><p>Fetching device data...</p></div>
              ) : activeTab === 'Overview' ? (
                <div className="overview-content">
                  <div className="metrics-compact-grid">
                    <div className="m-item">
                      <label>IMEI</label>
                      <div className="v blue">{selectedDevice.imei}</div>
                    </div>
                    <div className="m-item">
                      <label>TRACKER ID</label>
                      <div className="v blue">{selectedDevice.tracker_id}</div>
                    </div>
                    <div className="m-item">
                      <label>MODULE MODEL</label>
                      <div className="v">{selectedDevice.module_model}</div>
                    </div>
                    <div className="m-item">
                      <label>FIRMWARE</label>
                      <div className="v">{selectedDevice.firmware_version || 'N/A'}</div>
                    </div>
                    <div className="m-item">
                      <label>STATUS</label>
                      <div className="v">{selectedDevice.status}</div>
                    </div>
                    <div className="m-item">
                      <label>ACTIVATION</label>
                      <div className="v">{selectedDevice.isActivated ? 'Activated' : 'Not activated'}</div>
                    </div>
                    <div className="m-item">
                      <label>BATTERY</label>
                      <div className="v">{selectedDevice.battery_level}%</div>
                    </div>
                    <div className="m-item">
                      <label>FUEL LEVEL</label>
                      <div className="v">{selectedDevice.fuel_level}%</div>
                    </div>
                    <div className="m-item">
                      <label>ASSIGNED USER</label>
                      <div className="v blue">{selectedDevice.assigned_user || 'Not assigned'}</div>
                    </div>
                    <div className="m-item">
                      <label>BLOCKED</label>
                      <div className="v">{selectedDevice.isBlocked ? 'Yes' : 'No'}</div>
                    </div>
                    <div className="m-item">
                      <label>LAST SEEN</label>
                      <div className="v">{getTimeAgo(selectedDevice.lastSeen)}</div>
                    </div>
                    <div className="m-item">
                      <label>CREATED</label>
                      <div className="v">{new Date(selectedDevice.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} • {new Date(selectedDevice.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>

                  </div>
                  <button className="block-trigger-btn" onClick={() => setActiveModal('block')}>
                    <ShieldAlert size={14} />
                    <span>Block Device</span>
                  </button>
                </div>
              ) : activeTab === 'QR Code' ? (
                <div className="qr-tab-content">
                  <div className="qr-display-box">
                    <img src={selectedDevice.qrCode} alt="Device QR" />
                  </div>
                  <p>Scan to quickly access device system profile</p>
                </div>
              ) : (
                <div className="settings-tab-content">
                  <div className="settings-group">
                    <label className="section-title">GEOFENCE SETTINGS</label>
                    <div className="setting-row">
                      <span>Type</span>
                      <span className="setting-val">{selectedDevice.geofence_type || 'CIRCLE'}</span>
                    </div>
                  </div>

                  <div className="settings-group">
                    <label className="section-title">SPEED SETTINGS</label>
                    <div className="setting-row">
                      <span>Overspeed limit</span>
                      <span className="setting-val">{selectedDevice.overspeed_limit || '80'} km/h</span>
                    </div>
                  </div>

                  <div className="settings-group">
                    <label className="section-title">DEVICE LEVELS</label>
                    <div className="setting-info-block">
                      <div className="setting-row">
                        <span>Battery level</span>
                        <span className="setting-val">{selectedDevice.battery_level || 0}%</span>
                      </div>
                      <div className="setting-indicator-bar"><div className="bar-fill" style={{ width: `${selectedDevice.battery_level || 0}%`, background: '#10b981' }}></div></div>
                    </div>
                    <div className="setting-info-block">
                      <div className="setting-row">
                        <span>Fuel level</span>
                        <span className="setting-val">{selectedDevice.fuel_level || 0}%</span>
                      </div>
                      <div className="setting-indicator-bar"><div className="bar-fill" style={{ width: `${selectedDevice.fuel_level || 0}%`, background: '#2563eb' }}></div></div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="view-modal-footer">
              <button className="close-btn-flat" onClick={() => setActiveModal(null)}>Close</button>
              <button className="edit-btn-dark" onClick={() => {
                setFormData({
                  imei: selectedDevice.imei,
                  tracker_id: selectedDevice.tracker_id,
                  module_model: selectedDevice.module_model,
                  phone_number: selectedDevice.phone_number || '',
                  firmware_version: selectedDevice.firmware_version || '',
                  geofence_type: 'Circle',
                  overspeed_limit: '80'
                });
                setActiveModal('edit');
              }}>
                <Edit3 size={16} />
                <span>Edit Device</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'block' && selectedDevice && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-container block-confirm-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="block-modal-body">
              <div className="block-warning-icon">
                <ShieldAlert size={32} />
              </div>
              <h3>Block {selectedDevice.tracker_id}?</h3>
              <p>This device will be blocked. No data will be processed until unblocked.</p>
              <div className="block-modal-actions">
                <button className="cancel-btn-outline" onClick={() => setActiveModal(null)}>Cancel</button>
                <button className="confirm-block-btn" onClick={handleToggleBlock}>
                  {selectedDevice.isBlocked ? 'Unblock Device' : 'Block Device'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .devices-management-container {
          padding: 1.5rem;
          height: calc(100vh - var(--header-h));
          display: flex;
          flex-direction: column;
          animation: fadeIn 0.5s ease-out;
          overflow: hidden;
          box-sizing: border-box;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .modal-loader {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px;
          color: var(--text-muted);
          min-height: 200px;
          width: 100%;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--border);
          border-top-color: var(--text-main);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
          margin-bottom: 12px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .fade-in {
          animation: fadeIn 0.3s ease-out;
        }

        /* Header */
        .devices-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 2.5rem;
        }

        .header-text h1 {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-main);
          margin-bottom: 0.25rem;
        }

        .header-text p {
          color: var(--text-muted);
          font-size: 0.85rem;
        }

        .header-actions {
          display: flex;
          gap: 0.75rem;
        }

        .export-btn, .register-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.625rem 1.25rem;
          border-radius: 10px;
          font-weight: 700;
          font-size: 0.875rem;
          transition: all 0.2s;
          cursor: pointer;
        }

        .export-btn {
          background: var(--bg-card);
          border: 1px solid var(--border);
          color: var(--text-main);
        }

        .export-btn:hover {
          background: var(--bg-main);
          border-color: var(--secondary);
        }

        .register-btn {
          background: var(--text-main);
          border: 1px solid var(--text-main);
          color: var(--bg-card);
        }

        .register-btn:hover {
          background: var(--primary-light);
          transform: translateY(-1px);
        }

        .devices-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid var(--border);
        }

        .header-text h1 {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-main);
          margin: 0;
        }

        .header-text p {
          color: var(--text-muted);
          font-size: 0.85rem;
        }

        .header-actions {
          display: flex;
          gap: 0.75rem;
        }

        .export-btn, .register-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.625rem 1.25rem;
          border-radius: 10px;
          font-weight: 700;
          font-size: 0.875rem;
          transition: all 0.2s;
          cursor: pointer;
        }

        .export-btn {
          background: var(--bg-card);
          border: 1px solid var(--border);
          color: var(--text-main);
        }

        .export-btn:hover {
          background: var(--bg-main);
          border-color: var(--secondary);
        }

        .register-btn {
          background: var(--text-main);
          border: 1px solid var(--text-main);
          color: var(--bg-card);
        }

        .register-btn:hover {
          background: var(--primary-light);
          transform: translateY(-1px);
        }

        .stats-grid-v2 {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.5rem;
          margin-bottom: 2rem;
        }
        .stat-card-v2 {
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 1rem 1.25rem;
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 1.25rem;
          height: 90px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: var(--card-shadow);
        }

        .stat-card-v2:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 20px rgba(0,0,0,0.04);
        }

        .v2-icon-box {
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          background: var(--bg-main);
          transition: all 0.3s;
          opacity: 0.8;
          filter: drop-shadow(0 4px 8px rgba(0,0,0,0.05));
        }

        .v2-content-wrap {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        .v2-val {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-main);
          line-height: 1;
        }

        .v2-lbl {
          font-size: 0.7rem;
          font-weight: 800;
          color: var(--text-muted);
          letter-spacing: 0.05em;
          margin: 4px 0 2px;
          text-transform: uppercase;
        }

        .v2-sub {
          font-size: 0.65rem;
          color: var(--text-muted);
          font-weight: 600;
          opacity: 0.8;
        }

        .card-teal { border-bottom: 3px solid #0d9488; }
        .card-green { border-bottom: 3px solid #16a34a; }
        .card-purple { border-bottom: 3px solid #7c3aed; }
        .card-orange { border-bottom: 3px solid #f97316; }

        .card-teal .v2-icon-box { color: #0d9488; background: rgba(13, 148, 136, 0.05); }
        .card-green .v2-icon-box { color: #16a34a; background: rgba(22, 163, 74, 0.05); }
        .card-purple .v2-icon-box { color: #7c3aed; background: rgba(124, 58, 237, 0.05); }
        .card-orange .v2-icon-box { color: #f97316; background: rgba(249, 115, 22, 0.05); }

        /* Global header profile hover state */
        .user-profile-premium:hover {
          border-color: var(--accent);
          background: var(--bg-main);
        }

        /* Filter Bar from Screenshot */
        .filter-bar {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 1.5rem;
          padding: 0 0.5rem;
        }

        .search-group {
          position: relative;
          width: 260px;
        }

        .search-group input {
          width: 100%;
          padding: 0.5rem 1rem 0.5rem 2.5rem;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text-main);
          font-size: 0.85rem;
          font-weight: 600;
          transition: all 0.2s;
        }

        .search-group input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
          outline: none;
        }

        .search-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
        }

        .search-group input {
          width: 100%;
          padding: 10px 1rem 10px 2.5rem;
          border-radius: 12px;
          padding: 0.5rem 1rem 0.5rem 2.5rem; /* Adjusted padding */
          border-radius: 999px; /* Pill shape */
          border: 1px solid var(--border); /* Use CSS var */
          background: var(--bg-card); /* Use CSS var */
          color: var(--text-main); /* Use CSS var */
          font-size: 0.8rem; /* Smaller font */
          font-weight: 800; /* Bold font */
          outline: none;
          transition: all 0.2s;
        }

        .dropdown-group {
          display: flex;
          gap: 0.75rem;
        }

        .dropdown-group select {
          padding: 0.5rem 1rem;
          border-radius: 999px; /* Pill shape */
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text-main);
          font-weight: 800;
          font-size: 0.8rem;
          cursor: pointer;
          transition: all 0.2s;
          appearance: none;
          color: var(--text-main);
          outline: none;
          cursor: pointer;
          min-width: 140px;
        }

        /* Table Section */
        .devices-table-wrapper {
          background: var(--bg-card);
          border-radius: 12px;
          border: 1px solid var(--border);
          overflow: hidden;
          box-shadow: var(--card-shadow);
          flex: 1;
          display: flex;
          flex-direction: column;
          margin-top: 1rem;
          min-height: 0;
        }

        .table-card-header {
          padding: 1.25rem 1.75rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--border);
          background: var(--bg-card);
        }

        .header-left {
          display: flex;
          flex-direction: column;
          gap: 2px;
          text-align: left;
          align-items: flex-start;
        }

        .header-left h2 {
          font-size: 1.15rem;
          font-weight: 800;
          color: var(--text-main);
          margin: 0;
        }

        .header-left p {
          color: var(--text-muted);
          font-size: 0.8rem;
          margin-top: 2px;
          font-weight: 600;
        }

        .header-actions {
          display: flex;
          gap: 0.75rem;
        }

        .table-scroll-wrap {
          flex: 1;
          overflow: auto;
          -webkit-overflow-scrolling: touch;
        }

        .devices-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          min-width: 1100px;
        }

        .devices-table th {
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--bg-card);
          padding: 1rem;
          font-size: 0.65rem;
          font-weight: 800;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          border-bottom: 1px solid var(--border);
          white-space: nowrap;
        }

        .devices-table td {
          padding: 0.75rem 1rem;
          font-size: 0.875rem;
          color: var(--text-main);
          border-bottom: 1px solid var(--border);
          vertical-align: middle;
          height: 65px; /* Force a consistent row height for all columns */
        }

        .device-info-cell {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .device-icon {
          width: 32px;
          height: 32px;
          background: var(--bg-main);
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
        }

        .device-id-text {
          font-weight: 600;
          color: var(--text-main);
          font-size: 0.93rem;
          white-space: nowrap;
        }

        .device-model-text {
          font-size: 0.75rem;
          color: var(--text-muted);
          font-weight: 400;
        }

        .copyable-text {
          color: var(--text-main);
          font-weight: 400;
          font-family: var(--font-family);
        }



        .tracker-id-text {
          color: #1e293b;
          font-weight: 500;
          white-space: nowrap;
        }

        /* Badges */
        .status-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.35rem 0.75rem;
          border-radius: 999px;
          font-size: 0.7rem;
          font-weight: 500;
          text-transform: uppercase;
          background: var(--bg-main);
          color: var(--text-muted);
          border: 1px solid var(--border);
        }

        .status-badge.online { background: #f0fdf4; color: #15803d; border-color: #bbf7d0; }
        .status-badge.offline { background: var(--bg-main); color: var(--text-muted); border-color: var(--border); }

        .status-badge .dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
        }

        /* Progress Cell */
        .progress-cell {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 100px;
        }

        .progress-bar-container {
          flex: 1;
          height: 4px;
          background: var(--border);
          border-radius: 2px;
          overflow: hidden;
        }

        .progress-bar {
          height: 100%;
          border-radius: 2px;
        }

        .progress-cell span {
          font-size: 0.75rem;
          font-weight: 500;
          color: var(--text-main);
          min-width: 35px;
        }

        .firmware-text {
          color: var(--text-muted);
          font-weight: 400;
          font-size: 0.8rem;
        }

        .last-seen-text {
          color: var(--text-main);
          font-weight: 500;
          font-size: 0.85rem;
          white-space: nowrap;
        }

        /* Actions */
        .actions-cell {
          vertical-align: middle !important;
        }

        .action-buttons {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          height: 100%;
          justify-content: flex-start;
          min-height: 48px;
        }

        .action-icon-btn {
          width: 28px;
          height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
          border: none;
          background: transparent;
          transition: all 0.2s;
          cursor: pointer;
          opacity: 0.7;
          flex-shrink: 0;
        }

        .action-icon-btn:hover {
          color: var(--text-main);
          opacity: 1;
          transform: scale(1.15);
        }

        .action-icon-btn.red:hover {
          color: #ef4444;
        }

        /* Pagination */
        .pagination-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 1.5rem;
          padding: 0 0.5rem;
        }

        .pagination-info {
          font-size: 0.875rem;
          color: var(--text-muted);
          font-weight: 500;
        }

        .pagination-controls {
          display: flex;
          gap: 0.5rem;
        }

        .p-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text-muted);
          cursor: pointer;
          transition: all 0.2s;
          font-weight: 600;
          font-size: 0.875rem;
        }

        .p-btn:hover:not(:disabled) {
          background: var(--bg-main);
          color: var(--text-main);
        }

        .p-btn.active {
          background: var(--text-main);
          color: var(--bg-card);
          border-color: var(--text-main);
        }
        [data-theme='dark'] .p-btn.active { background: #000000; border-color: rgba(255,255,255,0.2); }

        /* Modal */
        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.4);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          padding: 1rem;
        }

        .modal-container {
          background: var(--bg-card);
          border-radius: 24px;
          width: 100%;
          max-width: 450px;
          box-shadow: var(--card-shadow);
          overflow: hidden;
          border: 1px solid var(--border);
        }

        .modal-header {
          padding: 1.5rem;
          border-bottom: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--text-main);
        }

        .close-x {
          color: var(--text-muted);
          background: none;
          border: none;
          cursor: pointer;
          transition: color 0.2s;
        }

        .close-x:hover { color: var(--text-main); }

        .modal-form {
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .input-group label {
          display: block;
          font-size: 0.875rem;
          font-weight: 700;
          color: var(--text-main);
          margin-bottom: 0.5rem;
        }

        .input-group input, .input-group select {
          width: 100%;
          padding: 0.75rem 1rem;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--bg-main);
          color: var(--text-main);
          font-size: 0.93rem;
          outline: none;
          transition: all 0.2s;
        }

        [data-theme='dark'] .input-group input, [data-theme='dark'] .input-group select { background: #000000 !important; border-color: rgba(255,255,255,0.1) !important; color: #ffffff !important; }

        .input-group input:focus { border-color: var(--accent); box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1); }

        .modal-actions {
          display: flex;
          gap: 0.75rem;
          margin-top: 1rem;
        }

        .cancel-btn, .submit-btn {
          flex: 1;
          padding: 0.75rem;
          border-radius: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
        }

        .cancel-btn { background: var(--bg-main); border: none; color: var(--text-muted); }
        .cancel-btn:hover { background: var(--border); }

        .submit-btn {
          background: var(--text-main);
          border: none;
          color: var(--bg-card);
        }

        [data-theme='dark'] .submit-btn { background: #000000 !important; color: #ffffff !important; border: 1px solid rgba(255,255,255,0.2) !important; }

        .submit-btn:hover { background: var(--primary-light); transform: translateY(-1px); }
        .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        .deactivate-btn-link {
          background: none;
          border: none;
          color: #ef4444;
          font-weight: 700;
          font-size: 0.875rem;
          cursor: pointer;
          text-decoration: underline;
          padding: 0;
        }

        .deactivate-btn-link:hover { color: #dc2626; }
        .deactivate-btn-link:disabled { opacity: 0.5; cursor: not-allowed; }
        /* QR Modal */
        .qr-modal { max-width: 380px; }
        .qr-content { padding: 2rem; text-align: center; }
        .qr-content p { color: var(--text-muted); font-size: 0.9rem; margin-bottom: 1.5rem; line-height: 1.5; }
        .qr-box-large {
          background: var(--bg-main);
          border: 2px solid var(--border);
          border-radius: 20px;
          padding: 1rem;
          margin-bottom: 1.5rem;
          display: flex;
          justify-content: center;
        }
        .qr-box-large img { width: 100%; max-width: 200px; height: auto; }
        .qr-meta { font-family: monospace; font-weight: 700; color: var(--accent); font-size: 0.9rem; }

        /* View Details */
        .details-grid {
          padding: 1.5rem;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
        }
        .detail-item label { display: block; font-size: 0.7rem; font-weight: 800; color: var(--text-muted); text-transform: uppercase; margin-bottom: 0.25rem; }
        .detail-item .val { font-weight: 700; color: var(--text-main); font-size: 0.93rem; }
        .modal-footer { padding: 1.5rem; border-top: 1px solid var(--border); }

        /* Loading Spinner */
        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid var(--border);
          border-top-color: var(--accent);
          border-radius: 50%;
          margin: 0 auto;
          animation: spin 1s linear infinite;
        }

        /* PREMIUM VIEW MODAL */
        .premium-view-modal {
          max-width: 520px;
          border-radius: 16px;
          background: #fff;
          overflow: hidden;
          box-shadow: 0 15px 40px rgba(0,0,0,0.12);
          font-family: 'Inter', -apple-system, sans-serif;
        }

        [data-theme='dark'] .premium-view-modal { background: #010816; border: 1px solid #334155; }

        .view-modal-top-header {
          background: #0f172a;
          padding: 1.5rem 1.5rem 0;
          position: relative;
        }

        .top-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .banner-left {
          display: flex;
          gap: 1rem;
          align-items: center;
        }

        .device-avatar {
          width: 42px;
          height: 42px;
          border-radius: 10px;
          background: rgba(255,255,255,0.08);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        }

        .alive-dot {
          position: absolute;
          bottom: -1px;
          right: -1px;
          width: 8px;
          height: 8px;
          background: #10b981;
          border: 1.5px solid #0f172a;
          border-radius: 50%;
        }

        .banner-titles h2 {
          color: #fff;
          font-size: 1.15rem;
          margin: 0;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .banner-titles p {
          color: #94a3b8;
          font-size: 0.75rem;
          margin: 1px 0 0;
          font-weight: 500;
        }

        .banner-right {
          display: flex;
          gap: 0.4rem;
          margin-right: 2.5rem;
        }

        .pill-badge {
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 0.65rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .pill-badge.status.offline { background: #334155; color: #cbd5e1; }
        .pill-badge.status.online { background: #10b981; color: #fff; }
        .pill-badge.activation.pending { background: #fef3c7; color: #92400e; border: 0.5px solid #fde68a; }
        .pill-badge.activation.activated { background: #dcfce7; color: #166534; border: 0.5px solid #bbf7d0; }

        .view-close-btn {
          position: absolute;
          top: 1.25rem;
          right: 1.25rem;
          background: rgba(255,255,255,0.05);
          border: none;
          color: #94a3b8;
          width: 28px;
          height: 28px;
          border-radius: 6px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .view-close-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }

        .view-tabs {
          display: flex;
          gap: 1.5rem;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }

        .view-tab-item {
          padding: 0.75rem 0;
          color: #94a3b8;
          font-weight: 600;
          font-size: 0.75rem;
          cursor: pointer;
          position: relative;
        }

        .view-tab-item.active { color: #fff; }
        .view-tab-item.active::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 2px;
          background: #fff;
          border-radius: 10px 10px 0 0;
        }

        .view-modal-content {
          padding: 1rem 1.5rem;
          background: #fff;
          min-height: 240px;
        }

        [data-theme='dark'] .view-modal-content { background: #010816; }
        [data-theme='dark'] .m-item .v { color: #ffffff; }
        [data-theme='dark'] .m-item .v.blue { color: #60a5fa; }
        [data-theme='dark'] .setting-row { background: #0f172a; color: #94a3b8; }
        [data-theme='dark'] .setting-val { color: #ffffff; }

        .settings-tab-content {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .section-title {
          font-size: 0.65rem;
          font-weight: 800;
          color: #94a3b8;
          margin-bottom: 8px;
          display: block;
        }

        .setting-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          background: #f8fafc;
          border-radius: 8px;
          font-size: 0.75rem;
          color: #475569;
          font-weight: 600;
        }

        .setting-val {
          color: #0f172a;
          font-weight: 800;
          text-transform: uppercase;
        }

        .setting-info-block {
          margin-bottom: 10px;
        }

        .setting-indicator-bar {
          height: 3px;
          background: #f1f5f9;
          border-radius: 2px;
          margin-top: 4px;
          overflow: hidden;
        }

        .bar-fill { height: 100%; border-radius: 2px; }

        .metrics-compact-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
        }

        .m-item label {
          display: block;
          font-size: 0.55rem;
          font-weight: 700;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          margin-bottom: 2px;
        }

        .m-item .v { font-weight: 600; color: #0f172a; font-size: 0.75rem; }
        .m-item .v.blue { color: #2563eb; }
        .m-item.span-full { grid-column: span 2; }

        .block-trigger-btn {
          margin-top: 1rem;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          background: #fff1f2;
          border: 1px solid #fecdd3;
          border-radius: 10px;
          color: #e11d48;
          font-weight: 700;
          font-size: 0.7rem;
          cursor: pointer;
          transition: all 0.2s;
        }

        .block-trigger-btn:hover { background: #ffe4e6; transform: translateY(-1px); }

        .view-modal-footer {
          padding: 0.75rem 1.5rem;
          border-top: 1px solid #f1f5f9;
          display: flex;
          justify-content: flex-end;
          gap: 0.6rem;
        }

        [data-theme='dark'] .view-modal-footer { background: #010816; border-color: #334155; }
        [data-theme='dark'] .close-btn-flat { background: #000000; color: #ffffff; border: 1.5px solid rgba(255,255,255,0.1); }
        [data-theme='dark'] .edit-btn-dark { background: #000000; color: #ffffff; border: 1.5px solid rgba(255,255,255,0.1); }

        .close-btn-flat {
          padding: 6px 16px;
          background: #f1f5f9;
          border: none;
          color: #475569;
          border-radius: 8px;
          font-weight: 600;
          font-size: 0.75rem;
          cursor: pointer;
        }

        .edit-btn-dark {
          padding: 6px 16px;
          background: #0f172a;
          border: none;
          color: #fff;
          border-radius: 8px;
          font-weight: 600;
          font-size: 0.75rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        /* TOAST COLORS */
        .toast-notification.success {
          background: #ecfdf5;
          border: 1px solid #10b981;
          color: #065f46;
        }
        .toast-notification.error {
          background: #fef2f2;
          border: 1px solid #ef4444;
          color: #991b1b;
        }

        /* TABLE BADGES from screenshot */
        .activation-badge {
          padding: 6px 14px;
          border-radius: 8px;
          font-size: 0.8rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .activation-badge.pending { background: #fff7ed; color: #c2410c; }
        .activation-badge.activated { background: #eff6ff; color: #2563eb; }
        .activation-badge .blue-dot { width: 6px; height: 6px; background: #3b82f6; border-radius: 50%; }

        .block-badge {
          padding: 6px 14px;
          border-radius: 8px;
          font-size: 0.8rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .block-badge.active { background: #f0fdf4; color: #16a34a; }
        .block-badge.blocked { background: #fef2f2; color: #dc2626; }
        .block-badge .check-mark { color: #22c55e; font-weight: 900; }

        /* BUTTON HEIGHT REDUCTION */
        .export-btn, .register-btn { padding: 0.4rem 1rem; font-size: 0.8rem; }
        .p-btn { width: 28px; height: 28px; font-size: 0.8rem; }
        .save-btn, .cancel-btn-outline { padding: 8px; font-size: 0.85rem; }

        /* EDIT MODAL */
        .edit-device-modal { max-width: 550px; }
        .modal-header .header-titles h3 { margin: 0; font-size: 1.25rem; font-weight: 800; }
        .modal-header .header-titles p { margin: 2px 0 0; font-size: 0.85rem; color: #64748b; font-weight: 600; }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
        }

        .read-only-input { background: #f8fafc !important; color: #64748b !important; cursor: not-allowed; border-style: dashed !important; }

        .modal-actions-footer {
          display: flex;
          gap: 1rem;
          margin-top: 2rem;
        }

        .cancel-btn-outline {
          flex: 1;
          padding: 12px;
          border-radius: 12px;
          background: #fff;
          border: 1.5px solid #e2e8f0;
          color: #64748b;
          font-weight: 700;
          cursor: pointer;
        }

        .save-btn {
          flex: 2;
          padding: 12px;
          border-radius: 12px;
          background: #0f172a;
          color: #fff;
          border: none;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .save-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          background: #64748b;
        }

        [data-theme='dark'] .save-btn, [data-theme='dark'] .register-btn { background: #000000 !important; color: #ffffff !important; border: 1.5px solid rgba(255,255,255,0.1) !important; }
        [data-theme='dark'] .cancel-btn-outline { background: #000000 !important; color: #ffffff !important; border-color: rgba(255,255,255,0.1) !important; }

        /* BLOCK MODAL */
        .block-confirm-modal { max-width: 400px; padding: 2.5rem 2rem; text-align: center; }
        .block-warning-icon {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: #fff1f2;
          color: #e11d48;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 1.5rem;
          border: 1px solid #fecdd3;
        }

        .block-confirm-modal h3 { font-size: 1.25rem; font-weight: 800; margin-bottom: 0.75rem; }
        .block-confirm-modal p { color: #64748b; line-height: 1.5; margin-bottom: 2rem; font-size: 0.9rem; font-weight: 600; }

        .block-modal-actions { display: flex; gap: 0.75rem; }
        .confirm-block-btn {
          flex: 1.5;
          padding: 12px;
          background: #fff;
          color: #e11d48;
          border: 1px solid #fecdd3;
          border-radius: 10px;
          font-weight: 800;
          cursor: pointer;
        }
        .confirm-block-btn:hover { background: #fff1f2; }

        /* QR & Settings Tabs */
        .qr-tab-content { padding: 2rem; text-align: center; }
        .qr-display-box {
           background: #f8fafc;
           padding: 1.5rem;
           border-radius: 20px;
           border: 2px solid #f1f5f9;
           margin-bottom: 1rem;
           display: inline-block;
        }
        .qr-display-box img { width: 180px; height: 180px; }
        .qr-tab-content p { color: #64748b; font-size: 0.85rem; font-weight: 600; }

        .view-loader { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; color: #94a3b8; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default Devices;
