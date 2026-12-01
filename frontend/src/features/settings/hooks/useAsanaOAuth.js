import { useState, useEffect, useCallback } from "react";
import {
  getAsanaConnectionStatus,
  getAsanaConnectUrl,
  disconnectAsana,
} from "../services/asanaOAuthService";

const useAsanaOAuth = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await getAsanaConnectionStatus();
      setStatus(res.data || null);
    } catch (err) {
      setError(err?.message || "Failed to load Asana connection status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const connect = useCallback(async () => {
    setActionLoading(true);
    setError(null);

    try {
      const res = await getAsanaConnectUrl();
      const url = res.data?.url;

      if (url) {
        window.location.href = url;
      } else {
        setError("Failed to generate Asana authorization URL.");
      }
    } catch (err) {
      setError(err?.message || "Failed to initiate Asana connection.");
    } finally {
      setActionLoading(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setActionLoading(true);
    setError(null);

    try {
      await disconnectAsana();
      setStatus({ connected: false, method: null });
    } catch (err) {
      setError(err?.message || "Failed to disconnect Asana.");
    } finally {
      setActionLoading(false);
    }
  }, []);

  return {
    status,
    loading,
    actionLoading,
    error,
    connect,
    disconnect,
    refresh: fetchStatus,
  };
};

export default useAsanaOAuth;
