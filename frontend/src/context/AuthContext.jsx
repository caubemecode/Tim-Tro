import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function getDefaultRouteForRole(role) {
  if (role === 'QUANTRIVIEN') return '/admin';
  if (role === 'CHUTRO') return '/landlord';
  return '/';
}

/**
 * Validates that a return URL is strictly internal and permitted for the signed-in role.
 */
export function resolveSafeReturnPath(nextParam, role) {
  if (!nextParam || typeof nextParam !== 'string') {
    return getDefaultRouteForRole(role);
  }
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('://')) {
    return getDefaultRouteForRole(role);
  }
  if (trimmed.startsWith('/admin') && role !== 'QUANTRIVIEN') {
    return getDefaultRouteForRole(role);
  }
  if (trimmed.startsWith('/landlord') && role !== 'CHUTRO') {
    return getDefaultRouteForRole(role);
  }
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register')) {
    return getDefaultRouteForRole(role);
  }
  return trimmed;
}

export function getRoleDisplayLabel(role) {
  if (role === 'QUANTRIVIEN') return 'Quản trị viên';
  if (role === 'CHUTRO') return 'Chủ trọ';
  return 'Khách hàng';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [landlordRequest, setLandlordRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('safestay_token');
    if (!token) {
      setUser(null);
      setLandlordRequest(null);
      setLoading(false);
      return null;
    }

    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        if (res.data.token) {
          localStorage.setItem('safestay_token', res.data.token);
        }
        setUser(res.data.user);
        setLandlordRequest(res.data.landlordRequest || null);
        return res.data.user;
      }
      localStorage.removeItem('safestay_token');
      setUser(null);
      setLandlordRequest(null);
      return null;
    } catch {
      localStorage.removeItem('safestay_token');
      setUser(null);
      setLandlordRequest(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    const onSessionEnded = (e) => {
      setUser(null);
      setLandlordRequest(null);
      setSessionNotice(e.detail?.message || 'Phiên đăng nhập đã kết thúc.');
    };
    window.addEventListener('safestay:session-ended', onSessionEnded);
    return () => window.removeEventListener('safestay:session-ended', onSessionEnded);
  }, []);

  const login = async (taiKhoan, matKhau) => {
    setSessionNotice('');
    const res = await api.post('/auth/login', { taiKhoan, email: taiKhoan, matKhau });
    if (res.data.success) {
      localStorage.setItem('safestay_token', res.data.token);
      setUser(res.data.user);
      await fetchUser();
    }
    return res.data;
  };

  const completeOAuthToken = useCallback(
    async (token) => {
      if (!token) return null;
      setSessionNotice('');
      localStorage.setItem('safestay_token', token);
      const freshUser = await fetchUser();
      return freshUser;
    },
    [fetchUser]
  );

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    return res.data;
  };

  const verifyOtp = async (email, otpCode) => {
    const res = await api.post('/auth/verify-otp', { email, otpCode });
    if (res.data.success) {
      localStorage.setItem('safestay_token', res.data.token);
      setUser(res.data.user);
      await fetchUser();
    }
    return res.data;
  };

  const resendOtp = async (email, loaiOTP = 'DANG_KY') => {
    const res = await api.post('/auth/resend-otp', { email, loaiOTP });
    return res.data;
  };

  const forgotPassword = async (email) => {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  };

  const resetPassword = async (email, otpCode, matKhauMoi) => {
    const res = await api.post('/auth/reset-password', { email, otpCode, matKhauMoi });
    return res.data;
  };

  const updateProfile = async (profileData) => {
    const res = await api.put('/auth/profile', profileData);
    if (res.data.success) {
      await fetchUser();
    }
    return res.data;
  };

  const changePassword = async (matKhauHienTai, matKhauMoi) => {
    const res = await api.put('/auth/password', { matKhauHienTai, matKhauMoi });
    if (res.data.success) {
      await fetchUser();
    }
    return res.data;
  };

  const requestLandlord = async (payload) => {
    const res = await api.post('/auth/request-landlord', payload);
    if (res.data.success) {
      await fetchUser();
    }
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('safestay_token');
    setUser(null);
    setLandlordRequest(null);
    setSessionNotice('');
  };

  const value = {
    user,
    landlordRequest,
    loading,
    sessionNotice,
    clearSessionNotice: () => setSessionNotice(''),
    isAuthenticated: Boolean(user),
    isTenant: user?.VaiTro === 'SINHVIEN',
    isLandlord: user?.VaiTro === 'CHUTRO',
    isAdmin: user?.VaiTro === 'QUANTRIVIEN',
    login,
    completeOAuthToken,
    register,
    verifyOtp,
    resendOtp,
    forgotPassword,
    resetPassword,
    updateProfile,
    changePassword,
    requestLandlord,
    refreshUser: fetchUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
