export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error?.message || 'Unable to complete the request.');
    error.code = data.error?.code;
    throw error;
  }
  return data;
}
export const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body || {}) });
