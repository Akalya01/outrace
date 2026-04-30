const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const apiCache = new Map();

/**
 * Centralized request handler to handle global auth failures, caching, and preloading.
 */
const apiRequest = async (endpoint, options = {}) => {
  const token = sessionStorage.getItem('accessToken');
  
  // Only cache GET requests by default
  const isCacheable = (!options.method || options.method.toUpperCase() === 'GET') && !options.noCache;
  const cacheKey = `${endpoint}-${JSON.stringify(options.body || '')}`;

  if (isCacheable && apiCache.has(cacheKey) && !options.refresh) {
    console.log(`[API Cache] Hit: ${endpoint}`);
    return apiCache.get(cacheKey);
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers,
  };

  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json();

    // Check for "Not authorized" or 401 status to trigger logout
    if (data.message === "Not authorized, token failed" || response.status === 401) {
      window.dispatchEvent(new Event('outrace-unauthorized'));
    }

    if (isCacheable && response.ok) {
      apiCache.set(cacheKey, data);
    }

    // Invalidate cache for this endpoint and related resources if it was a mutation
    if (!isCacheable && response.ok) {
      console.log(`[API Cache] Invalidating resources related to: ${endpoint}`);
      const resourceBase = endpoint.split('?')[0].split('/').slice(0, 3).join('/'); // e.g., /api/devices
      for (const key of apiCache.keys()) {
        if (key.startsWith(resourceBase)) {
          apiCache.delete(key);
        }
      }
    }

    return data;
  } catch (error) {
    console.error(`API Error in ${endpoint}:`, error);
    throw error;
  }
};

/**
 * Preloads essential data into the cache for a snappier user experience.
 * This should be called after a successful login or app initialization.
 */
export const preloadAllModules = async () => {
  console.log('[API] Preloading module data...');
  try {
    const commonEndpoints = [
      '/api/admin/analytics/fleet-pulse',
      '/api/admin/analytics/health',
      '/api/admin/analytics/activity',
      '/api/admin/analytics/fleet-composition',
      '/api/vehicles',
      '/api/admin/analytics/recent-trips?page=1&limit=10',
      '/api/devices?page=1&limit=50',
      '/api/reports/fleet-distance?page=1&limit=10',
      '/api/vehicles/types'
    ];

    // Fire-and-forget preloading to avoid blocking the UI
    commonEndpoints.forEach(endpoint => {
      apiRequest(endpoint, { refresh: true }).catch(() => {});
    });
    
    return true;
  } catch (err) {
    console.error('Preloading failed:', err);
    return false;
  }
};

export const clearCache = () => {
  console.log('[API Cache] Clearing all entries...');
  apiCache.clear();
};

/**
 * Handles the login API call
 * @param {string} email 
 * @param {string} password 
 * @returns {Promise<Object>} The API response data
 */
export const loginUser = async (email, password) => {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    headers: {} // Login doesn't need auth header
  });
};


/**
 * Gets the user profile
 * @returns {Promise<Object>}
 */
export const getProfile = async () => {
  return apiRequest('/api/auth/profile');
};

/**
 * Updates the user profile
 * @param {Object} profileData { name, phone_number }
 * @returns {Promise<Object>}
 */
export const updateProfile = async (profileData) => {
  return apiRequest('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(profileData),
  });
};

/**
 * Changes the user password
 * @param {Object} passwordData { oldPassword, newPassword }
 * @returns {Promise<Object>}
 */
export const changePassword = async (passwordData) => {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(passwordData),
  });
};
/**
 * Fetches all users for the admin
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getAllUsers = async (page = 1, limit = 25) => {
  const token = sessionStorage.getItem('accessToken');
  try {
    const response = await fetch(`${BASE_URL}/api/admin/users?page=${page}&limit=${limit}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API Error in getAllUsers:', error);
    throw error;
  }
};

/**
 * Fetches specific user details
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export const getUserDetails = async (userId) => {
  const token = sessionStorage.getItem('accessToken');
  try {
    const response = await fetch(`${BASE_URL}/api/admin/users/${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API Error in getUserDetails:', error);
    throw error;
  }
};

/**
 * Updates a user's information
 * @param {string} userId
 * @param {Object} userData { name: '...' }
 * @returns {Promise<Object>}
 */
export const updateUser = async (userId, userData) => {
  const token = sessionStorage.getItem('accessToken');
  try {
    const response = await fetch(`${BASE_URL}/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API Error in updateUser:', error);
    throw error;
  }
};

/**
 * Registers a new user
 * @param {Object} userData { name, email, phone_number, password, role_id }
 * @returns {Promise<Object>}
 */
export const registerUser = async (userData) => {
  const token = sessionStorage.getItem('accessToken');
  try {
    const response = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API Error in registerUser:', error);
    throw error;
  }
};

/**
 * Blocks or unblocks a user
 * @param {string} userId
 * @param {boolean} isBlocked
 * @returns {Promise<Object>}
 */
export const blockUser = async (userId, isBlocked) => {
  const token = sessionStorage.getItem('accessToken');
  try {
    const response = await fetch(`${BASE_URL}/api/admin/users/${userId}/block`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ isBlocked }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API Error in blockUser:', error);
    throw error;
  }
};

/**
 * Fetches all devices in the system
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getAllDevices = async (page = 1, limit = 50) => {
  return apiRequest(`/api/devices?page=${page}&limit=${limit}`);
};

/**
 * Registers a new hardware device
 * @param {Object} deviceData { imei, tracker_id, module_model }
 * @returns {Promise<Object>}
 */
export const registerDevice = async (deviceData) => {
  return apiRequest('/api/devices/register', {
    method: 'POST',
    body: JSON.stringify(deviceData),
  });
};

/**
 * Fetches specific device details
 * @param {string} deviceId
 * @returns {Promise<Object>}
 */
export const getDeviceDetails = async (deviceId) => {
  return apiRequest(`/api/devices/${deviceId}`);
};

/**
 * Blocks or unblocks a device
 * @param {string} deviceId
 * @returns {Promise<Object>}
 */
export const toggleBlockDevice = async (deviceId) => {
  return apiRequest(`/api/devices/${deviceId}/toggle-block`, {
    method: 'PATCH'
  });
};

/**
 * Updates device metadata
 * @param {string} deviceId
 * @param {Object} updateData
 * @returns {Promise<Object>}
 */
export const updateDeviceMetadata = async (deviceId, updateData) => {
  return apiRequest(`/api/devices/${deviceId}`, {
    method: 'PATCH',
    body: JSON.stringify(updateData),
  });
};

/**
 * Deactivates a device
 * @param {string} deviceId
 * @returns {Promise<Object>}
 */
export const deactivateDevice = async (deviceId) => {
  return apiRequest(`/api/devices/${deviceId}/deactivate`, {
    method: 'POST'
  });
};

/**
 * Fetches all vehicles
 * @returns {Promise<Object>}
 */
export const getAllVehicles = async () => {
  return apiRequest('/api/vehicles');
};

/**
 * Fetches specific vehicle detailed info
 * @param {string} vehicleId
 * @returns {Promise<Object>}
 */
export const getVehicleDetails = async (vehicleId) => {
  return apiRequest(`/api/vehicles/${vehicleId}`);
};

/**
 * Fetches supported vehicle types
 * @returns {Promise<Object>}
 */
export const getVehicleTypes = async () => {
  return apiRequest('/api/vehicles/types');
};

/**
 * Registers a new vehicle
 * @param {Object} vehicleData { registrationNumber, model, type, deviceId, imei }
 * @returns {Promise<Object>}
 */
export const registerVehicle = async (vehicleData) => {
  return apiRequest('/api/vehicles/register', {
    method: 'POST',
    body: JSON.stringify(vehicleData),
  });
};

/**
 * Fetches trips filtered by userId and optional startDate
 * @param {string} userId
 * @param {string} startDate (format: YYYY-MM-DD)
 * @returns {Promise<Object>}
 */
export const getTripsByUser = async (userId, startDate) => {
  let endpoint = `/api/trips?userId=${userId}`;
  if (startDate) {
    endpoint += `&startDate=${startDate}`;
  }
  return apiRequest(endpoint);
};

/**
 * Fetches trips filtered by vehicleId
 * @param {string} vehicleId
 * @returns {Promise<Object>}
 */
export const getVehicleTrips = async (vehicleId) => {
  return apiRequest(`/api/trips?vehicleId=${vehicleId}`);
};

/**
 * Fetches historical GPS logs for a specific device within a timeframe
 * @param {string} deviceId 
 * @param {string} start (ISO string, optional)
 * @param {string} end (ISO string, optional)
 * @returns {Promise<Object>}
 */
export const getGPSHistory = async (deviceId, start, end) => {
  let url = `/api/gps/history?deviceId=${deviceId}`;
  if (start) url += `&start=${start}`;
  if (end) url += `&end=${end}`;
  return apiRequest(url);
};

/**
 * Fetches daily trip/distance summary for a vehicle
 * @param {string} vehicleId 
 * @returns {Promise<Object>}
 */
export const getDistanceReport = async (vehicleId) => {
  return apiRequest(`/api/reports/distance?vehicleId=${vehicleId}`);
};

/**
 * Fetches usage analytics (speed & frequency) for a vehicle
 * @param {string} vehicleId 
 * @param {string} start (YYYY-MM-DD, optional)
 * @returns {Promise<Object>}
 */
export const getUsageReport = async (vehicleId, start) => {
  const query = start ? `&start=${start}` : '';
  return apiRequest(`/api/reports/usage?vehicleId=${vehicleId}${query}`);
};

/**
 * Fetches monthly activity records for analytics
 * @returns {Promise<Object>}
 */
export const getMonthlyActivity = async () => {
  return apiRequest('/api/admin/analytics/activity');
};

/**
 * Fetches device health metrics for analytics
 * @returns {Promise<Object>}
 */
export const getDeviceHealthAnalytics = async () => {
  return apiRequest('/api/admin/analytics/health');
};

/**
 * Fetches the most recent trips for the fleet
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getRecentTrips = async (page = 1, limit = 10) => {
  return apiRequest(`/api/admin/analytics/recent-trips?page=${page}&limit=${limit}`);
};

/**
 * Fetches live fleet pulse and vehicle telemetry
 * @returns {Promise<Object>}
 */
export const getFleetPulseAnalytics = async () => {
  return apiRequest('/api/admin/analytics/fleet-pulse');
};
/**
 * Fetches fleet composition and performance analytics
 * @returns {Promise<Object>}
 */
export const getFleetComposition = async () => {
  return apiRequest('/api/admin/analytics/fleet-composition');
};
/**
 * Fetches recent GPS logs from the entire fleet stream
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getFleetGPSStream = async (page = 1, limit = 10) => {
  return apiRequest(`/api/gps/logs?page=${page}&limit=${limit}`);
};

/**
 * Fetches fleet-wide distance report
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getFleetDistanceReport = async (page = 1, limit = 10) => {
  return apiRequest(`/api/reports/fleet-distance?page=${page}&limit=${limit}`);
};

/**
 * Fetches active administrative alerts
 * @param {number} skip
 * @param {number} limit
 * @returns {Promise<Object>}
 */
export const getActiveAlerts = async (skip = 0, limit = 20) => {
  return apiRequest(`/api/alerts/admin/all?status=ACTIVE&skip=${skip}&limit=${limit}`);
};

/**
 * Acknowledges an alert
 * @param {string} alertId
 * @returns {Promise<Object>}
 */
export const acknowledgeAlert = async (alertId) => {
  return apiRequest(`/api/alerts/admin/${alertId}/acknowledge`, {
    method: 'PATCH'
  });
};
