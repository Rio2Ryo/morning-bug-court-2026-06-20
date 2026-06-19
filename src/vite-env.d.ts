/// <reference types="vite/client" />
/// <reference types="vitest" />

interface Window {
  __APP_DEBUG__?: import('./lib/court').DebugApi;
}
