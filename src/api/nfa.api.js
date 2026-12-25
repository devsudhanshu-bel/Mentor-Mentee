import api from "./axios";

const data = (request) => request.then((response) => response.data.data);
const blob = (url) => api.get(url, { responseType: "blob" }).then((response) => response.data);

// Tells the sidebar badge to refresh.
export const NFA_CHANGED = "nfa-changed";
const changed = async (request) => {
  const result = await data(request);
  window.dispatchEvent(new Event(NFA_CHANGED));
  return result;
};

export const getNfaMe = () => data(api.get("/nfa/me"));
export const getNfaBadge = () => data(api.get("/nfa/badge"));
export const listNfas = () => data(api.get("/nfa"));
export const getNfa = (id) => changed(api.get(`/nfa/${id}`));

export const saveNfa = (id, content) =>
  data(id ? api.put(`/nfa/${id}`, content) : api.post("/nfa", content));
export const deleteNfa = (id) => data(api.delete(`/nfa/${id}`));
export const submitNfa = (id) => changed(api.post(`/nfa/${id}/submit`));
export const decideNfa = (id, decision) => changed(api.post(`/nfa/${id}/decision`, decision));
export const withdrawNfa = (id, withdrawal) => changed(api.post(`/nfa/${id}/withdraw`, withdrawal));

export const getNfaPdf = (id) => blob(`/nfa/${id}/pdf`);
export const getNfaScan = (id) => blob(`/nfa/${id}/scan`);
export const uploadNfaScan = (form) => data(api.post("/nfa/scans", form));

export const getNfaSignature = () => blob("/nfa/signature");
export const saveNfaSignature = (form) => data(api.put("/nfa/signature", form));

export const errorText = (error, fallback) => error.response?.data?.message || fallback;
