import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../utils/api';

// Hook thay thế useLocalStorage — fetch data từ API
export function useApi(endpoint) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latestRequest = useRef({ id: 0 });

  const fetchData = useCallback(async ({ background = false } = {}) => {
    if (!endpoint) return;
    const requests = latestRequest.current;
    const requestId = ++requests.id;
    try {
      if (!background) {
        setLoading(true);
        setError(null);
      }
      const result = await api.get(endpoint);
      if (requestId === requests.id) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (requestId !== requests.id) return;
      if (!background) setError(err.message);
      console.error(`Error fetching ${endpoint}:`, err);
    } finally {
      if (requestId === requests.id) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    const requests = latestRequest.current;
    fetchData();
    return () => { requests.id++; };
  }, [fetchData]);

  return [data, setData, { loading: Boolean(endpoint) && loading, error, refetch: fetchData }];
}
