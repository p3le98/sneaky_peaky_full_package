"use strict";
/**
 * @fileoverview Decentralized reputation system using EigenTrust algorithm
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReputationSystem = void 0;
const did_manager_1 = require("../../src/identity/did-manager");
const REPUTATION_DB_NAME = 'sneakyPeakyReputationDB';
const TRUST_RELATIONSHIP_STORE_NAME = 'trustRelationships';
const REPUTATION_DB_VERSION = 1;
const RATER_RATEE_INDEX = 'by_rater_ratee'; // Index for [raterDid, rateeDid]
const RATER_INDEX = 'by_rater'; // Index for raterDid
const RATEE_INDEX = 'by_ratee'; // Index for rateeDid
class ReputationSystem {
    constructor(options = {}) {
        this.initialized = false;
        this.db = null; // Added for IndexedDB
        this.trustGraph = new Map();
        this.reputationCache = new Map();
        this.metrics = {
            averageTrust: 0,
            activeUsers: 0,
            trustGraphSize: 0
        };
        this.options = {
            decayRate: options.decayRate ?? 0.1,
            minTrust: options.minTrust ?? 0,
            maxTrust: options.maxTrust ?? 1,
            eigentrustIterations: options.eigentrustIterations ?? 10
        };
        // No GunDB initialization here for now
    }
    async initialize() {
        if (this.initialized && this.db) { // Check for db as well
            console.log('ReputationSystem already initialized.');
            return;
        }
        await this._initializeDB(); // New private method for DB setup
        // After DB is initialized, load the trust graph from it
        await this._loadTrustGraphFromDB();
        this.initialized = true;
        console.log('ReputationSystem initialized with IndexedDB persistence.');
    }
    async _initializeDB() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                resolve();
                return;
            }
            const request = indexedDB.open(REPUTATION_DB_NAME, REPUTATION_DB_VERSION);
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(TRUST_RELATIONSHIP_STORE_NAME)) {
                    const store = db.createObjectStore(TRUST_RELATIONSHIP_STORE_NAME, {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    // Index to quickly find a specific relationship
                    store.createIndex(RATER_RATEE_INDEX, ['raterDid', 'rateeDid'], { unique: true });
                    // Index to quickly find all relationships by a rater
                    store.createIndex(RATER_INDEX, 'raterDid', { unique: false });
                    // Index to quickly find all relationships for a ratee
                    store.createIndex(RATEE_INDEX, 'rateeDid', { unique: false });
                    console.log(`Object store '${TRUST_RELATIONSHIP_STORE_NAME}' and indexes created.`);
                }
                else {
                    // Handle potential future upgrades if REPUTATION_DB_VERSION changes
                    const store = request.transaction.objectStore(TRUST_RELATIONSHIP_STORE_NAME);
                    if (!store.indexNames.contains(RATER_RATEE_INDEX)) {
                        store.createIndex(RATER_RATEE_INDEX, ['raterDid', 'rateeDid'], { unique: true });
                    }
                    if (!store.indexNames.contains(RATER_INDEX)) {
                        store.createIndex(RATER_INDEX, 'raterDid', { unique: false });
                    }
                    if (!store.indexNames.contains(RATEE_INDEX)) {
                        store.createIndex(RATEE_INDEX, 'rateeDid', { unique: false });
                    }
                    console.log('Ensured indexes exist on existing store.');
                }
            };
            request.onsuccess = (event) => {
                this.db = event.target.result;
                console.log(`Successfully connected to IndexedDB: ${REPUTATION_DB_NAME} version ${REPUTATION_DB_VERSION}`);
                resolve();
            };
            request.onerror = (event) => {
                console.error('ReputationSystem IndexedDB error:', event.target.error);
                reject(new Error('Failed to open ReputationSystem IndexedDB: ' + event.target.error?.message));
            };
        });
    }
    async _loadTrustGraphFromDB() {
        if (!this.db) {
            console.warn('DB not initialized, cannot load trust graph.');
            return;
        }
        this.trustGraph = new Map(); // Clear in-memory graph
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(TRUST_RELATIONSHIP_STORE_NAME, 'readonly');
            const store = transaction.objectStore(TRUST_RELATIONSHIP_STORE_NAME);
            const request = store.getAll();
            request.onsuccess = () => {
                const storedItems = request.result;
                if (storedItems) {
                    for (const item of storedItems) {
                        const raterGraph = this.trustGraph.get(item.raterDid) || new Map();
                        raterGraph.set(item.rateeDid, item.relationship);
                        this.trustGraph.set(item.raterDid, raterGraph);
                    }
                    console.log(`Loaded ${storedItems.length} trust relationships from DB into memory.`);
                }
                this.updateMetrics(); // Update metrics after loading graph
                resolve();
            };
            request.onerror = (event) => {
                console.error('Failed to load trust graph from DB:', event.target.error);
                reject(new Error('Failed to load trust graph from IndexedDB: ' + event.target.error?.message));
            };
        });
    }
    _ensureDbInitialized() {
        if (!this.db) {
            throw new Error('ReputationSystem DB not initialized. Call initialize() first.');
        }
    }
    async getUserReputation(did) {
        if (!this.initialized) {
            throw new Error('Reputation system not initialized');
        }
        const cached = this.reputationCache.get(did);
        if (cached && Date.now() - cached.timestamp < 60000) {
            return cached.value;
        }
        const reputation = await this.calculateEigenTrust(did);
        this.reputationCache.set(did, {
            value: reputation,
            timestamp: Date.now()
        });
        return reputation;
    }
    async updateReputation(did, delta) {
        if (!this.initialized) {
            throw new Error('Reputation system not initialized');
        }
        // Create a system-issued VC-like structure for this reputation update.
        // This is a simplified approach as the "system" doesn't have a managed DID key here.
        const now = new Date().toISOString();
        const systemIssuerDid = 'did:system:platform'; // Special DID for system assertions
        const systemTrustVc = {
            '@context': ['https://www.w3.org/2018/credentials/v1'],
            id: `urn:uuid:${crypto.randomUUID()}`,
            type: ['VerifiableCredential', 'SystemReputationAssertion'],
            issuer: systemIssuerDid,
            issuanceDate: now,
            credentialSubject: {
                id: did,
                trustAdjustment: delta // Using a different term to distinguish from peer-issued trustValue
            },
            // No proof for system-issued assertions in this simplified model, or a non-crypto proof type.
            proof: {
                type: 'SystemAssertion',
                created: now,
                verificationMethod: systemIssuerDid,
                proofPurpose: 'assertionMethod'
            }
        };
        const userTrustGraph = this.trustGraph.get(did) || new Map();
        // Store this system assertion. The key in userTrustGraph for system assertions could be 'system' or the systemIssuerDid.
        // For consistency with how recordTrust works (issuer DID as outer map key, subject DID as inner map key),
        // we should structure this similarly if system-issued VCs are to be part of the main graph queryable by from/to.
        // However, updateReputation targets a specific DID's reputation directly.
        // Let's reconsider. The `trustGraph` is Map<issuerDID, Map<subjectDID, TrustRelationship>>.
        // `updateReputation` is meant to directly influence `did`'s score, not necessarily be an edge from 'system'.
        // The original EigenTrust doesn't explicitly have 'system' as a node that issues trust in the same way peers do.
        // It was more about setting a base score or an adjustment.
        // For now, to fix the type error, we must provide a TrustRelationship containing a VC.
        // Let's assume system assertions are stored as if issued by the systemIssuerDid to the target did.
        const issuerGraph = this.trustGraph.get(systemIssuerDid) || new Map();
        issuerGraph.set(did, { vc: systemTrustVc });
        this.trustGraph.set(systemIssuerDid, issuerGraph);
        this.reputationCache.delete(did);
        this.updateMetrics();
        console.log(`System updated reputation for ${did} with adjustment ${delta}`);
    }
    async recordTrust(vc) {
        if (!this.initialized) {
            throw new Error('Reputation system not initialized');
        }
        // --- Basic VC structural validation ---
        if (!vc.issuer || typeof vc.issuer !== 'string' ||
            !vc.credentialSubject || typeof vc.credentialSubject.id !== 'string' ||
            !vc.proof || typeof vc.proof.jws !== 'string' || typeof vc.proof.verificationMethod !== 'string') {
            console.error('Invalid VC structure: missing issuer, subject ID, proof, JWS, or verificationMethod.');
            return;
        }
        const trustSubject = vc.credentialSubject;
        if (typeof trustSubject.trustValue !== 'number') {
            console.error('Invalid VC: missing trustValue or not a number in credentialSubject.');
            return;
        }
        if (vc.proof.type !== 'Ed25519Signature2020') {
            console.warn(`Received VC with proof type '${vc.proof.type}' but expected 'Ed25519Signature2020'. Will attempt verification.`);
            // Depending on policy, you might reject here or attempt verification if other types are plausible.
        }
        // --- JWS Proof Verification ---
        try {
            const jwsParts = vc.proof.jws.split('..');
            if (jwsParts.length !== 2) {
                throw new Error('Invalid JWS format: must contain two parts separated by ".."');
            }
            const protectedHeaderBase64Url = jwsParts[0];
            const signatureBase64Url = jwsParts[1];
            const protectedHeaderJson = (0, did_manager_1.base64UrlToString)(protectedHeaderBase64Url);
            const protectedHeader = JSON.parse(protectedHeaderJson);
            // Optional: Validate protected header fields
            if (protectedHeader.alg !== 'EdDSA') {
                throw new Error(`Unsupported JWS algorithm: ${protectedHeader.alg}. Expected EdDSA.`);
            }
            if (protectedHeader.kid !== vc.proof.verificationMethod) {
                throw new Error('JWS kid does not match vc.proof.verificationMethod.');
            }
            if (!vc.proof.verificationMethod.startsWith(vc.issuer)) {
                throw new Error('vc.proof.verificationMethod does not seem to be controlled by vc.issuer.');
            }
            // Reconstruct the payload that was signed
            // This is the VC object *without* the proof field, then stringified.
            const { proof, ...vcDataToSign } = vc; // Destructure to separate proof from the rest of the VC data
            const vcPayloadString = JSON.stringify(vcDataToSign); // vcDataToSign is now effectively Omit<VerifiableCredential, 'proof'>
            const vcPayloadBase64Url = (0, did_manager_1.stringToBase64Url)(vcPayloadString);
            // Construct the signing input: BASE64URL(ProtectedHeader) + "." + BASE64URL(Payload)
            const signingInputString = `${protectedHeaderBase64Url}.${vcPayloadBase64Url}`;
            const signingInputBytes = new TextEncoder().encode(signingInputString);
            const signatureBytes = (0, did_manager_1.base64UrlToUint8Array)(signatureBase64Url);
            const isValid = await did_manager_1.DidManager.verify(vc.issuer, signingInputBytes, signatureBytes);
            if (!isValid) {
                console.error(`VC signature verification failed for VC ID: ${vc.id || 'N/A'}, Issuer: ${vc.issuer}`);
                return; // Do not record trust if signature is invalid
            }
            console.log(`VC signature verified successfully for VC ID: ${vc.id || 'N/A'}, Issuer: ${vc.issuer}`);
        }
        catch (error) {
            const errMessage = error instanceof Error ? error.message : String(error);
            console.error(`Error during VC proof verification: ${errMessage}. VC ID: ${vc.id || 'N/A'}, Issuer: ${vc.issuer}`);
            return; // Do not record trust if verification process fails
        }
        // --- End JWS Proof Verification ---
        // Key for the outer map is the issuer's DID
        const fromDid = vc.issuer;
        // Key for the inner map is the subject's DID
        const toDid = trustSubject.id;
        // Persist to IndexedDB first
        this._ensureDbInitialized();
        const newStoredRelationship = {
            raterDid: fromDid,
            rateeDid: toDid,
            relationship: { vc } // This is the TrustRelationship object
        };
        try {
            await new Promise((resolve, reject) => {
                const transaction = this.db.transaction(TRUST_RELATIONSHIP_STORE_NAME, 'readwrite');
                const store = transaction.objectStore(TRUST_RELATIONSHIP_STORE_NAME);
                const index = store.index(RATER_RATEE_INDEX);
                const getRequest = index.get([fromDid, toDid]); // Check if relationship already exists
                getRequest.onsuccess = () => {
                    const existingStoredRelationship = getRequest.result;
                    let putRequest;
                    if (existingStoredRelationship && existingStoredRelationship.id !== undefined) {
                        // Update existing: copy over the auto-generated ID
                        newStoredRelationship.id = existingStoredRelationship.id;
                        putRequest = store.put(newStoredRelationship);
                    }
                    else {
                        // Add new (id will be auto-generated if not provided)
                        // Ensure id is not part of newStoredRelationship if it's a fresh add to let autoincrement work
                        const { id, ...relationshipDataForAdd } = newStoredRelationship;
                        putRequest = store.put(relationshipDataForAdd);
                    }
                    putRequest.onsuccess = () => {
                        console.log(`Successfully persisted trust relationship from ${fromDid} to ${toDid} in DB.`);
                        resolve();
                    };
                    putRequest.onerror = (event) => {
                        console.error('Failed to put trust relationship in DB:', event.target.error);
                        reject(new Error('DB put/add operation failed: ' + event.target.error?.message));
                    };
                };
                getRequest.onerror = (event) => {
                    console.error('Failed to query existing trust relationship in DB:', event.target.error);
                    reject(new Error('DB get operation failed: ' + event.target.error?.message));
                };
                transaction.onerror = (event) => {
                    console.error('Transaction error persisting trust relationship:', event.target.error);
                    reject(new Error('Transaction failed: ' + event.target.error?.message));
                };
            });
        }
        catch (dbError) {
            console.error('Database operation failed while trying to record trust. Aborting in-memory update.', dbError);
            return; // Do not update in-memory graph if DB operation fails
        }
        // Update local trust graph (in-memory)
        const fromTrustGraph = this.trustGraph.get(fromDid) || new Map();
        const relationship = {
            vc: vc
        };
        fromTrustGraph.set(toDid, relationship);
        this.trustGraph.set(fromDid, fromTrustGraph);
        // When recording trust, we might want to clear the cache for the subject of the VC,
        // as their reputation might change based on this new assertion.
        this.reputationCache.delete(toDid);
        this.updateMetrics();
        console.log(`Recorded trust VC from ${fromDid} to ${toDid}`);
    }
    async calculateEigenTrust(did) {
        // Initialize trust vector
        const dids = Array.from(this.trustGraph.keys());
        const n = dids.length;
        const didIndex = dids.indexOf(did);
        if (didIndex === -1) {
            return this.options.minTrust;
        }
        // Create normalized local trust matrix
        const C = Array(n).fill(0).map(() => Array(n).fill(0));
        for (let i = 0; i < n; i++) {
            const fromUser = dids[i];
            const relationships = this.trustGraph.get(fromUser);
            if (!relationships)
                continue;
            // Calculate sum of trust values for normalization
            let sum = 0;
            for (const [/* toUser */ , rel] of relationships) {
                const trustSubject = rel.vc.credentialSubject;
                const value = typeof trustSubject.trustValue === 'number' ? trustSubject.trustValue : 0;
                sum += this.applyDecay(value, new Date(rel.vc.issuanceDate).getTime());
            }
            // Normalize trust values
            for (const [toUser, rel] of relationships) {
                const trustSubject = rel.vc.credentialSubject;
                const value = typeof trustSubject.trustValue === 'number' ? trustSubject.trustValue : 0;
                const j = dids.indexOf(toUser);
                if (j !== -1) {
                    C[i][j] = sum > 0 ? this.applyDecay(value, new Date(rel.vc.issuanceDate).getTime()) / sum : 0;
                }
            }
        }
        // Initialize trust vector
        let t = Array(n).fill(1 / n);
        // Power iteration
        for (let iter = 0; iter < this.options.eigentrustIterations; iter++) {
            const tNew = Array(n).fill(0);
            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    tNew[i] += C[j][i] * t[j];
                }
            }
            // Normalize
            const sum = tNew.reduce((a, b) => a + b, 0);
            t = tNew.map(v => v / sum);
        }
        return t[didIndex];
    }
    applyDecay(value, timestamp) {
        const age = (Date.now() - timestamp) / (1000 * 60 * 60 * 24); // Age in days
        return value * Math.exp(-this.options.decayRate * age);
    }
    updateMetrics() {
        let totalTrust = 0;
        let relationshipCount = 0;
        const activeUsers = new Set();
        for (const [fromUser, relationships] of this.trustGraph) {
            activeUsers.add(fromUser);
            for (const [toUser, rel] of relationships) {
                activeUsers.add(toUser);
                const trustSubject = rel.vc.credentialSubject;
                const value = typeof trustSubject.trustValue === 'number' ? trustSubject.trustValue : 0;
                totalTrust += this.applyDecay(value, new Date(rel.vc.issuanceDate).getTime());
                relationshipCount++;
            }
        }
        this.metrics = {
            averageTrust: relationshipCount > 0 ? totalTrust / relationshipCount : 0,
            activeUsers: activeUsers.size,
            trustGraphSize: relationshipCount
        };
    }
    getMetrics() {
        return { ...this.metrics };
    }
    async cleanup() {
        this.trustGraph.clear();
        this.reputationCache.clear();
        this.initialized = false;
    }
}
exports.ReputationSystem = ReputationSystem;
