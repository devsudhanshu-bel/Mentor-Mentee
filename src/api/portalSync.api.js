import api from "./axios";

/*
|--------------------------------------------------------------------------
| PORTAL SYNC
| type: "attendance" (ESPro) | "academics" (Knowledge Pro)
|--------------------------------------------------------------------------
*/

const noCache = { headers: { "Cache-Control": "no-cache" } };

export const startPortalSync = async (type) => {
  const response = await api.post(`/mentee/portal-sync/${type}/start`);
  return response.data?.data;
};

export const getPortalSyncStatus = async (type) => {
  const response = await api.get(`/mentee/portal-sync/${type}/status`, noCache);
  return response.data?.data;
};

export const commitPortalSync = async (type, selections) => {
  const response = await api.post(`/mentee/portal-sync/${type}/commit`, { selections });
  return response.data?.data;
};

export const openPortalBrowser = async (type) => {
  const response = await api.post(`/mentee/portal-sync/${type}/open-browser`);
  return response.data?.data;
};

export const ingestPortalSnapshot = async (payload) => {
  const response = await api.post(`/mentee/portal-sync/ingest`, payload);
  return response.data?.data;
};

export const cancelPortalSync = async (type) => {
  const response = await api.post(`/mentee/portal-sync/${type}/cancel`);
  return response.data?.data;
};
