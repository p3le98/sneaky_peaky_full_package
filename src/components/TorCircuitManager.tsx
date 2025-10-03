import * as React from 'react';
import { torService } from '../js/tor-service';
import '../styles/TorCircuitManager.css';

const TorCircuitManager: React.FC = () => {
  const [circuitCount, setCircuitCount] = React.useState(0);
  const [lastRotation, setLastRotation] = React.useState<number | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const refreshStatus = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const info = torService.getCircuitInfo();
      setCircuitCount(info.activeCircuits.length);
      setLastRotation(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch status');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRotateCircuits = async () => {
    try {
      setIsLoading(true);
      setError(null);
      await torService.rotateCircuit();
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate circuits');
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    refreshStatus();
    // Set up periodic refresh
    const interval = setInterval(refreshStatus, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const formatTimeAgo = (timestamp: number): string => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m ago`;
  };

  return (
    <div className="tor-circuit-manager">
      <div className="circuit-manager-header">
        <h3>Tor Network Status</h3>
        <button 
          className="refresh-button"
          onClick={refreshStatus}
          disabled={isLoading}
        >
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      <div className="tor-status">
        <div className="status-indicator active">
          <span className="status-dot"></span>
          <span className="status-text">Tor Network Active</span>
        </div>

        <div className="status-details">
          <div className="status-item">
            <span className="status-label">Active Circuits:</span>
            <span className="status-value">{circuitCount}</span>
          </div>
          {lastRotation && (
            <div className="status-item">
              <span className="status-label">Last Rotation:</span>
              <span className="status-value">{formatTimeAgo(lastRotation)}</span>
            </div>
          )}
        </div>

        <div className="status-actions">
          <button
            className="rotate-button"
            onClick={handleRotateCircuits}
            disabled={isLoading}
          >
            Rotate Circuits
          </button>
        </div>
      </div>

      <div className="privacy-notice">
        <p>
          For your privacy, circuit details are not displayed. All traffic is automatically routed through the Tor network.
        </p>
      </div>
    </div>
  );
};

export default TorCircuitManager; 