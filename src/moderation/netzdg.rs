use std::collections::HashSet;
use std::time::{Duration, SystemTime};
use serde::{Serialize, Deserialize};
use bsi_crypto::BsiCrypto;
use tokio::time::sleep;

#[derive(Debug, PartialEq)]
pub enum ComplianceStatus {
    Approved,
    Blocked,
    PendingReview,
    TakedownRequired
}

#[derive(Serialize, Deserialize)]
pub struct NetzDGReport {
    pub content_id: String,
    pub reporter_id: String,
    pub reason: String,
    pub timestamp: SystemTime,
    pub evidence: Vec<u8>,
    pub takedown_deadline: SystemTime
}

pub struct NetzDGCompliance {
    banned_terms: HashSet<String>,
    crypto: BsiCrypto,
    db: sled::Db
}

impl NetzDGCompliance {
    pub fn new() -> Self {
        let banned_terms = include_str!("bsi_netzdg_terms.txt")
            .lines()
            .map(|s| s.to_string())
            .collect();

        let crypto = BsiCrypto::new();
        let db = sled::open("netzdg_reports").expect("Failed to open database");

        Self {
            banned_terms,
            crypto,
            db
        }
    }

    /// Check content against BSI-maintained blocklist
    pub fn check_post(&self, text: &str) -> ComplianceStatus {
        let contains_banned = text.split_whitespace()
            .any(|word| self.banned_terms.contains(word));

        if contains_banned {
            ComplianceStatus::Blocked
        } else {
            ComplianceStatus::Approved
        }
    }

    /// Store encrypted report with 10-week retention
    pub async fn store_report(&self, report: NetzDGReport) -> Result<(), String> {
        let encrypted = self.crypto.encrypt(&report)?;
        
        // Store with 10-week expiration
        let key = format!("report_{}", report.content_id);
        self.db.insert(key.as_bytes(), encrypted.as_bytes())
            .map_err(|e| e.to_string())?;

        // Schedule cleanup after 10 weeks
        let cleanup_time = report.timestamp + Duration::from_secs(10 * 7 * 24 * 60 * 60);
        tokio::spawn(async move {
            sleep(cleanup_time.duration_since(SystemTime::now())
                .unwrap_or(Duration::from_secs(0))).await;
            self.db.remove(key.as_bytes()).ok();
        });

        Ok(())
    }

    /// Process takedown request within 24h
    pub async fn process_takedown(&self, content_id: &str) -> Result<(), String> {
        let key = format!("report_{}", content_id);
        let encrypted = self.db.get(key.as_bytes())
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Report not found".to_string())?;

        let report: NetzDGReport = self.crypto.decrypt(&encrypted)?;
        
        // Verify takedown deadline
        if SystemTime::now() > report.takedown_deadline {
            return Err("Takedown deadline exceeded".to_string());
        }

        // Execute takedown
        self.execute_takedown(content_id).await?;

        Ok(())
    }

    async fn execute_takedown(&self, content_id: &str) -> Result<(), String> {
        // Implement actual takedown logic
        // This could involve:
        // 1. Removing content from storage
        // 2. Notifying content owner
        // 3. Updating moderation logs
        // 4. Reporting to authorities if required
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_content_check() {
        let compliance = NetzDGCompliance::new();
        
        assert_eq!(
            compliance.check_post("This is a normal post"),
            ComplianceStatus::Approved
        );
        
        assert_eq!(
            compliance.check_post("This contains banned term"),
            ComplianceStatus::Blocked
        );
    }

    #[tokio::test]
    async fn test_report_storage() {
        let compliance = NetzDGCompliance::new();
        let report = NetzDGReport {
            content_id: "test123".to_string(),
            reporter_id: "user456".to_string(),
            reason: "Illegal content".to_string(),
            timestamp: SystemTime::now(),
            evidence: vec![],
            takedown_deadline: SystemTime::now() + Duration::from_secs(24 * 60 * 60)
        };

        assert!(compliance.store_report(report).await.is_ok());
    }

    #[tokio::test]
    async fn test_takedown_process() {
        let compliance = NetzDGCompliance::new();
        assert!(compliance.process_takedown("test123").await.is_err());
    }
} 