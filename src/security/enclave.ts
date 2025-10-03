import { EncryptionService } from '../crypto/encryption-service';
import { UnifiedSecureStorage, SecurityLevel } from '../crypto/secure-storage';

export class SecureEnclave {
    private readonly encryptionService: EncryptionService;
    private readonly storage: UnifiedSecureStorage;
    private template: Uint8Array | null;
    private readonly enclaveId = 'secure-enclave';

    constructor() {
        this.storage = new UnifiedSecureStorage(SecurityLevel.HIGH);
        this.encryptionService = new EncryptionService(this.storage);
        this.template = null;
    }

    /**
     * Stores a biometric template in the secure enclave
     * @param template The template to store
     */
    public async storeTemplate(template: Uint8Array): Promise<void> {
        // Initialize chat session for template storage
        await this.encryptionService.initializeChat(this.enclaveId, 'system', true);
        
        // Encrypt template using Double Ratchet
        const encryptedTemplate = await this.encryptionService.encryptMessage(
            this.enclaveId,
            'system',
            template
        );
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