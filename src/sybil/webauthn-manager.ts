/**
 * @fileoverview WebAuthn-based Sybil resistance
 * 
 * Security Controls:
 * - NIST 800-53 IA-2: Identification and Authentication
 * - NIST 800-53 IA-5: Authenticator Management
 */

interface WebAuthnProof {
    proof: any;
    publicSignals: string[];
    credentialId: string;
}

interface ReputationNode {
    id: string;
    score: number;
    edges: string[];
    timestamp: number;
}

export class WebAuthnManager {
    private static readonly RP_ID = 'sneaky-peaky.chat';
    private static readonly RP_NAME = 'Sneaky Peaky Chat';
    private reputationGraph: Map<string, ReputationNode>;

    constructor() {
        this.reputationGraph = new Map();
    }

    /**
     * Register new WebAuthn credential
     */
    async register(): Promise<PublicKeyCredentialCreationOptions> {
        const challenge = crypto.getRandomValues(new Uint8Array(32));
        
        return {
            rp: {
                id: WebAuthnManager.RP_ID,
                name: WebAuthnManager.RP_NAME
            },
            user: {
                id: crypto.getRandomValues(new Uint8Array(16)),
                name: 'user',
                displayName: 'User'
            },
            challenge,
            pubKeyCredParams: [
                { type: 'public-key', alg: -7 },  // ES256
                { type: 'public-key', alg: -257 } // RS256
            ],
            authenticatorSelection: {
                authenticatorAttachment: 'platform',
                requireResidentKey: true,
                userVerification: 'required'
            },
            attestation: 'direct'
        };
    }

    /**
     * Generate ZKP of unique credential
     */
    async proveHumanity(
        assertion: AuthenticatorAssertionResponse
    ): Promise<WebAuthnProof> {
        // Extract credential data
        const credentialId = this.arrayBufferToBase64(assertion.authenticatorData);
        const signature = this.arrayBufferToBase64(assertion.signature);

        // Generate ZKP
        const { proof, publicSignals } = await (window as any).snarkjs.groth16.fullProve(
            {
                credentialId,
                signature,
                challenge: this.arrayBufferToBase64(assertion.clientDataJSON)
            },
            'webauthnUnique.wasm',
            'webauthnUnique.zkey'
        );

        // Update reputation graph
        this.updateReputation(credentialId);

        return {
            proof,
            publicSignals,
            credentialId
        };
    }

    /**
     * Verify ZKP and check reputation
     */
    async verifyHumanity(
        proof: WebAuthnProof,
        minReputation: number = 0.5
    ): Promise<{isValid: boolean, reputationScore?: number}> {
        // Verify ZKP
        const isZkpValid = await (window as any).snarkjs.groth16.verify(
            'webauthnUnique.vkey.json',
            proof.publicSignals,
            proof.proof
        );

        if (!isZkpValid) {
            return { isValid: false };
        }

        // ZKP is valid, now get the reputation of the credentialId
        const reputation = this.calculateReputation(proof.credentialId);
        
        // The original logic returned true if reputation >= minReputation.
        // Now, we return the validity of ZKP and the actual score, 
        // and let the caller decide based on the score.
        return { isValid: true, reputationScore: reputation };
    }

    /**
     * Update reputation graph
     */
    private updateReputation(credentialId: string): void {
        const node = this.reputationGraph.get(credentialId) || {
            id: credentialId,
            score: 0,
            edges: [],
            timestamp: Date.now()
        };

        // Increment score for active use
        node.score += 0.1;
        node.timestamp = Date.now();

        // Connect to other active nodes
        const recentNodes = Array.from(this.reputationGraph.values())
            .filter(n => Date.now() - n.timestamp < 24 * 60 * 60 * 1000)
            .map(n => n.id);

        node.edges = [...new Set([...node.edges, ...recentNodes])];
        this.reputationGraph.set(credentialId, node);
    }

    /**
     * Calculate reputation score
     */
    private calculateReputation(credentialId: string): number {
        const node = this.reputationGraph.get(credentialId);
        if (!node) return 0;

        // Base score from direct activity
        let score = node.score;

        // Add scores from connected nodes
        for (const edgeId of node.edges) {
            const edgeNode = this.reputationGraph.get(edgeId);
            if (edgeNode) {
                score += edgeNode.score * 0.5; // Weighted contribution
            }
        }

        // Apply time decay
        const hoursSinceActive = (Date.now() - node.timestamp) / (60 * 60 * 1000);
        const decayFactor = Math.exp(-hoursSinceActive / 24); // 24-hour half-life

        return score * decayFactor;
    }

    /**
     * Convert ArrayBuffer to base64
     */
    private arrayBufferToBase64(buffer: ArrayBuffer): string {
        return btoa(String.fromCharCode(...new Uint8Array(buffer)));
    }
} 