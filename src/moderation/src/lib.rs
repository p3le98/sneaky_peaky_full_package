// Re-export the ZKP implementation
pub mod zkp_netzdg;
pub mod netzdg;

// Export main types for fuzzing
pub use zkp_netzdg::{ZkModeration, NetzDGCircuit, BlocklistSource}; 