import api from "../api/axios";

// Uses the shared axios instance so the JWT is attached and an expired
// session (401) logs the mentor out consistently with the rest of the app.
const BASE_PATH = "/mentor/internships";

async function request(path, { method = "GET", data } = {}) {
  try {
    const response = await api.request({
      url: `${BASE_PATH}${path}`,
      method,
      data,
    });

    return response.data;
  } catch (error) {
    const result = error?.response?.data;

    throw new Error(
      result?.message ||
        result?.error ||
        (typeof result === "string" && result) ||
        (error?.response
          ? `Request failed (${error.response.status})`
          : error?.message || "Request failed"),
      { cause: error }
    );
  }
}

const mentorInternshipService = {
  getInitialQueue: () => request("/initial"),

  getCompletionQueue: () => request("/completion"),

  getDetails: (id) => request(`/${encodeURIComponent(id)}`),

  getReviewHistory: (id) =>
    request(`/${encodeURIComponent(id)}/reviews`),

  reviewInitial: (id, payload) =>
    request(`/${encodeURIComponent(id)}/initial-review`, {
      method: "PATCH",
      data: payload,
    }),

  reviewCompletion: (id, payload) =>
    request(`/${encodeURIComponent(id)}/completion-review`, {
      method: "PATCH",
      data: payload,
    }),
};

export default mentorInternshipService;
