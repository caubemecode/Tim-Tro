@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Buoc 5: Chay kiem thu tu dong API

echo ============================================================
echo        BUOC 5: CHAY KIEM THU TU DONG API (api.test.js)
echo ============================================================
echo Yeu cau: SQL Server (1433) va Backend (5000) dang chay.
echo.

powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',5000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    echo [CANH BAO] Backend cong 5000 chua chay!
    echo            Hay click 03_Chay_Backend_5000.bat hoac 00_CHAY_TAT_CA_SAFESTAY.bat truoc.
    echo.
    pause
    exit /b 1
)

cd /d "%ROOT_DIR%"
node tests\api.test.js

echo.
pause
