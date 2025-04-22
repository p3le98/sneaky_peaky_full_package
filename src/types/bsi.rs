/// BSI-defined PCR indices for TPM measurements
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BsiPcrIndex {
    /// PCR index for application integrity measurements
    ApplicationIntegrity = 0,
    /// PCR index for configuration measurements
    Configuration = 1,
    /// PCR index for critical data measurements
    CriticalData = 2,
    /// PCR index for extended measurements
    Extended = 3,
}

impl BsiPcrIndex {
    /// Returns the PCR index as a u32
    pub fn as_u32(&self) -> u32 {
        *self as u32
    }

    /// Returns the PCR index as a usize
    pub fn as_usize(&self) -> usize {
        *self as usize
    }
} 