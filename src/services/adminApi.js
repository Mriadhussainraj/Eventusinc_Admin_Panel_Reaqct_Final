const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'eventus_admin_token';

export const getAdminToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const setAdminToken = (token) => {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
};

const buildQuery = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
};

async function request(endpoint, { method = 'GET', body, headers = {} } = {}) {
  const token = getAdminToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const reqHeaders = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(!isFormData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: reqHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }
  return data;
}

export const adminApi = {
  baseUrl: API_BASE_URL,

  // Auth & TopBar
  async login(email, password) {
    const data = await request('/auth/login', {
      method: 'POST',
      body: { email, password, deviceName: 'Eventus Admin Web' },
    });
    if (data.token) setAdminToken(data.token);
    return data;
  },
  async logout() {
    try {
      return await request('/auth/logout', { method: 'POST', body: {} });
    } finally {
      setAdminToken('');
    }
  },
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
  getMe: () => request('/admin/me'),
  getNotifications: (params) => request(`/admin/notifications${buildQuery(params)}`),
  markNotificationRead: (id) => request(`/admin/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/admin/notifications/read-all', { method: 'PATCH' }),

  // 1. Dashboard
  getDashboard: () => request('/admin/dashboard'),

  // 2. Dispatch / Loads
  getLoads: (params) => request(`/admin/loads${buildQuery(params)}`),
  getLoadDetail: (loadId) => request(`/admin/loads/${encodeURIComponent(loadId)}`),
  createLoad: (payload) => request('/admin/loads', { method: 'POST', body: payload }),
  assignLoadDriver: (loadId, driverId) =>
    request(`/admin/loads/${encodeURIComponent(loadId)}/assign`, { method: 'POST', body: { driverId } }),
  updateLoadStatus: (loadId, status) =>
    request(`/admin/loads/${encodeURIComponent(loadId)}/status`, { method: 'PATCH', body: { status } }),

  // 3. Fleet
  getFleet: (params) => request(`/admin/fleet${buildQuery(params)}`),
  addVehicle: (payload) => request('/admin/fleet', { method: 'POST', body: payload }),
  updateVehicle: (truckId, payload) =>
    request(`/admin/fleet/${encodeURIComponent(truckId)}`, { method: 'PATCH', body: payload }),

  // 4 & 5. Owner Operators & Details
  getOwners: (params) => request(`/admin/owners${buildQuery(params)}`),
  createOwner: (payload) => request('/admin/owners', { method: 'POST', body: payload }),
  getOwnerDetails: (ownerId) => request(`/admin/owners/${encodeURIComponent(ownerId)}`),
  updateOwnerStatus: (ownerId, status) =>
    request(`/admin/owners/${encodeURIComponent(ownerId)}/status`, { method: 'PATCH', body: { status } }),
  messageOwner: (ownerId, message) =>
    request(`/admin/owners/${encodeURIComponent(ownerId)}/message`, { method: 'POST', body: { message } }),
  getOwnerDocDownloadUrl: (ownerId, docId) =>
    `${API_BASE_URL}/admin/owners/${encodeURIComponent(ownerId)}/documents/${encodeURIComponent(docId)}/download`,

  // 6. Drivers
  getDrivers: (params) => request(`/admin/drivers${buildQuery(params)}`),
  addDriver: (payload) => request('/admin/drivers', { method: 'POST', body: payload }),
  updateDriverStatus: (driverId, payload) =>
    request(`/admin/drivers/${encodeURIComponent(driverId)}/status`, { method: 'PATCH', body: payload }),

  // 7. Applications
  getApplications: (params) => request(`/admin/applications${buildQuery(params)}`),
  createApplication: (payload) => request('/admin/applications', { method: 'POST', body: payload }),
  approveApplication: (appId) =>
    request(`/admin/applications/${encodeURIComponent(appId)}/approve`, { method: 'POST' }),
  rejectApplication: (appId, reason) =>
    request(`/admin/applications/${encodeURIComponent(appId)}/reject`, { method: 'POST', body: { reason } }),
  requestApplicationDocuments: (appId, payload) =>
    request(`/admin/applications/${encodeURIComponent(appId)}/request-documents`, { method: 'POST', body: payload }),
  reevaluateApplication: (appId) =>
    request(`/admin/applications/${encodeURIComponent(appId)}/re-evaluate`, { method: 'POST' }),

  // 8. Payments
  getPayments: (params) => request(`/admin/payments${buildQuery(params)}`),
  getPaymentDetail: (payoutId) => request(`/admin/payments/${encodeURIComponent(payoutId)}`),
  updatePaymentStatus: (payoutId, payload) =>
    request(`/admin/payments/${encodeURIComponent(payoutId)}/status`, { method: 'PATCH', body: payload }),
  getPaymentsExportUrl: (params) => `${API_BASE_URL}/admin/payments/export${buildQuery(params)}`,

  // 9. Compliance
  getCompliance: (params) => request(`/admin/compliance${buildQuery(params)}`),
  updateDriverComplianceDoc: (driverId, docId, payload) =>
    request(`/admin/compliance/${encodeURIComponent(driverId)}/documents/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      body: payload,
    }),
  getComplianceExportUrl: (params) => `${API_BASE_URL}/admin/compliance/export${buildQuery(params)}`,

  // 10. User Role Management
  getRoles: (params) => request(`/admin/roles${buildQuery(params)}`),
  createUser: (payload) => request('/admin/roles/users', { method: 'POST', body: payload }),
  updateUser: (userId, payload) =>
    request(`/admin/roles/users/${encodeURIComponent(userId)}`, { method: 'PATCH', body: payload }),
  deleteUser: (userId) =>
    request(`/admin/roles/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }),

  // 11. Reports & Analytics
  getReports: (params) => request(`/admin/reports${buildQuery(params)}`),
  getReportsExportUrl: (params) => `${API_BASE_URL}/admin/reports/export${buildQuery(params)}`,

  // 12. System Settings & Session Management
  getSettings: () => request('/admin/settings'),
  updateSettings: (payload) => request('/admin/settings', { method: 'PATCH', body: payload }),
  getSessions: () => request('/admin/sessions'),
  revokeSession: (sessionId) =>
    request(`/admin/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),

  // Authenticated file/CSV download helper
  async downloadFile(endpoint, fallbackFilename = 'download.csv') {
    const token = getAdminToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`Download failed (${response.status})`);
    }
    const blob = await response.blob();
    const disp = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/i.exec(disp);
    const filename = match ? match[1] : fallbackFilename;
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },
};

export default adminApi;
