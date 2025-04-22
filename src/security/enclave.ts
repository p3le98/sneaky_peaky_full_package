import { BsiCrypto } from '../crypto/bsi';

export class SecureEnclave {
    private readonly crypto: BsiCrypto;
    private template: Uint8Array | null;

    constructor() {
        this.crypto = new BsiCrypto();
        this.template = null;
    }

    /**
     * Stores a biometric template in the secure enclave
     * @param template The template to store
     */
    public async storeTemplate(template: Uint8Array): Promise<void> {
        // Encrypt template using BSI-approved algorithms
        const encryptedTemplate = await this.crypto.encrypt(template);
        this.template = encryptedTemplate;
    }

    /**
     * Retrieves a biometric template from the secure enclave
     * @returns The encrypted template
     */
    public async retrieveTemplate(): Promise<Uint8Array> {
        if (!this.template) {
            throw new Error('No template stored in secure enclave');
        }
        return this.template;
    }

    /**
     * Clears the stored template from the secure enclave
     */
    public clearTemplate(): void {
        this.template = null;
    }
} 