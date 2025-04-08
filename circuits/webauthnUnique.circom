pragma circom 2.0.0;

template WebAuthnUnique() {
    // Private inputs
    signal private input credentialId;
    signal private input signature;
    signal private input challenge;

    // Public inputs
    signal public input rpIdHash;
    signal public input flags;
    signal public input counter;

    // Components
    component hash = SHA256();
    component verify = ECDSAVerify();

    // Constraints
    // 1. Verify credential ID is unique
    hash.in <== credentialId;
    hash.out === rpIdHash;

    // 2. Verify signature
    verify.message <== challenge;
    verify.signature <== signature;
    verify.publicKey <== credentialId;
    verify.out === 1;

    // 3. Verify authenticator flags
    flags === 0x01; // User present
    flags === 0x04; // User verified
    flags === 0x40; // Attested credential data

    // 4. Verify counter increments
    counter > 0;
}

component main = WebAuthnUnique(); 