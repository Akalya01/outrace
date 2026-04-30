import React, { useState } from 'react';

const Settings = () => {
  const [activeTab, setActiveTab] = useState('Basic');
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setIsSaving(true);
    setSaved(false);
    setTimeout(() => {
      setIsSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }, 1200);
  };

  const settingsData = {
    'Basic': [
      { id: 1, title: 'Company Name', type: 'text', placeholder: 'Outrace Fleet Management' },
      { id: 2, title: 'Admin Email', type: 'email', placeholder: 'admin@outrace.io' },
      { id: 3, title: 'Timezone', type: 'select', options: ['UTC (Greenwich)', 'IST (India)', 'EST (US East)'] },
    ],
    'Notification': [
      { id: 4, title: 'Email Alerts', type: 'toggle', value: true },
      { id: 5, title: 'SMS Notifications', type: 'toggle', value: false },
      { id: 6, title: 'Push Alerts', type: 'toggle', value: true },
    ],
    'API': [
      { id: 7, title: 'API Key', type: 'text', placeholder: 'x-vts-key-8721-abc' },
      { id: 8, title: 'Webhook URL', type: 'text', placeholder: 'https://api.outrace.io/v1/webhook' },
    ]
  };

  return (
    <div className="management-page fade-in">
      <div className="action-bar header-actions">
        <h2>System Settings</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {saved && <span style={{ color: '#10b981', fontSize: '0.9rem', fontWeight: 600 }}>✓ Settings Saved</span>}
          <button className="add-btn" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="settings-container">
        <div className="settings-tabs">
          {Object.keys(settingsData).map((tab) => (
            <button 
              key={tab} 
              className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab} Settings
            </button>
          ))}
        </div>

        <div className="settings-content card fade-in" key={activeTab}>
          <div className="settings-form">
            {settingsData[activeTab].map((item) => (
              <div key={item.id} className="setting-row">
                <div className="setting-info">
                  <span className="setting-title">{item.title}</span>
                  <span className="setting-desc">Configuration for your vehicle tracking system nodes.</span>
                </div>
                <div className="setting-control">
                  {item.type === 'text' || item.type === 'email' ? (
                    <input type={item.type} className="filter-select" placeholder={item.placeholder} style={{ width: '240px' }} />
                  ) : item.type === 'select' ? (
                    <select className="filter-select" style={{ width: '240px' }}>
                      {item.options.map((opt) => <option key={opt}>{opt}</option>)}
                    </select>
                  ) : (
                    <div className="toggle-switch">
                      <input type="checkbox" defaultChecked={item.value} />
                      <span className="slider round"></span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .settings-container {
          margin-top: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        .settings-tabs {
          display: flex;
          gap: 12px;
        }
        .tab-btn {
          padding: 10px 20px;
          border-radius: 10px;
          background: #f1f5f9;
          color: #64748b;
          font-weight: 600;
          font-size: 0.85rem;
          transition: all 0.2s;
        }
        .tab-btn.active {
          background: #000;
          color: #fff;
        }
        .setting-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 0;
          border-bottom: 1px solid #f1f5f9;
        }
        .setting-row:last-child {
          border-bottom: none;
        }
        .setting-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .setting-title {
          font-weight: 700;
          color: #1e293b;
        }
        .setting-desc {
          font-size: 0.8rem;
          color: #64748b;
        }
        .toggle-switch {
          position: relative;
          display: inline-block;
          width: 50px;
          height: 24px;
        }
        .toggle-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          inset: 0;
          background-color: #e2e8f0;
          transition: .4s;
          border-radius: 34px;
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 18px;
          width: 18px;
          left: 4px;
          bottom: 3px;
          background-color: white;
          transition: .4s;
          border-radius: 50%;
        }
        input:checked + .slider {
          background-color: #10b981;
        }
        input:checked + .slider:before {
          transform: translateX(24px);
        }
      `}</style>
    </div>
  );
};

export default Settings;
