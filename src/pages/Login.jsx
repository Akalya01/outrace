import React, { useState } from 'react';
import Logo from '../components/Logo';
import loginBg from '../assets/login_bg.png';
import { loginUser } from '../api/api';
import { Eye, EyeOff, Mail, Lock, ShieldCheck } from 'lucide-react';

const Login = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const validateEmail = (email) => {
    return String(email)
      .toLowerCase()
      .match(/^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    let valid = true;
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid business email address.');
      valid = false;
    } else {
      setEmailError('');
    }

    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      valid = false;
    } else {
      setPasswordError('');
    }

    if (!valid) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const data = await loginUser(email, password);

      if (!data.error) {
        // Successful login
        sessionStorage.setItem('accessToken', data.data.accessToken);
        sessionStorage.setItem('refreshToken', data.data.refreshToken);
        sessionStorage.setItem('user', JSON.stringify(data.data.user));

        onLogin();
      } else {
        // Backend returned an error
        setErrorMsg(data.message || 'Login failed. Please check your credentials.');
      }
    } catch (error) {
      console.error('Login error:', error);
      setErrorMsg('An error occurred connecting to the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-image-side" style={{ backgroundImage: `url(${loginBg})` }}>
        <div className="image-overlay">
          <div className="overlay-content">
            <div className="header-brand-flex">
              <Logo size={64} variant="white" />
              <div className="title-wrapper">
                <h2 className="title">Outrace<span className="accent">VTS</span></h2>
                <div className="title-glow"></div>
              </div>
            </div>
            <p className="description">Harnessing advanced telemetry for intelligent fleet management and global logistics optimization.</p>
            <div className="glass-badge">
              <span className="dot"></span>
              EST. 2026
            </div>
          </div>
        </div>
      </div>

      <div className="login-form-side">
        <div className="form-container">
          <header className="form-header stagger-1">
            <div className="form-brand-flex">
              <Logo size={42} variant="dark" />
              <div className="divider"></div>
              <h3>Administrator Login</h3>
            </div>
            <p className="subtitle">Secure access to the mission control center</p>
          </header>

          <form className="auth-form" onSubmit={handleSubmit}>
            {errorMsg && (
              <div className="error-alert stagger-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                {errorMsg}
              </div>
            )}

            <div className="custom-input-group stagger-2">
              <label>System Identifier (Email)</label>
              <div className={`input-wrapper-refined ${emailError ? 'error' : ''} ${email && !emailError ? 'valid' : ''}`}>
                <Mail className="input-icon" size={18} />
                <input
                  type="email"
                  placeholder="name@outrace.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  required
                />
              </div>
              {emailError && <span className="field-error-text">{emailError}</span>}
            </div>

            <div className="custom-input-group stagger-3">
              <label>Access Key (Password)</label>
              <div className={`input-wrapper-refined ${passwordError ? 'error' : ''} ${password && !passwordError ? 'valid' : ''}`}>
                <Lock className="input-icon" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordError && <span className="field-error-text">{passwordError}</span>}
            </div>

            <button type="submit" className="login-glow-btn stagger-4" disabled={loading}>
              {loading ? (
                <div className="auth-loader">
                  <Logo size={22} variant="white" className="bouncing-logo" />
                  Authenticating...
                </div>
              ) : (
                <span className="btn-content">
                  <ShieldCheck size={20} className="btn-icon" />
                  Login to OutraceVTS
                </span>
              )}
            </button>
          </form>

          <footer className="form-footer stagger-5 ">
            <div className="footer-line"></div>
            <p className="footer-note">@ 2026 Outrace VTS</p>
          </footer>
        </div>
      </div>

      <style>{`
        @keyframes reveal {
          from { opacity: 0; transform: translateY(15px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes staggerIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes bgZoom {
          from { transform: scale(1.1); }
          to { transform: scale(1); }
        }

        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 0.5; }
          50% { transform: scale(1.1); opacity: 0.8; }
        }

        .login-wrapper { display: flex; min-height: 100vh; background: #0f172a; color: #1e293b; overflow: hidden; font-family: 'Inter', -apple-system, sans-serif; }
        
        .login-image-side { flex: 1.4; position: relative; overflow: hidden; }
        .login-image-side::after {
          content: '';
          position: absolute; inset: 0;
          background-image: inherit;
          background-size: cover;
          background-position: center;
          animation: bgZoom 20s linear infinite alternate;
          z-index: 0;
        }

        .image-overlay {
          position: relative; z-index: 1; inset: 0; height: 100%;
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.6) 50%, rgba(15, 23, 42, 0.2) 100%);
        }

        .overlay-content { 
          padding: 80px; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; color: #fff;
          animation: reveal 1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .header-brand-flex { display: flex; align-items: center; gap: 24px; margin-bottom: 40px; }
        
        .title-wrapper { position: relative; }
        .title { margin: 0 !important; font-size: 3.5rem; letter-spacing: -3px; font-weight: 800; line-height: 1; }
        .title .accent { opacity: 0.4; font-weight: 400; }
        .title-glow { position: absolute; inset: -10px; background: #10b981; filter: blur(50px); opacity: 0.1; z-index: -1; }

        .description { font-size: 1.2rem; opacity: 0.8; margin: 0 0 40px 0; max-width: 500px; line-height: 1.6; font-weight: 400; color: #cbd5e1; }
        
        .glass-badge {
          display: inline-flex; align-items: center; gap: 10px; padding: 10px 20px;
          background: rgba(255, 255, 255, 0.03); backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 100px;
          font-size: 0.75rem; letter-spacing: 3px; font-weight: 700; color: #fff;
        }
        .glass-badge .dot { width: 6px; height: 6px; background: #10b981; border-radius: 50%; box-shadow: 0 0 10px #10b981; animation: pulse 2s infinite; }

        .login-form-side { flex: 1; display: flex; align-items: center; justify-content: center; background: #ffffff; padding: 40px; position: relative; z-index: 10; }
        
        .form-container { width: 100%; max-width: 440px; }

        .form-header { margin-bottom: 48px; }
        .form-brand-flex { display: flex; align-items: center; gap: 20px; margin-bottom: 16px; }
        .form-brand-flex .divider { width: 1px; height: 24px; background: #e2e8f0; }
        .form-brand-flex h3 { margin: 0 !important; font-size: 1.5rem; font-weight: 800; color: #0f172a; letter-spacing: -0.5px; }
        .subtitle { color: #64748b; font-size: 1rem; font-weight: 500; }

        .auth-form { display: flex; flex-direction: column; gap: 28px; }
        
        .custom-input-group { display: flex; flex-direction: column; gap: 10px; }
        .custom-input-group label { color: #64748b; font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 6px; }

        .input-wrapper-refined {
          position: relative;
          display: flex;
          align-items: center;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          padding: 0 16px;
          height: 48px;
        }

        .input-wrapper-refined .input-icon {
          color: #94a3b8;
          transition: color 0.3s;
          margin-right: 12px;
          flex-shrink: 0;
        }

        .input-wrapper-refined input {
          width: 100%;
          border: none !important;
          background: transparent !important;
          padding: 0 !important;
          font-weight: 600;
          color: #1e293b;
          font-size: 0.95rem;
          outline: none;
          height: 100%;
        }

        .input-wrapper-refined:focus-within {
          background: #fff;
          border-color: #0f172a;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
        }

        .input-wrapper-refined:focus-within .input-icon {
          color: #0f172a;
        }

        /* Prevent browser autofill from changing background color */
        .input-wrapper-refined input:-webkit-autofill,
        .input-wrapper-refined input:-webkit-autofill:hover, 
        .input-wrapper-refined input:-webkit-autofill:focus, 
        .input-wrapper-refined input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px white inset !important;
          -webkit-text-fill-color: #1e293b !important;
        }

        .input-wrapper-refined.error {
          border-color: #fca5a5;
          background: #fff8f8;
        }

        /* Removed green border on valid state as requested */
        .input-wrapper-refined.valid {
          border-color: #e2e8f0;
        }

        .field-error-text {
          color: #ef4444;
          font-size: 0.75rem;
          font-weight: 600;
          margin-top: 4px;
          margin-left: 4px;
          display: block;
          animation: reveal 0.3s ease-out;
        }

        .password-toggle-btn {
          background: none; border: none; color: #94a3b8; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          padding: 8px; border-radius: 8px; transition: all 0.2s;
          margin-left: 8px;
        }
        .password-toggle-btn:hover { color: #0f172a; background: #f1f5f9; }

        .stagger-1 { animation: staggerIn 0.5s ease-out 0.1s both; }
        .stagger-2 { animation: staggerIn 0.5s ease-out 0.2s both; }
        .stagger-3 { animation: staggerIn 0.5s ease-out 0.3s both; }
        .stagger-4 { animation: staggerIn 0.5s ease-out 0.4s both; }
        .stagger-5 { animation: staggerIn 0.5s ease-out 0.5s both; }

        .form-options { display: flex; justify-content: flex-end; }
        .forgot-link { color: #64748b; font-weight: 600; font-size: 0.85rem; text-decoration: none; transition: color 0.2s; }
        .forgot-link:hover { color: #0f172a; text-decoration: underline; }

        .login-glow-btn {
          background: #0f172a; color: #fff; padding: 18px; border-radius: 14px;
          font-weight: 800; font-size: 1rem; border: none; cursor: pointer;
          margin-top: 10px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
          transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          position: relative; overflow: hidden;
        }

        .login-glow-btn::before {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
          transform: translateX(-100%); transition: transform 0.6s;
        }

        .login-glow-btn:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 15px 40px rgba(15, 23, 42, 0.3);
          background: #1e293b;
        }
        .login-glow-btn:hover::before { transform: translateX(100%); }
        .login-glow-btn:active { transform: translateY(0) scale(0.98); }
        .login-glow-btn:disabled { opacity: 0.7; cursor: not-allowed; transform: none !important; }

        .error-alert {
          background: #fff1f2; border: 1px solid #ffe4e6; color: #e11d48;
          padding: 16px; border-radius: 12px; font-size: 0.9rem; font-weight: 600;
          display: flex; align-items: center; gap: 12px;
          animation: shake 0.5s cubic-bezier(.36,.07,.19,.97) both;
        }

        @keyframes shake {
          10%, 90% { transform: translateX(-1px); }
          20%, 80% { transform: translateX(2px); }
          30%, 50%, 70% { transform: translateX(-3px); }
          40%, 60% { transform: translateX(3px); }
        }

        .auth-loader { display: flex; align-items: center; justify-content: center; gap: 12px; }
        .bouncing-logo {
          animation: logo-bounce 0.8s cubic-bezier(0.28, 0.84, 0.42, 1) infinite;
        }

        @keyframes logo-bounce {
          0%, 100% {
            transform: translateY(0) scaleX(1);
          }
          40% {
            transform: translateY(-8px) scaleX(0.9);
          }
          50% {
            transform: translateY(-8px) scaleX(0.9);
          }
          85% {
            transform: translateY(0) scaleX(1.1);
          }
        }

        .login-glow-btn .btn-content { display: flex; align-items: center; justify-content: center; gap: 12px; }
        .login-glow-btn .btn-icon { transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
        .login-glow-btn:hover .btn-icon { transform: rotate(-10deg) scale(1.1); }

        .form-footer { margin-top: 60px; padding-top: 30px; border-top: 1px solid #f1f5f9; text-align: center; }
        .footer-note { color: #94a3b8; font-size: 0.85rem; font-weight: 500; line-height: 1.6; }
        .footer-note b { color: #64748b; font-weight: 700; }
        .footer-note a { color: #64748b; text-decoration: none; font-weight: 700; transition: color 0.2s; }
        .footer-note a:hover { color: #0f172a; }

        @media (max-width: 1200px) {
          .overlay-content { padding: 40px; }
          .title { font-size: 2.8rem; }
        }

        @media (max-width: 1024px) {
          .login-image-side { display: none; }
          .login-wrapper { background: #f8fafc; }
          .login-form-side { background: transparent; }
          .form-container { background: #fff; padding: 48px; border-radius: 32px; box-shadow: 0 40px 100px rgba(0,0,0,0.08); }
        }

        @media (max-width: 480px) {
          .form-container { padding: 32px 24px; }
          .form-brand-flex h3 { font-size: 1.25rem; }
          .login-glow-btn { padding: 16px; }
        }
      `}</style>
    </div>
  );
};

export default Login;
