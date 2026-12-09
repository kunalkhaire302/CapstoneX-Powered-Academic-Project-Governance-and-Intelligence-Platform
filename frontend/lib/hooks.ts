import { profileStorage } from '@/lib/demo';
import { useState, useEffect, useCallback } from 'react';
import api from './api';

/** Generic hook for fetching paginated data from the API */
export function useApi<T>(url: string, params?: Record<string, any>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(url, { params });
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch');
    } finally {
      setLoading(false);
    }
  }, [url, JSON.stringify(params)]);

  useEffect(() => { fetch(); }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

/** Get the current user from localStorage */
export function useCurrentUser() {
  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = profileStorage().getItem('user');
      if (stored) setUser(JSON.parse(stored));
    }
  }, []);
  return user;
}

export function useAuth() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // It's not reactive, but typically useAuth isn't heavily relied on 
      // compared to interceptors. 
      const token = api.defaults.headers.common['Authorization'] || null;
      setToken(token ? (token as string).replace('Bearer ', '') : null);
    }
  }, []);
  return { isAuthenticated: !!token, token };
}
