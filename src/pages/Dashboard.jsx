import React, { useState, useEffect, useRef } from 'react';
import autoImg from '../assets/dashboard/auto.png';
import bikeImg from '../assets/dashboard/bike.png';
import sedanImg from '../assets/dashboard/sedan.png';
import sedanOldImg from '../assets/dashboard/sedan_old.png';
import suvImg from '../assets/dashboard/suv.png';
import truckImg from '../assets/dashboard/truck.png';
import { getDeviceHealthAnalytics } from '../api/api';

const Dashboard = () => {
  const [healthData, setHealthData] = useState(null);
  const fetchGuard = useRef(false);

  useEffect(() => {
    if (fetchGuard.current) return;
    fetchGuard.current = true;
    const fetchHealth = async () => {
      try {
        const resp = await getDeviceHealthAnalytics();
        if (!resp.error) setHealthData(resp.data);
      } catch (err) {
        console.error("Error fetching dashboard health:", err);
      }
    };
    fetchHealth();
  }, []);

  const recentTrips = [
    { id: ['T-', '0091'], vehicle: ['MH 12', 'AB', '1234'], speed: ['45', 'km/h'], distance: '34.2 km', type: 'sedan' },
    { id: ['T-', '0090'], vehicle: ['KA 01', 'XY', '5678'], speed: ['52', 'km/h'], distance: '12.8 km', type: 'bike' },
    { id: ['T-', '0089'], vehicle: ['DL 3C', 'MN', '9012'], speed: ['0', 'km/h'], distance: '21.0 km', type: 'truck' },
    { id: ['T-', '0088'], vehicle: ['TN 07', 'PQ', '3456'], speed: ['0', 'km/h'], distance: '8.7 km', type: 'auto' },
    { id: ['T-', '0087'], vehicle: ['GJ 05', 'RS', '7890'], speed: ['38', 'km/h'], distance: '5.4 km', type: 'suv' },
    { id: ['T-', '0086'], vehicle: ['MH 14', 'CD', '2211'], speed: ['0', 'km/h'], distance: '3.1 km', type: 'sedan_old' },
  ];

  const devicesList = [
    { id: 'VTS-1001', plate: ['MH 12 AB', '1234'], percentage: 87, color: '#10b981', textColor: '#8b5cf6', type: 'sedan' },
    { id: 'VTS-1002', plate: ['KA 01 XY', '5678'], percentage: 62, color: '#f59e0b', textColor: '#8b5cf6', type: 'bike' },
    { id: 'VTS-1003', plate: ['DL 3C MN', '9012'], percentage: 15, color: '#ef4444', textColor: '#8b5cf6', type: 'truck' },
    { id: 'VTS-1004', plate: ['TN 07 PQ', '3456'], status: 'Offline 2h', color: '#cbd5e1', textColor: '#8b5cf6', type: 'auto' },
    { id: 'VTS-1005', plate: ['GJ 05 RS', '7890'], status: 'Offline 5h', color: '#cbd5e1', textColor: '#8b5cf6', type: 'suv' },
  ];

  const alerts = [
    { id: 1, title: 'VTS-1003 battery critical (15%)', time: '2 min ago', vehicle: 'DL 3C MN 9012', dotColor: '#ef4444', type: 'error' },
    { id: 2, title: 'VTS-1004 offline — 2 hours ago', time: '2h ago', vehicle: 'TN 07 PQ 3456', dotColor: '#f59e0b', type: 'warning' },
    { id: 3, title: 'VTS-1005 offline — 5 hours ago', time: '5h ago', vehicle: 'GJ 05 RS 7890', dotColor: '#f59e0b', type: 'warning' },
    { id: 4, title: 'T-0090 running 18 min over ETA', time: '12 min ago', vehicle: 'KA 01 XY 5678', dotColor: '#3b82f6', type: 'info' },
    { id: 5, title: 'Maintenance due: MH 12 AB 1234', time: 'Tomorrow', vehicle: 'Routine check', dotColor: '#f59e0b', type: 'warning' },
    { id: 6, title: '3 new vehicles added this month', time: 'Today', vehicle: 'Fleet update', dotColor: '#10b981', type: 'success' },
  ];

  return (
    <div className="new-dashboard">
      <div className="dashboard-grid">
        {/* Recent Trips Card */}
        <div className="dashboard-card trips-card">
          <div className="card-header-flex">
            <div className="header-text">
              <h3>Recent Trips</h3>
              <p>Detailed fleet movement logs</p>
            </div>
            <button className="view-all-btn">View All</button>
          </div>

          <div className="trips-table-container">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>TRIP ID</th>
                  <th>VEHICLE</th>
                  <th>SPEED</th>
                  <th>DISTANCE</th>
                </tr>
              </thead>
              <tbody>
                {recentTrips.map((trip, idx) => (
                  <tr key={idx}>
                    <td className="trip-link-cell">
                      <div className="stacked-text blue">
                        {trip.id.map((line, i) => <span key={i}>{line}</span>)}
                      </div>
                    </td>
                    <td className="vehicle-cell">
                      <div className="v-cell-flex">
                        <div className="v-mini-icon-box">
                          <img
                            src={
                              trip.type === 'sedan' ? sedanImg :
                                trip.type === 'bike' ? bikeImg :
                                  trip.type === 'truck' ? truckImg :
                                    trip.type === 'auto' ? autoImg :
                                      trip.type === 'suv' ? suvImg : sedanOldImg
                            }
                            alt=""
                          />
                        </div>
                        <div className="stacked-text">
                          {trip.vehicle.map((line, i) => <span key={i} className={i > 0 ? 'plate-sub' : ''}>{line}</span>)}
                        </div>
                      </div>
                    </td>
                    <td className="speed-cell">
                      <div className="stacked-text">
                        {trip.speed.map((line, i) => <span key={i}>{line}</span>)}
                      </div>
                    </td>
                    <td className="distance-cell">{trip.distance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Device Health Card */}
        <div className="dashboard-card health-card">
          <div className="card-header-flex">
            <div className="header-text">
              <h3>Device Health</h3>
              <p>Hardware & Signal Status</p>
            </div>
            <button className="manage-btn">Manage</button>
          </div>

          <div className="health-chart-section">
            <div className="chart-container">
              <svg viewBox="0 0 100 100" className="doughnut-chart">
                <circle cx="50" cy="50" r="40" className="base-ring" />
                {healthData?.summary && (
                  <>
                    <circle
                      cx="50" cy="50" r="40" className="healthy-segment"
                      style={{
                        strokeDasharray: `${(healthData.summary.healthy / healthData.summary.total) * 251} 251`,
                        stroke: '#10b981'
                      }}
                    />
                    <circle
                      cx="50" cy="50" r="40" className="warning-segment"
                      style={{
                        strokeDasharray: `${(healthData.summary.warning / healthData.summary.total) * 251} 251`,
                        strokeDashoffset: -(healthData.summary.healthy / healthData.summary.total) * 251,
                        stroke: '#f59e0b'
                      }}
                    />
                    <circle
                      cx="50" cy="50" r="40" className="offline-segment"
                      style={{
                        strokeDasharray: `${(healthData.summary.offline / healthData.summary.total) * 251} 251`,
                        strokeDashoffset: -((healthData.summary.healthy + healthData.summary.warning) / healthData.summary.total) * 251,
                        stroke: '#ef4444'
                      }}
                    />
                  </>
                )}
                <g className="chart-center-text">
                  <text x="50" y="47" className="chart-number">{healthData?.summary?.total ?? 48}</text>
                  <text x="50" y="58" className="chart-label">devices</text>
                </g>
              </svg>
            </div>
            <div className="chart-legend">
              <div className="legend-item"><span className="dot healthy"></span> Healthy <span className="val">{healthData?.summary?.healthy ?? 29}</span></div>
              <div className="legend-item"><span className="dot warning"></span> Warning <span className="val">{healthData?.summary?.warning ?? 12}</span></div>
              <div className="legend-item"><span className="dot offline"></span> Offline <span className="val">{healthData?.summary?.offline ?? 7}</span></div>
            </div>
          </div>

          <div className="device-list">
            {(healthData?.devices || devicesList).map((device, idx) => (
              <div key={idx} className="device-row">
                <div className="device-content">
                  <div className="device-identity">
                    <div className="v-cell-flex small">
                      <div className="v-mini-icon-box small">
                        <img
                          src={device.type === 'bike' ? bikeImg : device.type === 'truck' ? truckImg : sedanImg}
                          alt=""
                        />
                      </div>
                      <div className="v-identity-text">
                        <span className="device-id-text" style={{ color: device.textColor || '#8b5cf6' }}>{device.tracker_id || device.id}</span>
                        <div className="device-plate-stacked">
                          {device.registrationNumber ? <span>{device.registrationNumber}</span> : (device.plate || []).map((line, i) => <span key={i}>{line}</span>)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="device-progress-wrapper">
                    <div className="progress-track">
                      {(device.health !== undefined || device.percentage !== undefined) && device.status === 'ONLINE' ? (
                        <div className="progress-bar-container">
                          <div className="bar-bg">
                            <div className="bar-fill" style={{ width: `${device.health ?? device.percentage}%`, backgroundColor: (device.health ?? device.percentage) > 80 ? '#10b981' : (device.health ?? device.percentage) > 30 ? '#f59e0b' : '#ef4444' }}></div>
                          </div>
                          <span className="pct-label" style={{ color: (device.health ?? device.percentage) > 80 ? '#10b981' : (device.health ?? device.percentage) > 30 ? '#f59e0b' : '#ef4444' }}>{device.health ?? device.percentage}%</span>
                        </div>
                      ) : (
                        <div className="offline-info">
                          <div className="bar-bg"><div className="bar-fill grey"></div></div>
                          <span className="offline-label">{device.offlineTime ? `Offline ${Math.round(device.offlineTime)}h` : device.status || 'Offline'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Alerts Card */}
        <div className="dashboard-card alerts-card">
          <div className="card-header-flex">
            <div className="header-text">
              <h3>Live Alerts</h3>
              <p>Requires attention</p>
            </div>
            <button className="rule-btn">+ Rule</button>
          </div>

          <div className="alerts-list">
            {alerts.map((alert) => (
              <div key={alert.id} className="alert-item">
                <div className={`alert-box ${alert.type}`}>
                  <div className="alert-content">
                    <div className="alert-dot" style={{ backgroundColor: alert.dotColor }}></div>
                    <div className="alert-text-group">
                      <div className="alert-title">{alert.title}</div>
                      <div className="alert-meta">{alert.vehicle} · {alert.time}</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .new-dashboard {
          padding: 24px;
          background-color: var(--bg-main);
          min-height: 100vh;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 20px;
          max-width: 1600px;
          margin: 0 auto;
        }

        @media (max-width: 1200px) {
          .dashboard-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media (max-width: 800px) {
          .dashboard-grid {
            grid-template-columns: 1fr;
          }
        }

        .dashboard-card {
          background: var(--bg-card);
          border-radius: 16px;
          padding: 18px 20px;
          box-shadow: var(--shadow);
          border: 1px solid var(--border);
        }

        .card-header-flex {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 18px;
        }

        .card-header-flex h3 {
          font-size: 1rem;
          font-weight: 700;
          color: var(--text-main);
          margin-bottom: 2px;
        }

        .card-header-flex p {
          font-size: 0.75rem;
          color: var(--text-muted);
          margin-top: 2px;
        }

        .view-all-btn, .manage-btn {
          padding: 6px 16px;
          border-radius: 20px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.75rem;
        }

        .rule-btn {
          padding: 6px 16px;
          border-radius: 20px;
          background: var(--accent);
          border: none;
          color: white;
          font-weight: 700;
          font-size: 0.75rem;
        }

        /* Trips Table */
        .trips-table-container {
          margin: 0 -8px;
        }

        .trips-table {
          width: 100%;
          border-collapse: collapse;
        }

        .trips-table th {
          text-align: left;
          font-size: 0.65rem;
          color: #94a3b8;
          padding: 8px;
          font-weight: 700;
          text-transform: uppercase;
          border-bottom: 1px solid var(--border);
        }

        .trips-table td {
          height: 65px;
          padding: 6px 8px;
          border-bottom: 1px solid var(--border);
          vertical-align: middle;
        }

        .stacked-text {
          display: flex;
          flex-direction: column;
          line-height: 1.3;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-main);
        }

        .stacked-text.blue {
          color: #3b82f6;
        }

        .plate-sub {
          font-weight: 500;
          color: var(--text-main);
        }

        .distance-cell {
          font-weight: 600;
          color: var(--text-muted);
          font-size: 0.85rem;
        }

        /* Health Chart */
        .health-chart-section {
          display: flex;
          align-items: center;
          gap: 20px;
          margin-bottom: 30px;
        }

        .chart-container {
          width: 110px;
          height: 110px;
          position: relative;
        }

        .doughnut-chart {
          width: 100%;
          height: 100%;
          transform: rotate(-90deg);
        }

        .base-ring {
          fill: none;
          stroke: var(--border);
          stroke-width: 12;
        }

        .healthy-segment {
          fill: none;
          stroke: #10b981;
          stroke-width: 12;
          stroke-dasharray: 251.2;
          stroke-dashoffset: 75;
          stroke-linecap: round;
        }

        .warning-segment {
          fill: none;
          stroke: #f59e0b;
          stroke-width: 12;
          stroke-dasharray: 251.2;
          stroke-dashoffset: 160;
          stroke-linecap: round;
        }

        .offline-segment {
          fill: none;
          stroke: #ef4444;
          stroke-width: 12;
          stroke-dasharray: 251.2;
          stroke-dashoffset: 220;
          stroke-linecap: round;
        }

        .chart-center-text {
          transform: rotate(90deg);
          transform-origin: center;
        }

        .chart-number {
          font-size: 1.25rem;
          font-weight: 800;
          text-anchor: middle;
          fill: var(--text-main);
        }

        .chart-label {
          font-size: 0.65rem;
          font-weight: 700;
          text-transform: uppercase;
          fill: var(--text-muted);
          text-anchor: middle;
          letter-spacing: 0.5px;
        }

        .chart-legend {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-muted);
        }

        .legend-item .dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }

        .dot.healthy { background: #10b981; }
        .dot.warning { background: #f59e0b; }
        .dot.offline { background: #ef4444; }

        .legend-item .val {
          color: var(--text-main);
          margin-left: auto;
          font-weight: 700;
        }

        .alert-box {
          display: flex;
          gap: 12px;
          padding: 14px;
          border-radius: 12px;
          margin-bottom: 12px;
          border: 1px solid var(--border);
          background: var(--bg-main);
        }

        /* Device List Refined */
        .device-list {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .device-row {
          padding-top: 15px;
          border-top: 1px solid #f8fafc;
        }

        .device-content {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
        }

        .device-identity {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 100px;
        }

        .device-id-text {
          font-weight: 700;
          font-size: 0.85rem;
        }

        .device-plate-stacked {
          display: flex;
          flex-direction: column;
          font-size: 0.8rem;
          color: #94a3b8;
          line-height: 1.3;
          font-weight: 500;
        }

        .device-progress-wrapper {
          flex: 1;
          padding-top: 8px;
        }

        .progress-track {
          display: flex;
          flex-direction: column;
        }

        .progress-bar-container {
          display: flex;
          align-items: center;
          gap: 15px;
        }

        .bar-bg {
          flex: 1;
          height: 6px;
          background: #f1f5f9;
          border-radius: 10px;
          overflow: hidden;
        }

        .bar-fill {
          height: 100%;
          border-radius: 10px;
        }

        .bar-fill.grey { background: #cbd5e1; }

        .pct-label {
          font-weight: 700;
          font-size: 0.85rem;
          min-width: 35px;
          text-align: right;
        }

        .offline-info {
          display: flex;
          align-items: center;
          gap: 15px;
        }

        .offline-label {
          color: #94a3b8;
          font-size: 0.85rem;
          font-weight: 500;
          min-width: 70px;
          text-align: right;
        }

        /* Alerts Minimal List */
        .alerts-list {
          display: flex;
          flex-direction: column;
          gap: 1px;
          background: #f1f5f9;
          border-radius: 16px;
          overflow: hidden;
        }

        .alert-item {
          display: flex;
          gap: 16px;
          padding: 16px;
          background: white;
        }

        .alert-icon-container {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .alert-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }

        .alert-content {
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .alert-title {
          font-size: 0.85rem;
          font-weight: 600;
          color: #1e293b;
        }

        .alert-meta {
          font-size: 0.75rem;
          color: #94a3b8;
          margin-top: 2px;
        }

        /* Vehicle Icon Styles */
        .v-cell-flex {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .v-cell-flex.small {
          gap: 10px;
        }

        .v-mini-icon-box {
          width: 38px;
          height: 38px;
          background: #f8fafc;
          border-radius: 10px;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border: 1px solid #f1f5f9;
        }

        .v-mini-icon-box.small {
          width: 34px;
          height: 34px;
          border-radius: 8px;
        }

        .v-mini-icon-box img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .v-identity-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
      `}</style>
    </div>
  );
};

export default Dashboard;
