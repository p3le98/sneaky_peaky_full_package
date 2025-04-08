pragma circom 2.0.0;

template RevokeCheck() {
    // Private inputs
    signal private input key;
    signal private input hashedKey;
    
    // Public inputs
    signal public input blockNumber;
    signal public input contractAddress;
    
    // Components
    component hash = SHA384();
    
    // Constraints
    hash.in <== key;
    hash.out === hashedKey;
}

component main = RevokeCheck(); 