export function getApiBaseUrl() {
  const configured =
    import.meta.env?.VITE_API_URL ||
    (typeof process !== 'undefined' && process.env?.REACT_APP_API_URL);
  if (configured) return String(configured).replace(/\/+$/, '');
  return '/api';
}

export function getMlServiceOverrideUrl() {
  const configured =
    import.meta.env?.VITE_ML_SERVICE_URL ||
    (typeof process !== 'undefined' && process.env?.REACT_APP_ML_SERVICE_URL);
  return configured ? String(configured).replace(/\/+$/, '') : '';
}
