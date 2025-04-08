/**
 * Network Helper Functions
 * Basic utilities for network operations
 */

import { PeerId } from '@libp2p/interface-peer-id';
import { Connection } from '@libp2p/interface-connection';

/**
 * Format a peer ID for display
 */
export function formatPeerId(peerId: PeerId): string {
  return peerId.toString().substring(0, 8);
}

/**
 * Get connection metrics
 */
export function getConnectionMetrics(conn: Connection) {
  return {
    latency: conn.latency,
    status: conn.status,
    direction: conn.direction
  };
}

/**
 * Calculate network health score
 */
export function calculateHealthScore(metrics: any): number {
  const { latency, uptime, connections } = metrics;
  return (1000 / latency) * (uptime / 100) * Math.log(connections + 1);
} 