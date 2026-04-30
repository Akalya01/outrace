import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  MapPin,
  Clock,
  Star,
  Heart,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  List as ListIcon,
  Map as MapIcon,
  Plus,
  RefreshCw,
  X,
  CheckCircle2,
  AlertCircle,
  Car,
  Truck,
  Bike,
  Activity,
  User,
  Smartphone,
  Check,
  Shield,
  Zap,
  Navigation,
  ExternalLink,
  ChevronRight,
  Filter,
  PanelLeftClose,
  PanelLeft,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  History
} from 'lucide-react';
import {
  getAllVehicles,
  getVehicleDetails,
  getVehicleTypes,
  registerVehicle,
  getAllDevices,
  getVehicleTrips,
  getAllUsers
} from '../api/api';
import LogoSpinner from '../components/LogoSpinner';

// Leaflet Imports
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

const createNumberedIcon = (number, status) => {
  return L.divIcon({
    className: `custom-div-icon ${status}`,
    html: `<div class="marker-disk">${number}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

const ICON_CACHE = {
  vehicles: {},
  nodes: {}
};

const createHistoryNodeIcon = (type) => {
  if (ICON_CACHE.nodes[type]) return ICON_CACHE.nodes[type];

  let icon;
  if (type === 'start') {
    icon = L.divIcon({
      className: `history-node-start`,
      html: `
        <div class="modern-history-node start">
          <div class="node-core">S</div>
          <div class="node-echo"></div>
          <div class="node-label">START</div>
        </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });
  } else if (type === 'end') {
    icon = L.divIcon({
      className: `history-node-end`,
      html: `
        <div class="modern-history-node end">
          <div class="node-core">E</div>
          <div class="node-label">END</div>
        </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });
  } else {
    icon = L.divIcon({
      className: `history-node-${type}`,
      html: `<div class="node-dot-${type}"></div>`,
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });
  }

  ICON_CACHE.nodes[type] = icon;
  return icon;
};

const MapResizeHandler = ({ isSidebarOpen }) => {
  const map = useMap();
  useEffect(() => {
    // Immediate resize plus a delayed one for the transition end
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 400);
    return () => clearTimeout(timer);
  }, [isSidebarOpen, map]);
  return null;
};

const ChangeView = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.flyTo(center, zoom, {
        animate: true,
        duration: 0.8,
        easeLinearity: 0.25
      });
    }
  }, [center, zoom, map]);
  return null;
};

// Asset Imports
import auto1 from '../assets/vehicle/auto1.png';
import auto2 from '../assets/vehicle/auto2.png';
import auto3 from '../assets/vehicle/auto3.png';
import bike1 from '../assets/vehicle/bike1.png';
import bike2 from '../assets/vehicle/bike2.png';
import bike3 from '../assets/vehicle/bike3.png';
import car1 from '../assets/vehicle/car1.png';
import car2 from '../assets/vehicle/car2.png';
import thar1 from '../assets/vehicle/thar1.png';
import truckImg from '../assets/vehicle/truck.png';
import truck1 from '../assets/vehicle/truck1.png';

const getVehicleImage = (type, index) => {
  const images = {
    CAR: [car1, car2, thar1],
    BIKE: [bike1, bike2, bike3],
    TRUCK: [truck1, truckImg],
    AUTO: [auto1, auto2, auto3]
  };
  const set = images[type] || images.CAR;
  return set[index % set.length];
};

const createVehicleImageIcon = (type, index, status, course = 0) => {
  const cacheKey = `${type}-${index}-${status}-${course}`;
  if (ICON_CACHE.vehicles[cacheKey]) return ICON_CACHE.vehicles[cacheKey];

  const imageUrl = getVehicleImage(type, index);
  const icon = L.divIcon({
    className: `custom-vehicle-marker ${status}`,
    html: `
      <div class="v-marker-outer">
        <div class="v-marker-inner" style="transform: rotate(${course}deg); transition: transform 0.5s ease;">
          <img src="${imageUrl}" />
        </div>
        <div class="v-status-indicator ${status}"></div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });

  ICON_CACHE.vehicles[cacheKey] = icon;
  return icon;
};

const Vehicles = ({ theme }) => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('Any');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [allVehicleTrips, setAllVehicleTrips] = useState([]);
  const [fetchingTrips, setFetchingTrips] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({ overview: false, category: false, alerts: false });
  const [mapCenter, setMapCenter] = useState([12.9212, 77.6641]);
  const [mapZoom, setMapZoom] = useState(13);
  const [historyLine, setHistoryLine] = useState([]);
  const [activeTrips, setActiveTrips] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Registration Form State
  const [newVehicle, setNewVehicle] = useState({
    registrationNumber: '',
    model: '',
    type: 'CAR',
    deviceId: '',
    imei: '',
    userId: ''
  });
  const [vehicleTypes, setVehicleTypes] = useState({});
  const [availableDevices, setAvailableDevices] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [regError, setRegError] = useState(null);
  const mapContainerRef = useRef(null);

  const toggleFullscreen = () => {
    if (!mapContainerRef.current) return;
    if (!document.fullscreenElement) {
      mapContainerRef.current.requestFullscreen().catch(err => {
        console.error(`Error: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const formatErrorMessage = (msg) => {
    if (!msg) return 'An unexpected error occurred';
    if (typeof msg !== 'string') return 'An error occurred';

    if (msg.includes('E11000') || msg.includes('duplicate key error')) {
      if (msg.includes('registrationNumber')) return 'This registration number is already registered for another vehicle.';
      if (msg.includes('imei')) return 'This IMEI number is already assigned to another asset.';
      if (msg.includes('deviceId')) return 'This device is already linked to another vehicle.';
      return 'A vehicle with these unique details already exists.';
    }

    if (msg.includes('Cast to ObjectId failed') || msg.includes('BSONError')) {
      return 'The selected owner or device identity is invalid. Please try selecting them again from the list.';
    }

    if (msg.includes('validation failed')) {
      return 'Some of the information provided is incorrect. Please verify the owner and device selections.';
    }

    return msg;
  };

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [vRes, tRes, dRes, uRes] = await Promise.all([
        getAllVehicles(),
        getVehicleTypes(),
        getAllDevices(),
        getAllUsers(1, 100)
      ]);
      if (vRes && !vRes.error) {
        setVehicles(vRes.data);
      }
      if (tRes && !tRes.error) setVehicleTypes(tRes.data);
      if (dRes && !dRes.error) setAvailableDevices(dRes.data);
      if (uRes && !uRes.error) setAvailableUsers(uRes.data);
    } catch (err) { showToast('Connection error', 'error'); } finally { setLoading(false); }
  };

  const isFirstRun = useRef(true);
  useEffect(() => {
    if (isFirstRun.current) {
      fetchInitialData();
      isFirstRun.current = false;
    }
  }, []);

  const handleFocusVehicle = async (vehicleId, displayIndex = null) => {
    try {
      const response = await getVehicleDetails(vehicleId);
      if (!response.error) {
        const vData = response.data;
        const trips = vData.recentTrips || [];

        if (trips.length === 0) {
          showToast(`No recent trip records for ${vData.registrationNumber}`, 'error');
          setHistoryLine([]);
          setActiveTrips([]);
        }

        if (vData.deviceId?.last_latitude && vData.deviceId?.last_longitude) {
          const coords = [vData.deviceId.last_latitude, vData.deviceId.last_longitude];
          setMapCenter(coords);
          setMapZoom(16);

          // Support for path: [{lat, lon}, ...] format
          // Extract only the latest trip path if available
          const latestTrip = trips.length > 0 ? trips[0] : null;
          const latestPath = (latestTrip?.path || []).map(p => [p.lat, p.lon]);

          const finalPaths = latestPath.length > 1 ? [latestPath] : [];
          setHistoryLine(finalPaths);
          setActiveTrips(latestTrip ? [latestTrip] : []);
          setVehicles(prev => prev.map(v => v._id === vehicleId ? { ...v, historyLine: finalPaths, recentTrips: trips } : v));
        }

        if (displayIndex !== null) {
          setSelectedVehicle({ ...vData, displayIndex });
          setShowViewModal(true);
        }
      }
    } catch (err) { }
  };

  const handleViewDetails = (vehicleId, displayIndex) => {
    handleFocusVehicle(vehicleId, displayIndex);
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const handleViewHistory = async (vehicleId) => {
    setFetchingTrips(true);
    setShowHistoryModal(true);
    try {
      const response = await getVehicleTrips(vehicleId);
      if (!response.error) {
        setAllVehicleTrips(response.data);
      } else {
        showToast(response.message || 'Failed to fetch trips', 'error');
      }
    } catch (err) {
      showToast('Error fetching trip history', 'error');
    } finally {
      setFetchingTrips(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError(null);

    if (!newVehicle.registrationNumber?.trim() || !newVehicle.model?.trim() || !newVehicle.deviceId || !newVehicle.imei || !newVehicle.userId) return setRegError('Please fill in all required fields');

    const indianPlateRegex = /^[A-Z]{2}[0-9]{2}[A-Z]{1,3}[0-9]{1,4}$/;
    const cleanNumber = newVehicle.registrationNumber.replace(/[ -]/g, '').toUpperCase();
    if (!indianPlateRegex.test(cleanNumber)) return setRegError('Invalid Indian registration format (e.g. KA01AB1234)');
    if (newVehicle.imei.length !== 15) return setRegError('IMEI must be exactly 15 digits');
    if (/^0+$/.test(newVehicle.imei)) return setRegError('Invalid IMEI: All zeros not allowed');

    setSubmitting(true);
    try {
      const payload = {
        registrationNumber: newVehicle.registrationNumber.trim().toUpperCase(),
        model: newVehicle.model.trim(),
        type: newVehicle.type,
        deviceId: newVehicle.deviceId,
        imei: newVehicle.imei,
        userId: newVehicle.userId
      };

      const response = await registerVehicle(payload);
      if (!response.error) {
        showToast('Vehicle registered successfully!', 'success');
        setShowAddModal(false);
        setNewVehicle({ registrationNumber: '', model: '', type: 'CAR', deviceId: '', imei: '', userId: '' });
        await fetchInitialData();
      } else {
        setRegError(formatErrorMessage(response.message || 'Registration failed'));
      }
    } catch (err) {
      setRegError('Network error. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const toggleSection = (section) => setCollapsedSections(prev => ({ ...prev, [section]: !prev[section] }));

  const statusPrioritizedVehicles = React.useMemo(() => {
    return vehicles.filter(v => {
      const matchesCategory = activeCategory === 'Any' || v.type === activeCategory;
      const matchesSearch = v.registrationNumber.toLowerCase().includes(searchQuery.toLowerCase()) || v.model.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    }).sort((a, b) => (a.deviceId?.status === 'ONLINE' ? 0 : 1) - (b.deviceId?.status === 'ONLINE' ? 0 : 1));
  }, [vehicles, activeCategory, searchQuery]);

  const memoizedMarkers = useMemo(() => statusPrioritizedVehicles.map((v, i) => (
    <React.Fragment key={v._id}>
      {v.deviceId?.last_latitude && (
        <Marker
          position={[v.deviceId.last_latitude, v.deviceId.last_longitude]}
          icon={createVehicleImageIcon(v.type, i, v.deviceId.status === 'ONLINE' ? 'online' : 'offline', v.deviceId.last_course || 0)}
          eventHandlers={{ click: () => handleFocusVehicle(v._id) }}
          zIndexOffset={1000}
        >
          <Popup className="vts-mini-popup">
            <div className="v-mini-box">
              <div className="v-mini-header">
                <div className={`v-tag ${v.deviceId?.status === 'ONLINE' ? 'online' : 'offline'}`}>{v.deviceId?.status || 'OFFLINE'}</div>
                <strong>{v.registrationNumber}</strong>
              </div>
              {v.recentTrips && v.recentTrips.length > 0 ? (
                <div className="v-mini-content">
                  <div className="v-mini-row">
                    <div className="v-mini-i"><Activity size={12} /> {v.recentTrips[0].distance?.toFixed(2)} km</div>
                    <div className="v-mini-i"><Clock size={12} /> {(v.recentTrips[0].duration / 60)?.toFixed(0)} min</div>
                  </div>
                  <p className="v-mini-addr">{v.recentTrips[0].startLocation?.address || 'Trip in progress...'}</p>
                </div>
              ) : (
                <div className="v-mini-loading">Focusing asset...</div>
              )}
            </div>
          </Popup>
        </Marker>
      )}
    </React.Fragment>
  )), [statusPrioritizedVehicles]);

  const memoizedHistory = useMemo(() => (historyLine.length > 0 && (
    <>
      {historyLine.map((path, pIdx) => (
        <Polyline
          key={`focused-path-${pIdx}`}
          positions={path}
          color="#001f3f"
          weight={4}
          smoothFactor={1}
          lineJoin="round"
          opacity={0.8}
        />
      ))}

      {/* Interactive Start Marker */}
      <Marker
        position={historyLine[0][0]}
        icon={createHistoryNodeIcon('start')}
      >
        <Popup className="vts-node-popup">
          <div className="v-node-card">
            <div className="v-node-top start">TRIP COMMENCED</div>
            <div className="v-node-body">
              <div className="v-node-row"><Clock size={12} /> <span>{formatDate(activeTrips[0]?.startTime)}</span></div>
              <div className="v-node-row"><Navigation size={12} /> <span>{activeTrips[0]?.distance?.toFixed(2)} km total</span></div>
              <p className="v-node-addr">{activeTrips[0]?.startLocation?.address || 'Origin address loaded'}</p>
            </div>
          </div>
        </Popup>
      </Marker>

      {/* Interactive End Marker */}
      <Marker
        position={historyLine[0][historyLine[0].length - 1]}
        icon={createHistoryNodeIcon('end')}
        zIndexOffset={500}
      >
        <Popup className="vts-node-popup">
          <div className="v-node-card">
            <div className="v-node-top end">TRIP CONCLUDED</div>
            <div className="v-node-body">
              <div className="v-node-row"><Clock size={12} /> <span>{formatDate(activeTrips[0]?.endTime)}</span></div>
              <div className="v-node-row"><Activity size={12} /> <span>{activeTrips[0]?.status || 'Reached'}</span></div>
              <p className="v-node-addr">Current node proximity reached.</p>
            </div>
          </div>
        </Popup>
      </Marker>
    </>
  )), [historyLine, activeTrips]);

  return (
    <div className="vehicles-container" data-theme={theme}>
      {toast.show && createPortal(
        <div className={`toast-notification ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>,
        document.body
      )}

      {/* HEADER AREA */}
      <div className="vehicles-premium-header">
        <div className={`sidebar-header-v12 ${isSidebarOpen ? 'expanded' : 'collapsed'}`}>
          {isSidebarOpen ? (
            <div className="brand-header-v12">
              <div className="brand-text-v12">
                <h1 className="title-v12">Manage Vehicle</h1>
                <p className="nodes-v12">{vehicles.filter(v => v.deviceId?.status === 'ONLINE').length} active nodes</p>
              </div>
              <button className="toggle-v12" onClick={() => setIsSidebarOpen(false)}><PanelLeftClose size={18} /></button>
            </div>
          ) : (
            <button className="expand-trigger-v12" onClick={() => setIsSidebarOpen(true)}><PanelLeft size={20} /></button>
          )}
        </div>

        <div className="actions-header-v12">
          <div className="search-minimal-v12">
            <Search size={16} /><input type="text" placeholder="Search assets..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          </div>
          <div className="global-actions-v12">
            <button className="sync-v12" onClick={fetchInitialData}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
            <button className="register-v12" onClick={() => {
              setRegError(null);
              setNewVehicle({ registrationNumber: '', model: '', type: 'CAR', deviceId: '', imei: '', userId: '' });
              setShowAddModal(true);
            }}><Plus size={16} /><span>Register</span></button>
          </div>
        </div>
      </div>

      <div className="vehicles-main-layout">
        {isSidebarOpen && (
          <aside className="filters-sidebar">
            <div className="sidebar-section">
              <div className="section-header" onClick={() => toggleSection('overview')}><span>FLEET OVERVIEW</span>{collapsedSections.overview ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</div>
              {!collapsedSections.overview && (
                <div className="section-content">
                  <div className="stats-v12">
                    <div className="stat-v12 total"><span className="v">{vehicles.length}</span><span className="l">Total Assets</span></div>
                    <div className="stat-v12 active"><span className="v green">{vehicles.filter(v => v.deviceId?.status === 'ONLINE').length}</span><span className="l">Active Nodes</span></div>
                  </div>
                </div>
              )}
            </div>
            <div className="sidebar-section">
              <div className="section-header" onClick={() => toggleSection('category')}><span>CATEGORY FILTER</span>{collapsedSections.category ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</div>
              {!collapsedSections.category && (
                <div className="section-content">
                  <div className="cat-stack-v12">
                    {['Any', 'CAR', 'TRUCK', 'BIKE'].map(type => (
                      <div key={type} className={`cat-btn-v12 ${activeCategory === type ? 'active' : ''}`} onClick={() => setActiveCategory(type)}>
                        <div className="b-ic">
                          {type === 'CAR' ? <Car size={14} /> :
                            type === 'TRUCK' ? <Truck size={14} /> :
                              type === 'BIKE' ? <Bike size={14} /> :
                                <Filter size={14} />}
                        </div>
                        <span className="b-tx">{type}</span>
                        {activeCategory === type && <CheckCircle2 size={14} className="b-k" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="sidebar-section"><div className="integrity-v12"><Shield size={16} /> <span>Nodes Secured</span></div></div>
          </aside>
        )}

        <div className={`vehicles-content split ${!isSidebarOpen ? 'full' : ''}`}>
          {!loading ? (
            <div className="split-view-pane">
              <div className="asset-scroll-list">
                {statusPrioritizedVehicles.length > 0 ? statusPrioritizedVehicles.map((v, idx) => (
                  <div key={v._id} className="asset-card-v12" onClick={() => handleFocusVehicle(v._id)}>
                    <div className="node-t">
                      <div className={`node-pl ${v.deviceId?.status === 'ONLINE' ? 'online' : 'offline'}`}>
                        {v.deviceId?.status || 'OFFLINE'}
                      </div>
                    </div>
                    <div className="node-i"><img src={getVehicleImage(v.type, idx)} alt={v.model} /></div>
                    <div className="node-m">
                      <div className="m-info"><h4>{v.model}</h4><span className="r">{v.registrationNumber}</span></div>
                      <div className="a-info"><div className="a-item"><Zap size={10} /> {v.deviceId?.battery_level || 0}%</div><div className="a-item"><Clock size={10} /> Sync</div></div>
                      <button
                        className="n-go"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewDetails(v._id, idx);
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                )) : <div className="empty-v12">No assets found</div>}
              </div>
              <div className="dynamic-map-v12" ref={mapContainerRef} style={{ position: 'relative' }}>
                <MapContainer
                  center={mapCenter}
                  zoom={mapZoom}
                  style={{ height: '100%', width: '100%', borderRadius: '24px' }}
                  zoomControl={false}
                  preferCanvas={true}
                >
                  <ChangeView center={mapCenter} zoom={mapZoom} />
                  <MapResizeHandler isSidebarOpen={isSidebarOpen} />
                  <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
                    attribution='&copy; CARTO'
                    updateWhenIdle={true}
                    updateWhenZooming={false}
                    keepBuffer={10}
                  />
                  {memoizedMarkers}
                  {memoizedHistory}
                </MapContainer>
                <div className="map-custom-controls">
                  <button className="map-control-btn" onClick={toggleFullscreen} title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
                    {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                  </button>
                  <button className="map-control-btn" onClick={() => setMapZoom(prev => Math.min(prev + 1, 18))} title="Zoom In"><ZoomIn size={18} /></button>
                  <button className="map-control-btn" onClick={() => setMapZoom(prev => Math.max(prev - 1, 3))} title="Zoom Out"><ZoomOut size={18} /></button>
                </div>
              </div>
            </div>
          ) : <div className="loading-v12"><LogoSpinner size={64} /></div>}
        </div>
      </div>

      {showViewModal && selectedVehicle && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="profile-modal-card bounce-in" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <button className="profile-modal-close-min" onClick={() => setShowViewModal(false)}><X size={20} /></button>
            <div className="profile-modal-body modal-asset-v12">
              <div className="asset-banner-v12">
                <div className="asset-info-v12">
                  <span className={`asset-tag-v12 ${selectedVehicle.deviceId?.status === 'ONLINE' ? 'on' : 'off'}`}>{selectedVehicle.deviceId?.status || 'OFFLINE'}</span>
                  <h3 className="force-white">{selectedVehicle.model}</h3>
                  <span className="asset-reg-v12">{selectedVehicle.registrationNumber}</span>
                </div>
                <div className="asset-img-v12"><img src={getVehicleImage(selectedVehicle.type, selectedVehicle.displayIndex ?? 0)} alt="Vehicle" /></div>
              </div>
              <div className="asset-stats-v12">
                <div className="stat-unit-v12"><span className="sl">BATTERY</span> <span className="sv">{selectedVehicle.deviceId?.battery_level || 0}%</span></div>
                <div className="stat-unit-v12"><span className="sl">GEOFENCE</span> <span className="sv">{selectedVehicle.deviceId?.settings?.geofence?.type || 'N/A'}</span></div>
                <div className="stat-unit-v12"><span className="sl">LIMIT</span> <span className="sv">{selectedVehicle.deviceId?.settings?.overspeedLimit || 0} km/h</span></div>
              </div>
              <div className="asset-details-grid-v12">
                <div className="detail-v12"><span className="dl">IMEI </span> <span className="dv">{selectedVehicle.deviceId?.imei || '---'}</span></div>
                <div className="detail-v12"><span className="dl">TRACKER ID</span> <span className="dv">{selectedVehicle.deviceId?.tracker_id || '---'}</span></div>
                <div className="detail-v12"><span className="dl">OWNER</span> <span className="dv">{selectedVehicle.userId?.name || '---'}</span></div>
                <div className="detail-v12"><span className="dl">SYNCHRONIZED</span> <span className="dv">{formatDate(selectedVehicle.deviceId?.lastSeen)}</span></div>
              </div>

              {selectedVehicle && (
                <div className="trip-summary-section-v12">
                  <div className="trip-header-v12" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={14} /> <span>LATEST TRIP SUMMARY</span>
                    </div>
                    <button className="history-link-btn" onClick={() => handleViewHistory(selectedVehicle._id)}>
                      <History size={14} /> View Trip History
                    </button>
                  </div>

                  {selectedVehicle.recentTrips && selectedVehicle.recentTrips.length > 0 ? (
                    <>
                      <div className="trip-grid-v12">
                        <div className="trip-item-v12"><span className="tl">DISTANCE</span> <span className="tv">{selectedVehicle.recentTrips[0].distance?.toFixed(2)} km</span></div>
                        <div className="trip-item-v12"><span className="tl">DURATION</span> <span className="tv">{(selectedVehicle.recentTrips[0].duration / 60)?.toFixed(0)} mins</span></div>
                        <div className="trip-item-v12"><span className="tl">STATUS</span> <span className="tv">{selectedVehicle.recentTrips[0].status}</span></div>
                      </div>
                      <div className="trip-route-v12">
                        <div className="route-point-v12"><div className="dot start"></div> <span className="addr">{selectedVehicle.recentTrips[0].startLocation?.address || 'Start Point'}</span></div>
                        {selectedVehicle.recentTrips[0].endLocation && (
                          <div className="route-point-v12"><div className="dot end"></div> <span className="addr">End Point reached</span></div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="no-trips-msg">No recent trip data available.</div>
                  )}
                </div>
              )}

              <div className="asset-qr-v12">
                <div className="qr-b-box">{selectedVehicle.deviceId?.qrCode ? <img src={selectedVehicle.deviceId.qrCode} alt="QR" /> : <Smartphone size={32} />}</div>
                <div className="qr-t-box"><h4>Hardware Link</h4><p>Integrity check for node provisioning.</p></div>
              </div>
            </div>
          </div>
        </div>, document.body
      )}

      {showAddModal && createPortal(
        <div className="profile-modal-overlay" onClick={() => {
          setShowAddModal(false);
          setNewVehicle({ registrationNumber: '', model: '', type: 'CAR', deviceId: '', imei: '', userId: '' });
        }}>
          <div className="profile-modal-card bounce-in" style={{ maxWidth: '520px' }} onClick={e => e.stopPropagation()}>
            <button className="profile-modal-close-min-dark" onClick={() => {
              setShowAddModal(false);
              setNewVehicle({ registrationNumber: '', model: '', type: 'CAR', deviceId: '', imei: '', userId: '' });
            }}><X size={20} /></button>
            <div className="profile-modal-body modal-reg-v12">
              <div className="reg-h-v12">
                <div className="reg-icon-v12"><Plus size={20} /></div>
                <div className="reg-txt-v12"><h2>Register Asset</h2><p>Initialize secure node provisioning</p></div>
              </div>
              <form onSubmit={handleRegisterSubmit} className="v12-form-proper">
                {regError && (
                  <div className="form-error-alert" style={{ gridColumn: 'span 2' }}>
                    <AlertCircle size={16} />
                    <span>{regError}</span>
                  </div>
                )}
                <div className="v12-row-proper">
                  <div className="v12-group-proper flex-col">
                    <label>REGISTRATION</label>
                    <input
                      type="text"
                      placeholder="e.g. KA-01-AB-1234"
                      value={newVehicle.registrationNumber}
                      onChange={e => {
                        const val = e.target.value.toUpperCase();
                        if (val.length <= 15) setNewVehicle({ ...newVehicle, registrationNumber: val });
                      }}
                      maxLength={15}
                      required
                    />
                  </div>
                  <div className="v12-group-proper flex-col">
                    <label>MODEL</label>
                    <input
                      type="text"
                      placeholder="Toyota Fortuner"
                      value={newVehicle.model}
                      onChange={e => {
                        const val = e.target.value;
                        if (val.length <= 15) setNewVehicle({ ...newVehicle, model: val });
                      }}
                      maxLength={15}
                      required
                    />
                  </div>
                </div>
                <div className="v12-row-proper">
                  <div className="v12-group-proper flex-col"><label>TYPE</label><select value={newVehicle.type} onChange={e => setNewVehicle({ ...newVehicle, type: e.target.value })}>{['CAR', 'TRUCK', 'BIKE'].map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                  <div className="v12-group-proper flex-col">
                    <label>Device IMEI NUMBER</label>
                    <input
                      type="text"
                      placeholder="860123456789012"
                      value={newVehicle.imei}
                      readOnly
                      style={{ backgroundColor: 'var(--bg-main)', cursor: 'not-allowed', opacity: 0.8 }}
                      required
                    />
                  </div>
                </div>
                <div className="v12-group-proper flex-col">
                  <label>USER NAME</label>
                  <select
                    value={newVehicle.userId}
                    onChange={e => setNewVehicle({ ...newVehicle, userId: e.target.value })}
                    required
                  >
                    <option value="" disabled>Select an asset owner...</option>
                    {availableUsers.filter(u => !u.isBlocked).map(u => (
                      <option key={u.id || u._id} value={u.id || u._id}>{u.name} ({u.email})</option>
                    ))}
                  </select>
                </div>
                <div className="v12-group-proper flex-col">
                  <label>DEVICE ID</label>
                  <select
                    value={newVehicle.deviceId}
                    onChange={e => {
                      const selectedId = e.target.value;
                      const device = availableDevices.find(d => (d._id || d.id) === selectedId);
                      setNewVehicle({
                        ...newVehicle,
                        deviceId: selectedId,
                        imei: device ? device.imei : ''
                      });
                    }}
                    required
                  >
                    <option value="" disabled>Select unassigned hardware...</option>
                    {availableDevices.filter(d => !d.isActivated).map(d => (
                      <option key={d._id || d.id} value={d._id || d.id}>{d.tracker_id}</option>
                    ))}
                  </select>
                </div>
                <div className="v12-acts-proper"><button type="submit" className="v12-btn-ready" disabled={submitting}>{submitting ? 'Linking...' : 'Ready to Proceed'}</button></div>
              </form>
            </div>
          </div>
        </div>, document.body
      )}

      {showHistoryModal && createPortal(
        <div className="profile-modal-overlay" onClick={() => setShowHistoryModal(false)}>
          <div className="profile-modal-card bounce-in" style={{ maxWidth: '800px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <button className="profile-modal-close-min-dark" onClick={() => setShowHistoryModal(false)}><X size={20} /></button>
            <div className="profile-modal-body modal-history-v12">
              <div className="history-h-v12">
                <div className="history-icon-v12"><History size={20} /></div>
                <div className="history-txt-v12">
                  <h2>Trip History</h2>
                  <p>Comprehensive travel logs for {selectedVehicle?.registrationNumber}</p>
                </div>
              </div>

              {fetchingTrips ? (
                <div className="history-loading"><LogoSpinner size={40} /> <p>Analyzing travel logs...</p></div>
              ) : (
                <div className="history-table-container">
                  {allVehicleTrips.length > 0 ? (
                    <table className="history-table">
                      <thead>
                        <tr>
                          <th>Commenced</th>
                          <th>Concluded</th>
                          <th>Distance</th>
                          <th>Duration</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allVehicleTrips.map((trip) => (
                          <tr key={trip._id}>
                            <td>{formatDate(trip.startTime)}</td>
                            <td>{formatDate(trip.endTime)}</td>
                            <td>{trip.distance?.toFixed(2)} km</td>
                            <td>{(trip.duration / 60)?.toFixed(1)} mins</td>
                            <td><span className={`h-status-tag ${trip.status?.toLowerCase()}`}>{trip.status}</span></td>
                            <td>
                              <button
                                className="h-visual-btn"
                                onClick={() => {
                                  const path = (trip.path || []).map(p => [p.lat, p.lon]);
                                  if (path.length > 1) {
                                    setHistoryLine([path]);
                                    setActiveTrips([trip]);
                                    const lastPos = path[path.length - 1];
                                    setMapCenter(lastPos);
                                    setMapZoom(16);
                                    setShowHistoryModal(false);
                                    setShowViewModal(false);
                                    showToast('Trip trajectory synchronized to map', 'success');
                                  } else {
                                    showToast('No trajectory data for this trip', 'error');
                                  }
                                }}
                              >
                                <MapPin size={14} /> Map
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="empty-history">No travel history found for this asset.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>, document.body
      )}

      <style jsx="true">{`
        .vehicles-container { background: var(--bg-main); height: calc(100vh - var(--header-h)); display: flex; flex-direction: column; overflow: hidden; font-family: var(--font-family); color: var(--text-main); }
        .vehicles-premium-header { height: 60px; background: var(--bg-card); display: flex; border-bottom: 1px solid var(--border); flex-shrink: 0; z-index: 1000; }
        .sidebar-header-v12 { border-right: 1px solid var(--border); display: flex; align-items: center; transition: 0.3s ease; }
        .sidebar-header-v12.expanded { width: 240px; padding: 0 20px; }
        .sidebar-header-v12.collapsed { width: 60px; justify-content: center; }
        .brand-header-v12 { display: flex; align-items: center; justify-content: space-between; width: 100%; }
        .title-v12 { font-size: 1rem; font-weight: 700; color: #010816; margin: 0; line-height: 1; }
        .nodes-v12 { font-size: 0.65rem; font-weight: 600; color: #94a3b8; margin-top: 2px; }
        .toggle-v12 { background: transparent; border: none; padding: 4px; color: #94a3b8; cursor: pointer; display: flex; align-items: center; }
        .actions-header-v12 { flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; }
        .search-minimal-v12 { display: flex; align-items: center; gap: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 0 12px; height: 36px; width: 280px; }
        .search-minimal-v12 input { border: none; background: transparent; font-weight: 600; font-size: 0.8rem; width: 100%; outline: none; }
        .global-actions-v12 { display: flex; align-items: center; gap: 12px; }
        .register-v12 { display: flex; align-items: center; gap: 6px; background: #010816; color: white; padding: 8px 16px; border-radius: 10px; border: none; font-size: 0.75rem; font-weight: 700; cursor: pointer; }
        .sync-v12 { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; background: white; border: 1px solid #e2e8f0; border-radius: 10px; color: #010816; cursor: pointer; transition: 0.2s; }
        [data-theme='dark'] .sync-v12 { background: #1e293b; border-color: #334155; color: white; }
        .sync-v12:hover { background: #f8fafc; }
        [data-theme='dark'] .sync-v12:hover { background: #334155; }
        .vehicles-main-layout { display: flex; flex: 1; overflow: hidden; }
        .filters-sidebar { width: 240px; border-right: 1px solid var(--border); background: var(--bg-card); display: flex; flex-direction: column; overflow: hidden; }
        .sidebar-section { border-bottom: 1px solid var(--border); padding: 20px; }
        .sidebar-section:last-child { border-bottom: none; }
        .section-header { display: flex; justify-content: space-between; align-items: center; cursor: pointer; font-size: 0.6rem; font-weight: 950; color: #94a3b8; }
        
        .stats-v12 { display: flex; gap: 10px; margin-top: 12px; }
        .stat-v12 { flex: 1; background: #f8fafc; padding: 12px; border-radius: 14px; border: 1px solid #f1f5f9; display: flex; flex-direction: column; }
        .stat-v12.active { border: 1px solid #16a34a !important; }
        .stat-v12.total { border: 1px solid #3b82f6 !important; }
        .stat-v12 .v { font-size: 1.3rem; font-weight: 800; color: #010816; }
        .stat-v12 .l { font-size: 0.6rem; color: #94a3b8; font-weight: 800; }

        .cat-stack-v12 { display: flex; flex-direction: column; gap: 4px; margin-top: 12px; }
        .cat-btn-v12 { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 10px; cursor: pointer; font-weight: 700; font-size: 0.8rem; color: #64748b; }
        .cat-btn-v12.active { background: #01081605; color: #010816; }
        .integrity-v12 { margin-top: 12px; background: #f0fdf4; color: #16a34a; padding: 8px 14px; border-radius: 10px; font-size: 0.75rem; font-weight: 800; display: flex; align-items: center; gap: 8px; width: fit-content; }
        .vehicles-content { flex: 1; padding: 20px; display: flex; flex-direction: column; overflow: hidden; background: var(--bg-main); }
        .split-view-pane { display: grid; grid-template-columns: 280px 1fr; gap: 20px; height: 100%; overflow: hidden; }
        .asset-scroll-list { overflow-y: auto; padding-right: 8px; display: flex; flex-direction: column; gap: 1.25rem; }
        .asset-card-v12 { background: var(--bg-card); border: 1px solid var(--border); border-radius: 24px; padding: 18px; cursor: pointer; transition: 0.25s; flex-shrink: 0; }
        .node-t { display: flex; justify-content: flex-start; align-items: center; margin-bottom: 6px; }
        .node-pl { font-size: 0.65rem; font-weight: 950; background: #f1f5f9; padding: 3px 12px; border-radius: 20px; width: fit-content; }
        .node-pl.online { background: #dcfce7; color: #16a34a; }
        .node-i { height: 100px; display: flex; align-items: center; justify-content: center; }
        .node-i img { max-width: 100%; max-height: 100%; object-fit: contain; }
        .node-m { border-top: 1px solid #f1f5f9; padding-top: 0.8rem; margin-top: 10px; display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 8px; }
        .m-info h4 { font-size: 1rem; font-weight: 800; color: #010816; }
        .n-go { width: 34px; height: 34px; border-radius: 50%; background: #010816; color: white; display: flex; align-items: center; justify-content: center; border: none; }
        .dynamic-map-v12 { background: #f1f5f9; border-radius: 24px; overflow: hidden; border: 1px solid var(--border); position: relative; }
        .marker-disk { width: 28px; height: 28px; background: #010816; color: white; border-radius: 10px; border: 2px solid white; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 900; }

        .map-custom-controls { position: absolute; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
        .map-control-btn { width: 38px; height: 38px; background: white; border: 1px solid #e2e8f0; border-radius: 12px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #010816; box-shadow: 0 4px 12px rgba(0,0,0,0.08); transition: 0.2s; }
        .map-control-btn:hover { background: #f8fafc; transform: translateY(-2px); box-shadow: 0 6px 16px rgba(0,0,0,0.12); }
        [data-theme='dark'] .map-control-btn { background: #1e293b; border-color: #334155; color: white; }
        [data-theme='dark'] .map-control-btn:hover { background: #334155; }

        .profile-modal-body { padding: 0 !important; }
        .asset-banner-v12 { background: #010816; padding: 40px; display: flex; justify-content: space-between; align-items: flex-end; border-radius: 24px 24px 0 0; }
        .asset-tag-v12 { background: rgba(255,255,255,0.1); padding: 4px 12px; border-radius: 20px; font-size: 0.65rem; font-weight: 900; margin-bottom: 20px; display: inline-block; color: rgba(255,255,255,0.6); }
        .asset-tag-v12.on { background: #16a34a; color: white; }
        .asset-info-v12 h3 { font-size: 2rem; font-weight: 700; color: white; margin: 0; }
        .asset-reg-v12 { font-size: 1.1rem; font-weight: 600; color: rgba(255,255,255,0.5); font-family: monospace; }
        .asset-stats-v12 { display: flex; gap: 3rem; padding: 24px 40px; border-bottom: 1px solid #f1f5f9; background: white; }
        .sv { font-size: 1.15rem; font-weight: 900; color: #010816; }
        .asset-details-grid-v12 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; padding: 24px 40px; border-bottom: 1px solid #f1f5f9; background: white; }
        .dv { font-size: 0.95rem; font-weight: 700; color: #010816; }
        .asset-qr-v12 { display: flex; gap: 24px; padding: 24px 40px; align-items: center; background: #fcfdfe; border-radius: 0 0 24px 24px; }
        .qr-b-box { width: 80px; height: 80px; background: white; padding: 6px; display: flex; align-items: center; justify-content: center; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); }
        .qr-t-box h4 { font-size: 1.1rem; font-weight: 800; color: #010816; margin: 0; }

        .modal-reg-v12 { padding: 40px !important; }
        .reg-h-v12 { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; }
        .v12-form-proper { display: flex; flex-direction: column; gap: 20px; }
        .v12-group-proper { display: flex; align-items: flex-start; gap: 12px; }
        .v12-group-proper.flex-col { flex-direction: column; gap: 8px; }
        .v12-group-proper label { font-size: 0.65rem; font-weight: 800; color: #94a3b8; letter-spacing: 0.05em; min-width: 60px; }
        .v12-group-proper input { border: 1px solid #e2e8f0; border-radius: 10px; height: 42px; padding: 0 14px; font-weight: 700; font-size: 0.82rem; outline: none; width: 100%; color: #010816; background: white; transition: 0.2s; }
        .v12-group-proper select { border: 1px solid #e2e8f0; border-radius: 10px; height: 36px; padding: 0 14px; font-weight: 700; font-size: 0.75rem; outline: none; width: 100%; color: #010816; background: white; transition: 0.2s; appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 14px center; padding-right: 36px !important; }
        .v12-group-proper input:focus, .v12-group-proper select:focus { border-color: #010816; box-shadow: 0 0 0 3px rgba(1, 8, 22, 0.04); }
        .v12-group-proper input::placeholder { color: #cbd5e1; font-weight: 500; }
        .v12-row-proper { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .v12-btn-ready { width: 100%; height: 48px; background: #010816; color: white; border: none; border-radius: 12px; font-weight: 800; font-size: 0.9rem; cursor: pointer; }
        .profile-modal-close-min-dark { position: absolute; top: 20px; right: 20px; background: transparent; border: none; color: #94a3b8; cursor: pointer; }
        .profile-modal-close-min { position: absolute; top: 16px; right: 16px; background: transparent; border: none; color: white; cursor: pointer; }

        [data-theme='dark'] .vehicles-premium-header, [data-theme='dark'] .filters-sidebar, [data-theme='dark'] .asset-card-v12 { background: #1e293b; border-color: #334155; color: white !important; }
        [data-theme='dark'] .title-v12, [data-theme='dark'] .m-info h4, [data-theme='dark'] .stat-v12 .v, [data-theme='dark'] .cat-btn-v12.active { color: white !important; }
        [data-theme='dark'] .search-minimal-v12 { background: #010816; border-color: #334155; }
        [data-theme='dark'] .search-minimal-v12 input { color: white; }
        [data-theme='dark'] .stat-v12 { background: #010816; border-color: #334155; }
        [data-theme='dark'] .node-m { border-color: #334155; }
        [data-theme='dark'] .node-pl:not(.online) { background: #334155; color: #94a3b8; }
        
        /* Modal Dark Theme */
        [data-theme='dark'] .profile-modal-card { background: #1e293b; color: white; border: 1px solid #334155; }
        [data-theme='dark'] .asset-stats-v12, [data-theme='dark'] .asset-details-grid-v12 { background: #1e293b; border-color: #334155; }
        [data-theme='dark'] .sv, [data-theme='dark'] .dv, [data-theme='dark'] .qr-t-box h4 { color: white; }
        [data-theme='dark'] .asset-qr-v12 { background: #0f172a; }
        [data-theme='dark'] .qr-b-box { background: #1e293b; }
        
        /* Form Dark Theme */
        [data-theme='dark'] .v12-group-proper input, [data-theme='dark'] .v12-group-proper select { background: #010816; border-color: #334155; color: white !important; }
        [data-theme='dark'] .v12-group-proper select { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); }
        [data-theme='dark'] .v12-group-proper input:focus, [data-theme='dark'] .v12-group-proper select:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1); }
        [data-theme='dark'] .v12-group-proper input::placeholder { color: #334155; }
        [data-theme='dark'] .reg-txt-v12 h2 { color: white; }

        .trip-summary-section-v12 { padding: 24px 40px; background: #f8fafc; border-bottom: 1px solid #f1f5f9; }
        .trip-header-v12 { display: flex; align-items: center; gap: 8px; font-size: 0.7rem; font-weight: 800; color: #94a3b8; margin-bottom: 16px; }
        .trip-grid-v12 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
        .trip-item-v12 { display: flex; flex-direction: column; gap: 4px; }
        .trip-item-v12 .tl { font-size: 0.6rem; font-weight: 800; color: #94a3b8; }
        .trip-item-v12 .tv { font-size: 0.95rem; font-weight: 800; color: #010816; }
        .trip-route-v12 { display: flex; flex-direction: column; gap: 10px; }
        .route-point-v12 { display: flex; align-items: flex-start; gap: 8px; font-size: 0.75rem; color: #64748b; font-weight: 600; }
        .route-point-v12 .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; margin-top: 4px; }
        .route-point-v12 .dot.start { background: #22c55e; }
        .route-point-v12 .dot.end { background: #ef4444; }
        .route-point-v12 .addr { line-height: 1.4; }

        [data-theme='dark'] .trip-summary-section-v12 { background: #0f172a; border-color: #334155; }
        [data-theme='dark'] .trip-item-v12 .tv { color: white; }
        [data-theme='dark'] .route-point-v12 { color: #94a3b8; }

        .history-link-btn { background: #010816; color: white; border: none; padding: 6px 14px; border-radius: 8px; font-size: 0.65rem; font-weight: 800; display: flex; align-items: center; gap: 6px; cursor: pointer; transition: 0.2s; }
        .history-link-btn:hover { background: #1e293b; transform: translateY(-1px); }
        .no-trips-msg { font-size: 0.75rem; color: #94a3b8; font-weight: 600; font-style: italic; text-align: center; padding: 10px; }

        .modal-history-v12 { padding: 40px !important; min-height: 400px; }
        .history-h-v12 { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; }
        .history-icon-v12 { width: 48px; height: 48px; background: #010816; color: white; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
        .history-txt-v12 h2 { font-size: 1.5rem; font-weight: 800; color: #010816; margin: 0; }
        .history-txt-v12 p { font-size: 0.85rem; color: #64748b; margin: 4px 0 0; font-weight: 600; }

        .history-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 0; color: #64748b; font-weight: 700; gap: 16px; }
        .history-table-container { background: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
        .history-table { width: 100%; border-collapse: collapse; text-align: left; }
        .history-table th { background: #f1f5f9; padding: 12px 20px; font-size: 0.65rem; font-weight: 900; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
        .history-table td { height: 65px; vertical-align: middle; padding: 10px 20px; font-size: 0.8rem; font-weight: 700; color: #1e293b; border-bottom: 1px solid #f1f5f9; }
        .h-status-tag { padding: 4px 10px; border-radius: 20px; font-size: 0.6rem; font-weight: 950; text-transform: uppercase; }
        .h-status-tag.completed { background: #dcfce7; color: #16a34a; }
        .h-status-tag.active { background: #e0f2fe; color: #0369a1; }
        .h-visual-btn { background: #010816; color: white; border: none; padding: 6px 12px; border-radius: 8px; font-size: 0.7rem; font-weight: 800; display: flex; align-items: center; gap: 6px; cursor: pointer; }
        .empty-history { text-align: center; padding: 60px 20px; color: #94a3b8; font-weight: 700; font-style: italic; }

        [data-theme='dark'] .history-txt-v12 h2 { color: white; }
        [data-theme='dark'] .history-table-container { background: #010816; border-color: #334155; }
        [data-theme='dark'] .history-table th { background: #0f172a; border-bottom: 1px solid #334155; }
        [data-theme='dark'] .history-table td { color: #cbd5e1; border-color: #334155; }
        [data-theme='dark'] .h-visual-btn { background: #3b82f6; }
        [data-theme='dark'] .history-link-btn { background: #3b82f6; }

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

        .vts-mini-popup .leaflet-popup-content-wrapper { border-radius: 16px; padding: 0; background: white; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
        .vts-mini-popup .leaflet-popup-content { margin: 0; width: 220px !important; }
        .vts-mini-popup .leaflet-popup-tip { background: white; }
        .v-mini-box { padding: 16px; }
        .v-mini-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px; }
        .v-mini-header strong { font-size: 0.85rem; color: #010816; }
        .v-tag { font-size: 0.55rem; font-weight: 900; padding: 2px 8px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.05em; }
        .v-tag.online { background: #dcfce7; color: #16a34a; }
        .v-tag.offline { background: #f1f5f9; color: #94a3b8; }
        .v-mini-row { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
        .v-mini-i { display: flex; align-items: center; gap: 4px; font-size: 0.75rem; font-weight: 800; color: #010816; }
        .v-mini-addr { font-size: 0.65rem; color: #64748b; line-height: 1.4; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 10px; font-weight: 500; }
        .v-mini-loading { font-size: 0.7rem; color: #94a3b8; font-weight: 600; font-style: italic; }

        [data-theme='dark'] .vts-mini-popup .leaflet-popup-content-wrapper { background: #1e293b; border-color: #334155; }
        [data-theme='dark'] .vts-mini-popup .leaflet-popup-tip { background: #1e293b; }
        [data-theme='dark'] .v-mini-header strong, [data-theme='dark'] .v-mini-i { color: white; }
        [data-theme='dark'] .v-mini-header, [data-theme='dark'] .v-mini-addr { border-color: #334155; }
        [data-theme='dark'] .v-mini-addr { color: #94a3b8; }

        .vts-node-popup .leaflet-popup-content-wrapper { border-radius: 12px; padding: 0; overflow: hidden; box-shadow: 0 10px 20px rgba(0,0,0,0.1); }
        .vts-node-popup .leaflet-popup-content { margin: 0; width: 220px !important; }
        .v-node-card { min-width: 180px; }
        .v-node-top { padding: 8px 16px; font-size: 0.6rem; font-weight: 950; color: white; letter-spacing: 0.08em; text-transform: uppercase; }
        .v-node-top.start { background: #22c55e; }
        .v-node-top.end { background: #ef4444; }
        .v-node-body { padding: 14px; background: white; }
        .v-node-row { display: flex; align-items: center; gap: 10px; font-size: 0.75rem; font-weight: 800; color: #010816; margin-bottom: 8px; }
        .v-node-top.intermediate { background: #3b82f6; }
        .map-trip-analytics-v12 { position: absolute; bottom: 30px; left: 30px; z-index: 1000; background: rgba(255,255,255,0.9); backdrop-filter: blur(10px); padding: 20px; border-radius: 20px; border: 1px solid #e2e8f0; box-shadow: 0 10px 40px rgba(0,0,0,0.12); width: 220px; }
        .analytics-header-v12 { display: flex; align-items: center; gap: 10px; font-size: 0.7rem; font-weight: 950; color: #94a3b8; margin-bottom: 20px; border-bottom: 1px solid #f1f5f9; padding-bottom: 12px; }
        .analytics-grid-v12 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .v-node-addr { font-size: 0.65rem; color: #64748b; line-height: 1.5; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 10px; margin-top: 6px; font-weight: 500; }

        [data-theme='dark'] .v-node-body { background: #1e293b; color: white; }
        [data-theme='dark'] .v-node-row { color: white; }
        [data-theme='dark'] .v-node-addr { color: #94a3b8; border-color: #334155; }

        .node-dot-start { width: 10px; height: 10px; background: #22c55e; border: 2px solid white; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
        .node-dot-end { width: 10px; height: 10px; background: #ef4444; border: 2px solid white; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }

        /* History Nodes Enhancement */
        .modern-history-node { position: relative; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; }
        .node-core { width:22px; height: 22px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 900; color: white; box-shadow: 0 4px 10px rgba(0,0,0,0.25); z-index: 10; font-family: sans-serif; }
        .modern-history-node.start .node-core { background: #22c55e; }
        .modern-history-node.end .node-core { background: #ef4444; }
        .node-label { position: absolute; top: -16px; left: 50%; transform: translateX(-50%); background: #010816; color: white; font-size: 0.55rem; font-weight: 900; padding: 2px 6px; border-radius: 4px; letter-spacing: 0.05em; border: 1.5px solid rgba(255,255,255,0.2); pointer-events: none; }
        .modern-history-node.end .node-label { background: #7f1d1d; }
        .modern-history-node.start .node-label { background: #064e3b; }
        .node-echo { position: absolute; width: 20px; height: 20px; border-radius: 50%; background: rgba(34, 197, 94, 0.4); animation: node-pulse 2s infinite; z-index: 1; }
        @keyframes node-pulse {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(2.5); opacity: 0; }
        }

        .custom-vehicle-marker { background: transparent; border: none; }
        .v-marker-outer {
            position: relative;
            width: 34px;
            height: 34px;
            background: white;
            border-radius: 50%;
            padding: 2px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.12);
            border: 2px solid #f1f5f9;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .v-marker-outer.online { border-color: #22c55e; }
        .v-marker-outer.offline { border-color: #cbd5e1; }
        .v-marker-inner { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .v-marker-inner img { width: 100%; height: 100%; object-fit: contain; }
        .v-status-indicator {
            position: absolute;
            bottom: -1px;
            right: -1px;
            width: 10px;
            height: 10px;
            border-radius: 50%;
            border: 1.5px solid white;
            z-index: 10;
        }
        .v-status-indicator.online { background: #22c55e; }
        .v-status-indicator.offline { background: #94a3b8; }
        .custom-vehicle-marker:hover .v-marker-outer {
            transform: scale(1.2) translateY(-5px);
            z-index: 1000;
        }
        /* Dark Theme overrides for markers removed to keep them consistent */
        /* RESPONSIVE ADAPTATIONS */
        @media (max-width: 1400px) {
          .split-view-pane { grid-template-columns: 280px 1fr; gap: 20px; }
        }

        @media (max-width: 1100px) {
          .filters-sidebar { width: 220px; }
          .split-view-pane { grid-template-columns: 240px 1fr; gap: 16px; }
        }

        @media (max-width: 1024px) {
          .vehicles-main-layout { flex-direction: column; overflow-y: auto; }
          .filters-sidebar { width: 100%; height: auto; border-right: none; border-bottom: 1px solid var(--border); }
          .cat-stack-v12 { flex-direction: row; flex-wrap: wrap; padding: 0 10px; }
          
          .vehicles-content { padding: 16px; height: auto; min-height: 100%; }
          .split-view-pane { grid-template-columns: 1fr; display: flex; flex-direction: column; height: auto; gap: 24px; }
          
          .asset-scroll-list { 
            display: grid; 
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); 
            height: auto; 
            max-height: 600px;
            padding-bottom: 0;
            gap: 16px;
          }
          .asset-card-v12 { width: 100%; }
          .dynamic-map-v12 { height: 500px; width: 100%; }
          .sidebar-header-v12.expanded { width: 60px; }
          .brand-text-v12 { display: none; }
          .brand-header-v12 { justify-content: center; }
        }

        @media (max-width: 768px) {
          .vehicles-premium-header { height: auto; flex-direction: column; padding: 0; }
          .sidebar-header-v12 { display: flex !important; width: 100% !important; border-right: none; border-bottom: 1px solid var(--border); padding: 12px 20px !important; }
          .actions-header-v12 { width: 100%; padding: 12px 20px; flex-direction: column; gap: 12px; align-items: stretch; }
          .search-minimal-v12 { width: 100%; }
          .global-actions-v12 { justify-content: space-between; }
          
          .asset-scroll-list { grid-template-columns: 1fr; max-height: 400px; }
          .dynamic-map-v12 { min-height: 350px; }

          .node-m { grid-template-columns: 1fr auto; gap: 12px; }
          .a-info { grid-column: span 2; display: flex; justify-content: flex-start; gap: 20px; border-top: 1px solid #f1f5f9; padding-top: 8px; }
          
          .asset-banner-v12 { padding: 25px 15px; flex-direction: column; align-items: center; text-align: center; }
          .asset-info-v12 { margin-bottom: 15px; }
          .asset-stats-v12 { padding: 15px; gap: 1rem; flex-wrap: wrap; justify-content: center; }
          .asset-details-grid-v12 { padding: 20px; grid-template-columns: 1fr; gap: 10px; }
          .trip-grid-v12 { grid-template-columns: 1fr 1fr; }
        }

        @media (max-width: 480px) {
          .asset-info-v12 h3 { font-size: 1.5rem; }
          .stat-v12 .v { font-size: 1rem; }
          .history-table th:nth-child(2), .history-table td:nth-child(2) { display: none; }
        }
       `}</style>
    </div>
  );
};

export default Vehicles;
