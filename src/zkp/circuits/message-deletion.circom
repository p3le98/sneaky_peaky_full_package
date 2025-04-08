pragma circom 2.0.0;

template MessageDeletion() {
    // Private inputs
    signal private input cid[32];      // Message CID
    signal private input timestamp;    // Deletion timestamp
    
    // Public inputs
    signal public input region;        // Geographic region
    
    // Constants
    signal constant MAX_RETENTION = 90; // Maximum retention days (CCPA)
    
    // Verify timestamp is within retention period
    signal age = timestamp - now();
    signal ageInDays = age / (24 * 60 * 60);
    
    // Ensure message is deleted within retention period
    ageInDays <= MAX_RETENTION;
    
    // Verify region-specific retention
    if (region == 1) { // EU
        ageInDays <= 30; // GDPR
    } else if (region == 2) { // US
        ageInDays <= 90; // CCPA
    } else {
        ageInDays <= 7; // Default
    }
}

component main = MessageDeletion(); 