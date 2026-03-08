import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("fmc_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("fmc_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login:    (data) => api.post("/auth/login", data),
  getMe:    ()     => api.get("/auth/me"),
};

export const issueAPI = {
  getAll:          (params) => api.get("/issues", { params }),
  getNearby:       (params) => api.get("/issues/nearby", { params }),
  getAnalytics:    ()       => api.get("/issues/analytics"),
  getById:         (id)     => api.get(`/issues/${id}`),
  create:          (data)   => api.post("/issues", data),
  upvote:          (id)     => api.patch(`/issues/${id}/upvote`),
  assign:          (id, workerId) => api.patch(`/issues/${id}/assign`, { workerId }),
  updateStatus:    (id, data)     => api.patch(`/issues/${id}/status`, data),
  delete:          (id)           => api.delete(`/issues/${id}`),
  addComment:      (id, text)     => api.post(`/issues/${id}/comments`, { text }),
  checkDuplicate:  (params)       => api.get("/issues/check-duplicate", { params }),
};

export const userAPI = {
  getWorkers: ()           => api.get("/users/workers"),
  getStats:   ()           => api.get("/users/stats"),
  create:     (data)       => api.post("/users", data),
  toggle:     (id)         => api.patch(`/users/${id}/toggle`),
};

export const notifAPI = {
  getAll:   ()   => api.get("/notifications"),
  readAll:  ()   => api.patch("/notifications/read-all"),
  readOne:  (id) => api.patch(`/notifications/${id}/read`),
};

export default api;
