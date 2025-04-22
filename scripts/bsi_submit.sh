#!/bin/bash

# Configuration
BSI_PORTAL="https://portal.bsi.de"
CERT_FILE="bsi-cert.pem"
KEY_FILE="bsi-key.pem"
REPORT_FILE="audit-report.xml"
SIGNED_FILE="signed-report.p7s"

# Error handling
set -e
trap 'echo "Error on line $LINENO"; exit 1' ERR

# Check required files
if [ ! -f "$CERT_FILE" ]; then
    echo "Error: Certificate file $CERT_FILE not found"
    exit 1
fi

if [ ! -f "$KEY_FILE" ]; then
    echo "Error: Key file $KEY_FILE not found"
    exit 1
fi

if [ ! -f "$REPORT_FILE" ]; then
    echo "Error: Report file $REPORT_FILE not found"
    exit 1
fi

# Sign report using CMS
echo "Signing report with CMS..."
openssl cms -sign \
    -in "$REPORT_FILE" \
    -out "$SIGNED_FILE" \
    -signer "$CERT_FILE" \
    -inkey "$KEY_FILE" \
    -binary \
    -outform DER \
    -certfile "$CERT_FILE"

# Verify signature
echo "Verifying signature..."
openssl cms -verify \
    -in "$SIGNED_FILE" \
    -inform DER \
    -certfile "$CERT_FILE" \
    -CAfile "$CERT_FILE" \
    -noout

# Submit to BSI portal
echo "Submitting to BSI portal..."
curl -X POST "$BSI_PORTAL/submit" \
    -H "Content-Type: application/cms" \
    -H "Authorization: Bearer $BSI_API_KEY" \
    --data-binary "@$SIGNED_FILE" \
    --output submission-response.json

# Check submission status
if [ $? -eq 0 ]; then
    echo "Submission successful"
    echo "Response saved to submission-response.json"
else
    echo "Submission failed"
    exit 1
fi

# Cleanup
echo "Cleaning up..."
rm -f "$SIGNED_FILE"

echo "BSI submission completed successfully" 