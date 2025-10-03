"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.utils = exports.DEFAULT_BOOTSTRAP_NODES = exports.PROTOCOL_VERSION = exports.VERSION = exports.DHTSharding = exports.QRCodeGenerator = exports.LightweightAuth = exports.KeyStore = exports.P2PKeyExchange = void 0;
// Export all modules
var p2p_key_exchange_1 = require("./key-exchange/p2p-key-exchange");
Object.defineProperty(exports, "P2PKeyExchange", { enumerable: true, get: function () { return p2p_key_exchange_1.P2PKeyExchange; } });
var key_store_1 = require("./key-exchange/key-store");
Object.defineProperty(exports, "KeyStore", { enumerable: true, get: function () { return key_store_1.KeyStore; } });
var zero_knowledge_proof_1 = require("./key-exchange/zero-knowledge-proof");
Object.defineProperty(exports, "LightweightAuth", { enumerable: true, get: function () { return zero_knowledge_proof_1.LightweightAuth; } });
var qr_code_generator_1 = require("./key-exchange/qr-code-generator");
Object.defineProperty(exports, "QRCodeGenerator", { enumerable: true, get: function () { return qr_code_generator_1.QRCodeGenerator; } });
var dht_sharding_1 = require("./key-exchange/dht-sharding");
Object.defineProperty(exports, "DHTSharding", { enumerable: true, get: function () { return dht_sharding_1.DHTSharding; } });
// Export constants
exports.VERSION = '0.2.0';
exports.PROTOCOL_VERSION = '1.0.0';
exports.DEFAULT_BOOTSTRAP_NODES = [
    '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
    '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
];
// Export utility functions
exports.utils = {
    /**
     * Convert a Uint8Array to a hex string
     */
    bytesToHex(bytes) {
        return Array.from(bytes)
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    },
    /**
     * Convert a hex string to a Uint8Array
     */
    hexToBytes(hex) {
        const bytes = new Uint8Array(hex.length / 2);
        for (let i = 0; i < hex.length; i += 2) {
            bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
        }
        return bytes;
    },
    /**
     * Generate a random peer ID
     */
    generatePeerId() {
        const bytes = new Uint8Array(32);
        crypto.getRandomValues(bytes);
        return 'Qm' + this.bytesToHex(bytes);
    },
    /**
     * Calculate the XOR distance between two peer IDs
     */
    xorDistance(id1, id2) {
        const bytes1 = this.hexToBytes(id1.slice(2));
        const bytes2 = this.hexToBytes(id2.slice(2));
        let distance = 0;
        for (let i = 0; i < bytes1.length; i++) {
            distance ^= bytes1[i] ^ bytes2[i];
        }
        return distance;
    }
};
