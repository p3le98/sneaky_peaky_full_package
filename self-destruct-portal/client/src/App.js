import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MessageViewer from './components/MessageViewer';
import NotFound from './components/NotFound';
import './App.css';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<Navigate to="/message" replace />} />
        <Route path="/message" element={<MessageViewer />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default App; 