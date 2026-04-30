import React from 'react';
import outraceLogo from '../assets/Outrace-logo.png';

const Logo = ({ size = 48, className = "", variant = "premium" }) => {
  const imageStyle = {
    width: size * 2.2,
    height: size * 2.2,
    objectFit: 'contain',
    display: 'block',
    maxWidth: 'none'
  };

  if (variant === "classic") {
    return (
      <div 
        className={`outrace-logo classic ${className}`} 
        style={{ 
          width: size, 
          height: size, 
          backgroundColor: '#000000',
          borderRadius: size * 0.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
        }}
      >
        <img 
          src={outraceLogo} 
          alt="Outrace Logo" 
          style={{
            ...imageStyle,
            filter: 'brightness(0) invert(1)'
          }} 
        />
      </div>
    );
  }

  if (variant === "white") {
    return (
      <div 
        className={`outrace-logo white ${className}`} 
        style={{ 
          width: size, 
          height: size, 
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
        }}
      >
        <img 
          src={outraceLogo} 
          alt="Outrace Logo" 
          style={{
            ...imageStyle,
            filter: 'brightness(0) invert(1)'
          }} 
        />
      </div>
    );
  }

  if (variant === "dark") {
    return (
      <div 
        className={`outrace-logo dark ${className}`} 
        style={{ 
          width: size, 
          height: size, 
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
        }}
      >
        <img 
          src={outraceLogo} 
          alt="Outrace Logo" 
          style={imageStyle} 
        />
      </div>
    );
  }

  return (
    <div 
      className={`outrace-logo ${className}`} 
      style={{ 
        width: size, 
        height: size, 
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      <img 
        src={outraceLogo} 
        alt="Outrace Logo" 
        style={imageStyle} 
      />
    </div>
  );
};

export default Logo;
