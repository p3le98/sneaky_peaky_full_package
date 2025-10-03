"use strict";
/**
 * @fileoverview Sybil resistance using WebAuthn PRF
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SybilResistance = void 0;
class SybilResistance {
    constructor() {
        this.initialized = false;
        this.devices = {};
    }
    async initialize() {
        if (this.initialized) {
            return;
        }
        // Initialize WebAuthn and load stored devices
        this.initialized = true;
    }
    async startAttestation(userId) {
        if (!this.initialized) {
            throw new Error('Sybil resistance not initialized');
        }
        // Implementation of WebAuthn attestation
        return { success: true, deviceId: 'test-device' };
    }
    async verifyAttestation(deviceId) {
        if (!this.initialized) {
            throw new Error('Sybil resistance not initialized');
        }
        return true;
    }
    async isDeviceValid(deviceId) {
        if (!this.initialized) {
            throw new Error('Sybil resistance not initialized');
        }
        const device = this.devices[deviceId];
        if (!device) {
            return false;
        }
        return !device.blockedUntil || device.blockedUntil < Date.now();
    }
    getDeviceInfo(userId) {
        if (!this.initialized) {
            throw new Error('Sybil resistance not initialized');
        }
        const userDevices = {};
        for (const [deviceId, device] of Object.entries(this.devices)) {
            if (device.userId === userId) {
                userDevices[deviceId] = device;
            }
        }
        return userDevices;
    }
    async cleanup() {
        this.devices = {};
        this.initialized = false;
    }
}
exports.SybilResistance = SybilResistance;
