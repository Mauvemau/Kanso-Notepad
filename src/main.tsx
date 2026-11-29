import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LocalizationProvider } from './i18n/Localization';
import { ConfirmationProvider } from './components/ConfirmationProvider';
import './style.css';
import './mobile.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocalizationProvider>
      <ConfirmationProvider>
        <App />
      </ConfirmationProvider>
    </LocalizationProvider>
  </React.StrictMode>,
);
