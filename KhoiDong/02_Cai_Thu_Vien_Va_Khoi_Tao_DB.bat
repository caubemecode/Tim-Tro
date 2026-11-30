@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Buoc 2: Cai thu vien & Khoi tao Database

echo ============================================================
echo   BUOC 2: CAI THU VIEN & KHOI TAO DATABASE SAFESTAY (LAN DAU)
echo ============================================================
echo Thu muc du an: "%ROOT_DIR%"
echo.

:: 1. Tao .env neu chua co
if not exist "%ROOT_DIR%\backend\.env" (
    if exist "%ROOT_DIR%\backend\.env.example" (
        echo [1/4] Dang tao backend\.env tu backend\.env.example...
        copy /Y "%ROOT_DIR%\backend\.env.example" "%ROOT_DIR%\backend\.env" >nul
    )
) else (
    echo [1/4] Da co backend\.env.
)

:: 2. Cai thu vien Backend
echo.
echo [2/4] Dang kiem tra / cai thu vien Backend...
pushd "%ROOT_DIR%\backend"
call npm.cmd install
if errorlevel 1 (
    popd
    echo [LOI] Cai thu vien Backend that bai.
    pause
    exit /b 1
)
popd

:: 3. Cai thu vien Frontend
echo.
echo [3/4] Dang kiem tra / cai thu vien Frontend...
pushd "%ROOT_DIR%\frontend"
call npm.cmd install
if errorlevel 1 (
    popd
    echo [LOI] Cai thu vien Frontend that bai.
    pause
    exit /b 1
)
popd

:: 4. Khoi tao SQL Server Database (tao DB, 39 bang, index va seed HaUI)
echo.
echo [4/4] Dang chay init-db tao Database SafeStay va du lieu mau HaUI...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',1433);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    echo [CANH BAO] Chua thay SQL Server mo cong 1433!
    echo            Hay click chay file 01_Bat_SQL_Server_Docker.bat truoc roi chay lai file nay.
    echo.
    pause
    exit /b 1
)

pushd "%ROOT_DIR%\backend"
call npm.cmd run init-db
set "DB_ERR=%ERRORLEVEL%"
popd

echo.
if "%DB_ERR%"=="0" (
    echo ============================================================
    echo   [OK] KHOI TAO THU VIEN VA DATABASE THANH CONG!
    echo   Buoc tiep theo: click 03_Chay_Backend_5000.bat
    echo                   va 04_Chay_Frontend_3000.bat
    echo                   hoac click 00_CHAY_TAT_CA_SAFESTAY.bat
    echo ============================================================
) else (
    echo [LOI] Chay init-db bi loi. Kiem tra SQL Server va mat khau trong backend\.env.
)
echo.
pause
