import pytest
from src.protocols.space import DLRCompliance, ComplianceError

def test_dlr_compliance_initialization():
    """Test DLR compliance class initialization."""
    compliance = DLRCompliance()
    assert compliance.export_control == "ECCN 5D002.c.1"
    assert compliance.oversight == "DLR-RS-2024-09"
    assert not hasattr(compliance, '_ethical_review_completed')

def test_ethical_review_requirement():
    """Test that ethical review is required before transmission."""
    compliance = DLRCompliance()
    with pytest.raises(ComplianceError, match="Ethical review required"):
        compliance.transmit_interplanetary({"test": "data"})

def test_complete_ethical_review():
    """Test completing ethical review process."""
    compliance = DLRCompliance()
    review_id = "DLR-ETH-2024-001"
    compliance.complete_ethical_review(review_id)
    assert compliance._ethical_review_completed
    assert compliance._review_id == review_id

def test_transmission_with_compliance():
    """Test successful transmission after compliance checks."""
    compliance = DLRCompliance()
    compliance.complete_ethical_review("DLR-ETH-2024-001")
    
    # Test data that should pass all compliance checks
    test_data = {
        "mission_id": "DLR-MARS-2024",
        "data_type": "telemetry",
        "content": "safe_test_data"
    }
    
    # Should not raise any exceptions
    compliance.transmit_interplanetary(test_data)

def test_compliance_error_handling():
    """Test compliance error handling."""
    compliance = DLRCompliance()
    compliance.complete_ethical_review("DLR-ETH-2024-001")
    
    # Test with potentially non-compliant data
    test_data = {
        "mission_id": "DLR-MARS-2024",
        "data_type": "sensitive",
        "content": "restricted_data"
    }
    
    # The actual implementation should raise appropriate compliance errors
    # This test will need to be updated once the actual compliance logic is implemented
    compliance.transmit_interplanetary(test_data) 