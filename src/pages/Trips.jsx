import React, { useState } from 'react';

const Trips = () => {
  const [trips, setTrips] = useState([
    { id: 1, car: 'Audi A4', start: '10:00 AM, NY 12', end: '11:30 AM, NY 55', distance: '45 km', duration: '1h 30m', status: 'Completed', driver: 'John Doe', speed: '55 km/h' },
    { id: 2, car: 'Mazda 6', start: '08:15 AM, SF 9', end: '08:45 AM, SF 22', distance: '12 km', duration: '30m', status: 'Completed', driver: 'Jane Smith', speed: '40 km/h' },
    { id: 3, car: 'BMW 3 Series', start: '12:00 PM, CH 1', end: 'Ongoing', distance: '8 km', duration: 'Active', status: 'Ongoing', driver: 'David Lee', speed: '32 km/h' },
  ]);

  const [selectedTrip, setSelectedTrip] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const handleDelete = (id) => {
    if (window.confirm('Delete this trip record?')) {
      setTrips(trips.filter(t => t.id !== id));
    }
  };

  const handleView = (trip) => {
    setSelectedTrip(trip);
    setShowModal(true);
  };

  return (
    <div className="management-page">
      <div className="action-bar header-actions">
        <h2>Trip Management</h2>
        <div className="filter-group" style={{ display: 'flex', gap: '10px' }}>
          <input type="date" className="filter-select" />
          <button className="add-btn">Search Records</button>
        </div>
      </div>

      <div className="table-container fade-in">
        <table className="data-table">
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>Start Point</th>
              <th>End Point</th>
              <th>Distance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((trip) => (
              <tr key={trip.id}>
                <td><strong>{trip.car}</strong></td>
                <td>{trip.start}</td>
                <td>{trip.end}</td>
                <td>{trip.distance}</td>
                <td>
                  <span 
                    className={`badge ${trip.status === 'Ongoing' ? 'badge-online' : 'badge-offline'}`}
                    style={trip.status === 'Ongoing' ? {background:'#e0f2fe', color:'#0369a1'} : {}}
                  >
                    {trip.status}
                  </span>
                </td>
                <td className="actions-cell">
                  <button className="icon-btn" title="View Details" onClick={() => handleView(trip)}>👁️</button>
                  <button className="icon-btn" title="Delete" onClick={() => handleDelete(trip.id)}>🗑️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content card fade-in" onClick={e => e.stopPropagation()}>
            <h3>Trip Analysis: {selectedTrip?.id}</h3>
            <div className="trip-details-list" style={{ marginTop: '1.5rem', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="detail-item"><strong>Vehicle:</strong> {selectedTrip?.car}</div>
              <div className="detail-item"><strong>Driver:</strong> {selectedTrip?.driver}</div>
              <div className="detail-item"><strong>Start:</strong> {selectedTrip?.start}</div>
              <div className="detail-item"><strong>End:</strong> {selectedTrip?.end}</div>
              <div className="detail-item"><strong>Distance:</strong> {selectedTrip?.distance}</div>
              <div className="detail-item"><strong>Avg Speed:</strong> {selectedTrip?.speed}</div>
              <div className="detail-item"><strong>Status:</strong> {selectedTrip?.status}</div>
            </div>
            <button className="add-btn" style={{ width: '100%', marginTop: '20px' }} onClick={() => setShowModal(false)}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        .data-table td {
          height: 65px;
          padding: 8px 1rem;
          border-bottom: 1px solid var(--border);
          vertical-align: middle;
        }
        .actions-cell {
          display: flex;
          align-items: center;
          gap: 12px;
          height: 100%;
        }
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: #fff;
          padding: 2.5rem;
          border-radius: 24px;
          text-align: center;
          width: 400px;
        }
        .detail-item {
          padding: 8px 12px;
          background: #f8fafc;
          border-radius: 8px;
          font-size: 0.9rem;
        }
      `}</style>
    </div>
  );
};

export default Trips;
