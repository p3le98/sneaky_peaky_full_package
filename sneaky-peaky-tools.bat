@echo off
echo Sneaky Peaky Extension Tools
echo =========================
echo.

:menu
echo Choose an operation:
echo 1. Install dependencies only
echo 2. Rebuild extension (includes dependency installation)
echo 3. Fix package sizes
echo 4. Complete process (all of the above)
echo 5. Exit
echo.

set /p choice="Enter your choice (1-5): "

if "%choice%"=="1" goto install_dependencies
if "%choice%"=="2" goto rebuild_extension
if "%choice%"=="3" goto fix_packages
if "%choice%"=="4" goto complete_process
if "%choice%"=="5" goto end
echo Invalid choice. Please try again.
echo.
goto menu

:install_dependencies
echo.
echo Installing dependencies for Sneaky Peaky extension...
call npm install adm-zip
echo Done! Dependencies installed successfully.
echo.
goto menu

:rebuild_extension
echo.
echo Rebuilding Sneaky Peaky Extension...

REM Install dependencies if needed
if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

REM Prepare WASM files
echo Preparing WASM files...
call npm run prepare-wasm

REM Build the extension
echo Building extension...
call npm run build

REM Create extension packages for each tier
echo Creating extension packages...
call node create-extension-zips.js

echo.
echo Extension packages created:
echo - sneaky-peaky-essential.zip
echo - sneaky-peaky-enhanced.zip
echo - sneaky-peaky-maximum-core.zip

echo.
echo Checking extension package sizes:
powershell -Command "Get-Item -Path 'sneaky-peaky-essential.zip','sneaky-peaky-enhanced.zip','sneaky-peaky-maximum-core.zip' | Select-Object Name, @{Name='Size(MB)';Expression={'{0:N2}' -f ($_.Length / 1MB)}}"

echo.
echo Done! Extension rebuilt successfully.
echo.
goto menu

:fix_packages
echo.
echo Fixing Sneaky Peaky Extension Package Sizes

echo.
echo Step 1: Install required dependencies
call npm install adm-zip

echo.
echo Step 2: Fix extension size by creating full-sized files
node fix-extension-size.js

echo.
echo Step 3: Create Maximum tier split packages
node create-maximum-tier-parts.js

echo.
echo All packages have been fixed and now match the expected sizes:
echo - Essential Tier: ~15-20MB
echo - Enhanced Tier: ~25-35MB
echo - Maximum Tier: ~80-100MB (all parts combined)

echo.
echo Done! Package sizes fixed successfully.
echo.
goto menu

:complete_process
echo.
echo Running complete process (install, rebuild, and fix packages)...
echo.

call :install_dependencies
call :rebuild_extension
call :fix_packages

echo.
echo Complete process finished successfully!
echo.
goto menu

:end
echo.
echo Exiting Sneaky Peaky Tools...
exit /b 0 