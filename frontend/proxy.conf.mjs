// Proxy del dev-server: redirige /api al backend.
// - Local (npm start): http://localhost:3000
// - Docker (compose.yaml): API_PROXY_TARGET=http://backend:3000
const target = process.env.API_PROXY_TARGET ?? 'http://localhost:3000';

export default {
  '/api': {
    target,
    secure: false,
    changeOrigin: false,
    xfwd: true,
  },
};
