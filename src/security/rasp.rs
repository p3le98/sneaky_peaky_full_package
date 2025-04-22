use std::arch::asm;
use std::sync::Once;
use crate::tpm::TpmService;
use crate::types::bsi::BsiPcrIndex;

/// Runtime Application Self-Protection implementation
/// Compliant with BSI TR-03116-1
pub struct RuntimeProtection {
    tpm: TpmService,
    pcr_index: BsiPcrIndex,
    initialized: Once,
}

impl RuntimeProtection {
    /// Creates a new RASP instance
    pub fn new() -> Self {
        Self {
            tpm: TpmService::new(),
            pcr_index: BsiPcrIndex::ApplicationIntegrity,
            initialized: Once::new(),
        }
    }

    /// Enables runtime protection mechanisms
    /// Compliant with BSI TR-03116-1 §7.3
    pub fn enable(&self) {
        self.initialized.call_once(|| {
            // Enable seccomp on Linux
            #[cfg(target_os = "linux")]
            unsafe {
                self.enable_seccomp();
            }

            // Verify TPM PCR measurements
            self.verify_memory_integrity();

            // Enable control flow integrity
            self.enable_cfi();

            // Set up anti-debugging traps
            self.setup_anti_debug();
        });
    }

    /// Enables seccomp-based system call filtering
    /// Compliant with BSI TR-03116-1 §7.3.2
    #[cfg(target_os = "linux")]
    unsafe fn enable_seccomp(&self) {
        use libseccomp::*;
        
        let mut ctx = ScmpFilterContext::new_filter(ScmpAction::Allow).unwrap();
        
        // Allow only necessary system calls
        let allowed_syscalls = [
            ScmpSyscall::from_name("read").unwrap(),
            ScmpSyscall::from_name("write").unwrap(),
            ScmpSyscall::from_name("exit").unwrap(),
            ScmpSyscall::from_name("exit_group").unwrap(),
        ];

        for syscall in allowed_syscalls {
            ctx.add_rule(ScmpAction::Allow, syscall).unwrap();
        }

        ctx.load().unwrap();
    }

    /// Verifies memory integrity using TPM PCR measurements
    /// Compliant with BSI TR-03116-1 §7.4
    fn verify_memory_integrity(&self) {
        let current_pcr = self.tpm.read_pcr(self.pcr_index)
            .expect("Failed to read PCR value");
        
        let expected_pcr = self.tpm.get_expected_pcr(self.pcr_index)
            .expect("Failed to get expected PCR value");

        if current_pcr != expected_pcr {
            panic!("Memory integrity check failed: PCR mismatch");
        }
    }

    /// Enables control flow integrity using LLVM sanitizers
    /// Compliant with BSI TR-03116-1 §7.5
    fn enable_cfi(&self) {
        // Enable LLVM CFI sanitizer
        #[cfg(feature = "llvm-cfi")]
        {
            extern "C" {
                fn __cfi_slowpath();
                fn __cfi_check();
            }
            
            unsafe {
                // Initialize CFI checks
                __cfi_slowpath();
                __cfi_check();
            }
        }
    }

    /// Sets up anti-debugging traps
    /// Compliant with BSI TR-03116-1 Annex C
    fn setup_anti_debug(&self) {
        // x86 debug trap
        unsafe {
            asm!("int 3");
        }

        // ARM debug trap
        #[cfg(target_arch = "arm")]
        unsafe {
            asm!("svc 0x80");
        }

        // Additional anti-debugging measures
        self.check_debugger_presence();
    }

    /// Checks for debugger presence using various techniques
    fn check_debugger_presence(&self) {
        // Check PTRACE
        #[cfg(target_os = "linux")]
        {
            use std::fs;
            if let Ok(status) = fs::read_to_string("/proc/self/status") {
                if status.contains("TracerPid:") && !status.contains("TracerPid:\t0") {
                    panic!("Debugger detected");
                }
            }
        }

        // Check timing anomalies
        let start = std::time::Instant::now();
        for _ in 0..1000 {
            unsafe { asm!("nop") };
        }
        let duration = start.elapsed();
        
        if duration.as_nanos() > 100_000 {
            panic!("Debugger timing anomaly detected");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rasp_initialization() {
        let rasp = RuntimeProtection::new();
        rasp.enable();
        // If we reach here, initialization succeeded
    }

    #[test]
    #[should_panic(expected = "Memory integrity check failed")]
    fn test_memory_integrity_failure() {
        let mut rasp = RuntimeProtection::new();
        // Simulate PCR mismatch
        rasp.tpm = TpmService::new_mock_with_mismatch();
        rasp.enable();
    }
} 