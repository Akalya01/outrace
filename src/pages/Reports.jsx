import React, { useState, useEffect, useRef } from 'react';
import {
   Search,
   History,
   RefreshCw,
   ChevronLeft,
   ChevronRight,
   Navigation,
   Activity,
   Zap,
   Clock,
   TrendingUp,
   BarChart2,
   RotateCcw,
   Inbox,
   Timer
} from 'lucide-react';
import { getAllDevices, getGPSHistory, getAllVehicles, getDistanceReport, getUsageReport, getFleetGPSStream, getFleetDistanceReport } from '../api/api';

const Reports = ({ theme }) => {
   const [activeTab, setActiveTab] = useState('logs');
   const [devices, setDevices] = useState([]);
   const [vehicles, setVehicles] = useState([]);
   const [selectedDeviceId, setSelectedDeviceId] = useState('');
   const [selectedVehicleId, setSelectedVehicleId] = useState('');

   // Normalized Date Functions
   const getTodayStart = () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T00:00`;
   };
   const getTodayEnd = () => {
      const d = new Date();
      d.setHours(23, 59, 59, 999);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T23:59`;
   };
   const getTodayDate = () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
   };

   const [logStartDate, setLogStartDate] = useState(getTodayStart());
   const [logEndDate, setLogEndDate] = useState(getTodayEnd());
   const [reportStartDate, setReportStartDate] = useState(getTodayDate());

   const [logs, setLogs] = useState([]);
   const [distanceData, setDistanceData] = useState(null);
   const [usageData, setUsageData] = useState(null);
   const [fleetReport, setFleetReport] = useState(null);

   const [loading, setLoading] = useState(false);
   const initialFetch = useRef(true);
   const [hasSearchedReports, setHasSearchedReports] = useState(false);

   const [currentPage, setCurrentPage] = useState(1);
   const itemsPerPage = 15;

   useEffect(() => {
      if (initialFetch.current) {
         const init = async () => {
            setLoading(true);
            try {
               const [devResp, vehResp] = await Promise.all([
                  getAllDevices(1, 100),
                  getAllVehicles()
               ]);

               if (!devResp.error && devResp.data) {
                  setDevices(devResp.data);
               }

               if (vehResp.error === false && vehResp.data) {
                  setVehicles(vehResp.data);
               }

               // Fetch initial fleet stream logs
               const streamResp = await getFleetGPSStream(1, 10);
               if (!streamResp.error) {
                  setLogs(streamResp.data);
               }

               // Fetch initial fleet distance report
               const fleetResp = await getFleetDistanceReport(1, 10);
               if (!fleetResp.error) {
                  setFleetReport(fleetResp.data);
               }
            } catch (err) {
               console.error('Init failure:', err);
            } finally {
               setLoading(false);
            }
         };
         init();
         initialFetch.current = false;
      }
   }, []);

   const fetchLogsInternal = async (devId, start, end) => {
      setLoading(true);
      try {
         // Using literal Z format to match requested API pattern: YYYY-MM-DDTHH:MM:SSZ
         const sISO = start ? `${start}:00Z` : '';
         const eISO = end ? `${end}:59Z` : '';
         const resp = await getGPSHistory(devId, sISO, eISO);
         setLogs(Array.isArray(resp.data) ? resp.data : []);
         setCurrentPage(1);
      } catch (err) {
         setLogs([]);
      } finally {
         setLoading(false);
      }
   };

   const fetchReportsInternal = async (vehId, date) => {
      setLoading(true);
      try {
         const [distResp, usageResp] = await Promise.all([
            getDistanceReport(vehId),
            getUsageReport(vehId, date)
         ]);
         setDistanceData(distResp.error ? null : distResp.data);
         setUsageData(usageResp.error ? null : usageResp.data);
      } catch (err) {
         console.error('Reports fetch failed');
      } finally {
         setLoading(false);
      }
   };

   const handleFetchLogs = (e) => {
      if (e) e.preventDefault();
      if (selectedDeviceId) fetchLogsInternal(selectedDeviceId, logStartDate, logEndDate);
   };

   const handleFetchReports = (e) => {
      if (e) e.preventDefault();
      if (selectedVehicleId) {
         fetchReportsInternal(selectedVehicleId, reportStartDate);
         setHasSearchedReports(true);
      }
   };

   const totalPages = Math.ceil(logs.length / itemsPerPage) || 1;
   const paginatedLogs = logs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

   const formatDate = (val) => {
      if (!val) return '--';
      const d = new Date(val);
      return isNaN(d.getTime()) ? '--' : d.toLocaleString();
   };

   return (
      <div className="reports-shell fade-in" data-theme={theme}>
         {/* Tab Switcher */}
         <div className="reports-nav sticky-top">
            <button className={`nav-tab ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => setActiveTab('logs')}>
               <History size={16} /> <span>Raw Telemetry Logs</span>
            </button>
            <button className={`nav-tab ${activeTab === 'reports' ? 'active' : ''}`} onClick={() => setActiveTab('reports')}>
               <BarChart2 size={16} /> <span>Admin Report Management</span>
            </button>
         </div>

         <div className="reports-scaffold">
            {activeTab === 'logs' ? (
               <div className="view-grid">
                  {/* Filter Section */}
                  <div className="card filter-card">
                     <div className="header-row">
                        <div className="header-info">
                           <Activity size={18} className="primary-tint" />
                           <div>
                              <h6>GPS History Logs</h6>
                              <p>Analyze historical device telemetry</p>
                           </div>
                        </div>

                     </div>
                     <form className="query-form" onSubmit={handleFetchLogs}>
                        <div className="input-field">
                           <label>Target Hardware</label>
                           <select value={selectedDeviceId} onChange={(e) => setSelectedDeviceId(e.target.value)}>
                              <option value="">Select Device...</option>
                              {devices.map(d => <option key={d._id} value={d._id}>{d.tracker_id} - {d.imei}</option>)}
                           </select>
                        </div>
                        <div className="input-field">
                           <label>Start From</label>
                           <input type="datetime-local" value={logStartDate} onChange={(e) => setLogStartDate(e.target.value)} />
                        </div>
                        <div className="input-field">
                           <label>End Until</label>
                           <input type="datetime-local" value={logEndDate} onChange={(e) => setLogEndDate(e.target.value)} />
                        </div>
                        <button type="submit" className="action-btn" disabled={loading}>
                           {loading ? <RefreshCw className="spin" size={16} /> : <Search size={16} />}
                           <span>{loading ? 'Wait...' : 'Retrive Data'}</span>
                        </button>
                     </form>
                  </div>

                  {/* Table Section */}
                  <div className="card table-container">
                     <div className="table-header-sticky">
                        <div className="stats-row">
                           <span><Zap size={14} /> {logs.length} telemetry packets</span>
                           <div className="pagination">
                              <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}><ChevronLeft size={16} /></button>
                              <span>{currentPage} / {totalPages}</span>
                              <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}><ChevronRight size={16} /></button>
                           </div>
                        </div>
                     </div>
                     <div className="scroll-wrapper">
                        {logs.length > 0 ? (
                           <table className="data-table">
                              <thead>
                                 <tr>
                                    <th>Timestamp</th>
                                    <th>Vehicle / Reg</th>
                                    <th>Device / IMEI</th>
                                    <th>Coordinates</th>
                                    <th>Speed</th>
                                    <th>Course</th>
                                    <th>Engine</th>
                                 </tr>
                              </thead>
                              <tbody>
                                 {paginatedLogs.map((l) => (
                                    <tr key={l._id}>
                                       <td><div className="time-cell"><Clock size={12} /> {formatDate(l.timestamp)}</div></td>
                                       <td>
                                          <div className="asset-cell">
                                             <div className="asset-primary">
                                                {typeof l.vehicleId === 'object'
                                                   ? (l.vehicleId?.registrationNumber || 'Fleet Asset')
                                                   : (vehicles.find(v => v._id === l.vehicleId)?.registrationNumber || '---')}
                                             </div>
                                             <div className="asset-secondary">
                                                {typeof l.vehicleId === 'object'
                                                   ? (l.vehicleId?.model || '---')
                                                   : (vehicles.find(v => v._id === l.vehicleId)?.model || '---')}
                                             </div>
                                          </div>
                                       </td>
                                       <td>
                                          <div className="asset-cell">
                                             <div className="asset-primary">
                                                {typeof l.deviceId === 'object'
                                                   ? (l.deviceId?.tracker_id || '---')
                                                   : (devices.find(d => d._id === l.deviceId)?.tracker_id || '---')}
                                             </div>
                                             <div className="asset-secondary">
                                                {typeof l.deviceId === 'object'
                                                   ? (l.deviceId?.imei || '---')
                                                   : (devices.find(d => d._id === l.deviceId)?.imei || '---')}
                                             </div>
                                          </div>
                                       </td>
                                       <td className="mono">{(l.latitude || 0).toFixed(6)}, {(l.longitude || 0).toFixed(6)}</td>
                                       <td className={`speed-cell ${(l.speed || 0) > 80 ? 'warn' : ''}`}>{(l.speed || 0).toFixed(1)} km/h</td>
                                       <td><Navigation size={12} style={{ transform: `rotate(${l.course || 0}deg)` }} /> {l.course || 0}°</td>
                                       <td><span className={`status-pill ${l.engineStatus === 'ON' ? 'active' : ''}`}>{l.engineStatus || 'OFF'}</span></td>
                                    </tr>
                                 ))}
                              </tbody>
                           </table>
                        ) : (
                           <div className="empty-view">
                              <History size={48} />
                              <p>No telemetry available</p>
                           </div>
                        )}
                     </div>
                  </div>
               </div>
            ) : (
               <div className="view-grid">
                  {/* Report Filter Section */}
                  <div className="card filter-card">
                     <div className="header-row">
                        <div className="header-info">
                           <BarChart2 size={18} className="primary-tint" />
                           <div>
                              <h6>Fleet Performance Analytics</h6>
                              <p>Distance utilization and speed efficiency metrics</p>
                           </div>
                        </div>

                     </div>
                     <form className="query-form" onSubmit={handleFetchReports}>
                        <div className="input-field">
                           <label>Target Asset</label>
                           <select value={selectedVehicleId} onChange={(e) => setSelectedVehicleId(e.target.value)}>
                              <option value="">Select Vehicle...</option>
                              {vehicles.map(v => <option key={v._id} value={v._id}>{v.registrationNumber} - {v.model}</option>)}
                           </select>
                        </div>
                        <div className="input-field">
                           <label>Filter Date</label>
                           <input type="date" value={reportStartDate} onChange={(e) => setReportStartDate(e.target.value)} />
                        </div>
                        <button type="submit" className="action-btn" disabled={loading}>
                           {loading ? <RefreshCw className="spin" size={16} /> : <TrendingUp size={16} />}
                           <span>{loading ? 'Analyzing...' : 'Apply Filters'}</span>
                        </button>
                     </form>
                  </div>

                  {hasSearchedReports || fleetReport ? (
                     <div className="analytics-scroll">
                        {/* Metrics Grid */}
                        <div className="metrics-row">
                           <div className="tile orange">
                              <div className="t-icon"><Activity size={16} /></div>
                              <div className="t-data">
                                 <label>Active Assets</label>
                                 <h4>{(fleetReport?.summary?.totalActiveVehicles || 0)} <span>UNITS</span></h4>
                              </div>
                           </div>
                           <div className="tile blue">
                              <div className="t-icon"><TrendingUp size={16} /></div>
                              <div className="t-data">
                                 <label>Total Distance</label>
                                 <h4>{(distanceData?.summary?.totalDistance || fleetReport?.summary?.totalDistance || 0).toFixed(2)} <span>KM</span></h4>
                              </div>
                           </div>
                           <div className="tile purple">
                              <div className="t-icon"><Timer size={16} /></div>
                              <div className="t-data">
                                 <label>Operational Hours</label>
                                 <h4>{distanceData ? (distanceData?.summary?.totalDuration / 3600 || 0).toFixed(1) : (fleetReport?.summary?.operationalHours || 0).toFixed(1)} <span>HRS</span></h4>
                              </div>
                           </div>
                           <div className="tile green">
                              <div className="t-icon"><Activity size={16} /></div>
                              <div className="t-data">
                                 <label>Mean Velocity</label>
                                 <h4>{(usageData?.[0]?.avgSpeed || fleetReport?.summary?.meanVelocity || 0).toFixed(1)} <span>KM/H</span></h4>
                              </div>
                           </div>
                           <div className="tile red">
                              <div className="t-icon"><Zap size={16} /></div>
                              <div className="t-data">
                                 <label>Peak Velocity</label>
                                 <h4>{(usageData?.[0]?.maxSpeed || fleetReport?.summary?.peakVelocity || 0).toFixed(1)} <span>KM/H</span></h4>
                              </div>
                           </div>
                        </div>

                        {/* Breakdown Table */}
                        <div className="card analytics-table-card">
                           <div className="header-row border-b">
                              <h6>{hasSearchedReports ? 'Daily Distance Breakdown' : 'Fleet Status Audit'}</h6>
                              <span className="count-badge">{hasSearchedReports ? (distanceData?.breakdown?.length || 0) : (fleetReport?.list?.length || 0)} Entries</span>
                           </div>
                           <div className="scroll-wrapper-v4">
                              {hasSearchedReports ? (
                                 distanceData?.breakdown && distanceData.breakdown.length > 0 ? (
                                    <table className="data-table">
                                       <thead>
                                          <tr>
                                             <th>Date</th>
                                             <th>Dist (KM)</th>
                                             <th>Dur (Sec)</th>
                                             <th>Trips</th>
                                          </tr>
                                       </thead>
                                       <tbody>
                                          {distanceData.breakdown.map((b, i) => (
                                             <tr key={i}>
                                                <td><strong>{b.date || '--'}</strong></td>
                                                <td>{(b.distance || 0).toFixed(2)}</td>
                                                <td>{(b.duration || 0).toFixed(0)}</td>
                                                <td><span className="count-pill">{b.tripCount || 0} Trips</span></td>
                                             </tr>
                                          ))}
                                       </tbody>
                                    </table>
                                 ) : (
                                    <div className="empty-view">
                                       <Inbox size={40} />
                                       <p>No activity recorded</p>
                                    </div>
                                 )
                              ) : (
                                 fleetReport?.list && fleetReport.list.length > 0 ? (
                                    <table className="data-table">
                                       <thead>
                                          <tr>
                                             <th>Asset / Registration</th>
                                             <th>Total Trips</th>
                                             <th>Distance (KM)</th>
                                              <th>Duration</th>
                                             <th>Last Trip At</th>
                                          </tr>
                                       </thead>
                                       <tbody>
                                          {fleetReport.list.map((item) => (
                                             <tr key={item._id}>
                                                <td>
                                                   <div className="asset-cell">
                                                      <div className="asset-primary">{item.registrationNumber}</div>
                                                      <div className="asset-secondary">{item.model}</div>
                                                   </div>
                                                </td>
                                                <td><span className="count-pill">{item.totalTrips || 0} Trips</span></td>
                                                <td>{(item.totalDistance || 0).toFixed(2)} KM</td>
                                                 <td>{(item.totalDuration / 3600 || 0).toFixed(1)} Hrs</td>
                                                <td>{formatDate(item.lastTripAt)}</td>
                                             </tr>
                                          ))}
                                       </tbody>
                                    </table>
                                 ) : (
                                    <div className="empty-view">
                                       <Inbox size={40} />
                                       <p>No fleet activity available</p>
                                    </div>
                                 )
                              )}
                           </div>
                        </div>
                     </div>
                  ) : (
                     <div className="empty-view card selection-idle">
                        <BarChart2 size={48} className="pulse" />
                        <p>Apply filters to generate metrics</p>
                     </div>
                  )}
               </div>
            )}
         </div>

         <style>{`
        .reports-shell { height: calc(100vh - var(--header-h)); display: flex; flex-direction: column; background: var(--bg-main); padding: 0 1.5rem 1rem; overflow: hidden; }
        .reports-nav { display: flex; gap: 1rem; border-bottom: 2px solid var(--border); padding: 1rem 0 2px; background: var(--bg-main); z-index: 50; }
        .nav-tab { background: none; border: none; padding: 0.75rem 1rem; display: flex; align-items: center; gap: 8px; color: var(--text-muted); font-weight: 700; font-size: 0.9rem; cursor: pointer; position: relative; transition: 0.2s; }
        .nav-tab.active { color: var(--primary); }
        .nav-tab.active::after { content: ""; position: absolute; bottom: -2px; left: 0; width: 100%; height: 2px; background: var(--primary); }

        .reports-scaffold { flex: 1; display: flex; flex-direction: column; overflow: hidden; margin-top: 1rem; }
        .view-grid { display: flex; flex-direction: column; height: 100%; gap: 1.25rem; overflow: hidden; }

        .card { background: var(--bg-card); border-radius: 16px; border: 1px solid var(--border); box-shadow: var(--card-shadow); }
        .filter-card { padding: 1.25rem; flex-shrink: 0; }
        .header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem; }
        .header-row.border-b { border-bottom: 1px solid var(--border); padding-bottom: 1rem; margin-bottom: 0; padding: 1.25rem; }
        .header-info { display: flex; align-items: center; gap: 10px; }
        .header-info h6 { margin: 0; font-size: 0.95rem; font-weight: 800; color: var(--text-main); }
        .header-info p { margin: 2px 0 0; font-size: 0.7rem; color: var(--text-muted); font-weight: 600; }
        .primary-tint { color: var(--primary); }

        .query-form { display: grid; grid-template-columns: 2fr 1.5fr 1.5fr 1.5fr; gap: 1rem; align-items: flex-end; }
        .input-field { display: flex; flex-direction: column; gap: 5px; }
        .input-field label { font-size: 0.65rem; font-weight: 850; color: var(--text-muted); text-transform: uppercase; }
        .input-field select, .input-field input { height: 38px; background: var(--bg-main); border: 1.5px solid var(--border); border-radius: 10px; padding: 0 10px; color: var(--text-main); font-weight: 700; font-size: 0.8rem; outline: none; }
        
        .action-btn { height: 38px; background: #0f172a; color: white; border: none; border-radius: 100px; padding: 0 1.5rem; font-weight: 800; font-size: 0.8rem; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; transition: 0.2s; }
        [data-theme='dark'] .action-btn { background: #000000 !important; color: #ffffff !important; border: 1.5px solid rgba(255,255,255,0.15) !important; }
        .reset-btn { background: none; border: 1.5px solid var(--border); padding: 4px 12px; border-radius: 10px; font-size: 0.75rem; font-weight: 800; color: var(--text-main); cursor: pointer; display: flex; align-items: center; gap: 6px; }

        .table-container { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
        .stats-row { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); }
        .pagination { display: flex; align-items: center; gap: 1rem; font-size: 0.8rem; font-weight: 800; color: var(--text-main); }
        .pagination button { width: 30px; height: 30px; border-radius: 8px; border: 1.5px solid var(--border); background: var(--bg-main); color: var(--text-main); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s; }
        .pagination button:disabled { opacity: 0.4; }

        .scroll-wrapper { flex: 1; overflow-y: auto; padding: 0 1.25rem 1.25rem; }
        .scroll-wrapper-v4 { flex: 1; overflow-y: auto; max-height: 400px; padding: 0 1.25rem 1.25rem; }
        .analytics-scroll { flex: 1; display: flex; flex-direction: column; overflow-y: auto; gap: 1.25rem; padding-bottom: 2rem; }

        .data-table { width: 100%; border-collapse: collapse; min-width: 600px; }
        .data-table th { position: sticky; top: 0; background: var(--bg-card); padding: 12px 10px; text-align: left; font-size: 0.65rem; font-weight: 850; color: var(--text-muted); text-transform: uppercase; border-bottom: 1.5px solid var(--border); z-index: 10; }
        .data-table tr:hover { background: rgba(0,0,0,0.02); }
        [data-theme='dark'] .data-table tr:hover { background: rgba(51, 65, 85, 0.3); }

        .data-table td { height: 65px; vertical-align: middle; padding: 8px 10px; border-bottom: 1px solid var(--border); font-size: 0.8rem; font-weight: 700; color: var(--text-main); }
        
        .mono { font-family: monospace; font-size: 0.75rem; color: var(--text-muted); }
        .speed-cell { font-weight: 900; }
        .speed-cell.warn { color: #ef4444; }
        .time-cell { display: flex; align-items: center; gap: 6px; }
        .status-pill { padding: 2px 8px; border-radius: 6px; font-size: 0.6rem; font-weight: 900; text-transform: uppercase; background: #f1f5f9; color: #64748b; }
        .status-pill.active { background: #dcfce7; color: #15803d; }
        
        .asset-cell { display: flex; flex-direction: column; gap: 2px; }
        .asset-primary { font-size: 0.85rem; font-weight: 800; color: var(--text-main); }
        .asset-secondary { font-size: 0.65rem; color: var(--text-muted); font-weight: 600; }

        .metrics-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1.25rem; flex-shrink: 0; }
        .tile { background: white; border-radius: 20px; padding: 1.2rem; display: flex; align-items: center; gap: 1rem; border: 1px solid #f1f5f9; border-left: 5px solid transparent; box-shadow: 0 4px 15px rgba(0,0,0,0.03); }
        .tile.blue { border-left-color: #3b82f6; } .tile.purple { border-left-color: #8b5cf6; } .tile.green { border-left-color: #10b981; } .tile.red { border-left-color: #ef4444; } .tile.orange { border-left-color: #f97316; }
        [data-theme='dark'] .tile { background: #1e293b; border-color: #334155; }
        .t-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
        .blue .t-icon { background: #eff6ff; color: #3b82f6; } .purple .t-icon { background: #f5f3ff; color: #8b5cf6; } .green .t-icon { background: #ecfdf5; color: #10b981; } .red .t-icon { background: #fef2f2; color: #ef4444; } .orange .t-icon { background: #fff7ed; color: #f97316; }
        .t-data label { font-size: 0.65rem; font-weight: 850; color: #94a3b8; text-transform: uppercase; display: block; margin-bottom: 2px; }
        .t-data h4 { margin: 0; font-size: 1.3rem; font-weight: 900; color: #1e293b; }
        [data-theme='dark'] .t-data h4 { color: #f8fafc; }
        .t-data h4 span { font-size: 0.75rem; color: #94a3b8; margin-left: 2px; }

        .count-badge { background: var(--bg-main); padding: 2px 10px; border-radius: 20px; font-size: 0.65rem; font-weight: 850; border: 1px solid var(--border); }
        .count-pill { background: var(--bg-main); padding: 3px 8px; border-radius: 20px; font-size: 0.7rem; border: 1px solid var(--border); }

        .empty-view { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 3rem; color: var(--text-muted); gap: 1rem; text-align: center; }
        .empty-view p { font-weight: 800; font-size: 0.9rem; }
        .selection-idle { flex: 1; margin: 0; }

        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .pulse { animation: pulse 2s infinite ease-in-out; }
        @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
        .fade-in { animation: fadeIn 0.3s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
      </div>
   );
};

export default Reports;
