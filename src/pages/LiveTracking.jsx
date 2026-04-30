import React, { useState, useEffect } from 'react';
import {
  PlusSquare,
  MinusSquare,
  Locate,
  Maximize,
  Minimize,
  Search,
  Filter,
  Navigation,
  Activity,
  X,
  Battery,
  Signal,
  Clock,
  MapPin,
  Cpu
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import ReactDOMServer from 'react-dom/server';

import sedanImg from '../assets/dashboard/sedan.png';
import bikeImg from '../assets/dashboard/bike.png';
import truckImg from '../assets/dashboard/truck.png';
import autoImg from '../assets/dashboard/auto.png';
import suvImg from '../assets/dashboard/suv.png';
import { getFleetPulseAnalytics, getAllVehicles } from '../api/api';
import { useSocket } from '../context/SocketProvider';

const MapController = ({ center, zoom, isFullscreen }) => {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom || 15);
    }
  }, [center, zoom, map]);

  useEffect(() => {
    setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }, [isFullscreen, map]);

  return null;
};

// Unified Image Getter
export const getVehicleImage = (type) => {
  switch (type?.toLowerCase()) {
    case 'sedan': case 'car': return sedanImg;
    case 'bike': return bikeImg;
    case 'truck': return truckImg;
    case 'auto': case 'rickshaw': return autoImg;
    case 'suv': return suvImg;
    default: return sedanImg;
  }
};

// Custom Marker Component to be rendered as Leaflet DivIcon
const VehicleMarker = ({ vehicle, isSelected }) => {
  // Direction handling (rotation)
  const rotation = vehicle.course || 0;

  const html = ReactDOMServer.renderToString(
    <div className={`custom-marker-container ${isSelected ? 'selected' : ''}`}>
      <div className={`marker-icon-wrapper ${vehicle.status}`} style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 0.5s ease' }}>
        <img
          src={getVehicleImage(vehicle.type)}
          alt={vehicle.type}
          style={{ width: '85%', height: 'auto' }}
        />
        <div className={`marker-status-indicator ${vehicle.status}`}></div>
      </div>
      {vehicle.status === 'moving' && <div className="marker-pulse"></div>}
      <div className="marker-label-v">{vehicle.id}</div>
    </div>
  );

  return L.divIcon({
    className: 'custom-div-icon',
    html: html,
    iconSize: [60, 60],
    iconAnchor: [30, 30],
  });
};

const LiveTracking = ({ focusedVehicleId, setFocusedVehicleId, theme }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mapCenter, setMapCenter] = useState([20.5937, 78.9629]);
  const [mapZoom, setMapZoom] = useState(5);
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);
  const [pulseData, setPulseData] = useState(null);
  const [mapTheme, setMapTheme] = useState('Voyager');
  const [statusFilter, setStatusFilter] = useState('moving');
  const [userLocation, setUserLocation] = useState(null);

  const { fleetStatus } = useSocket();

  useEffect(() => {
    setMapTheme('Voyager');
  }, [theme]);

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

  // Single Vehicle Update Listener (Effect-based merge)
  useEffect(() => {
    if (!fleetStatus || Object.keys(fleetStatus).length === 0) return;

    // Log the high-frequency broadcast for verification
    const logTime = new Date().toLocaleString();
    console.log(`${logTime} [LiveTracking]: 🛰️ Received High-Frequency Move | Total Updated: ${Object.keys(fleetStatus).length}`);

    setVehicles((prev) => {
      // Find what updated
      if (prev.length === 0) return prev;

      // Map the previous vehicles and update the ones that have new socket data
      return prev.map((v) => {
        // Find if this vehicle has an update in fleetStatus
        const update = fleetStatus[v.deviceId];
        if (update) {
          return {
            ...v,
            pos: [update.latitude, update.longitude],
            speed: update.speed?.toFixed(1) || '0.0',
            status: update.status?.toLowerCase() === 'online' ? (Number(update.speed || 0) > 0 ? 'moving' : 'stopped') : 'offline',
            battery: update.battery_level ? `${update.battery_level}%` : v.battery,
            signal: (update.signal_strength || 0) >= 4 ? 'strong' : (update.signal_strength || 0) >= 2 ? 'medium' : 'weak',
            signalVal: update.signal_strength || 0,
            lastSeen: update.timestamp ? new Date(update.timestamp).toLocaleTimeString() : v.lastSeen,
            course: update.course || 0,
            engineStatus: (update.engineStatus || 'ON'),
            trackerId: update.tracker_id || 'N/A',
            imei: update.imei || 'N/A',
            lat: update.latitude,
            lng: update.longitude,
            rawTimestamp: update.timestamp
          };
        }
        return v;
      });
    });
  }, [fleetStatus]);

  useEffect(() => {
    const fetchPulse = async () => {
      try {
        const [vehiclesResp, fleetPulseResp] = await Promise.all([
          getAllVehicles(),
          getFleetPulseAnalytics()
        ]);
        if (vehiclesResp && !vehiclesResp.error) {
          const mapped = (vehiclesResp.data || []).map(v => {
            const d = v.deviceId || {};
            const isOnline = d.status === 'ONLINE';
            const currentSpeed = Number(d.last_speed || 0);

            return {
              id: v.registrationNumber,
              deviceId: d._id || v._id,
              driver: v.model || 'Unknown Driver',
              status: isOnline ? (currentSpeed > 0 ? 'moving' : 'stopped') : 'offline',
              speed: d.last_speed !== undefined ? currentSpeed.toFixed(1) : '0.0',
              unit: 'km/h',
              pos: d.last_latitude ? [d.last_latitude, d.last_longitude] : [12.9716, 77.5946],
              plate: v.registrationNumber,
              type: v.type?.toLowerCase() || 'sedan',
              battery: d.battery_level !== undefined ? `${d.battery_level}%` : '---',
              fuel: d.fuel_level !== undefined ? `${d.fuel_level}%` : '---',
              signal: 'strong',
              signalVal: 5,
              lastSeen: d.lastSeen ? new Date(d.lastSeen).toLocaleTimeString() : 'N/A',
              course: d.last_course || 0,
              engineStatus: isOnline ? 'ON' : 'OFF',
              trackerId: d.tracker_id || 'N/A',
              imei: d.imei || 'N/A',
              lat: d.last_latitude,
              lng: d.last_longitude,
              rawTimestamp: d.lastSeen
            };
          });
          setVehicles(mapped);
        }
        if (fleetPulseResp && !fleetPulseResp.error) {
          setPulseData(fleetPulseResp.data);
        }
      } catch (err) {
        console.error("Error fetching vehicles in LiveTracking:", err);
      }
    };
    fetchPulse();
  }, []);

  const searchedVehicles = vehicles.filter(v =>
    v.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.driver.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: searchedVehicles.length,
    moving: searchedVehicles.filter(v => v.status === 'moving').length,
    stopped: searchedVehicles.filter(v => v.status === 'stopped').length,
    offline: searchedVehicles.filter(v => v.status === 'offline').length
  };

  useEffect(() => {
    if (focusedVehicleId && vehicles.length > 0) {
      const vehicle = vehicles.find(v => v.id === focusedVehicleId);
      if (vehicle) {
        handleSelectVehicle(vehicle);
      }
      setFocusedVehicleId(null);
    }
  }, [focusedVehicleId, vehicles]);

  const filteredVehicles = searchedVehicles.filter(v => statusFilter === 'all' || v.status === statusFilter);

  const handleSelectVehicle = (v) => {
    setSelectedVehicleId(v.id);
    setMapCenter(v.pos);
    setMapZoom(16);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div className={`live-tracking-layout fade-in ${isFullscreen ? 'lt-fullscreen' : ''}`}>
      {!isFullscreen && (
        <div className="lt-sidebar glass-sidebar">
          <div className="lt-sidebar-header">
            <h2 className="lt-title-heading">Fleet Tracker</h2>
            <div className="lt-stats-summary">
              <div className={`lt-stat-item clickable ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
                <span className="ls-val">{stats.total}</span>
                <span className="ls-lbl">All</span>
              </div>
              <div className={`lt-stat-item clickable ${statusFilter === 'moving' ? 'active' : ''} moving`} onClick={() => setStatusFilter('moving')}>
                <span className="ls-val">{stats.moving}</span>
                <span className="ls-lbl">Live</span>
              </div>
              <div className={`lt-stat-item clickable ${statusFilter === 'stopped' ? 'active' : ''} stopped`} onClick={() => setStatusFilter('stopped')}>
                <span className="ls-val">{stats.stopped}</span>
                <span className="ls-lbl">Idle</span>
              </div>
              <div className={`lt-stat-item clickable ${statusFilter === 'offline' ? 'active' : ''} offline`} onClick={() => setStatusFilter('offline')}>
                <span className="ls-val">{stats.offline}</span>
                <span className="ls-lbl">Off</span>
              </div>
            </div>
            <div className="lt-search-container">
              <Search size={18} className="search-ico" />
              <input
                type="text"
                placeholder="Search vehicles..."
                value={searchQuery}
                className="lt-search-input"
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="lt-sidebar-content">
            {filteredVehicles.map((v) => (
              <div
                key={v.id}
                className={`vehicle-track-card premium-card ${selectedVehicleId === v.id ? 'active' : ''}`}
                onClick={() => handleSelectVehicle(v)}
              >
                <div className="track-card-top">
                  <div className="v-identity">
                    <div className="v-type-icon">
                      <img src={getVehicleImage(v.type)} alt="" />
                    </div>
                    <div className="v-info">
                      <span className="v-id">{v.id}</span>
                      <span className="v-driver">{v.driver}</span>
                    </div>
                  </div>
                  <div className={`v-status-badge ${v.status}`}>
                    {v.status === 'moving' ? 'Live' : v.status === 'stopped' ? 'Idle' : 'Offline'}
                  </div>
                </div>
                <div className="track-card-bottom">
                  <div className="v-met">
                    <Activity size={12} />
                    <span>{v.speed} {v.unit}</span>
                  </div>
                  <div className="v-met">
                    <Battery size={12} />
                    <span>{v.battery}</span>
                  </div>
                  <div className="v-met">
                    <Clock size={12} />
                    <span>{v.lastSeen}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tracking-map-area">
        {isFullscreen && (
          <div className="fullscreen-overlay-header">
            <div className="v-id-fs">{selectedVehicle?.id || 'Overview'}</div>
            <button className="exit-fs-btn" onClick={toggleFullscreen}>Exit Fullscreen</button>
          </div>
        )}

        <div className="map-theme-switcher overlay-panel">
          {['Voyager', 'Hybrid'].map(t => (
            <button
              key={t}
              className={`theme-btn ${mapTheme === t ? 'active' : ''}`}
              onClick={() => setMapTheme(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }} zoomControl={false}>
          <TileLayer key={mapTheme} {...tileLayers[mapTheme]} />
          <MapController center={mapCenter} zoom={mapZoom} isFullscreen={isFullscreen} />
          {vehicles.map(v => (
            <Marker
              key={v.id}
              position={v.pos}
              icon={VehicleMarker({ vehicle: v, isSelected: selectedVehicleId === v.id })}
              eventHandlers={{ click: () => handleSelectVehicle(v) }}
            >
              <Popup className="premium-popup">
                <div className={`tracking-popup-premium ${v.status}`}>
                  <div className={`tp-header-v3 ${v.status}`}>
                    <span className="tp-id-v3">{v.id}</span>
                    <span className="tp-status-v3">{v.status === 'moving' ? 'LIVE' : v.status === 'stopped' ? 'IDLE' : 'OFFLINE'}</span>
                  </div>

                  <div className="tp-body-v3">
                    <div className="tp-row-v3">
                      <span className="tp-label-v3"><Cpu size={14} className="tp-ico-v3" /> ID</span>
                      <span className="tp-val-v3">{v.trackerId}</span>
                    </div>

                    <div className="tp-row-v3">
                      <span className="tp-label-v3"><Activity size={14} className="tp-ico-v3" /> Engine</span>
                      <span className={`tp-val-v3 ${v.engineStatus === 'ON' ? 'eng-on' : 'eng-off'}`}>{v.engineStatus}</span>
                    </div>

                    <div className="tp-row-v3">
                      <span className="tp-label-v3"><Battery size={14} className="tp-ico-v3" /> Battery</span>
                      <span className="tp-val-v3">{v.battery}</span>
                    </div>

                    <div className="tp-row-v3">
                      <span className="tp-label-v3"><Navigation size={14} className="tp-ico-v3" /> Telm</span>
                      <span className="tp-val-v3">{v.speed} km/h / {v.course}°</span>
                    </div>

                    <div className="tp-row-v3">
                      <span className="tp-label-v3"><MapPin size={14} className="tp-ico-v3" /> Loc</span>
                      <span className="tp-val-v3">{v.lat?.toFixed(6)}, {v.lng?.toFixed(6)}</span>
                    </div>
                  </div>

                  <div className="tp-footer-v3">
                    <span className="tp-time-label">UPDATED</span>
                    <span className="tp-time-val">{v.rawTimestamp ? new Date(v.rawTimestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' }) : 'N/A'}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {userLocation && (
            <Marker
              position={userLocation}
              icon={L.divIcon({
                className: 'user-location-marker',
                html: `
                  <div class="user-marker-pulse"></div>
                  <div class="user-marker-core"></div>
                `,
                iconSize: [24, 24],
                iconAnchor: [12, 12]
              })}
            >
              <Popup>
                <div style={{ fontWeight: '800', color: 'var(--primary)' }}>Your Current Location</div>
              </Popup>
            </Marker>
          )}
        </MapContainer>

        {selectedVehicle && (
          <div className="floating-detail-panel detail-panel-elite glass-panel">
            <X className="close-fd-btn" size={20} onClick={() => setSelectedVehicleId(null)} />

            {/* Section 1: Vehicle Identity */}
            <div className="fd-section-elite fd-identity-zone">
              <div className="fd-car-circle-elite">
                <img src={getVehicleImage(selectedVehicle.type)} className="fd-v-img-elite" alt="vehicle" />
              </div>
              <div className="fd-v-info-elite">
                <h3 className="fd-v-registration">{selectedVehicle.id}</h3>
                <p className="fd-v-model-text">{selectedVehicle.driver}</p>
                <div className="fd-v-plate-tag-elite">{selectedVehicle.plate}</div>
              </div>
            </div>

            {/* Section 2: Device Analytics */}
            <div className="fd-section-elite fd-device-zone">
              <div className="fd-id-row">
                <span className="fd-id-label">IMEI</span>
                <span className="fd-id-val">{selectedVehicle.imei}</span>
              </div>
              <div className="fd-id-row">
                <span className="fd-id-label">TRACKER ID</span>
                <span className="fd-id-val">{selectedVehicle.trackerId}</span>
              </div>
              <div className="fd-id-row">
                <span className="fd-id-label">TYPE</span>
                <span className="fd-id-val">{selectedVehicle.type?.toUpperCase()}</span>
              </div>
            </div>

            {/* Section 3: Live Metrics (Compressed) */}
            <div className="fd-section-elite fd-metrics-zone">
              <div className="fd-metric-box">
                <div className="met-top"><Activity size={14} className="met-ico" /> <span>SPEED</span></div>
                <div className="met-val">{selectedVehicle.speed} <span className="met-unit">km/h</span></div>
              </div>
              <div className="fd-metric-box">
                <div className="met-top"><Cpu size={14} className="met-ico" /> <span>ENGINE</span></div>
                <div className="met-val" style={{ color: selectedVehicle.engineStatus === 'ON' ? '#10b981' : '#ef4444' }}>{selectedVehicle.engineStatus}</div>
              </div>
              <div className="fd-metric-box">
                <div className="met-top"><Battery size={14} className="met-ico" /> <span>BATTERY</span></div>
                <div className="met-val">{selectedVehicle.battery}</div>
              </div>
              <div className="fd-metric-box">
                <div className="met-top"><Signal size={14} className="met-ico" /> <span>SIGNAL</span></div>
                <div className="met-val signal-strength-indicator">
                  <span className={`sig-${selectedVehicle.signal}`}>{selectedVehicle.signalVal}/5</span>
                </div>
              </div>
            </div>

            {/* Section 4: Control Actions */}
            <div className="fd-section-elite fd-actions-zone">
              <button className="fd-btn-elite secondary">Details</button>
              <button className="fd-btn-elite primary">Track Trip</button>
            </div>
          </div>
        )}

        <div className="map-overlay-controls vertical">
          <button className="ctrl-btn-premium" onClick={toggleFullscreen} title="Fullscreen">
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          <div className="ctrl-group">
            <button className="ctrl-btn-premium" onClick={() => setMapZoom(z => z + 1)}>+</button>
            <button className="ctrl-btn-premium" onClick={() => setMapZoom(z => z - 1)}>-</button>
          </div>
          <button className="ctrl-btn-premium" onClick={() => {
            if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (p) => {
                  const { latitude, longitude } = p.coords;
                  setMapCenter([latitude, longitude]);
                  setUserLocation([latitude, longitude]);
                  setMapZoom(16);
                },
                (err) => {
                  console.error("Geolocation error:", err);
                  let msg = "Unable to retrieve your location.";
                  if (err.code === 1) msg = "Location access denied. Please enable permissions in your browser.";
                  else if (err.code === 3) msg = "Location request timed out. Please try again.";
                  alert(msg);
                },
                { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 }
              );
            } else {
              alert("Geolocation is not supported by your browser.");
            }
          }} title="Current Location"><Locate size={18} /></button>
        </div>
      </div>

    </div>
  );
};

export default LiveTracking;
