import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { IntroGate } from './intro/IntroGate.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

// The service worker (production only): always the newest version, reloading
// once when a new one takes over (src/pwa/registerUpdates.ts).
if (import.meta.env.PROD) {
  void import('./pwa/registerUpdates').then((m) => m.startUpdates());
}

createRoot(rootElement).render(
  <StrictMode>
    <IntroGate />
  </StrictMode>,
);
