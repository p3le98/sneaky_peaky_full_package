import React from 'react';
import { createRoot } from 'react-dom/client';
import SecuritySettingsPage from './pages/SecuritySettingsPage';
import { initializeTorService } from './js/tor-service';
import './styles/global.css';

// Initialize Tor service
initializeTorService().catch(error => {
  console.error('Failed to initialize Tor service:', error);
});

// Render the application
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <SecuritySettingsPage />
    </React.StrictMode>
  );
} 