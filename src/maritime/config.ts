import { MaritimeZone } from './jurisdiction-manager';

export const MARITIME_CONFIG = {
    // UNCLOS zone weights
    ZONE_WEIGHTS: {
        [MaritimeZone.InternalWaters]: 100,
        [MaritimeZone.TerritorialSea]: 200,
        [MaritimeZone.ContiguousZone]: 300,
        [MaritimeZone.ExclusiveEconomicZone]: 400,
        [MaritimeZone.ContinentalShelf]: 500,
        [MaritimeZone.HighSeas]: 1000
    },

    // Reputation settings
    REPUTATION: {
        MIN_REPUTATION: 100,
        WIN_BONUS: 10,
        LOSS_PENALTY: 5,
        DECAY_RATE: 1 // per day
    },

    // Dispute resolution settings
    DISPUTE: {
        TIMEOUT: 3600, // 1 hour in seconds
        MAX_RETRIES: 3,
        CONFIRMATION_BLOCKS: 12
    },

    // Network settings
    NETWORK: {
        RPC_URL: process.env.RPC_URL || 'http://localhost:8545',
        CHAIN_ID: process.env.CHAIN_ID || '1337',
        CONTRACT_ADDRESS: process.env.CONTRACT_ADDRESS || ''
    }
}; 