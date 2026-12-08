import axios from 'axios';

// Cấu hình client gọi REST API
const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('safestay_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const guestToken = localStorage.getItem('safestay_guest_token');
    if (guestToken && !token) {
      config.headers['X-SafeStay-Guest-Token'] = guestToken;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    if (response.data?.guestToken) {
      localStorage.setItem('safestay_guest_token', response.data.guestToken);
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (status === 401 || code === 'ACCOUNT_LOCKED') {
      const hadToken = Boolean(localStorage.getItem('safestay_token'));
      if (hadToken && !window.location.pathname.startsWith('/login')) {
        localStorage.removeItem('safestay_token');
        window.dispatchEvent(
          new CustomEvent('safestay:session-ended', {
            detail: {
              reason: code === 'ACCOUNT_LOCKED' ? 'locked' : 'expired',
              message:
                error.response?.data?.message ||
                'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
            },
          })
        );
      }
    }
    return Promise.reject(error);
  }
);

export default api;
