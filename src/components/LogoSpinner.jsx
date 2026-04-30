import React from 'react';
import Logo from './Logo';

const LogoSpinner = ({ size = 64, message = "Initializing Outrace..." }) => {
  return (
    <div className="logo-spinner-container">
      <div className="logo-spin-wrapper">
        <Logo size={size} variant="navy" className="navy-rotating-logo" />
        <div className="scanning-line"></div>
      </div>
      {message && <p className="logo-spinner-text">{message}</p>}
      
      <style jsx="true">{`
        .logo-spinner-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 24px;
          padding: 40px;
        }

        .logo-spin-wrapper {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
          border-radius: 50%;
          border: 1px dashed rgba(15, 23, 42, 0.1);
        }

        .navy-rotating-logo {
          animation: logo-bounce 1.4s cubic-bezier(0.28, 0.84, 0.42, 1) infinite;
        }

        .scanning-line {
          display: none;
        }

        .logo-spinner-text {
          font-size: 0.8rem;
          font-weight: 800;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 2px;
          margin-top: 8px;
          animation: pulse-text-fade 2s ease-in-out infinite;
        }

        @keyframes logo-bounce {
          0%, 100% {
            transform: translateY(0) scaleX(1);
          }
          40% {
            transform: translateY(-24px) scaleX(0.9);
          }
          50% {
            transform: translateY(-24px) scaleX(0.9);
          }
          85% {
            transform: translateY(0) scaleX(1.1);
          }
        }


        @keyframes pulse-text-fade {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default LogoSpinner;
