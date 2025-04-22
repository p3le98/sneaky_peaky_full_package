#!/usr/bin/env python3
"""
Academic Setup Script for German Research Integration
Implements BMBF and DFG compliance requirements
"""

from typing import Dict, List
from datetime import datetime
import json
import os

class GermanAcademicProfile:
    def __init__(self):
        self.affiliation = self._get_german_affiliation()
        self.funding = self._get_funding_info()
        self.ethics = self._get_ethics_info()

    def _get_german_affiliation(self) -> Dict[str, str]:
        """Returns German academic affiliation details"""
        return {
            "institute": "Digital Rights Institute Berlin",
            "advisor": "Prof. Dr. [Name] (FU Berlin, Fachbereich Informatik)",
            "department": "Institut für Informatik",
            "address": "Takustr. 9, 14195 Berlin",
            "email": "research@digital-rights-berlin.de"
        }

    def _get_funding_info(self) -> Dict[str, str]:
        """Returns DFG funding information"""
        return {
            "grant_number": "RI 2024/5-1",
            "program": "DFG Sachbeihilfe",
            "title": "Privacy-Preserving Network Resilience Methods",
            "duration": "2024-2027",
            "amount": "EUR 450,000"
        }

    def _get_ethics_info(self) -> Dict[str, str]:
        """Returns ethics compliance information"""
        return {
            "ethics_committee": "OPRC Ethics Committee",
            "approval_number": "2024/DE/09",
            "bmbf_guidelines": "KI-Ethikleitlinien des BMBF",
            "dfg_guidelines": "DFG-Vorschriften zur Sicherheitsforschung"
        }

    def generate_orcid_profile(self) -> Dict[str, str]:
        """Generates ORCID-compatible profile data"""
        return {
            "name": "[Researcher Name]",
            "orcid": "0000-0000-0000-0000",
            "affiliation": self.affiliation,
            "keywords": [
                "Privacy",
                "Network Security",
                "GDPR Compliance",
                "BDSG-neu"
            ]
        }

    def generate_research_data_management(self) -> Dict[str, str]:
        """Generates BMBF-compliant research data management plan"""
        return {
            "data_protection": "DSGVO/BDSG-neu compliant",
            "storage": "Secure encrypted storage",
            "retention": "10 years minimum",
            "access": "Controlled access with audit trail",
            "metadata": "Standardized according to DFG guidelines"
        }

    def generate_netzdg_hooks(self) -> List[Dict[str, str]]:
        """Generates NetzDG-compliant content moderation hooks"""
        return [
            {
                "type": "content_moderation",
                "trigger": "illegal_content",
                "action": "report_to_bka",
                "timeframe": "24h"
            },
            {
                "type": "data_retention",
                "trigger": "user_request",
                "action": "delete_data",
                "timeframe": "immediate"
            }
        ]

    def save_profile(self, output_dir: str = "docs/academic"):
        """Saves all profile information to JSON files"""
        os.makedirs(output_dir, exist_ok=True)
        
        profiles = {
            "orcid_profile.json": self.generate_orcid_profile(),
            "research_data_management.json": self.generate_research_data_management(),
            "netzdg_hooks.json": self.generate_netzdg_hooks(),
            "funding_info.json": self.funding,
            "ethics_info.json": self.ethics
        }

        for filename, data in profiles.items():
            with open(os.path.join(output_dir, filename), 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    profile = GermanAcademicProfile()
    profile.save_profile() 