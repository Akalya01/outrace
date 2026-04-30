import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  MapPin,
  Calendar,
  Trash2,
  Plus,
  ChevronRight,
  ChevronLeft,
  Info,
  Clock,
  Navigation,
  Activity as ActivityIcon,
  CircleCheck,
  Zap,
  Droplets,
  Gauge,
  MoreVertical,
  Users,
  ZoomIn,
  ZoomOut,
  Minimize2,
  Maximize2,
  Search,
  Filter,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

import sedanImg from '../assets/dashboard/sedan.png';
import sedanOldImg from '../assets/dashboard/sedan_old.png';
import bikeImg from '../assets/dashboard/bike.png';
import truckImg from '../assets/dashboard/truck.png';
import autoImg from '../assets/dashboard/auto.png';
import suvImg from '../assets/dashboard/suv.png';
import { getMonthlyActivity, getDeviceHealthAnalytics, getRecentTrips, getFleetPulseAnalytics, getFleetComposition } from '../api/api';
import { X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, useMap, Popup } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet icon issue
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const MapBoundsController = ({ vehicles }) => {
  const map = useMap();
  useEffect(() => {
    if (vehicles && vehicles.length > 0) {
      const bounds = L.latLngBounds(vehicles.map(v => v.pos));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [vehicles, map]);
  return null;
};

const MapController = ({ center, zoom = 13, animate = false }) => {
  const map = useMap();
  useEffect(() => {
    if (animate) {
      map.flyTo(center, zoom, { duration: 1.5 });
    } else {
      map.setView(center, zoom);
    }
  }, [center, zoom, animate, map]);
  return null;
};

const MapZoomControls = () => {
  const map = useMap();
  return (
    <div className="custom-map-controls">
      <button className="zoom-btn" onClick={() => map.zoomIn()}><ZoomIn size={20} /></button>
      <button className="zoom-btn" onClick={() => map.zoomOut()}><ZoomOut size={20} /></button>
    </div>
  );
};

const MapCustomUI = ({ mapTheme, setMapTheme }) => {
  return (
    <>
      <div className="leaflet-top leaflet-left" style={{ top: '20px', left: '10px', pointerEvents: 'auto' }}>
        <div className="map-theme-selector">
          {['Voyager', 'Hybrid'].map(t => (
            <button key={t} className={`theme-btn ${mapTheme === t ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setMapTheme(t); }}>{t}</button>
          ))}
        </div>
      </div>
    </>
  );
};
const Tracking = ({ setActiveTab: setAppTab, searchQuery, theme }) => {
  const [activeTab, setActiveTab] = useState('Dashboard');
  const tabs = ['Dashboard', 'Trips', 'Device', 'User'];
  const [currentVehicleIdx, setCurrentVehicleIdx] = useState(0);
  const [mapTheme, setMapTheme] = useState('Voyager');
  const [activityData, setActivityData] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [fleetPulse, setFleetPulse] = useState(null);
  const [fleetComposition, setFleetComposition] = useState([]);
  const [isFullscreenMap, setIsFullscreenMap] = useState(false);
  const [fsSelectedPos, setFsSelectedPos] = useState(null);
  const [fsSearchQuery, setFsSearchQuery] = useState('');

  const [recentTrips, setRecentTrips] = useState([]);
  const [tripsMeta, setTripsMeta] = useState({ page: 1, limit: 10 });
  const [tripsPage, setTripsPage] = useState(1);
  const fetchGuardRef = useRef(false);
  const tripsFetchGuard = useRef(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const handleShowToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [activityResp, healthResp, pulseResp, compositionResp] = await Promise.all([
        getMonthlyActivity(),
        getDeviceHealthAnalytics(),
        getFleetPulseAnalytics(),
        getFleetComposition()
      ]);
      if (activityResp && !activityResp.error) setActivityData(activityResp.data);
      if (healthResp && !healthResp.error) setHealthData(healthResp.data);
      if (pulseResp && !pulseResp.error) setFleetPulse(pulseResp.data);
      if (compositionResp && !compositionResp.error) setFleetComposition(compositionResp.data);
    } catch (err) {
      console.error("Error fetching analytics:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentTrips = async () => {
    try {
      const resp = await getRecentTrips(tripsPage, 10);
      if (resp && !resp.error) {
        setRecentTrips(resp.data);
        setTripsMeta(resp.meta);
      }
    } catch (err) {
      console.error("Error fetching recent trips:", err);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const [activityResp, healthResp, pulseResp, compositionResp] = await Promise.all([
        getMonthlyActivity({ refresh: true }),
        getDeviceHealthAnalytics({ refresh: true }),
        getFleetPulseAnalytics({ refresh: true }),
        getFleetComposition({ refresh: true })
      ]);
      if (activityResp && !activityResp.error) setActivityData(activityResp.data);
      if (healthResp && !healthResp.error) setHealthData(healthResp.data);
      if (pulseResp && !pulseResp.error) setFleetPulse(pulseResp.data);
      if (compositionResp && !compositionResp.error) setFleetComposition(compositionResp.data);

      const tripResp = await getRecentTrips(tripsPage, 10, { refresh: true });
      if (tripResp && !tripResp.error) {
        setRecentTrips(tripResp.data);
        setTripsMeta(tripResp.meta);
      }
      handleShowToast('Dashboard synchronization complete', 'success');
    } catch (err) {
      console.error("Dashboard refresh failed:", err);
      handleShowToast('Synchronization failed. Check connection.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentTrips();
  }, [tripsPage]);

  useEffect(() => {
    if (fetchGuardRef.current) return;
    fetchGuardRef.current = true;
    fetchAnalytics();
  }, []);



  const tileLayers = {
    Voyager: {
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a>'
    },
    // Dark: {
    //   url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    //   attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a>'
    // },
    Hybrid: {
      url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      attribution: 'Map data &copy; Google',
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 20
    }
  };

  const vehicleImages = [sedanImg, bikeImg, truckImg, autoImg, suvImg, sedanOldImg];
  const vehicleDetails = [
    { type: 'Elite Sedan', status: 'Moving', speed: '45km/h', fuel: 35, range: 156, fluid: 12, pos: [13.0827, 80.2707], color: '#3b82f6', reg: '942YVZ', year: '2015', body: 'UTILITY CAB', carColor: 'White', state: 'QLD', exp: '25/12/2022' },
    { type: 'Fleet Bike', status: 'Idle', speed: '0km/h', fuel: 40, range: 80, fluid: 98, pos: [13.0850, 80.2101], color: '#10b981', reg: '772BKE', year: '2019', body: 'MOTORCYCLE', carColor: 'Black', state: 'NSW', exp: '10/05/2023' },
    { type: 'Heavy Truck', status: 'In Transit', speed: '62km/h', fuel: 92, range: 450, fluid: 45, pos: [12.9716, 77.5946], color: '#f59e0b', reg: '352TRK', year: '2022', body: 'CARGO LORRY', carColor: 'Red', state: 'VIC', exp: '18/09/2024' },
    { type: 'City Auto', status: 'Parked', speed: '0km/h', fuel: 68, range: 120, fluid: 72, pos: [19.0760, 72.8777], color: '#ef4444', reg: '109ATO', year: '2021', body: 'AUTO', carColor: 'Yellow', state: 'KA', exp: '21/01/2023' },
    { type: 'Premium SUV', status: 'In Transit', speed: '72km/h', fuel: 55, range: 210, fluid: 85, pos: [12.9141, 74.8560], color: '#8b5cf6', reg: '883SUV', year: '2023', body: 'SUV', carColor: 'Blue', state: 'TN', exp: '15/06/2025' },
    { type: 'Vintage Sedan', status: 'Parked', speed: '0km/h', fuel: 25, range: 50, fluid: 60, pos: [11.0168, 76.9558], color: 'var(--text-muted)', reg: '552OLD', year: '1985', body: 'SEDAN', carColor: 'Cream', state: 'MH', exp: '10/10/2026' }
  ];

  const typeMap = {
    'CAR': sedanImg,
    'BIKE': bikeImg,
    'TRUCK': truckImg,
    'SEDAN': sedanImg,
    'SUV': suvImg,
    'AUTO': autoImg
  };

  const showcaseVehicles = fleetComposition.length > 0
    ? fleetComposition.map(category => {
      const topVehicle = category.vehicles && category.vehicles.length > 0 ? category.vehicles[0] : null;
      return {
        type: category.type,
        model: topVehicle?.model || 'Generic',
        status: topVehicle?.status || 'OFFLINE',
        color: topVehicle?.status === 'ONLINE' ? '#22c55e' : 'var(--text-muted)',
        reg: topVehicle?.registrationNumber || 'N/A',
        pos: topVehicle?.location?.lat ? [topVehicle.location.lat, topVehicle.location.lon] : [13.0827, 80.2707],
        img: typeMap[category.type.toUpperCase()] || sedanImg,
        fuel: category.totalHours || 0,
        range: category.totalKm || 0,
        fluid: category.count || 0,
        body: category.type,
        year: '2023',
        carColor: 'Silver',
        state: 'ST',
        exp: 'N/A'
      };
    })
    : vehicleDetails;

  const allFleetVehicles = fleetComposition.reduce((acc, cat) => {
    const catVehicles = (cat.vehicles || [])
      .filter(v => v.location?.lat)
      .map(v => ({
        ...v,
        type: cat.type,
        pos: [v.location.lat, v.location.lon]
      }));
    return [...acc, ...catVehicles];
  }, []);

  const visibleShowcase = showcaseVehicles[currentVehicleIdx] || showcaseVehicles[0];

  const filteredFleet = allFleetVehicles.filter(v =>
    v.registrationNumber.toLowerCase().includes(fsSearchQuery.toLowerCase()) ||
    v.model.toLowerCase().includes(fsSearchQuery.toLowerCase()) ||
    v.type.toLowerCase().includes(fsSearchQuery.toLowerCase())
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentVehicleIdx((prev) => (prev + 1) % showcaseVehicles.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [showcaseVehicles.length]);

  const recentTripsData = [
    { id: ['T-', '0091'], vehicle: ['MH 12', 'AB 1234'], speed: ['45', 'km/h'], distance: '34.2 km', type: 'sedan' },
    { id: ['T-', '0090'], vehicle: ['KA 01', 'XY 5678'], speed: ['52', 'km/h'], distance: '12.8 km', type: 'bike' },
    { id: ['T-', '0089'], vehicle: ['DL 3C', 'MN 9012'], speed: ['0', 'km/h'], distance: '21.0 km', type: 'truck' },
    { id: ['T-', '0088'], vehicle: ['TN 07', 'PQ 3456'], speed: ['0', 'km/h'], distance: '8.7 km', type: 'auto' },
    { id: ['T-', '0087'], vehicle: ['GJ 05', 'RS 7890'], speed: ['38', 'km/h'], distance: '5.4 km', type: 'suv' },
    { id: ['T-', '0086'], vehicle: ['MH 14', 'CD 2211'], speed: ['0', 'km/h'], distance: '3.1 km', type: 'sedan_old' },
  ];

  const devicesHealthData = [
    { id: 'VTS-1001', plate: ['MH 12 AB', '1234'], percentage: 87, color: '#10b981', type: 'sedan' },
    { id: 'VTS-1002', plate: ['KA 01 XY', '5678'], percentage: 62, color: '#f59e0b', type: 'bike' },
    { id: 'VTS-1003', plate: ['DL 3C MN', '9012'], percentage: 15, color: '#ef4444', type: 'truck' },
    { id: 'VTS-1004', plate: ['TN 07 PQ', '3456'], status: 'Offline 2h', color: 'var(--text-muted)', type: 'auto' },
    { id: 'VTS-1005', plate: ['GJ 05 RS', '7890'], status: 'Offline 5h', color: 'var(--text-muted)', type: 'suv' },
  ];

  const liveVehiclesData = [
    { id: 'SM09TF6767', owner: 'Anish Travels', device: 'SIMULATE001', speed: '20.3 km/h', updated: '3/19/2026, 6:31:24 PM' },
    { id: 'KA00AB0001', owner: 'Outdid', device: 'TEST0002', speed: '39.2 km/h', updated: '3/9/2026, 8:24:48 PM' },
    { id: 'KA00AB0000', owner: 'Outdid', device: 'TEST0001', speed: '39.8 km/h', updated: '3/6/2026, 5:32:13 PM' },
    { id: 'TN52AB4156', owner: 'Outdid Travels', device: '869356070820523', speed: '4.3 km/h', updated: '3/3/2026, 5:23:54 PM' },
    { id: 'DL01AB1234', owner: 'Pandian Higher school', device: 'PandianPSDevice', speed: '0.0 km/h', updated: '2/27/2026, 3:51:07 PM' },
  ];

  const query = (searchQuery || '').toLowerCase();
  const filteredVehicles = vehicleDetails.filter(v => v.type.toLowerCase().includes(query) || v.reg.toLowerCase().includes(query));
  const filteredTrips = recentTripsData.filter(t => t.id.join('').toLowerCase().includes(query) || t.vehicle.join('').toLowerCase().includes(query));
  const filteredHealth = devicesHealthData.filter(d => d.id.toLowerCase().includes(query) || d.plate.join('').toLowerCase().includes(query));
  const filteredLive = liveVehiclesData.filter(v => v.id.toLowerCase().includes(query) || v.owner.toLowerCase().includes(query) || v.device.toLowerCase().includes(query));

  const [activePoint, setActivePoint] = useState(null);

  const chartPoints = activityData?.chart || [];
  const chartWidth = 900; // Fixed coordinate width for non-scrollable view
  const maxVal = Math.max(...chartPoints.map(c => c.distance), 10);
  const getX = (i) => chartPoints.length > 1 ? (i / (chartPoints.length - 1)) * (chartWidth - 60) + 30 : chartWidth / 2;
  const getY = (v) => 120 - (v / (maxVal || 1)) * 90;

  const getSmoothPath = (pts) => {
    if (pts.length < 2) return "";
    let d = `M${getX(0)},${getY(pts[0].distance)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const x0 = getX(i);
      const y0 = getY(pts[i].distance);
      const x1 = getX(i + 1);
      const y1 = getY(pts[i + 1].distance);
      const cx = (x0 + x1) / 2;
      d += ` C ${cx},${y0} ${cx},${y1} ${x1},${y1}`;
    }
    return d;
  };

  const chartPathLine = chartPoints.length >= 2
    ? getSmoothPath(chartPoints)
    : `M0,80 C${chartWidth / 4},75 ${chartWidth / 4},85 ${chartWidth / 3},70 C${chartWidth / 2},55 ${chartWidth / 1.5},65 ${chartWidth / 1.3},50 C${chartWidth / 1.1},35 ${chartWidth / 1.05},45 ${chartWidth},30`;

  const chartPathArea = `${chartPathLine} V150 H0 Z`;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        const sessionUser = JSON.parse(sessionStorage.getItem('user') || '{}');
        return (
          <div className="vdb-dashboard-combined fade-in">
            {/* Logged in Profile Bar - Added at top of Dashboard */}
            <div className="vts-profile-grid-top">
              <div className="vts-card profile-card-main">
                <div className="profile-info-header">
                  <div className="profile-identity">
                    <div className="avatar-circle-init">{sessionUser.name ? sessionUser.name.charAt(0).toUpperCase() : 'A'}</div>
                    <div className="profile-name-area">
                      <h3>{sessionUser.name || 'Admin User'}</h3>
                      <div className="profile-sub-details">Group: WA · Role: {sessionUser.role_name || 'Superadmin'}</div>
                      <div className="status-badge-row">
                        <span className="badge-blue-soft">Fleet Operations</span>
                        <span className="badge-grey-soft">Authenticated</span>
                      </div>
                    </div>
                  </div>
                  <div className="phone-display-top">
                    <div className="phone-label">Phone</div>
                    <div className="phone-val">+{sessionUser.phone_number || '1234567890'}</div>
                  </div>
                </div>

                <div className="main-stats-strip">
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">ODD distance</div>
                    <div className="metric-val-large">124 <span>km</span></div>
                  </div>
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">Runtime</div>
                    <div className="metric-val-large">2h <span>43m</span></div>
                  </div>
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">Speed</div>
                    <div className="metric-val-large">156 <span>km/h</span></div>
                  </div>
                </div>

                <div className="bottom-stats-row">
                  <div className="sub-metric-item">
                    <span className="sm-label">Model</span>
                    <span className="sm-val">3XJHFUI</span>
                  </div>
                  <div className="sub-metric-item">
                    <span className="sm-label">Make</span>
                    <span className="sm-val">38562331</span>
                  </div>
                  <div className="sub-metric-item">
                    <span className="sm-label">Device ID</span>
                    <span className="sm-val">VTS-1001</span>
                  </div>
                </div>
              </div>

              <div className="side-cards-stack">
                <div className="vts-card side-info-card-flat">
                  <div className="side-card-header-flex">
                    <span className="side-card-title-bold">Engine numbers</span>
                    <button className="add-btn-outline">+ Add</button>
                  </div>
                  <div className="mini-data-list">
                    <div className="mini-data-row">
                      <span className="m-id-bold">NF34546467578</span>
                      <span className="m-date-dim">15/11/2021</span>
                      <span className="m-delete">×</span>
                    </div>
                    <div className="mini-data-row">
                      <span className="m-id-bold">NF34546467578</span>
                      <span className="m-date-dim">15/11/2021</span>
                      <span className="m-delete">×</span>
                    </div>
                  </div>
                </div>

                <div className="vts-card side-info-card-flat">
                  <div className="side-card-header-flex">
                    <span className="side-card-title-bold">Device status</span>
                  </div>
                  <div className="status-fields">
                    <div className="status-field-row">
                      <span className="sf-label">IMEI</span>
                      <span className="sf-val">352099001761481</span>
                    </div>
                    <div className="status-field-row">
                      <span className="sf-label">Last ping</span>
                      <span className="sf-val">2 min ago</span>
                    </div>
                    <div className="status-field-row">
                      <span className="sf-label">Signal</span>
                      <span className="sf-val signal-strong">Strong (87%)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="vts-grid-2-col">
              {/* Recent Trips Card */}
              <div className="vts-card">
                <div className="card-header-flex">
                  <div className="title-box">
                    <h3 className="card-title-bold">Recent Trips</h3>
                    <p className="card-subtitle-soft">Detailed fleet movement logs</p>
                  </div>
                  <button className="vts-outline-btn" onClick={() => setActiveTab('Trips')}>View All</button>
                </div>
                <div className="vts-table-wrapper">
                  <table className="vts-flat-table">
                    <thead>
                      <tr>
                        <th style={{ minWidth: '130px' }}>VEHICLE</th>
                        <th>SPEED</th>
                        <th>DISTANCE</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentTrips.slice(0, 6).map((trip, idx) => {
                        const lastSpeed = trip.path && trip.path.length > 0 ? trip.path[trip.path.length - 1].speed : 0;

                        return (
                          <tr key={idx}>
                            <td className="vehicle-cell">
                              <div className="v-cell-flex">
                                <div className="stacked-text">
                                  <span style={{ fontWeight: '700', color: 'var(--text-main)', whiteSpace: 'nowrap' }}>{trip.vehicleId?.registrationNumber || 'N/A'}</span>
                                </div>
                              </div>
                            </td>
                            <td className="speed-cell">
                              <div className="stacked-text">
                                <span>{Math.round(lastSpeed)}</span>
                                <span className="plate-sub">km/h</span>
                              </div>
                            </td>
                            <td className="distance-cell">{trip.distance ? trip.distance.toFixed(1) : '0.0'} km</td>
                            <td className="action-cell" style={{ minWidth: '180px' }}>
                              <div className="visual-route-detail" style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 0' }}>
                                <div className="route-timeline" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#3b82f6', border: '2px solid white', boxShadow: '0 0 0 1px #3b82f6' }}></div>
                                  <div style={{ width: '1px', height: '14px', borderLeft: '1.5px dashed var(--text-muted)', margin: '2px 0' }}></div>
                                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', border: '2px solid white', boxShadow: '0 0 0 1px #10b981' }}></div>
                                </div>

                                <div className="route-addresses" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                  <div style={{ fontSize: '11.5px', fontWeight: '800', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }} title={trip.startLocation?.address}>
                                    {trip.startLocation?.area || trip.startLocation?.city || 'Origin'}
                                  </div>
                                  <div style={{ fontSize: '11.5px', fontWeight: '800', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }} title={trip.endLocation?.address}>
                                    {trip.endLocation?.area || trip.endLocation?.city || 'Destination'}
                                  </div>
                                </div>

                                <div className="route-stats" style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingLeft: '15px', borderLeft: '1px solid var(--border)' }}>
                                  <div style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    color: 'var(--text-muted)',
                                    background: 'var(--bg-main)',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    border: '1px solid var(--border)'
                                  }}>
                                    {Math.floor(trip.duration / 60)} min
                                  </div>
                                  <div style={{
                                    fontSize: '9px',
                                    fontWeight: '900',
                                    background: trip.status === 'COMPLETED' ? '#dcfce7' : '#fef9c3',
                                    color: trip.status === 'COMPLETED' ? '#166534' : '#854d0e',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.03em',
                                    textAlign: 'center'
                                  }}>
                                    {trip.status}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Device Health Card */}
              <div className="vts-card">
                <div className="card-header-flex">
                  <div className="title-box">
                    <h3 className="card-title-bold">Device Health</h3>
                    <p className="card-subtitle-soft">Hardware & Signal Status</p>
                  </div>
                  <button className="vts-outline-btn" onClick={() => setActiveTab('Device')}>View All</button>
                </div>

                <div className="health-stat-section">
                  <div className="donut-box">
                    <svg viewBox="0 0 100 100" className="health-donut">
                      <circle cx="50" cy="50" r="40" className="ring-base" />
                      {healthData?.summary && (
                        <>
                          <circle
                            cx="50" cy="50" r="40" className="ring-green"
                            style={{
                              strokeDasharray: `${(healthData.summary.healthy / healthData.summary.total) * 251} 251`,
                              transition: 'stroke-dasharray 0.5s ease-out'
                            }}
                          />
                          <circle
                            cx="50" cy="50" r="40" className="ring-orange"
                            style={{
                              strokeDasharray: `${(healthData.summary.warning / healthData.summary.total) * 251} 251`,
                              strokeDashoffset: -(healthData.summary.healthy / healthData.summary.total) * 251,
                              transition: 'all 0.5s ease-out'
                            }}
                          />
                          <circle
                            cx="50" cy="50" r="40" className="ring-red"
                            style={{
                              strokeDasharray: `${(healthData.summary.offline / healthData.summary.total) * 251} 251`,
                              strokeDashoffset: -((healthData.summary.healthy + healthData.summary.warning) / healthData.summary.total) * 251,
                              transition: 'all 0.5s ease-out'
                            }}
                          />
                        </>
                      )}
                      <g className="donut-center">
                        <text x="50" y="47" className="donut-num">{healthData?.summary?.total ?? 48}</text>
                        <text x="50" y="58" className="donut-lbl">devices</text>
                      </g>
                    </svg>
                  </div>
                  <div className="health-legend">
                    <div className="leg-item"><span className="dot g"></span> Healthy <strong>{healthData?.summary?.healthy ?? 29}</strong></div>
                    <div className="leg-item"><span className="dot o"></span> Warning <strong>{healthData?.summary?.warning ?? 12}</strong></div>
                    <div className="leg-item"><span className="dot r"></span> Offline <strong>{healthData?.summary?.offline ?? 7}</strong></div>
                  </div>
                </div>

                <div className="health-device-list">
                  {(healthData?.devices || devicesHealthData).slice(0, 5).map((device, idx) => (
                    <div key={idx} className="h-device-row">
                      <div className="h-device-info">
                        <div className="v-cell-flex">
                          <div className="v-mini-icon-box h-small">
                            <img
                              src={device.type === 'bike' ? bikeImg : device.type === 'truck' ? truckImg : sedanImg}
                              alt=""
                            />
                          </div>
                          <div className="h-dev-text">
                            <div className="h-dev-id" style={{ color: '#8b5cf6' }}>{device.tracker_id || device.id}</div>
                            <div className="h-dev-plate">{device.registrationNumber || (device.plate || []).join(' ')}</div>
                          </div>
                        </div>
                      </div>
                      <div className="h-device-progress">
                        {(device.health !== undefined || device.percentage !== undefined) && (device.status === 'ONLINE' || device.status === 'Healthy') ? (
                          <>
                            <div className="h-bar-bg">
                              <div className="h-bar-fill" style={{ width: `${device.health ?? device.percentage}%`, backgroundColor: (device.health ?? device.percentage) > 80 ? '#22c55e' : (device.health ?? device.percentage) > 30 ? '#f59e0b' : '#ef4444' }}></div>
                            </div>
                            <span className="h-pct" style={{ color: (device.health ?? device.percentage) > 80 ? '#22c55e' : (device.health ?? device.percentage) > 30 ? '#f59e0b' : '#ef4444' }}>{device.health ?? device.percentage}%</span>
                          </>
                        ) : (
                          <>
                            <div className="h-bar-bg"><div className="h-bar-fill offline"></div></div>
                            <span className="h-status">{device.offlineTime ? `Offline ${Math.round(device.offlineTime)}h` : device.status || 'Offline'}</span>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2: User Activity & Maintenance - 1:1 Split Row */}
            <div className="vts-grid-2-col">
              {/* Activity Card */}
              <div className="trio-card">
                <div className="trio-header">
                  <span className="trio-title">Activity — trips this month</span>
                </div>
                <div className="activity-val-box">
                  <div className="av-label">Travelled this month</div>
                  <div className="av-val">{activityData?.totalDistance ? activityData.totalDistance.toFixed(1) : '0.0'} km</div>
                </div>
                <div className="activity-chart-wrapper" style={{ width: '100%', overflow: 'hidden' }}>
                  <div style={{ width: '100%', position: 'relative' }}>
                    <svg
                      viewBox={`0 0 ${chartWidth} 150`}
                      style={{ width: '100%', height: 'auto', cursor: 'crosshair', display: 'block' }}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const normX = (x / rect.width) * chartWidth;
                        let idx = Math.round((normX / chartWidth) * (chartPoints.length - 1));
                        idx = Math.max(0, Math.min(chartPoints.length - 1, idx));
                        setActivePoint(idx);
                      }}
                      onMouseLeave={() => setActivePoint(null)}
                    >
                      <defs>
                        <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" style={{ stopColor: '#3b82f6', stopOpacity: 0.15 }} />
                          <stop offset="100%" style={{ stopColor: '#3b82f6', stopOpacity: 0 }} />
                        </linearGradient>
                      </defs>

                      {/* Active Scan Line */}
                      {activePoint !== null && (
                        <line
                          x1={getX(activePoint)} y1="0" x2={getX(activePoint)} y2="150"
                          stroke="#3b82f6" strokeWidth="1" strokeDasharray="4 4" opacity="0.5"
                        />
                      )}

                      <path
                        d={chartPathArea}
                        fill="url(#chartGradient)"
                        style={{ transition: 'd 0.3s ease-out' }}
                      />
                      <path
                        d={chartPathLine}
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="3"
                        strokeLinecap="round"
                        className="activity-line-anim"
                        style={{ transition: 'd 0.3s ease-out' }}
                      />

                      {chartPoints.map((p, i) => (
                        <g key={i} style={{ transition: 'all 0.3s' }}>
                          <circle
                            cx={getX(i)} cy={getY(p.distance)}
                            r={activePoint === i ? "6" : "3.5"}
                            fill={activePoint === i ? "#3b82f6" : "white"}
                            stroke="#3b82f6" strokeWidth="2"
                          />
                          {activePoint === i && (
                            <text
                              x={getX(i)} y={getY(p.distance) - 12}
                              fontSize="10" fontWeight="800" fill="#3b82f6" textAnchor="middle"
                            >
                              {p.distance.toFixed(1)} km
                            </text>
                          )}
                        </g>
                      ))}
                    </svg>
                    <div className="chart-dates" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '15px' }}>
                      {chartPoints.length > 0 ? chartPoints.map((c, i) => (
                        <span key={i} style={{
                          fontSize: '11px',
                          color: activePoint === i ? '#3b82f6' : 'var(--text-muted)',
                          fontWeight: activePoint === i ? '800' : '500',
                          transition: 'all 0.2s'
                        }}>{c._id}</span>
                      )) : (
                        <>
                          <span>12/09</span>
                          <span>14/09</span>
                          <span>16/09</span>
                          <span>18/09</span>
                          <span>20/09</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>


              {/* Service Health Card */}
              <div className="trio-card" style={{ alignItems: 'center' }}>
                <div className="trio-header" style={{ width: '100%' }}>
                  <span className="trio-title" style={{ width: '100%', textAlign: 'center' }}>Device health</span>
                </div>
                <div className="health-donut-container">
                  <div className="health-donut-inner">
                    <svg className="h-donut-svg" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" stroke="var(--border)" strokeWidth="12" fill="none" />
                      {healthData?.summary && (
                        <>
                          <circle
                            cx="50" cy="50" r="42" stroke="#22c55e" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.healthy / healthData.summary.total) * 264} 264`}
                          />
                          <circle
                            cx="50" cy="50" r="42" stroke="#f59e0b" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.warning / healthData.summary.total) * 264} 264`}
                            strokeDashoffset={-(healthData.summary.healthy / healthData.summary.total) * 264}
                          />
                          <circle
                            cx="50" cy="50" r="42" stroke="#ef4444" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.offline / healthData.summary.total) * 264} 264`}
                            strokeDashoffset={-((healthData.summary.healthy + healthData.summary.warning) / healthData.summary.total) * 264}
                          />
                        </>
                      )}
                    </svg>
                    <div className="h-donut-center-text">
                      <span className="hct-val">{healthData?.summary?.total || '---'}</span>
                      <span className="hct-lbl">devices</span>
                    </div>
                  </div>
                  <div className="health-stat-footer" style={{ width: '100%', marginTop: '12px' }}>
                    <div className="health-mini-legend" style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '12px' }}>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e' }}></span> <strong>{healthData?.summary?.healthy ?? 0}</strong>
                      </div>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b' }}></span> <strong>{healthData?.summary?.warning ?? 0}</strong>
                      </div>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444' }}></span> <strong>{healthData?.summary?.offline ?? 0}</strong>
                      </div>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '12px', textAlign: 'center' }}>Live hardware status overview</p>
                  </div>
                  <button className="learn-more-btn-white" onClick={() => setActiveTab('Device')}>View Details</button>
                </div>
              </div>
            </div>

            <div className="vts-card live-vehicles-card">
              <div className="card-header-with-icons">
                <div className="title-box">
                  <h3 className="card-title-bold">Live Vehicles</h3>
                  <p className="card-subtitle-soft">Connected trackers with recent telemetry</p>
                </div>
                <div className="header-controls">
                  <div className="count-btn">{fleetPulse?.total ?? filteredLive.length}</div>
                  <div className="info-circle-btn"><Info size={16} /></div>
                </div>
              </div>

              <div className="live-metrics-grid">
                <div className="metric-mini-card active-m">Active <span className="val-badge">{fleetPulse?.active ?? 0}</span></div>
                <div className="metric-mini-card idle-m">Idle <span className="val-badge">{fleetPulse?.idle ?? 0}</span></div>
                <div className="metric-mini-card maint-m">Maintenance <span className="val-badge">{fleetPulse?.maintenance ?? 0}</span></div>
                <div className="metric-mini-card offline-m">Offline <span className="val-badge">{fleetPulse?.offline ?? 5}</span></div>
              </div>

              <div className="live-table-container">
                <table className="vts-live-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: '130px' }}>VEHICLE</th>
                      <th>Device</th>
                      <th>Status</th>
                      <th>Speed</th>
                      <th>Last Update</th>
                      <th style={{ textAlign: 'right' }}>Tracking</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(fleetPulse?.vehicles || filteredLive).map((v, i) => (
                      <tr key={i}>
                        <td>
                          <div className="vehicle-cell-main">
                            <span className="v-name-bold">{v.registrationNumber || v.id}</span>
                            <span className="v-owner-soft">{v.model || v.owner}</span>
                          </div>
                        </td>
                        <td><span className="device-cell-soft">{v.tracker_id || v.device}</span></td>
                        <td>
                          <span className={`status-badge-flat ${(v.status || 'OFFLINE').toLowerCase()}`}>
                            {v.status || 'Offline'}
                          </span>
                        </td>
                        <td><span className="speed-cell-bold">{v.speed !== undefined ? `${Number(v.speed).toFixed(1)} km/h` : (v.speed || '0.0 km/h')}</span></td>
                        <td><span className="time-cell-thin">{v.lastSeen ? new Date(v.lastSeen).toLocaleString() : (v.updated || 'N/A')}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="view-tracking-btn"
                            onClick={() => {
                              if (setAppTab) {
                                setAppTab('livetracking', { vehicleId: v.registrationNumber || v.id });
                              }
                            }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      case 'Trips':
        return (
          <div className="vdb-user-full-view fade-in">
            {/* Recent Trips Card */}
            <div className="vts-card" style={{ marginBottom: '24px' }}>
              <div className="card-header-flex">
                <div className="title-box">
                  <h3 className="card-title-bold">Recent Trips</h3>
                  <p className="card-subtitle-soft">Detailed fleet movement logs</p>
                </div>
                <button className="vts-outline-btn">View All</button>
              </div>
              <div className="vts-table-wrapper">
                <table className="vts-flat-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: '130px' }}>VEHICLE</th>
                      <th>SPEED</th>
                      <th>DISTANCE</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTrips.map((trip, idx) => {
                      const lastSpeed = trip.path && trip.path.length > 0 ? trip.path[trip.path.length - 1].speed : 0;
                      return (
                        <tr key={idx}>
                          <td className="vehicle-cell">
                            <div className="v-cell-flex">
                              <div className="v-cell-text">
                                <div style={{ fontWeight: '700', color: 'var(--text-main)', whiteSpace: 'nowrap' }}>{trip.vehicleId?.registrationNumber || 'N/A'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="speed-cell">
                            <div>{Math.round(lastSpeed)}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>km/h</div>
                          </td>
                          <td className="distance-cell">{trip.distance ? trip.distance.toFixed(1) : '0.0'} km</td>
                          <td className="action-cell" style={{ minWidth: '180px' }}>
                            <div className="visual-route-detail" style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 0' }}>
                              <div className="route-timeline" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                <div style={{ width: '100%', height: '10px', width: '10px', borderRadius: '50%', background: '#3b82f6', border: '2px solid white', boxShadow: '0 0 0 1px #3b82f6' }}></div>
                                <div style={{ width: '1px', height: '14px', borderLeft: '1.5px dashed var(--text-muted)', margin: '2px 0' }}></div>
                                <div style={{ width: '100%', height: '10px', width: '10px', borderRadius: '50%', background: '#10b981', border: '2px solid white', boxShadow: '0 0 0 1px #10b981' }}></div>
                              </div>

                              <div className="route-addresses" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ fontSize: '11.5px', fontWeight: '800', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }} title={trip.startLocation?.address}>
                                  {trip.startLocation?.area || trip.startLocation?.city || 'Origin'}
                                </div>
                                <div style={{ fontSize: '11.5px', fontWeight: '800', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }} title={trip.endLocation?.address}>
                                  {trip.endLocation?.area || trip.endLocation?.city || 'Destination'}
                                </div>
                              </div>

                              <div className="route-stats" style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingLeft: '15px', borderLeft: '1px solid var(--border)' }}>
                                <div style={{
                                  fontSize: '10px',
                                  fontWeight: '800',
                                  color: 'var(--text-muted)',
                                  background: 'var(--bg-main)',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  border: '1px solid var(--border)'
                                }}>
                                  {Math.floor(trip.duration / 60)} min
                                </div>
                                <div style={{
                                  fontSize: '9px',
                                  fontWeight: '900',
                                  background: trip.status === 'COMPLETED' ? '#dcfce7' : '#fef9c3',
                                  color: trip.status === 'COMPLETED' ? '#166534' : '#854d0e',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.03em',
                                  textAlign: 'center'
                                }}>
                                  {trip.status}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Modern Pagination Controls */}
              <div className="vts-pagination-row">
                <button
                  className={`pag-box pag-arrow ${tripsPage <= 1 ? 'disabled' : ''}`}
                  disabled={tripsPage <= 1}
                  onClick={() => setTripsPage(p => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  className={`pag-box ${tripsPage === 1 ? 'active' : ''}`}
                  onClick={() => setTripsPage(1)}
                >
                  1
                </button>

                {recentTrips.length === 10 || tripsPage > 1 ? (
                  <button
                    className={`pag-box ${tripsPage === 2 ? 'active' : ''}`}
                    onClick={() => setTripsPage(2)}
                  >
                    2
                  </button>
                ) : null}

                {tripsPage > 2 && (
                  <button className="pag-box active">{tripsPage}</button>
                )}

                <button
                  className={`pag-box pag-arrow ${recentTrips.length < 10 ? 'disabled' : ''}`}
                  disabled={recentTrips.length < 10}
                  onClick={() => setTripsPage(p => p + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              <style>{`
                .pagination-btn {
                  padding: 8px 24px;
                  border-radius: 12px;
                  background: white;
                  border: 1px solid var(--border);
                  color: var(--text-muted);
                  font-weight: 700;
                  font-size: 0.85rem;
                  transition: all 0.2s;
                  cursor: pointer;
                  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
                }
                .pagination-btn:hover:not(:disabled) {
                  background: var(--bg-main);
                  border-color: var(--text-muted);
                  color: var(--text-main);
                }
                .pagination-btn:disabled {
                  opacity: 0.4;
                  cursor: not-allowed;
                  background: var(--bg-main);
            border: 1px solid var(--border);
                }
              `}</style>
            </div>

            <div className="live-vehicles-card">
              <div className="card-header-with-icons">
                <div className="title-box">
                  <h3 className="card-title-bold">Live Vehicles</h3>
                  <p className="card-subtitle-soft">Connected trackers with recent telemetry</p>
                </div>
                <div className="header-controls">
                  <div className="count-btn">5</div>
                  <div className="info-circle-btn"><Info size={16} /></div>
                </div>
              </div>

              <div className="live-metrics-grid">
                <div className="metric-mini-card active-m">Active <span className="val-badge">0</span></div>
                <div className="metric-mini-card idle-m">Idle <span className="val-badge">0</span></div>
                <div className="metric-mini-card maint-m">Maintenance <span className="val-badge">0</span></div>
                <div className="metric-mini-card offline-m">Offline <span className="val-badge">5</span></div>
              </div>

              <div className="live-table-container">
                <table className="vts-live-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: '130px' }}>VEHICLE</th>
                      <th>Device</th>
                      <th>Status</th>
                      <th>Speed</th>
                      <th>Last Update</th>
                      <th style={{ textAlign: 'right' }}>Tracking</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLive.map((v, i) => (
                      <tr key={i}>
                        <td>
                          <div className="vehicle-cell-main">
                            <span className="v-name-bold">{v.id}</span>
                            <span className="v-owner-soft">{v.owner}</span>
                          </div>
                        </td>
                        <td><span className="device-cell-soft">{v.device}</span></td>
                        <td>
                          <span className={`status-badge-flat ${(v.status || 'OFFLINE').toLowerCase()}`}>
                            {v.status || 'Offline'}
                          </span>
                        </td>
                        <td><span className="speed-cell-bold">{v.speed}</span></td>
                        <td><span className="time-cell-thin">{v.updated}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="view-tracking-btn"
                            onClick={() => {
                              if (setAppTab) {
                                setAppTab('livetracking', { vehicleId: v.id });
                              }
                            }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      case 'Device':
        return (
          <div className="vdb-user-full-view fade-in" style={{ padding: '20px' }}>
            <div className="device-health-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
              <div className="title-box">
                <h3 className="card-title-bold" style={{ fontSize: '22px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '4px' }}>Fleet Device Health</h3>
                <p className="card-subtitle-soft" style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Critical signal & battery telemetry across all tracking hardware</p>
              </div>
              <button
                className="register-btn"
                style={{
                  padding: '10px 20px',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'white',
                  color: '#475569',
                  fontWeight: '700',
                  fontSize: '14px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                }}
                onClick={() => window.location.href = '/manage-device'}
              >
                + Register New
              </button>
            </div>

            <div className="health-dashboard-grid" style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: '60px', alignItems: 'flex-start' }}>
              {/* Left Side: Summary Donut & Legend */}
              <div className="health-summary-panel" style={{ display: 'flex', alignItems: 'center', gap: '40px' }}>
                <div className="donut-container" style={{ width: '220px', height: '220px', position: 'relative' }}>
                  <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                    <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border)" strokeWidth="10" />
                    {healthData?.summary && (
                      <>
                        <circle
                          cx="50" cy="50" r="42" fill="none" stroke="#10b981" strokeWidth="10"
                          strokeDasharray={`${(healthData.summary.healthy / healthData.summary.total) * 264} 264`}
                        />
                        <circle
                          cx="50" cy="50" r="42" fill="none" stroke="#f59e0b" strokeWidth="10"
                          strokeDasharray={`${(healthData.summary.warning / healthData.summary.total) * 264} 264`}
                          strokeDashoffset={-(healthData.summary.healthy / healthData.summary.total) * 264}
                        />
                        <circle
                          cx="50" cy="50" r="42" fill="none" stroke="#ef4444" strokeWidth="10"
                          strokeDasharray={`${(healthData.summary.offline / healthData.summary.total) * 264} 264`}
                          strokeDashoffset={-((healthData.summary.healthy + healthData.summary.warning) / healthData.summary.total) * 264}
                        />
                      </>
                    )}
                  </svg>
                  <div className="donut-center-overlay" style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '42px', fontWeight: '900', color: 'var(--text-main)', lineHeight: '1' }}>{healthData?.summary?.total || '0'}</div>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>devices</div>
                  </div>
                </div>

                <div className="health-legend-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '30px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100px' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }}></div>
                      <span style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-muted)' }}>Healthy</span>
                    </div>
                    <span style={{ fontSize: '18px', fontWeight: '900', color: 'var(--text-main)' }}>{healthData?.summary?.healthy || '0'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '30px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100px' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }}></div>
                      <span style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-muted)' }}>Warning</span>
                    </div>
                    <span style={{ fontSize: '18px', fontWeight: '900', color: 'var(--text-main)' }}>{healthData?.summary?.warning || '0'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '30px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100px' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }}></div>
                      <span style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-muted)' }}>Offline</span>
                    </div>
                    <span style={{ fontSize: '18px', fontWeight: '900', color: 'var(--text-main)' }}>{healthData?.summary?.offline || '0'}</span>
                  </div>
                </div>
              </div>

              {/* Right Side: Detailed Device List */}
              <div className="health-device-scroller" style={{
                maxHeight: '600px',
                overflowY: 'auto',
                paddingRight: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '24px'
              }}>
                {(healthData?.devices || devicesHealthData).map((device, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="h-dev-meta" style={{ flex: '1' }}>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '1px' }}>{device.tracker_id || device.id}</div>
                      <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-muted)' }}>{device.registrationNumber || (device.plate || []).join(' ') || 'N/A'}</div>
                    </div>
                    <div className="h-dev-status" style={{ display: 'flex', alignItems: 'center', gap: '20px', minWidth: '160px', justifyContent: 'flex-end' }}>
                      {(device.health !== undefined || device.percentage !== undefined) && (device.status === 'ONLINE' || device.status === 'Healthy') ? (
                        <>
                          <div style={{ width: '80px', height: '6px', background: 'var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${device.health ?? device.percentage}%`, height: '100%', background: '#10b981' }}></div>
                          </div>
                          <span style={{ fontSize: '15px', fontWeight: '800', color: '#10b981', minWidth: '40px', textAlign: 'right' }}>{device.health ?? device.percentage}%</span>
                        </>
                      ) : (
                        <>
                          <div style={{ width: '80px', height: '6px', background: 'var(--border)', borderRadius: '10px' }}></div>
                          <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)' }}>Offline {device.offlineTime ? `${Math.round(device.offlineTime)}h` : ''}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      case 'User':
        return (
          <div className="vdb-user-full-view fade-in">
            <div className="vts-profile-grid-top">
              <div className="vts-card profile-card-main">
                <div className="profile-info-header">
                  <div className="profile-identity">
                    <div className="avatar-circle-init">DB</div>
                    <div className="profile-name-area">
                      <h3>David Baker</h3>
                      <div className="profile-sub-details">Group: WA · User: David M.</div>
                      <div className="status-badge-row">
                        <span className="badge-blue-soft">Cold Transport</span>
                        <span className="badge-grey-soft">Petrol</span>
                      </div>
                    </div>
                  </div>
                  <div className="phone-display-top">
                    <div className="phone-label">Phone</div>
                    <div className="phone-val">+88292938501</div>
                  </div>
                </div>

                <div className="main-stats-strip">
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">ODD distance</div>
                    <div className="metric-val-large">124 <span>km</span></div>
                  </div>
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">Runtime</div>
                    <div className="metric-val-large">2h <span>43m</span></div>
                  </div>
                  <div className="metric-box-flat">
                    <div className="metric-label-thin">Speed</div>
                    <div className="metric-val-large">156 <span>km/h</span></div>
                  </div>
                </div>

                <div className="bottom-stats-row">
                  <div className="sub-metric-item">
                    <span className="sm-label">Model</span>
                    <span className="sm-val">3XJHFUI</span>
                  </div>
                  <div className="sub-metric-item">
                    <span className="sm-label">Make</span>
                    <span className="sm-val">38562331</span>
                  </div>
                  <div className="sub-metric-item">
                    <span className="sm-label">Device ID</span>
                    <span className="sm-val">VTS-1001</span>
                  </div>
                </div>
              </div>

              <div className="side-cards-stack">
                <div className="vts-card side-info-card-flat">
                  <div className="side-card-header-flex">
                    <span className="side-card-title-bold">Engine numbers</span>
                    <button className="add-btn-outline">+ Add</button>
                  </div>
                  <div className="mini-data-list">
                    <div className="mini-data-row">
                      <span className="m-id-bold">NF34546467578</span>
                      <span className="m-date-dim">15/11/2021</span>
                      <span className="m-delete">×</span>
                    </div>
                    <div className="mini-data-row">
                      <span className="m-id-bold">NF34546467578</span>
                      <span className="m-date-dim">15/11/2021</span>
                      <span className="m-delete">×</span>
                    </div>
                  </div>
                </div>

                <div className="vts-card side-info-card-flat">
                  <div className="side-card-header-flex">
                    <span className="side-card-title-bold">Device status</span>
                  </div>
                  <div className="status-fields">
                    <div className="status-field-row">
                      <span className="sf-label">IMEI</span>
                      <span className="sf-val">352099001761481</span>
                    </div>
                    <div className="status-field-row">
                      <span className="sf-label">Last ping</span>
                      <span className="sf-val">2 min ago</span>
                    </div>
                    <div className="status-field-row">
                      <span className="sf-label">Signal</span>
                      <span className="sf-val signal-strong">Strong (87%)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="vts-grid-2-col">
              {/* Activity Card */}
              <div className="trio-card">
                <div className="trio-header">
                  <span className="trio-title">Activity — trips this month</span>
                </div>
                <div className="activity-val-box">
                  <div className="av-label">Travelled this month</div>
                  <div className="av-val">{activityData?.totalDistance ? activityData.totalDistance.toFixed(1) : '0.0'} km</div>
                </div>
                <div className="activity-chart-wrapper" style={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
                  <div style={{ width: `${chartWidth}px`, minWidth: '100%', position: 'relative' }}>
                    <svg
                      viewBox={`0 0 ${chartWidth} 150`}
                      style={{ width: '100%', height: 'auto', cursor: 'crosshair', display: 'block' }}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const normX = (x / rect.width) * chartWidth;
                        let idx = Math.round((normX / chartWidth) * (chartPoints.length - 1));
                        idx = Math.max(0, Math.min(chartPoints.length - 1, idx));
                        setActivePoint(idx);
                      }}
                      onMouseLeave={() => setActivePoint(null)}
                    >
                      <defs>
                        <linearGradient id="chartGradientUser" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" style={{ stopColor: '#3b82f6', stopOpacity: 0.15 }} />
                          <stop offset="100%" style={{ stopColor: '#3b82f6', stopOpacity: 0 }} />
                        </linearGradient>
                      </defs>

                      {/* Active Scan Line */}
                      {activePoint !== null && (
                        <line
                          x1={getX(activePoint)} y1="0" x2={getX(activePoint)} y2="150"
                          stroke="#3b82f6" strokeWidth="1" strokeDasharray="4 4" opacity="0.5"
                        />
                      )}

                      <path
                        d={chartPathArea}
                        fill="url(#chartGradientUser)"
                        style={{ transition: 'd 0.3s ease-out' }}
                      />
                      <path
                        d={chartPathLine}
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="3"
                        strokeLinecap="round"
                        className="activity-line-anim"
                        style={{ transition: 'd 0.3s ease-out' }}
                      />

                      {chartPoints.map((p, i) => (
                        <g key={i} style={{ transition: 'all 0.3s' }}>
                          <circle
                            cx={getX(i)} cy={getY(p.distance)}
                            r={activePoint === i ? "6" : "3.5"}
                            fill={activePoint === i ? "#3b82f6" : "white"}
                            stroke="#3b82f6" strokeWidth="2"
                          />
                          {activePoint === i && (
                            <text
                              x={getX(i)} y={getY(p.distance) - 12}
                              fontSize="10" fontWeight="800" fill="#3b82f6" textAnchor="middle"
                            >
                              {p.distance.toFixed(1)} km
                            </text>
                          )}
                        </g>
                      ))}
                    </svg>
                    <div className="chart-dates" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '15px' }}>
                      {chartPoints.length > 0 ? chartPoints.map((c, i) => (
                        <span key={i} style={{
                          fontSize: '11px',
                          color: activePoint === i ? '#3b82f6' : 'var(--text-muted)',
                          fontWeight: activePoint === i ? '800' : '500',
                          transition: 'all 0.2s'
                        }}>{c._id}</span>
                      )) : (
                        <>
                          <span>12/09</span>
                          <span>14/09</span>
                          <span>16/09</span>
                          <span>18/09</span>
                          <span>20/09</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Service Health Card */}
              <div className="trio-card" style={{ alignItems: 'center' }}>
                <div className="trio-header" style={{ width: '100%' }}>
                  <span className="trio-title" style={{ width: '100%', textAlign: 'center' }}>Fleet health overview</span>
                </div>
                <div className="health-donut-container">
                  <div className="health-donut-inner">
                    <svg className="h-donut-svg" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" stroke="var(--border)" strokeWidth="12" fill="none" />
                      {healthData?.summary && (
                        <>
                          <circle
                            cx="50" cy="50" r="42" stroke="#22c55e" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.healthy / healthData.summary.total) * 264} 264`}
                          />
                          <circle
                            cx="50" cy="50" r="42" stroke="#f59e0b" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.warning / healthData.summary.total) * 264} 264`}
                            strokeDashoffset={-(healthData.summary.healthy / healthData.summary.total) * 264}
                          />
                          <circle
                            cx="50" cy="50" r="42" stroke="#ef4444" strokeWidth="12" fill="none"
                            strokeDasharray={`${(healthData.summary.offline / healthData.summary.total) * 264} 264`}
                            strokeDashoffset={-((healthData.summary.healthy + healthData.summary.warning) / healthData.summary.total) * 264}
                          />
                        </>
                      )}
                    </svg>
                    <div className="h-donut-center-text">
                      <span className="hct-val">{healthData?.summary?.total || '---'}</span>
                      <span className="hct-lbl">devices</span>
                    </div>
                  </div>
                  <div className="health-stat-footer" style={{ width: '100%', marginTop: '12px' }}>
                    <div className="health-mini-legend" style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '12px' }}>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e' }}></span> <strong>{healthData?.summary?.healthy ?? 0}</strong>
                      </div>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b' }}></span> <strong>{healthData?.summary?.warning ?? 0}</strong>
                      </div>
                      <div className="leg-item-small" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444' }}></span> <strong>{healthData?.summary?.offline ?? 0}</strong>
                      </div>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '12px', textAlign: 'center' }}>Live hardware status overview</p>
                  </div>
                  <button className="learn-more-btn-white" onClick={() => setActiveTab('Device')}>View Details</button>
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="vts-dashboard-wrapper">
      <div className="vts-top-row">
        {/* Vehicle Status Showcase - Card Removed, Image Floating */}
        <div className="vehicle-showcase-container">
          <div className="vehicle-card-content">
            <div className="car-section">
              <div className="vehicle-live-status-pill">
                <span className="live-pulse" style={{ backgroundColor: visibleShowcase.color }}></span>
                <span className="status-txt">{visibleShowcase.status}</span>
              </div>
              <div key={currentVehicleIdx} className="vehicle-showcase-wrapper slide-in-right">
                <img
                  src={visibleShowcase.img}
                  alt={visibleShowcase.type}
                  className={`car-image-main seden-34-perspective ${currentVehicleIdx === 0 ? 'big-car' : ''}`}
                />
              </div>
              <div className="vehicle-dots">
                {showcaseVehicles.map((_, idx) => (
                  <span
                    key={idx}
                    className={`v-dot ${currentVehicleIdx === idx ? 'active' : ''}`}
                    onClick={() => setCurrentVehicleIdx(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="gauges-vertical-stack">
              <div className="v-gauge-item">
                <div className="svg-gauge-box">
                  <svg viewBox="0 0 36 36" className="v-gauge-svg">
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--border)" strokeWidth="2" />
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="#f97316" strokeWidth="2.5"
                      style={{ strokeDasharray: `${visibleShowcase.fuel} 100` }} strokeLinecap="round" />
                  </svg>
                  <div className="v-gauge-text">
                    <strong>{visibleShowcase.fuel}h</strong>
                    <span>Hours</span>
                  </div>
                </div>
              </div>
              <div className="v-gauge-item">
                <div className="svg-gauge-box">
                  <svg viewBox="0 0 36 36" className="v-gauge-svg">
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--border)" strokeWidth="2" />
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="#3b82f6" strokeWidth="2.5"
                      style={{ strokeDasharray: `${(visibleShowcase.range / 1).toFixed(0)} 100` }} strokeLinecap="round" />
                  </svg>
                  <div className="v-gauge-text">
                    <strong>{visibleShowcase.range}km</strong>
                    <span>Total Km</span>
                  </div>
                </div>
              </div>
              <div className="v-gauge-item">
                <div className="svg-gauge-box">
                  <svg viewBox="0 0 36 36" className="v-gauge-svg">
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--border)" strokeWidth="2" />
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="#f97316" strokeWidth="2.5"
                      style={{ strokeDasharray: `${(visibleShowcase.fluid * 10)} 100` }} strokeLinecap="round" />
                  </svg>
                  <div className="v-gauge-text">
                    <strong>{visibleShowcase.fluid}</strong>
                    <span>Units</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Map Card - Modern Premium UI */}
        <div className="vts-card map-card-premium">
          <div
            className="map-container-wrapper"
            style={{ height: '420px', position: 'relative', overflow: 'hidden', borderRadius: '16px', cursor: 'pointer' }}
            onClick={() => setIsFullscreenMap(true)}
          >
            <div className="map-badge-glass">
              <div className="live-status">
                <span className="status-dot-pulse"></span>
                <span className="status-text">LIVE TELEMETRY</span>
              </div>
              <div className="vehicle-id-main">{visibleShowcase.reg}</div>
            </div>

            <MapContainer
              center={visibleShowcase.pos}
              zoom={13}
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer key={mapTheme} {...tileLayers[mapTheme]} />
              <MapController center={visibleShowcase.pos} />

              {/* Show top vehicle of each category in the small map */}
              {showcaseVehicles.filter(v => v.pos).map((v, idx) => (
                <Marker
                  key={idx}
                  position={v.pos}
                  icon={L.divIcon({
                    className: 'custom-pulse-marker',
                    html: `
                      <div class="pulsing-core" style="background-color: ${v.color}"></div>
                      <div class="pulsing-ring" style="border-color: ${v.color}"></div>
                    `,
                    iconSize: [0, 0],
                    iconAnchor: [0, 0]
                  })}
                >
                  <Popup>
                    <div className="mini-map-popup-dark">
                      <strong>{v.type} ({v.reg})</strong>
                      <div className="popup-status">{v.status}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}

              <MapCustomUI mapTheme={mapTheme} setMapTheme={setMapTheme} />
            </MapContainer>

            <div className="map-metadata-panel">
              <div className="meta-grid-glass">
                {[
                  { label: 'Body Type', val: visibleShowcase.body },
                  { label: 'GVM', val: '5 Tons' },
                  { label: 'Color', val: visibleShowcase.carColor },
                  { label: 'Year', val: visibleShowcase.year },
                  { label: 'State', val: visibleShowcase.state },
                  { label: 'Status', val: visibleShowcase.status === 'ONLINE' ? 'Active' : 'Offline' },
                  { label: 'RegNo', val: visibleShowcase.reg },
                  { label: 'Expiry', val: visibleShowcase.exp },
                ].map((item, i) => (
                  <div key={i} className="meta-item-glass">
                    <span className="m-label">{item.label}</span>
                    <span className="m-val">{item.val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isFullscreenMap && (
        <div className="fullscreen-map-overlay">
          <div className="fs-map-sidebar">
            <div className="fs-sidebar-header">
              <div>
                <h3>FLEET RECON</h3>
                <span>{allFleetVehicles.length} units detected</span>
              </div>
              <div className="fs-minimize-circle" onClick={() => { setIsFullscreenMap(false); setFsSelectedPos(null); }}>
                <Minimize2 size={20} />
              </div>
            </div>

            <div className="fs-stats-row">
              <div className="fs-stat-pill online">
                <div className="p-dot g"></div>
                <span>{allFleetVehicles.filter(v => v.status === 'ONLINE').length} ONLINE</span>
              </div>
              <div className="fs-stat-pill offline">
                <div className="p-dot r"></div>
                <span>{allFleetVehicles.filter(v => v.status !== 'ONLINE').length} OFFLINE</span>
              </div>
            </div>



            <div className="fs-search-container">
              <Search size={14} className="fs-s-icon" />
              <input
                type="text"
                placeholder="Search vehicle ID..."
                className="fs-s-input"
                value={fsSearchQuery}
                onChange={(e) => setFsSearchQuery(e.target.value)}
              />
            </div>

            <div className="fs-vehicle-scroll">
              {filteredFleet.map((v, i) => (
                <div
                  key={i}
                  className={`fs-v-item ${fsSelectedPos === v.pos ? 'active' : ''}`}
                  onClick={() => setFsSelectedPos(v.pos)}
                >
                  <div className="v-icon-square">
                    <img src={typeMap[v.type.toUpperCase()] || sedanImg} alt="" />
                  </div>
                  <div className="v-main-info">
                    <div className="v-reg-main">{v.registrationNumber}</div>
                    <div className="v-model-sub">{v.model} • {v.type}</div>
                  </div>
                  <div className={`v-status-indicator ${v.status === 'ONLINE' ? 'online' : ''}`}></div>
                </div>
              ))}
            </div>
          </div>

          <MapContainer
            center={visibleShowcase.pos}
            zoom={13}
            style={{ height: '100vh', width: '100vw', margin: 0, padding: 0 }}
            zoomControl={false}
          >
            <TileLayer key={mapTheme} {...tileLayers[mapTheme]} />
            <MapController
              center={fsSelectedPos || visibleShowcase.pos}
              zoom={fsSelectedPos ? 17 : 13}
              animate={!!fsSelectedPos}
            />

            {allFleetVehicles.map((v, idx) => (
              <Marker
                key={idx}
                position={v.pos}
                icon={L.divIcon({
                  className: 'custom-pulse-marker',
                  html: `
                    <div class="pulsing-core" style="background-color: ${v.status === 'ONLINE' ? '#22c55e' : 'var(--text-muted)'}"></div>
                    <div class="pulsing-ring" style="border-color: ${v.status === 'ONLINE' ? '#22c55e' : 'var(--text-muted)'}"></div>
                    <div class="marker-label">${v.registrationNumber}</div>
                  `,
                  iconSize: [0, 0],
                  iconAnchor: [0, 0]
                })}
              >
                <Popup className="premium-map-popup">
                  <div className="mini-map-popup-dark">
                    <div className="popup-header-v">
                      <strong>{v.registrationNumber}</strong>
                      <span className={`status-badge-mini ${v.status === 'ONLINE' ? 'on' : ''}`}>{v.status}</span>
                    </div>
                    <div className="popup-grid-details">
                      <div className="pg-item"><span>MODEL</span><strong>{v.model}</strong></div>
                      <div className="pg-item"><span>USAGE</span><strong>{v.totalKm} KM</strong></div>
                      <div className="pg-item"><span>TYPE</span><strong>{v.type}</strong></div>
                      <div className="pg-item"><span>LOCATION</span><strong>{v.pos[0].toFixed(4)}, {v.pos[1].toFixed(4)}</strong></div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

            <MapZoomControls />
            <div className="fs-bottom-theme-float">
              <MapCustomUI mapTheme={mapTheme} setMapTheme={setMapTheme} />
            </div>
          </MapContainer>
        </div>
      )}

      {/* Tabs Row */}
      <div className="vts-tabs-row">
        {tabs.map(tab => (
          <div
            key={tab}
            className={`vts-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </div>
        ))}
        <button
          className="refresh-dashboard-btn"
          onClick={handleRefresh}
          disabled={loading}
          title="Refresh Dashboard Data"
        >
          <RefreshCw size={18} className={loading ? 'spinning-slow' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="tab-content-area">
        {renderTabContent()}
      </div>

      {toast.show && (
        <div className={`vts-dash-alert ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      <style>{`
        .vts-dashboard-wrapper {
          padding: 24px;
          background-color: var(--bg-main);
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          color: var(--text-main);
        }

        .fade-in {
          animation: fadeIn 0.4s ease-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .slide-in-right {
          animation: slideInRight 0.7s cubic-bezier(0.23, 1, 0.32, 1);
        }
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(100px); }
          to { opacity: 1; transform: translateX(0); }
        }

        /* Generic Card Styling */
        .vts-card {
           background: var(--bg-card);
           padding: 20px;
           margin-bottom: 24px;
           border: 1px solid var(--border);
           border-radius: 16px;
        }

        .vts-top-row {
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 24px;
          margin-bottom: 30px;
        }

        .vehicle-showcase-container {
           padding: 0;
           margin-bottom: 24px;
           overflow: visible;
        }

        .vehicle-card-content {
           display: flex;
           gap: 40px;
           width: 100%;
        }

        .car-section {
          flex: 1;
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: visible;
        }

        .vehicle-live-status-pill {
           position: absolute;
           top: 10px;
           left: 10px;
           background: var(--bg-card);
           padding: 6px 14px;
           border-radius: 20px;
           display: flex;
           align-items: center;
           gap: 8px;
           box-shadow: 0 4px 12px rgba(0,0,0,0.06);
           z-index: 15;
           border: 1px solid var(--border);
        }

        .status-txt {
           font-size: 11px;
           font-weight: 800;
           text-transform: uppercase;
           letter-spacing: 0.5px;
           color: var(--text-main);
        }

        .live-pulse {
           width: 8px;
           height: 8px;
           border-radius: 50%;
           animation: pulse-status 2s infinite;
        }

        @keyframes pulse-status {
           0% { transform: scale(0.9); opacity: 0.8; }
           50% { transform: scale(1.1); opacity: 1; }
           100% { transform: scale(0.9); opacity: 0.8; }
        }

        .vehicle-showcase-wrapper {
          width: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .vehicle-dots {
          display: flex;
          gap: 7px;
          margin-top: 15px;
          z-index: 10;
        }

        .v-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--border);
          cursor: pointer;
          transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.05);
        }

        .v-dot.active {
          background: var(--text-main);
          width: 15px;
          border-radius: 4px;
          box-shadow: 0 4px 10px rgba(0,0,0,0.12);
        }

        .car-image-main {
          width: 100%;
          max-width: 680px;
          height: 360px;
          object-fit: contain;
          margin-bottom: 5px;
          margin-top: -35px;
          transition: transform 0.4s ease, opacity 0.6s ease-in-out;
          filter: contrast(1.05) brightness(1.02);
          mix-blend-mode: multiply;
        }

        [data-theme='dark'] .car-image-main {
          mix-blend-mode: normal;
          filter: contrast(1.1) brightness(0.9);
        }

        .car-image-main.big-car {
          transform: scale(1.4);
        }

        .gauges-vertical-stack {
          width: 130px;
          display: flex;
          flex-direction: column;
          gap: 20px;
          justify-content: center;
        }

        .svg-gauge-box {
          position: relative;
          width: 80px;
          height: 80px;
          margin: 0 auto;
        }

        .v-gauge-svg {
          transform: rotate(-90deg);
        }

        .v-gauge-text {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          display: flex;
          flex-direction: column;
          align-items: center;
          line-height: 1;
        }

        .v-gauge-text strong { font-size: 14px; font-weight: 800; color: var(--text-main); }
        .v-gauge-text span { font-size: 8px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; margin-top: 2px; white-space: nowrap; }

        /* Map Card - Premium UI */
        .map-card-premium {
          padding: 0 !important;
          overflow: hidden;
          background: var(--bg-card);
          border-radius: 16px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.1);
        }

        .map-container-wrapper {
          width: 100%;
          background: #000;
        }

        .map-badge-glass {
          position: absolute;
          top: 20px;
          right: 20px;
          z-index: 1000;
          background: rgba(15, 23, 42, 0.75);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 10px 18px;
          border-radius: 14px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        }

        .live-status {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .status-dot-pulse {
          width: 8px;
          height: 8px;
          background: #ef4444;
          border-radius: 50%;
          box-shadow: 0 0 10px #ef4444;
          animation: pulse-red-premium 1.5s infinite;
        }

        @keyframes pulse-red-premium {
          0% { transform: scale(0.9); opacity: 0.8; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(0.9); opacity: 0.8; }
        }

        .status-text {
          font-size: 9px;
          font-weight: 800;
          color: var(--text-muted);
          letter-spacing: 1px;
        }

        .vehicle-id-main {
          font-size: 14px;
          font-weight: 700;
          color: #ffffff;
        }

        /* Metadata Overlay Panel */
        .map-metadata-panel {
          position: absolute;
          bottom: 20px;
          left: 20px;
          right: 20px;
          z-index: 1000;
        }

        .meta-grid-glass {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
          background: rgba(15, 23, 42, 0.75);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 14px;
          border-radius: 14px;
          box-shadow: 0 4px 30px rgba(0,0,0,0.4);
        }

        .meta-item-glass {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .meta-item-glass .m-label {
          font-size: 9px;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .meta-item-glass .m-val {
          font-size: 13px;
          font-weight: 700;
          color: #ffffff;
        }

        /* Marker Styling */
        .custom-pulse-marker {
          position: relative;
        }

        .pulsing-core {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 2px solid #fff;
          position: absolute;
          top: -7px;
          left: -7px;
          z-index: 2;
          box-shadow: 0 0 15px rgba(0,0,0,0.5);
        }

        .pulsing-ring {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 2px solid;
          position: absolute;
          top: -17px;
          left: -17px;
          animation: ring-expand 2s infinite cubic-bezier(0.165, 0.84, 0.44, 1);
          z-index: 1;
        }

        .marker-label {
           position: absolute;
           top: 15px;
           left: 50%;
           transform: translateX(-50%);
           background: rgba(0,0,0,0.85);
           color: white;
           padding: 3px 10px;
           border-radius: 8px;
           font-size: 9px;
           font-weight: 800;
           white-space: nowrap !important;
           border: 1px solid rgba(255,255,255,0.15);
           letter-spacing: 0.5px;
           box-shadow: 0 4px 10px rgba(0,0,0,0.3);
           line-height: 1;
        }

        @keyframes ring-expand {
          0% { transform: scale(0.5); opacity: 0.8; }
          100% { transform: scale(1.5); opacity: 0; }
        }

        .map-zoom-controls {
          position: absolute;
          right: 20px;
          bottom: 100px; /* Above the meta panel */
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 1000;
        }

        .zoom-btn {
          width: 36px;
          height: 36px;
          background: rgba(15, 23, 42, 0.75);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 10px;
          color: white;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .zoom-btn:hover {
          background: var(--primary);
          border-color: var(--primary);
        }

        .map-zoom-controls-inner {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .map-theme-selector {
          display: flex;
          gap: 5px;
          background: rgba(15, 23, 42, 0.75);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 5px;
          border-radius: 10px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        }

        .theme-btn {
          padding: 5px 12px;
          border: none;
          background: transparent;
          color: var(--text-muted);
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          border-radius: 6px;
          transition: all 0.2s;
        }

        .theme-btn.active {
          background: var(--primary);
          color: var(--bg-card);
        }

        .mini-map-popup-dark {
          background: #0f172a;
          color: white;
          padding: 5px;
        }

        .mini-map-popup-dark strong { display: block; margin-bottom: 4px; color: var(--primary); }
        .popup-speed { font-size: 14px; font-weight: 800; }
        .popup-status { font-size: 11px; color: var(--text-muted); }

        .leaflet-popup-content-wrapper {
          background: #0f172a !important;
          color: white !important;
          border-radius: 12px !important;
          border: 1px solid rgba(255,255,255,0.1);
        }
        .leaflet-popup-tip {
          background: #0f172a !important;
        }





        /* Tabs */
        .vts-tabs-row {
           display: flex;
           gap: 32px;
           margin-bottom: 32px;
           padding-left: 0;
           align-items: center;
        }

        .vts-tab {
           padding: 8px 0;
           font-weight: 500;
           font-size: 15px;
           color: var(--text-muted);
           background: transparent;
           position: relative;
           cursor: pointer;
           transition: all 0.2s ease;
        }

        .vts-tab:hover { color: var(--text-main); }
        .vts-tab.active {
           color: var(--text-main);
           font-weight: 700;
        }
        .vts-tab.active::after {
           content: '';
           position: absolute;
           bottom: 0;
           left: 0;
           width: 100%;
           height: 3px;
           background: var(--primary);
           border-radius: 100px;
           box-shadow: 0 2px 8px rgba(59, 130, 246, 0.4);
        }
        
        .refresh-dashboard-btn {
           margin-left: auto;
           display: flex;
           align-items: center;
           gap: 8px;
           padding: 6px 16px;
           border-radius: 12px;
           background: var(--bg-card);
           border: 1px solid var(--border);
           color: var(--text-muted);
           font-weight: 700;
           font-size: 13px;
           cursor: pointer;
           transition: all 0.2s;
        }
        
        .refresh-dashboard-btn:hover:not(:disabled) {
           border-color: var(--primary);
           color: var(--primary);
           background: var(--bg-main);
        }
        
        .refresh-dashboard-btn:disabled {
           opacity: 0.6;
           cursor: not-allowed;
        }

        .spinning-slow {
           animation: spin 2s linear infinite;
        }

        @keyframes spin {
           to { transform: rotate(360deg); }
        }

        /* Unique Dashboard Alerts - Compact and Top Right */
        .vts-dash-alert {
           position: fixed;
           top: 24px;
           right: 24px;
           display: flex;
           align-items: center;
           gap: 10px;
           padding: 10px 18px;
           border-radius: 10px;
           background: #1e293b;
           color: white;
           box-shadow: 0 10px 20px rgba(0,0,0,0.25);
           z-index: 99999;
           animation: slideInRightToast 0.4s cubic-bezier(0.23, 1, 0.32, 1);
           font-weight: 700;
           font-size: 13px;
           width: auto !important;
           height: auto !important;
           min-width: 200px;
           max-width: 320px;
        }

        .vts-dash-alert.success { border-left: 4px solid #22c55e; }
        .vts-dash-alert.error { border-left: 4px solid #ef4444; }

        @keyframes slideInRightToast {
          from { transform: translateX(50px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        /* Inner Dashboard Cards Grid */
        .vts-grid-2-col {
           display: grid;
           grid-template-columns: 1fr 1fr;
           gap: 24px;
           margin-bottom: 40px;
        }

        .vts-card {
           background: var(--bg-card);
           border-radius: 20px;
           padding: 24px;
           border: 1px solid var(--border);
           box-shadow: var(--card-shadow);
        }

        .card-header-flex {
           display: flex;
           justify-content: space-between;
           align-items: flex-start;
           margin-bottom: 20px; /* Reduced from 24px */
        }

        .card-title-bold { font-size: 16px; font-weight: 700; margin: 0; color: var(--text-main); } /* Reduced from 18px */
        .card-subtitle-soft { font-size: 12px; color: var(--text-muted); margin-top: 2px; } /* Reduced from 13px */

        .vts-outline-btn {
           background: var(--bg-card);
           border: 1px solid var(--border);
           padding: 6px 14px; /* Reduced from 8px 16px */
           border-radius: 8px;
           font-size: 12px;
           font-weight: 600;
           color: var(--text-muted);
           cursor: pointer;
           transition: all 0.2s;
        }
        .vts-outline-btn:hover { border-color: var(--primary); color: var(--primary); }

        .vts-table-wrapper { 
           margin-top: 5px; 
           max-height: 400px; /* Rough estimate for 5 rows of stacked text */
           overflow-y: auto;
           padding-right: 5px;
        }

        /* Customize scrollbar */
        .vts-table-wrapper::-webkit-scrollbar { width: 4px; }
        .vts-table-wrapper::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

        .vts-flat-table { width: 100%; border-collapse: collapse; }
        .vts-flat-table thead { position: sticky; top: 0; background: var(--bg-card); z-index: 5; } /* Sticky header for scrollable table */
        .vts-flat-table th { text-align: left; padding: 10px 8px; font-size: 10px; color: var(--text-muted); font-weight: 700; border-bottom: 1px solid var(--border); }
        .vts-flat-table td { padding: 12px 8px; border-bottom: 1px solid var(--border); vertical-align: middle; }

        .trip-id-cell { font-weight: 700; font-size: 13px; color: var(--primary); line-height: 1.2; }
        .vehicle-cell { font-weight: 600; font-size: 13px; color: var(--text-main); line-height: 1.3; white-space: nowrap; }
        .speed-cell { font-size: 12px; color: var(--text-muted); line-height: 1.2; }
        .distance-cell { font-weight: 700; font-size: 13px; color: var(--text-muted); }

        /* Health Chart styles */
        .health-stat-section { display: flex; align-items: center; gap: 25px; margin-bottom: 20px; }
        .donut-box { width: 100px; height: 100px; position: relative; }
        .health-donut { width: 100%; height: 100%; transform: rotate(-90deg); }
        .ring-base { fill: none; stroke: var(--border); stroke-width: 10; }
        .ring-green { fill: none; stroke: #10b981; stroke-width: 10; stroke-dasharray: 251; stroke-linecap: round; }
        .ring-orange { fill: none; stroke: #f59e0b; stroke-width: 10; stroke-dasharray: 251; stroke-linecap: round; }
        .ring-red { fill: none; stroke: #ef4444; stroke-width: 10; stroke-dasharray: 251; stroke-linecap: round; }
        .donut-num { font-size: 22px; font-weight: 800; text-anchor: middle; fill: var(--text-main); transform: rotate(90deg); transform-origin: center; } /* Reduced from 24px */
        .donut-lbl { font-size: 9px; text-anchor: middle; fill: var(--text-muted); transform: rotate(90deg); transform-origin: center; } /* Reduced from 10px */

        .health-legend { display: flex; flex-direction: column; gap: 8px; }
        .leg-item { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--text-muted); width: 120px; }
        .leg-item strong { margin-left: auto; color: var(--text-main); }
        .dot { width: 10px; height: 10px; border-radius: 50%; }
        .dot.g { background: #10b981; }
        .dot.o { background: #f59e0b; }
        .dot.r { background: #ef4444; }

        .health-device-list { display: flex; flex-direction: column; gap: 12px; }
        .h-device-row { display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border); padding-top: 12px; }
        .h-dev-id { font-weight: 700; font-size: 13px; color: #8b5cf6; } 
        .h-dev-plate { font-size: 10px; color: var(--text-muted); font-weight: 600; }
        .h-device-progress { flex: 1; max-width: 180px; display: flex; align-items: center; gap: 12px; }
        .h-bar-bg { flex: 1; height: 5px; background: var(--bg-main); border-radius: 10px; overflow: hidden; }
        .h-bar-fill { height: 100%; border-radius: 10px; }
        .h-bar-fill.offline { background: var(--text-muted); }
        .h-pct { font-weight: 700; font-size: 12px; min-width: 30px; text-align: right; }
        .h-status { font-size: 10px; color: var(--text-muted); font-weight: 600; min-width: 60px; text-align: right; }

        /* Profile/User Specific Styles */
        .vdb-user-full-view {
           display: flex;
           flex-direction: column;
        }

        .vts-clean-card { width: 100%; }
        .live-vehicles-card { width: 100%; box-sizing: border-box; }
        .alt-bg { background: var(--bg-card); padding: 25px; border-radius: 12px; border: 1px solid var(--border); margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.01); width: 100%; }

        .vts-grid-profile-row {
           display: grid;
           grid-template-columns: 1fr 2fr;
           width: 100%;
           gap: 24px;
           margin-top: 5px;
        }

        .activity-chart-container {
           margin-top: 20px;
           position: relative;
        }

        .chart-focus-info {
           position: absolute;
           top: 0;
           left: 0;
           display: flex;
           flex-direction: column;
        }
        .info-label { font-size: 11px; color: var(--text-muted); font-weight: 500; }
        .info-value { font-size: 20px; font-weight: 800; color: var(--text-main); margin-top: 4px; }

        .wave-svg-box { margin-top: 60px; }
        .wave-svg { width: 100%; height: auto; }
        .wave-path { fill: url(#waveGradient); stroke: #3b82f6; stroke-width: 2; opacity: 0.1; }
        /* Simple solid color fill for wave for consistency */
        .wave-path { fill: var(--primary); stroke: var(--primary); stroke-width: 1.5; opacity: 0.05; }
        .point { fill: var(--primary); stroke: var(--bg-card); stroke-width: 2; }

         .chart-dates {
            display: flex;
            justify-content: space-between;
            margin-top: 15px;
            font-size: 12px;
            color: var(--text-muted);
            font-weight: 600;
         }

        .rs-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }

        .rs-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
        .rs-user-label { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; }
        .mini-user-avatar { width: 24px; height: 24px; border-radius: 50%; }

        .rs-sub-title { font-size: 15px; font-weight: 700; color: var(--text-main); margin: 0 0 15px 0; }

        .reminder-list { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
        .reminder-item-box { padding: 12px; border-left: 3px solid #3b82f6; background: #fdfdfd; }
        .rem-val { font-size: 15px; font-weight: 800; color: #3b82f6; }
        .rem-date { font-size: 11px; color: var(--text-muted); margin-top: 3px; }

        .rs-footer { margin-top: 25px; display: flex; gap: 12px; }
        .vts-mini-btn { background: var(--border); border: none; padding: 6px 15px; border-radius: 4px; font-size: 12px; font-weight: 700; color: var(--text-muted); cursor: pointer; }

        .services-chart-flex { display: flex; align-items: center; gap: 30px; margin-top: 30px; }
        .services-donut-box { width: 120px; height: 120px; transform: rotate(-90deg); }
        .last-checkin { font-size: 15px; color: var(--text-muted); line-height: 1.5; }
        .last-checkin strong { color: var(--text-main); font-weight: 800; }
        .rs-learn-btn { margin-top: 15px; background: #1d4ed8; color: white; border: none; padding: 10px 24px; border-radius: 6px; font-weight: 600; cursor: pointer; }

        /* Driver Bar New Styling with Dividers */
         .vdb-dashboard-combined, .vdb-user-full-view {
            width: 100%;
            padding: 0 0 30px 0;
            box-sizing: border-box;
         }

        .vts-driver-bar-new {
           display: flex;
           justify-content: space-between;
           align-items: center;
           padding: 15px 0;
           margin-bottom: 25px;
           border-top: 1px solid var(--border);
           width: 100%;
           gap: 10px;
        }

        .vdb-profile-section {
           display: flex;
           gap: 15px;
           padding-right: 30px;
        }

        .vdb-avatar {
           width: 70px;
           height: 70px;
           border-radius: 50%;
           object-fit: cover;
           background: var(--border);
        }

        .vdb-main-name {
           font-size: 18px;
           font-weight: 700;
           display: flex;
           align-items: center;
           gap: 8px;
           color: var(--text-main);
        }

        .vdb-icon-inline { color: var(--text-muted); }

        .vdb-sub-name {
           font-size: 14px;
           color: var(--text-muted);
           margin-top: 4px;
        }
        .vdb-sub-name strong { color: var(--text-main); font-weight: 600; }

        .vdb-badge-row {
           display: flex;
           gap: 10px;
           margin-top: 15px;
        }

        .vdb-badge {
           font-size: 11px;
           font-weight: 700;
           padding: 6px 12px;
           border-radius: 6px;
           background: var(--bg-main);
           color: var(--primary);
        }

        .vdb-delete-icon:hover { color: #ef4444; } 

        .v-name-bold { font-weight: 800; color: var(--text-main); font-size: 14px; white-space: nowrap; display: block; } .v-owner-soft { font-size: 11px; color: var(--text-muted); display: block; } 

        

        .vdb-stats-section {
           display: flex;
           gap: 30px;
           flex: 1;
           justify-content: center;
           border-left: 1px solid var(--border);
           border-right: 1px solid var(--border);
           padding: 0 20px;
           margin: 0 20px;
        }

        .vdb-stat-col {
           display: flex;
           flex-direction: column;
           gap: 12px;
        }

        .vdb-stat-item {
           font-size: 14px;
           color: var(--text-muted);
           white-space: nowrap;
        }
        .vdb-stat-item strong { color: var(--text-main); font-weight: 800; margin-left: 5px; }

        .vdb-info-card {
           width: 280px;
           background: transparent;
        }

        .vdb-info-header {
           padding: 5px 20px 15px 20px;
           display: flex;
           justify-content: space-between;
           align-items: center;
           font-weight: 700;
           font-size: 15px;
           color: var(--text-main);
        }

        .vdb-add-btn {
           background: #ffffff;
           color: var(--text-muted);
           padding: 6px 20px;
           border-radius: 4px;
           border: 1px solid var(--border);
           font-weight: 700;
           font-size: 14px;
           cursor: pointer;
        }

        .vdb-badge {
           font-size: 11px;
           font-weight: 700;
           padding: 6px 12px;
           border-radius: 4px;
           background: #ffffff;
           color: var(--text-muted);
           border: 1px solid var(--border);
        }

        .vdb-info-header {
           padding: 15px 20px;
           display: flex;
           justify-content: space-between;
           align-items: center;
           font-weight: 700;
           font-size: 15px;
        }

        .vdb-add-btn {
           background: var(--primary);
           color: var(--bg-card);
           padding: 10px 25px;
           border-radius: 10px;
           border: none;
           font-weight: 700;
           font-size: 14px;
           cursor: pointer;
           box-shadow: 0 4px 10px rgba(0,0,0,0.2);
        }

        .vdb-info-list {
           border-top: 1px solid var(--border);
        }

        .vdb-info-row {
           padding: 15px 20px;
           display: flex;
           justify-content: space-between;
           align-items: center;
           border-bottom: 1px solid var(--border);
        }
        .vdb-info-row:last-child { border-bottom: none; }

        /* Profile Row - Exactly like the image split */
        .vts-profile-row-exact {
           grid-column: span 2;
           display: grid;
           grid-template-columns: 1fr 2.2fr; /* Precision ratio */
           gap: 24px;
           width: 100%;
        }

        .vdb-info-text strong { display: block; font-size: 14px; color: var(--text-main); }
        .vdb-info-text span { font-size: 11px; color: var(--text-muted); }
        .vdb-info-meta {
           font-size: 12px;
           font-weight: 600;
           color: var(--text-main);
           display: flex;
           align-items: center;
           gap: 10px;
        }
        .vdb-delete-icon { color: var(--text-muted); cursor: pointer; transition: color 0.2s; }
        .vdb-delete-icon:hover { color: #ef4444; } 

        .v-name-bold { font-weight: 800; color: var(--text-main); font-size: 14px; white-space: nowrap; display: block; } .v-owner-soft { font-size: 11px; color: var(--text-muted); display: block; } 

        

        /* Vehicle Icon Styles */
        .v-cell-flex {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .v-mini-icon-box {
          width: 38px;
          height: 38px;
          background: var(--bg-main);
          border-radius: 10px;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border: 1px solid var(--border);
        }

        .v-mini-icon-box.h-small {
          width: 32px;
          height: 32px;
          border-radius: 8px;
        }

        .v-mini-icon-box img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .h-dev-text {
          display: flex;
          flex-direction: column;
          gap: 1px;
        }

        .v-cell-text {
          line-height: 1.3;
        }

        @keyframes drawLine {
          from { stroke-dashoffset: 1000; }
          to { stroke-dashoffset: 0; }
        }

        .activity-line-anim {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: drawLine 2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        .activity-chart-wrapper::-webkit-scrollbar-thumb {
          background: var(--border);
          border-radius: 10px;
        }

        /* Full Screen Map Overlay - Advanced level UI */
        .fullscreen-map-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          z-index: 9999;
          background: #0f172a;
          display: flex;
          animation: mapFadeIn 0.4s cubic-bezier(0.23, 1, 0.32, 1);
        }

        .fs-map-sidebar {
           width: 360px;
           height: 100%;
           background: rgba(15, 23, 42, 0.85);
           backdrop-filter: blur(25px);
           z-index: 10002;
           border-right: 1px solid rgba(255,255,255,0.08);
           display: flex;
           flex-direction: column;
           padding: 30px;
           box-shadow: 20px 0 50px rgba(0,0,0,0.3);
           position: relative;
        }

        .fs-sidebar-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
        .fs-sidebar-header h3 { color: white; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 1px; }
        .fs-sidebar-header span { color: var(--text-muted); font-size: 12px; font-weight: 600; }

        .fs-minimize-circle {
           width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.05); color: white;
           display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s;
        }
        .fs-minimize-circle:hover { background: var(--primary); transform: scale(1.1); }

        .fs-stats-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
        .fs-stat-pill { 
           padding: 12px; border-radius: 14px; background: rgba(255,255,255,0.03); 
           display: flex; align-items: center; gap: 10px; border: 1px solid rgba(255,255,255,0.05);
        }
        .fs-stat-pill span { color: white; font-size: 11px; font-weight: 800; }
        .p-dot { width: 8px; height: 8px; border-radius: 50%; }
        .p-dot.g { background: #22c55e; box-shadow: 0 0 10px #22c55e; }
        .p-dot.r { background: #ef4444; box-shadow: 0 0 10px #ef4444; }

        .fs-search-container {
           background: rgba(0,0,0,0.2); border-radius: 10px; padding: 8px 14px; 
           display: flex; align-items: center; gap: 10px; border: 1px solid rgba(255,255,255,0.1);
           margin-bottom: 20px;
        }
        .fs-s-icon { color: var(--text-muted); }
        .fs-s-input { 
           background: transparent; border: none; color: white; font-size: 13px; width: 100%; outline: none; 
        }

        .fs-vehicle-scroll { flex: 1; overflow-y: auto; padding-right: 5px; }
        .fs-vehicle-scroll::-webkit-scrollbar { width: 4px; }
        .fs-vehicle-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }

        .fs-v-item {
           padding: 10px 14px; border-radius: 12px; background: rgba(255,255,255,0.02);
           margin-bottom: 8px; display: flex; align-items: center; gap: 14px;
           cursor: pointer; transition: all 0.2s; border: 1px solid transparent;
        }
        .fs-v-item:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.1); transform: translateX(5px); }
        .fs-v-item.active { background: rgba(59, 130, 246, 0.15); border-color: rgba(59, 130, 246, 0.4); border-left: 3px solid var(--primary); }
        
        .v-icon-square {
           width: 36px; height: 36px; border-radius: 10px; background: rgba(255,255,255,0.05);
           padding: 4px; display: flex; align-items: center; justify-content: center;
        }
        .v-icon-square img { width: 100%; object-fit: contain; }

        .v-main-info { flex: 1; overflow: hidden; }
        .v-reg-main { color: white; font-weight: 700; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .v-model-sub { color: var(--text-muted); font-size: 10px; font-weight: 600; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        .v-status-indicator { width: 6px; height: 6px; border-radius: 50%; background: var(--text-muted); }
        .v-status-indicator.online { background: #22c55e; box-shadow: 0 0 8px #22c55e; }

        .fs-bottom-theme-float {
           position: absolute;
           top: 10px;
           left: 30px;
           z-index: 10001;
        }

        .fs-bottom-theme-float .map-theme-selector {
           position: relative;
           padding: 4px;
           background: rgba(15, 23, 42, 0.75); 
           backdrop-filter: blur(14px);
           border: 1px solid rgba(255,255,255,0.1);
           border-radius: 12px;
           display: flex;
           gap: 2px;
        }
        
        .fs-bottom-theme-float .theme-btn {
           padding: 6px 14px;
           font-size: 11px;
           font-weight: 800;
           border-radius: 8px;
           border: none;
           background: transparent;
           color: var(--text-muted);
           cursor: pointer;
           transition: all 0.2s;
        }
        
        .fs-bottom-theme-float .theme-btn.active {
           background: var(--primary);
           color: white;
           box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        }

        /* Reposition Zoom Controls */
        .custom-map-controls {
           top: 30px !important;
           right: 30px !important;
           transform: none !important;
        }

        /* Premium Popups */
        .premium-map-popup .leaflet-popup-content-wrapper {
           background: rgba(15, 23, 42, 0.9) !important;
           backdrop-filter: blur(15px);
           border: 1px solid rgba(255,255,255,0.1);
           border-radius: 20px !important;
           width: 240px;
        }
        .popup-header-v { 
           display: flex; justify-content: space-between; align-items: center; 
           padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.08);
           margin-bottom: 12px;
        }
        .status-badge-mini { 
           font-size: 9px; padding: 3px 8px; border-radius: 100px;
           background: rgba(0,0,0,0.3); color: var(--text-muted); font-weight: 800;
        }
        .status-badge-mini.on { color: #22c55e; }

        .popup-grid-details { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .pg-item span { display: block; font-size: 9px; color: var(--text-muted); font-weight: 800; letter-spacing: 0.5px; }
        .pg-item strong { display: block; font-size: 12px; color: white; margin-top: 2px; }

        @keyframes mapFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

          border-radius: 12px;
        }
        .activity-chart-wrapper::-webkit-scrollbar-thumb:hover {
          background: var(--primary);
        }

        /* Modern Pagination Styles */
        .vts-pagination-row {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 12px;
          margin-top: 30px;
          padding: 20px 0;
        }
        .pag-box {
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: white;
          border: 1px solid var(--border);
          border-radius: 10px;
          color: #475569;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        }
        .pag-box:hover:not(.disabled) {
          background: var(--bg-main);
          border-color: var(--text-muted);
          color: var(--text-main);
          transform: translateY(-1px);
        }
        .pag-box.active {
          background: var(--primary);
          color: var(--bg-card);
          border-color: var(--primary);
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
        }
        .pag-box.disabled {
          opacity: 0.4;
          cursor: not-allowed;
          background: var(--border);
        }
        .pag-arrow {
          color: var(--text-muted);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* Final Fix for Registration Visibility */
        .popup-header-v strong {
           color: #ffffff !important;
           font-size: 14px !important;
           font-weight: 800 !important;
           display: inline-block !important;
           white-space: nowrap !important;
           min-width: 50px !important;
        }

      `}</style>
    </div>
  );
};

export default Tracking;
