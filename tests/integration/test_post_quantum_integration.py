import pytest
from libpqcrypto import kyber, dilithium
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import rsa
import os

class TestKyberIntegration:
    def test_key_generation(self):
        """Test Kyber key pair generation."""
        public_key, private_key = kyber.generate_keypair()
        assert public_key is not None
        assert private_key is not None
        assert len(public_key) > 0
        assert len(private_key) > 0

    def test_encryption_decryption(self):
        """Test Kyber encryption and decryption."""
        public_key, private_key = kyber.generate_keypair()
        
        # Test with different message sizes
        test_messages = [
            b"Short message",
            b"Medium message" * 10,
            os.urandom(1024)  # 1KB random data
        ]
        
        for message in test_messages:
            ciphertext = kyber.encrypt(public_key)
            decrypted = kyber.decrypt(private_key, ciphertext)
            assert decrypted == message

    def test_key_serialization(self):
        """Test Kyber key serialization and deserialization."""
        public_key, private_key = kyber.generate_keypair()
        
        # Serialize keys
        serialized_public = kyber.serialize_public_key(public_key)
        serialized_private = kyber.serialize_private_key(private_key)
        
        # Deserialize keys
        deserialized_public = kyber.deserialize_public_key(serialized_public)
        deserialized_private = kyber.deserialize_private_key(serialized_private)
        
        # Verify keys work after serialization
        ciphertext = kyber.encrypt(deserialized_public)
        decrypted = kyber.decrypt(deserialized_private, ciphertext)
        assert decrypted == b"Test message"

class TestDilithiumIntegration:
    def test_key_generation(self):
        """Test Dilithium key pair generation."""
        public_key, private_key = dilithium.generate_keypair()
        assert public_key is not None
        assert private_key is not None
        assert len(public_key) > 0
        assert len(private_key) > 0

    def test_signing_verification(self):
        """Test Dilithium signing and verification."""
        public_key, private_key = dilithium.generate_keypair()
        
        # Test with different message sizes
        test_messages = [
            b"Short message",
            b"Medium message" * 10,
            os.urandom(1024)  # 1KB random data
        ]
        
        for message in test_messages:
            signature = dilithium.sign(private_key, message)
            assert dilithium.verify(public_key, message, signature)
            
            # Test with modified message
            modified_message = message + b"modified"
            assert not dilithium.verify(public_key, modified_message, signature)

    def test_key_serialization(self):
        """Test Dilithium key serialization and deserialization."""
        public_key, private_key = dilithium.generate_keypair()
        
        # Serialize keys
        serialized_public = dilithium.serialize_public_key(public_key)
        serialized_private = dilithium.serialize_private_key(private_key)
        
        # Deserialize keys
        deserialized_public = dilithium.deserialize_public_key(serialized_public)
        deserialized_private = dilithium.deserialize_private_key(serialized_private)
        
        # Verify keys work after serialization
        message = b"Test message"
        signature = dilithium.sign(deserialized_private, message)
        assert dilithium.verify(deserialized_public, message, signature)

class TestHybridIntegration:
    def test_kyber_rsa_hybrid(self):
        """Test hybrid encryption using Kyber and RSA."""
        # Generate RSA key pair
        rsa_private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048
        )
        rsa_public_key = rsa_private_key.public_key()
        
        # Generate Kyber key pair
        kyber_public_key, kyber_private_key = kyber.generate_keypair()
        
        # Encrypt with both systems
        message = b"Test message for hybrid encryption"
        
        # RSA encryption
        rsa_ciphertext = rsa_public_key.encrypt(
            message,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None
            )
        )
        
        # Kyber encryption
        kyber_ciphertext = kyber.encrypt(kyber_public_key)
        
        # Verify both can decrypt
        rsa_decrypted = rsa_private_key.decrypt(
            rsa_ciphertext,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None
            )
        )
        kyber_decrypted = kyber.decrypt(kyber_private_key, kyber_ciphertext)
        
        assert rsa_decrypted == message
        assert kyber_decrypted == message

    def test_dilithium_rsa_hybrid(self):
        """Test hybrid signing using Dilithium and RSA."""
        # Generate RSA key pair
        rsa_private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048
        )
        rsa_public_key = rsa_private_key.public_key()
        
        # Generate Dilithium key pair
        dilithium_public_key, dilithium_private_key = dilithium.generate_keypair()
        
        # Sign with both systems
        message = b"Test message for hybrid signing"
        
        # RSA signing
        rsa_signature = rsa_private_key.sign(
            message,
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH
            ),
            hashes.SHA256()
        )
        
        # Dilithium signing
        dilithium_signature = dilithium.sign(dilithium_private_key, message)
        
        # Verify both signatures
        rsa_public_key.verify(
            rsa_signature,
            message,
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH
            ),
            hashes.SHA256()
        )
        assert dilithium.verify(dilithium_public_key, message, dilithium_signature) 