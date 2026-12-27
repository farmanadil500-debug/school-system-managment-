import { apiFetch } from "./api-client";

export async function fetchRolesAPI() {
  return await apiFetch("/api/v1/roles");
}

export async function createRoleAPI(payload) {
  return await apiFetch("/api/v1/roles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRoleAPI(id, payload) {
  return await apiFetch(`/api/v1/roles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteRoleAPI(id) {
  return await apiFetch(`/api/v1/roles/${id}`, {
    method: "DELETE",
  });
}

export async function updateUserAPI(id, payload) {
  return await apiFetch(`/api/v1/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
