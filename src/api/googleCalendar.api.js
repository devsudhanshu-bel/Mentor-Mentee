import api from "./axios";

const BASE_PATH = "/google-calendar";

export const getGoogleCalendarStatus = async () =>
  (await api.get(`${BASE_PATH}/status`)).data.data;

export const startGoogleCalendarConnect = async () =>
  (await api.post(`${BASE_PATH}/connect`)).data.data;

export const finishGoogleCalendarConnect = async ({ code, state }) =>
  (await api.post(`${BASE_PATH}/callback`, { code, state })).data.data;

export const syncGoogleCalendar = async () =>
  (await api.post(`${BASE_PATH}/sync`)).data.data;

export const disconnectGoogleCalendar = async () =>
  (await api.delete(BASE_PATH)).data.data;
