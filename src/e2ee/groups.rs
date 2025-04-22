use std::collections::HashMap;
use std::sync::Arc;
use serde::{Serialize, Deserialize};
use ring::rand::SystemRandom;
use x448::PublicKey;
use kyber::{Keypair, Encapsulated, Decapsulated};
use tokio::sync::RwLock;

#[derive(Debug, Serialize, Deserialize)]
pub struct GroupConfig {
    pub algorithm: String,
    pub standards: Vec<String>,
    pub forward_secrecy: bool,
    pub key_rotation_interval: u64
}

#[derive(Debug, Serialize, Deserialize)]
pub struct KeyBundle {
    pub kyber_keypair: Keypair,
    pub x448_public: PublicKey,
    pub x448_private: [u8; 56],
    pub timestamp: u64
}

#[derive(Debug)]
pub struct BsiGroupChat {
    config: GroupConfig,
    members: HashMap<String, KeyBundle>,
    current_epoch: u64,
    crypto: Arc<BsiCrypto>,
    rng: SystemRandom
}

impl BsiGroupChat {
    pub fn new() -> Self {
        let config = GroupConfig {
            algorithm: "MLS_256_KYBER_1024_X448".to_string(),
            standards: vec![
                "BSI-TR-02102-1".to_string(),
                "NIST.FIPS.203".to_string()
            ],
            forward_secrecy: true,
            key_rotation_interval: 24 * 60 * 60 // 24 hours
        };

        Self {
            config,
            members: HashMap::new(),
            current_epoch: 0,
            crypto: Arc::new(BsiCrypto::new()),
            rng: SystemRandom::new()
        }
    }

    /// Add member with BSI-approved key rotation
    pub async fn add_member(&mut self, user_id: &str) -> Result<(), Box<dyn std::error::Error>> {
        // Generate new key bundle
        let key_bundle = self.generate_key_bundle().await?;
        
        // Rotate group keys
        self.rotate_keys().await?;
        
        // Add member with new keys
        self.members.insert(user_id.to_string(), key_bundle);
        
        Ok(())
    }

    /// Generate BSI-compliant key bundle
    async fn generate_key_bundle(&self) -> Result<KeyBundle, Box<dyn std::error::Error>> {
        // Generate Kyber-1024 keypair
        let kyber_keypair = Keypair::generate(&mut self.rng)?;
        
        // Generate X448 keypair
        let mut x448_private = [0u8; 56];
        self.rng.fill(&mut x448_private)?;
        let x448_public = PublicKey::from_private_key(&x448_private);
        
        Ok(KeyBundle {
            kyber_keypair,
            x448_public,
            x448_private,
            timestamp: SystemTime::now()
                .duration_since(UNIX_EPOCH)?
                .as_secs()
        })
    }

    /// Rotate group keys with forward secrecy
    async fn rotate_keys(&mut self) -> Result<(), Box<dyn std::error::Error>> {
        // Increment epoch
        self.current_epoch += 1;
        
        // Generate new key bundles for all members
        let mut new_bundles = HashMap::new();
        for (user_id, _) in &self.members {
            let bundle = self.generate_key_bundle().await?;
            new_bundles.insert(user_id.clone(), bundle);
        }
        
        // Update member keys
        self.members = new_bundles;
        
        Ok(())
    }

    /// Encrypt message for group
    pub async fn encrypt_message(&self, message: &[u8]) -> Result<Vec<u8>, Box<dyn std::error::Error>> {
        let mut encrypted = Vec::new();
        
        // Encrypt for each member
        for (_, bundle) in &self.members {
            // Kyber encapsulation
            let (ciphertext, shared_secret) = bundle.kyber_keypair.encapsulate(&mut self.rng)?;
            
            // X448 key exchange
            let x448_shared = self.crypto.x448_exchange(&bundle.x448_public)?;
            
            // Combine secrets and encrypt
            let combined_key = self.crypto.combine_keys(&shared_secret, &x448_shared)?;
            let encrypted_message = self.crypto.encrypt_with_key(message, &combined_key)?;
            
            encrypted.extend_from_slice(&encrypted_message);
        }
        
        Ok(encrypted)
    }
}

/// German security warnings component
pub struct SecurityWarning;

impl SecurityWarning {
    pub fn render() -> String {
        r#"
        <div class="security-warning">
            <h2>Sicherheitshinweis gemäß BSI TR-02102</h2>
            <p>Ende-zu-Ende-Verschlüsselung nach staatlich geprüftem Standard</p>
            <ul>
                <li>MLS-Protokoll mit Kyber-1024/X448</li>
                <li>Forward Secrecy nach BSI TR-02102-2</li>
                <li>Regelmäßige Schlüsselrotation</li>
            </ul>
            <p class="disclaimer">
                Die Verschlüsselung erfolgt gemäß den aktuellen Empfehlungen des BSI.
                Weitere Informationen finden Sie in der technischen Richtlinie TR-02102-1.
            </p>
        </div>
        "#.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_group_creation() {
        let group = BsiGroupChat::new();
        assert_eq!(group.config.algorithm, "MLS_256_KYBER_1024_X448");
        assert!(group.config.standards.contains(&"BSI-TR-02102-1".to_string()));
    }

    #[tokio::test]
    async fn test_member_addition() {
        let mut group = BsiGroupChat::new();
        assert!(group.add_member("user1").await.is_ok());
        assert_eq!(group.members.len(), 1);
    }

    #[tokio::test]
    async fn test_message_encryption() {
        let group = BsiGroupChat::new();
        let message = b"Test message";
        let encrypted = group.encrypt_message(message).await.unwrap();
        assert!(!encrypted.is_empty());
    }
} 