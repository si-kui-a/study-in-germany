import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ThemeProvider } from './lib/theme';
import { ToastProvider } from './lib/toast';
import { legacyHashTarget } from './lib/legacyHash';
import './index.css';

const legacy = legacyHashTarget(import.meta.env.BASE_URL, window.location.hash);
if (legacy) window.history.replaceState(null, '', legacy);

// createRoot (not hydrateRoot): the prerendered HTML is for crawlers and first
// paint; auth, theme and progress state live in the browser, so the client
// renders afresh instead of reconciling against server markup.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>
);
