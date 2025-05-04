import { Protocol } from '../routing/smart-routing-manager';

export interface DeliveryStatus {
  protocol: Protocol;
  status: 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED';
  timestamp: Date;
  error?: string;
}

export class MessageDeliveryManager {
  private deliveryHistory: Map<string, DeliveryStatus[]> = new Map();

  constructor() {}

  async trackMessage(messageId: string, status: DeliveryStatus): Promise<void> {
    if (!this.deliveryHistory.has(messageId)) {
      this.deliveryHistory.set(messageId, []);
    }
    
    this.deliveryHistory.get(messageId)!.push(status);
  }

  async updateDeliveryStatus(messageId: string, status: DeliveryStatus): Promise<void> {
    await this.trackMessage(messageId, status);
  }

  async getDeliveryStatus(messageId: string): Promise<DeliveryStatus | null> {
    const history = this.deliveryHistory.get(messageId);
    if (!history || history.length === 0) {
      return null;
    }
    
    return history[history.length - 1];
  }
} 