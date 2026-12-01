import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LocalizationProvider } from './i18n/Localization';
import { ConfirmationProvider } from './components/ConfirmationProvider';
import { KanaInputProvider } from './components/KanaInputProvider';
import './style.css';
import './mobile.css';
import './keyboardLayouts.css';
import './search.css';
// A relative <base> must stop moving when the language selector changes history.
const assetBase = document.querySelector('base');
if (assetBase) assetBase.href = document.baseURI;
if (window.kanso) {
  document.getElementById('site-loading')?.remove();
  document.documentElement.classList.remove('site-booting');
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocalizationProvider>
      <ConfirmationProvider>
        <KanaInputProvider>
          <App />
        </KanaInputProvider>
      </ConfirmationProvider>
    </LocalizationProvider>
  </React.StrictMode>,
);
