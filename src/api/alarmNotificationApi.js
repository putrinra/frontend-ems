// frontend-ems/src/api/alarmNotificationApi.js
import axios from "axios";

const apiClient = axios.create({
  baseURL: "/api/alarm-logs",
  timeout: 8000,
  withCredentials: true,
});

export async function fetchAlarmNotifications({
  limit = 50,
  offset = 0,
  dateFrom,
  dateTo,
  deviceIds,
  payloadTags,
} = {}) {
  const params = { limit, offset };
  if (dateFrom) params.date_from = dateFrom;
  if (dateTo) params.date_to = dateTo;
  if (deviceIds?.length) params.device_ids = deviceIds.join(",");
  if (payloadTags?.length) params.payload_tags = payloadTags.join(",");
  const { data } = await apiClient.get("/notifications", { params });
  return data;
}

export async function fetchNotificationFilterOptions() {
  const { data } = await apiClient.get("/filter-options");
  return data;
}

export async function markAlarmAsRead(alarmId) {
  const { data } = await apiClient.patch(`/${alarmId}/read`);
  return data;
}

export async function clearAlarmNotification(alarmId) {
  const { data } = await apiClient.patch(`/${alarmId}/clear`);
  return data;
}

export async function markAllAlarmsAsRead() {
  const { data } = await apiClient.patch("/read-all");
  return data;
}
