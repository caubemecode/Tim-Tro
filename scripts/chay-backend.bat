@echo off
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

:: Chay Backend API tren cong 5000
pushd "%ROOT_DIR%\backend"
node src\server.js
popd
