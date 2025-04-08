import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

const MessageViewer = () => {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState(null);
  const [isDestroyed, setIsDestroyed] = useState(false);
  
  const location = useLocation();
  const navigate = useNavigate();
  
  // Extract message and token from URL parameters
  const params = new URLSearchParams(location.search);
  const encryptedMessage = params.get('message');
  const token = params.get('token');
  
  useEffect(() => {
    // Check if required parameters are present
    if (!encryptedMessage || !token) {
      setError('Missing required parameters. Please ensure you have the complete URL.');
      setLoading(false);
      return;
    }
    
    // Decrypt the message
    const decryptMessage = async () => {
      try {
        const response = await axios.post('/api/decrypt', {
          encryptedMessage,
          token
        });
        
        setMessage(response.data.message);
        setTimeLeft(response.data.expiresIn);
        
        // Start countdown timer
        const timer = setInterval(() => {
          setTimeLeft(prev => {
            if (prev <= 1) {
              clearInterval(timer);
              setIsDestroyed(true);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        
        // Cleanup on component unmount
        return () => clearInterval(timer);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to decrypt message');
      } finally {
        setLoading(false);
      }
    };
    
    decryptMessage();
  }, [encryptedMessage, token]);
  
  // Handle manual destruction of message
  const handleDestroy = async () => {
    try {
      await axios.post('/api/destroy', { token });
      setIsDestroyed(true);
      setMessage('');
    } catch (err) {
      setError('Failed to destroy message');
    }
  };
  
  // Format time remaining
  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };
  
  if (loading) {
    return (
      <div className="card">
        <div className="loading">Decrypting message...</div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="card">
        <div className="alert alert-danger">{error}</div>
        <button onClick={() => navigate('/')}>Return Home</button>
      </div>
    );
  }
  
  if (isDestroyed) {
    return (
      <div className="card">
        <div className="alert alert-info">
          This message has been destroyed and is no longer accessible.
        </div>
        <button onClick={() => navigate('/')}>Return Home</button>
      </div>
    );
  }
  
  return (
    <div className="card">
      <div className="countdown">
        Message will self-destruct in: {formatTime(timeLeft)}
      </div>
      
      <div className="message-content">{message}</div>
      
      <div className="message-actions">
        <button onClick={handleDestroy} className="btn btn-danger">
          Destroy Message Now
        </button>
        <button onClick={() => navigate('/')} className="btn btn-secondary">
          Return Home
        </button>
      </div>
    </div>
  );
};

export default MessageViewer; 