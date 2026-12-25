import api from "./axios";

const unwrap = (response) => response?.data?.data ?? {};

export const searchAdmin = async (query, signal) =>
  unwrap(await api.get("/admin/insights/search", { params: { q: query }, signal }));

export const getMentorFollowUp = async (week = 0) =>
  unwrap(await api.get("/admin/insights/mentor-follow-up", { params: { week } }));

export const sendMentorReminders = async (payload) =>
  unwrap(await api.post("/admin/insights/mentor-follow-up/remind", payload));

export const getStudentsNeedingAttention = async () =>
  unwrap(await api.get("/admin/insights/attention"));

export const getMonthlyReport = async (month) =>
  unwrap(await api.get("/admin/insights/monthly-report", { params: { month } }));
