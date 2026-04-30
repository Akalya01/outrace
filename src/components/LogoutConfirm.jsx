import React from 'react';
import { LogOut, X, AlertTriangle } from 'lucide-react';
import './LogoutConfirm.css';

const LogoutConfirm = ({ isOpen, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="logout-overlay">
      <div className="logout-modal fade-in-up">
        <button className="logout-close-btn" onClick={onCancel}>
          <X size={20} />
        </button>
        
        <div className="logout-icon-container">
          <div className="logout-icon-bg">
            <LogOut size={32} />
          </div>
        </div>
        
        <div className="logout-content">
          <h3>Confirm Logout</h3>
          <p>Are you sure you want to log out of your session? Any unsaved changes may be lost.</p>
        </div>
        
        <div className="logout-actions">
          <button className="btn-cancel" onClick={onCancel}>
            Keep Session
          </button>
          <button className="btn-logout" onClick={onConfirm}>
            Yes, Log Out
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogoutConfirm;
