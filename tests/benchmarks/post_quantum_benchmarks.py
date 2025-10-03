import time
import statistics
from typing import List, Tuple
import pytest
from libpqcrypto import kyber, dilithium
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import rsa

def measure_time(func, *args, **kwargs) -> float:
    """Measure execution time of a function in milliseconds."""
    start_time = time.perf_counter()
    func(*args, **kwargs)
    end_time = time.perf_counter()
    return (end_time - start_time) * 1000  # Convert to milliseconds

def run_benchmark(func, iterations: int = 1000, *args, **kwargs) -> Tuple[float, float, float]:
    """Run a benchmark multiple times and return statistics."""
    times: List[float] = []
    for _ in range(iterations):
        times.append(measure_time(func, *args, **kwargs))
    return (
        statistics.mean(times),
        statistics.median(times),
        statistics.stdev(times)
    )

def benchmark_kyber():
    """Benchmark Kyber key generation, encryption, and decryption."""
    print("\nKyber Benchmarks:")
    print("-" * 50)
    
    # Key generation
    mean, median, std = run_benchmark(kyber.generate_keypair)
    print(f"Key Generation:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")
    
    # Generate a keypair for encryption/decryption tests
    public_key, private_key = kyber.generate_keypair()
    
    # Encryption
    mean, median, std = run_benchmark(kyber.encrypt, public_key)
    print(f"\nEncryption:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")
    
    # Decryption
    ciphertext = kyber.encrypt(public_key)
    mean, median, std = run_benchmark(kyber.decrypt, private_key, ciphertext)
    print(f"\nDecryption:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")

def benchmark_dilithium():
    """Benchmark Dilithium key generation, signing, and verification."""
    print("\nDilithium Benchmarks:")
    print("-" * 50)
    
    # Key generation
    mean, median, std = run_benchmark(dilithium.generate_keypair)
    print(f"Key Generation:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")
    
    # Generate a keypair for signing/verification tests
    public_key, private_key = dilithium.generate_keypair()
    message = b"Test message for Dilithium benchmarks"
    
    # Signing
    mean, median, std = run_benchmark(dilithium.sign, private_key, message)
    print(f"\nSigning:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")
    
    # Verification
    signature = dilithium.sign(private_key, message)
    mean, median, std = run_benchmark(dilithium.verify, public_key, message, signature)
    print(f"\nVerification:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")

def benchmark_rsa_comparison():
    """Benchmark RSA for comparison with post-quantum algorithms."""
    print("\nRSA Benchmarks (for comparison):")
    print("-" * 50)
    
    # Generate RSA key pair
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048
    )
    public_key = private_key.public_key()
    
    # RSA encryption
    message = b"Test message for RSA benchmarks"
    mean, median, std = run_benchmark(
        public_key.encrypt,
        message,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )
    print(f"Encryption:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")
    
    # RSA decryption
    ciphertext = public_key.encrypt(
        message,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )
    mean, median, std = run_benchmark(
        private_key.decrypt,
        ciphertext,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )
    print(f"\nDecryption:")
    print(f"  Mean: {mean:.2f}ms")
    print(f"  Median: {median:.2f}ms")
    print(f"  Std Dev: {std:.2f}ms")

def main():
    """Run all benchmarks."""
    print("Running Post-Quantum Cryptography Benchmarks")
    print("=" * 50)
    
    benchmark_kyber()
    benchmark_dilithium()
    benchmark_rsa_comparison()

if __name__ == "__main__":
    main() 