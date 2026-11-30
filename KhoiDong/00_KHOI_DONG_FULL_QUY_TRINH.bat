@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Khoi dong FULL quy trinh (1-Click All-in-One)

echo ====================================================================
echo     SAFESTAY - KHOI DONG FULL QUY TRINH TU A DEN Z (1-CLICK)
echo ====================================================================
echo Thu muc du an: "%ROOT_DIR%"
echo Quy trinh tu dong:
echo   [1] Kiem tra .env va thu vien Backend/Frontend
echo   [2] Bat Docker Desktop va SQL Server 2022 (cong 1433)
echo   [3] Cho SQL Server khoi dong xong va tu dong init-db neu chua co DB
echo   [4] Bat Backend API (cong 5000) va cho /api/health bao UP
echo   [5] Bat Frontend Web (cong 3000) va cho san sang
echo   [6] Chay kiem thu tu dong 8/8 API (tests\api.test.js)
echo   [7] Tu dong mo trinh duyet tai http://localhost:3000/
echo ====================================================================
echo.

:: ====================================================================
:: BUOC 1: Kiem tra .env va cai dat node_modules neu thieu
:: ====================================================================
echo [1/7] Kiem tra cau hinh .env va thu vien...
if not exist "%ROOT_DIR%\backend\.env" (
    if exist "%ROOT_DIR%\backend\.env.example" (
        echo   - Dang tao backend\.env tu .env.example...
        copy /Y "%ROOT_DIR%\backend\.env.example" "%ROOT_DIR%\backend\.env" >nul
    )
)

if not exist "%ROOT_DIR%\backend\node_modules" (
    echo   - Dang cai thu vien Backend...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo [LOI] Cai thu vien Backend that bai.
        pause
        exit /b 1
    )
    popd
)

if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo   - Dang cai thu vien Frontend...
    pushd "%ROOT_DIR%\frontend"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo [LOI] Cai thu vien Frontend that bai.
        pause
        exit /b 1
    )
    popd
)
echo   [OK] Cau hinh va thu vien da san sang.

:: ====================================================================
:: BUOC 2: Bat Docker Desktop & Container SQL Server (khong bao gio Conflict)
:: ====================================================================
echo.
echo [2/7] Kiem tra va khoi dong SQL Server 2022...
set "SQL_OK=0"

where docker >nul 2>&1
if errorlevel 1 goto :skip_docker

docker info >nul 2>&1
if errorlevel 1 (
    echo   - Docker Desktop chua bat. Dang mo Docker Desktop va cho san sang...
    if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
        start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
    )
    powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 45;$i++){ docker info *> $null; if($LASTEXITCODE -eq 0){$ok=$true;break}; Start-Sleep -Seconds 2 }; if($ok){Write-Host '  [OK] Docker Engine da san sang.'}else{Write-Host '  [CANH BAO] Docker chua san sang sau 90s.'}"
)

docker info >nul 2>&1
if errorlevel 1 goto :skip_docker

docker ps -a --format "{{.Names}}" 2>nul | findstr /X /I "safestay-mssql" >nul
if not errorlevel 1 (
    echo   - Container safestay-mssql da ton tai - Dang bat lai...
    docker start safestay-mssql >nul
) else (
    echo   - Dang tao moi container safestay-mssql...
    pushd "%ROOT_DIR%"
    docker compose up -d sqlserver
    popd
)
goto :check_sql

:skip_docker
echo   [CANH BAO] Bo qua Docker - se kiem tra SQL Server local tren cong 1433.

:: ====================================================================
:: BUOC 3: Cho SQL Server thuc su dang nhap duoc & tu dong init-db neu can
:: ====================================================================
:check_sql
echo.
echo [3/7] Cho SQL Server hoan tat Recovery va kiem tra database SafeStay...
pushd "%ROOT_DIR%\backend"
node src\utils\checkDbReady.js 45
set "DB_STATE=%ERRORLEVEL%"
popd

if "%DB_STATE%"=="0" (
    set "SQL_OK=1"
    echo   [OK] Database SafeStay da co san du lieu - bo qua init-db de tiet kiem thoi gian.
    goto :start_backend
)

if "%DB_STATE%"=="2" (
    echo   - Chua co du lieu trong SafeStay - Dang tu dong chay npm.cmd run init-db...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd run init-db
    if not errorlevel 1 set "SQL_OK=1"
    popd
    goto :start_backend
)

echo   [CANH BAO] Chua ket noi duoc SQL Server cong 1433. Frontend van chay voi du lieu mau HaUI.

:: ====================================================================
:: BUOC 4: Khoi dong Backend API (cong 5000) & cho /api/health tra UP
:: ====================================================================
:start_backend
echo.
echo [4/7] Khoi dong Backend API cong 5000...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',5000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Backend - Port 5000" cmd /k call "%~dp003_Chay_Backend_5000.bat" --no-pause
    echo   - Da mo cua so Backend API...
) else (
    echo   - Backend API da dang chay san tren cong 5000.
)

echo   - Dang cho http://localhost:5000/api/health san sang...
powershell -NoProfile -Command "$up=$false; for($i=0;$i -lt 25;$i++){ try{ $r=Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -TimeoutSec 3; if($r.status -eq 'UP'){$up=$true;break} }catch{}; Start-Sleep -Seconds 1 }; if($up){Write-Host '  [OK] Backend API + SQL Server dang UP!'}else{Write-Host '  [CANH BAO] Backend chua bao UP (kiem tra cua so Backend).'}"

:: ====================================================================
:: BUOC 5: Khoi dong Frontend Web (cong 3000)
:: ====================================================================
echo.
echo [5/7] Khoi dong Frontend Web cong 3000...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Frontend - Port 3000" cmd /k call "%~dp004_Chay_Frontend_3000.bat" --no-browser
    echo   - Da mo cua so Frontend Web...
) else (
    echo   - Frontend Web da dang chay san tren cong 3000.
)

echo   - Dang cho http://localhost:3000/ phan hoi...
powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 25;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();$ok=$true;break}catch{Start-Sleep -Seconds 1} }; if($ok){Write-Host '  [OK] Frontend Web da san sang tai http://localhost:3000/'}else{Write-Host '  [CANH BAO] Frontend dang khoi dong cham hon du kien.'}"

:: ====================================================================
:: BUOC 6: Chay kiem thu tu dong 8/8 API
:: ====================================================================
echo.
echo [6/7] Chay kiem thu tu dong toan bo 8 API he thong...
if "%SQL_OK%"=="1" (
    pushd "%ROOT_DIR%"
    node tests\api.test.js
    popd
) else (
    echo   [BO QUA] Bo qua test API vi SQL Server chua ket noi.
)

:: ====================================================================
:: BUOC 7: Tu dong mo trinh duyet
:: ====================================================================
echo.
echo ====================================================================
echo [7/7] HOAN TAT TOAN BO QUY TRINH KHOI DONG SAFESTAY!
echo       - Trang web : http://localhost:3000/
echo       - API Health: http://localhost:5000/api/health
echo       - Tai khoan : admin@safestay.vn / SafeStay@2026
echo                     landlord.an@safestay.vn / SafeStay@2026
echo                     sinhvien.minh@safestay.vn / SafeStay@2026
echo ====================================================================
start "" "http://localhost:3000/"
echo.
pause
