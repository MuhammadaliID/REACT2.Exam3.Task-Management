<<<<<<< HEAD
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";
=======
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000/api/v1";
>>>>>>> 1369c7864ccd24709135314fd206e9e6f83900c7

export async function projectApi(path, options = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message || data?.message || `Request failed (${response.status})`);
  }
  return data;
}

export function workspaceProjectsPath(slug) {
  return `/workspaces/${encodeURIComponent(slug)}/projects`;
}

export function projectPath(slug, projectId) {
  return `${workspaceProjectsPath(slug)}/${encodeURIComponent(projectId)}`;
}

