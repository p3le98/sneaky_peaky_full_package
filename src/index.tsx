import React from 'react';
import { createRoot } from 'react-dom/client';
import SecureEmailDemo from './pages/SecureEmailDemo';
import { SecurityProvider } from './contexts/SecurityContext';
import './styles.css'; // Assuming there's a global styles file

// Main application with security context
const App: React.FC = () => {
  return (
    <SecurityProvider>
      <div className="app-container">
        <SecureEmailDemo />
      </div>
    </SecurityProvider>
  );
};

// Render the app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<App />);
} 