const storeClient = axios.create({
  baseURL: '/api/',
  timeout: 10000,
  withCredentials: true,
  headers: { Accept: 'application/json' }
});

async function api(url, method = 'GET', data) {
  try {
    const response = await storeClient.request({ url, method, data });
    return response.data;
  } catch (err) {
    const status = err.response?.status;
    if (status === 401 && !url.startsWith('auth/')) {
      location.href = 'login.html';
    }
    const message = err.code === 'ECONNABORTED'
      ? 'The store took too long to respond. Check your connection.'
      : 'The store is unavailable. Please try again later.';
    throw new Error(err.response?.data?.error || message, { cause: err });
  }
}
