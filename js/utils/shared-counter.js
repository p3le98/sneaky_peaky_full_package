"use strict";
/**
 * Shared Counter with Concurrency Protection
 *
 * This module provides a counter that can be safely incremented and
 * decremented across multiple concurrent contexts using Web Locks.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SharedCounter = void 0;
/**
 * A counter that can be safely accessed concurrently using Web Locks
 */
class SharedCounter {
    /**
     * Creates a new shared counter
     *
     * @param name - Unique name for the counter
     */
    constructor(name) {
        this.name = name;
        this.storageKey = `counter:${name}`;
    }
    /**
     * Increments the counter safely
     *
     * @returns Promise resolving to the new value
     */
    async increment() {
        return navigator.locks.request(`lock:${this.name}`, async () => {
            const currentValue = await this.getValue();
            const newValue = currentValue + 1;
            await this.saveValue(newValue);
            return newValue;
        });
    }
    /**
     * Decrements the counter safely
     *
     * @returns Promise resolving to the new value
     */
    async decrement() {
        return navigator.locks.request(`lock:${this.name}`, async () => {
            const currentValue = await this.getValue();
            const newValue = currentValue - 1;
            await this.saveValue(newValue);
            return newValue;
        });
    }
    /**
     * Gets the current value safely
     *
     * @returns Promise resolving to the current value
     */
    async getValue() {
        return navigator.locks.request(`lock:${this.name}`, { mode: 'shared' }, async () => {
            // In a real implementation, this would retrieve from localStorage or IndexedDB
            // For testing, we'll simulate storage access
            const storedValue = localStorage.getItem(this.storageKey);
            return storedValue ? parseInt(storedValue, 10) : 0;
        });
    }
    /**
     * Resets the counter to zero safely
     *
     * @returns Promise resolving when the counter is reset
     */
    async reset() {
        return navigator.locks.request(`lock:${this.name}`, async () => {
            await this.saveValue(0);
        });
    }
    /**
     * Sets the counter to a specific value safely
     *
     * @param value - The value to set
     * @returns Promise resolving when the value is set
     */
    async setValue(value) {
        return navigator.locks.request(`lock:${this.name}`, async () => {
            await this.saveValue(value);
        });
    }
    /**
     * Performs an atomic update to the counter
     *
     * @param updateFn - Function that takes the current value and returns the new value
     * @returns Promise resolving to the new value
     */
    async update(updateFn) {
        return navigator.locks.request(`lock:${this.name}`, async () => {
            const currentValue = await this.getValue();
            const newValue = updateFn(currentValue);
            await this.saveValue(newValue);
            return newValue;
        });
    }
    /**
     * Helper method to save the value
     *
     * @param value - The value to save
     * @returns Promise resolving when the value is saved
     */
    async saveValue(value) {
        // In a real implementation, this would save to localStorage or IndexedDB
        // For testing, we'll simulate storage access
        localStorage.setItem(this.storageKey, value.toString());
        return Promise.resolve();
    }
}
exports.SharedCounter = SharedCounter;
