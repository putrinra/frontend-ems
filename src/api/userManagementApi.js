// frontend-ems/src/api/userManagementApi.js
import axios from "axios";

const apiClient = axios.create({
  baseURL: "/api/admin/users",
  timeout: 10000,
  withCredentials: true,
});

export async function fetchUserManagementUsers() {
  const { data } = await apiClient.get("");
  return data;
}

export async function createUserManagementUser(payload) {
  const { data } = await apiClient.post("", payload);
  return data;
}

export async function updateUserManagementUser(userId, payload) {
  const { data } = await apiClient.put(`/${userId}`, payload);
  return data;
}

export async function deleteUserManagementUser(userId) {
  const { data } = await apiClient.delete(`/${userId}`);
  return data;
}

export async function syncUserManagementUsers() {
  const { data } = await apiClient.post("/sync");
  return data;
}

export async function exportUserManagementUsers(userIds) {
  const response = await apiClient.post(
    "/export",
    { user_ids: userIds },
    { responseType: "blob" },
  );
  return response;
}
