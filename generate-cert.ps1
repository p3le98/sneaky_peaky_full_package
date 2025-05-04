# Check if OpenSSL is available
$openssl = Get-Command openssl -ErrorAction SilentlyContinue

if (-not $openssl) {
    Write-Host "OpenSSL is not found. Please install OpenSSL and add it to your PATH."
    Write-Host "You can download it from: https://slproweb.com/products/Win32OpenSSL.html"
    exit 1
}

# Generate private key
openssl genrsa -out localhost-key.pem 2048

# Generate certificate signing request
openssl req -new -key localhost-key.pem -out localhost.csr -subj "/CN=localhost"

# Generate self-signed certificate
openssl x509 -req -days 365 -in localhost.csr -signkey localhost-key.pem -out localhost.pem

# Clean up CSR
Remove-Item localhost.csr

Write-Host "SSL certificates generated successfully!"
Write-Host "You can now start the development server." 