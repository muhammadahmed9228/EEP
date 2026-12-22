import axios from "axios";
import { createReadStore, readKey } from './readStore';
const reads = createReadStore();
let sessionScope = '';
let sessionEpoch = 0;
let sessionListener = () => {};
export const onSessionInvalidated = listener => { sessionListener = listener; };
export const resetSession = (broadcast = false) => {
  sessionEpoch++; sessionScope = ''; reads.clear();
  if (broadcast) { try { localStorage.setItem('eep-session-event', JSON.stringify({at:Date.now(),nonce:Math.random()})); } catch { /* Storage may be unavailable; local invalidation still applies. */ } }
};
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === 'eep-session-event') { resetSession(); sessionListener(); }
});
const scopedKey = (url, params) => sessionScope + ':' + readKey(url, params);
export const clearReadCache = () => reads.clear();

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

api.interceptors.request.use(config => { config.sessionEpoch = sessionEpoch; return config; });
api.interceptors.response.use(
  (response) => {
    if (response.config.sessionEpoch !== sessionEpoch) return Promise.reject({status:null,staleSession:true,message:'Session changed. Please retry.'});
    if (!['get', 'head', 'options'].includes(response.config.method)) reads.clear();
    if (/^\/auth\/(login|google|set-password|dev-email)$/.test(response.config.url)) resetSession(true);
    if (/^\/auth\/(me|login|google|set-password|dev-email)$/.test(response.config.url)) {
      const user = response.data?.data?.user;
      const nextScope = user ? JSON.stringify([user.id || user._id, user.role]) : '';
      if (sessionScope !== nextScope) { sessionEpoch++; sessionScope = nextScope; reads.clear(); }
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    if (error.config?.sessionEpoch !== sessionEpoch) return Promise.reject({status:null,staleSession:true,message:'Session changed. Please retry.'});
    if (status === 401 && !/^\/auth\/(login|google|set-password|dev-email)$/.test(error.config?.url || '')) { resetSession(true); sessionListener(); }
    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "Request timed out. Please try again."
        : !error.response
          ? "Unable to reach the server. Please check your connection."
          : "Something went wrong. Please try again.");

    return Promise.reject({
      status: status ?? null,
      message,
      data: error.response?.data ?? null,
    });
  }
);

const networkGet = api.get.bind(api);
const cachePolicy = url => {
  if (/^\/(asana-stats\/(me|employees\/[^/]+)|wes\/(me|employees\/[^/]+))$/.test(url)) return { ttlMs: 30000, staleMs: 300000 };
  if (/^\/attendance\/(me|overview|daily|employees\/[^/]+)$/.test(url)) return { ttlMs: 15000, staleMs: 45000 };
  if (url === '/employees' || url === '/goal-plans' || url === '/goal-plans/me') return { ttlMs: 15000, staleMs: 45000 };
  return null; // In particular: no authentication, access-management, export, or connection-status cache.
};
const decorate = response => {
  if (response.data?.data && typeof response.data.data === 'object' && !Array.isArray(response.data.data)) response.data.data.clientCache = response.clientCache;
  return response;
};
export const peekRead = (url, config = {}) => {
  const response = reads.peek(scopedKey(url, config.params));
  return response ? decorate(response) : null;
};
api.get = (url, config = {}) => {
  const policy = cachePolicy(url);
  if (!policy || config.signal || config.responseType || config.cache === false) return networkGet(url, config);
  return reads.load(scopedKey(url, config.params), async () => {
    const response = await networkGet(url, config);
    if (response.data?.success === false || response.data?.data == null) throw new Error('Invalid read response');
    return { data: response.data, status: response.status };
  }, { ...policy, force: config.forceRefresh === true }).then(decorate);
};

export default api;
