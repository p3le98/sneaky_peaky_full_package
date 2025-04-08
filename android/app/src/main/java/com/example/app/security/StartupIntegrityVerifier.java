package com.example.app.security;

import android.content.Context;
import android.graphics.Bitmap;
import android.util.Log;
import java.io.File;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.CompletableFuture;

public class StartupIntegrityVerifier {
    private static final String TAG = "StartupIntegrityVerifier";
    private static final String EVIDENCE_DIR = "tamper_evidence";
    
    private final Context context;
    private final TPM2Validator tpm2Validator;
    private final SGXDCAPAttestation sgxAttestation;
    private final VisualHashValidator visualHashValidator;
    private Bitmap lastKnownGoodHash;
    
    public StartupIntegrityVerifier(Context context) throws NoSuchAlgorithmException, TPM2Validator.TPMException, SGXDCAPAttestation.SGXException {
        this.context = context;
        this.tpm2Validator = new TPM2Validator();
        this.sgxAttestation = new SGXDCAPAttestation();
        this.visualHashValidator = new VisualHashValidator(
            new File(context.getFilesDir(), EVIDENCE_DIR));
    }
    
    public CompletableFuture<VerificationResult> verifySystemIntegrity() {
        return CompletableFuture.supplyAsync(() -> {
            VerificationResult result = new VerificationResult();
            
            try {
                // Step 1: TPM2-TSS PCR Validation
                boolean pcrValid = tpm2Validator.validatePCRs();
                result.setPcrValidationPassed(pcrValid);
                
                if (!pcrValid) {
                    Log.e(TAG, "TPM PCR validation failed");
                    visualHashValidator.documentTamperEvidence("TPM PCR validation failed");
                    return result;
                }
                
                // Step 2: SGX DCAP Remote Attestation
                byte[] systemState = collectSystemState();
                CompletableFuture<Boolean> attestationFuture = 
                    sgxAttestation.performAttestation(systemState);
                
                boolean attestationValid = attestationFuture.get();
                result.setSgxAttestationPassed(attestationValid);
                
                if (!attestationValid) {
                    Log.e(TAG, "SGX DCAP attestation failed");
                    visualHashValidator.documentTamperEvidence("SGX attestation failed");
                    return result;
                }
                
                // Step 3: Visual Hash Comparison
                Bitmap currentHash = visualHashValidator.generateVisualHash(systemState);
                
                if (lastKnownGoodHash != null) {
                    boolean visualHashValid = visualHashValidator.compareVisualHashes(
                        lastKnownGoodHash, currentHash);
                    result.setVisualHashPassed(visualHashValid);
                    
                    if (!visualHashValid) {
                        Log.e(TAG, "Visual hash comparison failed");
                        visualHashValidator.documentTamperEvidence("Visual hash mismatch detected");
                        visualHashValidator.saveEvidence(currentHash, "Failed hash comparison");
                        
                        // Seal the evidence using SGX
                        byte[] sealedEvidence = sgxAttestation.protectData(systemState);
                        storeSecureEvidence(sealedEvidence);
                    }
                } else {
                    // First run, store the hash
                    lastKnownGoodHash = currentHash;
                    result.setVisualHashPassed(true);
                    visualHashValidator.saveEvidence(currentHash, "Initial system state");
                    
                    // Update TPM measurement
                    tpm2Validator.updateMeasurement(8, systemState);
                }
                
            } catch (Exception e) {
                Log.e(TAG, "Error during integrity verification", e);
                result.setError(e.getMessage());
            }
            
            return result;
        });
    }
    
    private void storeSecureEvidence(byte[] sealedEvidence) {
        try {
            File evidenceFile = new File(context.getFilesDir(), 
                String.format("sealed_evidence_%d.bin", System.currentTimeMillis()));
            java.nio.file.Files.write(evidenceFile.toPath(), sealedEvidence);
        } catch (Exception e) {
            Log.e(TAG, "Failed to store secure evidence", e);
        }
    }
    
    private byte[] collectSystemState() {
        StringBuilder state = new StringBuilder();
        state.append(android.os.Build.FINGERPRINT)
            .append(";")
            .append(android.os.Build.BOOTLOADER)
            .append(";")
            .append(android.os.Build.HARDWARE)
            .append(";")
            .append(android.os.Build.VERSION.SECURITY_PATCH)
            .append(";")
            .append(android.os.Build.VERSION.SDK_INT);
        return state.toString().getBytes();
    }
    
    public static class VerificationResult {
        private boolean pcrValidationPassed;
        private boolean sgxAttestationPassed;
        private boolean visualHashPassed;
        private String error;
        
        public boolean isPcrValidationPassed() {
            return pcrValidationPassed;
        }
        
        public void setPcrValidationPassed(boolean pcrValidationPassed) {
            this.pcrValidationPassed = pcrValidationPassed;
        }
        
        public boolean isSgxAttestationPassed() {
            return sgxAttestationPassed;
        }
        
        public void setSgxAttestationPassed(boolean sgxAttestationPassed) {
            this.sgxAttestationPassed = sgxAttestationPassed;
        }
        
        public boolean isVisualHashPassed() {
            return visualHashPassed;
        }
        
        public void setVisualHashPassed(boolean visualHashPassed) {
            this.visualHashPassed = visualHashPassed;
        }
        
        public String getError() {
            return error;
        }
        
        public void setError(String error) {
            this.error = error;
        }
        
        public boolean isOverallVerificationPassed() {
            return pcrValidationPassed && sgxAttestationPassed && visualHashPassed;
        }
    }
} 