use std::error::Error;
use serde::{Serialize, Deserialize};
use ring::{aead, rand};
use base64::{self, Engine};

pub struct BsiCrypto {
    key: aead::LessSafeKey,
    nonce_gen: rand::SystemRandom
}

impl BsiCrypto {
    pub fn new() -> Self {
        let rng = rand::SystemRandom::new();
        let key_bytes = ring::rand::generate(&rng)
            .expect("Failed to generate key")
            .expose();
        
        let key = aead::LessSafeKey::new(
            aead::UnboundKey::new(&aead::CHACHA20_POLY1305, key_bytes.as_ref())
                .expect("Failed to create key")
        );

        Self {
            key,
            nonce_gen: rng
        }
    }

    pub fn encrypt<T: Serialize>(&self, data: &T) -> Result<Vec<u8>, Box<dyn Error>> {
        let serialized = serde_json::to_vec(data)?;
        
        // Generate nonce
        let mut nonce_bytes = vec![0; aead::NONCE_LEN];
        self.nonce_gen.fill(&mut nonce_bytes)?;
        let nonce = aead::Nonce::assume_unique_for_key(nonce_bytes.try_into()?);
        
        // Encrypt
        let mut in_out = serialized;
        self.key.seal_in_place_append_tag(nonce, aead::Aad::empty(), &mut in_out)?;
        
        // Combine nonce and ciphertext
        let mut result = nonce_bytes;
        result.extend_from_slice(&in_out);
        
        Ok(result)
    }

    pub fn decrypt<T: for<'de> Deserialize<'de>>(&self, data: &[u8]) -> Result<T, Box<dyn Error>> {
        if data.len() < aead::NONCE_LEN {
            return Err("Invalid encrypted data".into());
        }

        // Split nonce and ciphertext
        let (nonce_bytes, ciphertext) = data.split_at(aead::NONCE_LEN);
        let nonce = aead::Nonce::assume_unique_for_key(nonce_bytes.try_into()?);
        
        // Decrypt
        let mut in_out = ciphertext.to_vec();
        let plaintext = self.key.open_in_place(nonce, aead::Aad::empty(), &mut in_out)?;
        
        // Deserialize
        Ok(serde_json::from_slice(plaintext)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::{Serialize, Deserialize};

    #[derive(Serialize, Deserialize, Debug, PartialEq)]
    struct TestData {
        field: String,
        number: i32
    }

    #[test]
    fn test_encryption_roundtrip() {
        let crypto = BsiCrypto::new();
        let data = TestData {
            field: "test".to_string(),
            number: 42
        };

        let encrypted = crypto.encrypt(&data).unwrap();
        let decrypted: TestData = crypto.decrypt(&encrypted).unwrap();

        assert_eq!(data, decrypted);
    }

    #[test]
    fn test_invalid_data() {
        let crypto = BsiCrypto::new();
        assert!(crypto.decrypt::<TestData>(&[]).is_err());
    }
} 