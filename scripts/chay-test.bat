@echo off
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

:: Chay bo kiem thu API va nghiep vu
pushd "%ROOT_DIR%"
set "TZ=UTC"
set "ALLOW_TEST_FIXTURES=true"
node tests\regression.test.js
if not errorlevel 1 node tests\api.test.js
popd
pause
