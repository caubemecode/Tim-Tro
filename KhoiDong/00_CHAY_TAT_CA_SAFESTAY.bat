@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Khoi dong toan bo he thong

echo ============================================================
echo        SAFESTAY - KHOI DONG TOAN BO HE THONG (1-CLICK)
echo ============================================================
echo Thu muc du an: "%ROOT_DIR%"
echo.

:: 1. Kiem tra file .env cho Backend
if not exist "%ROOT_DIR%\backend\.env" (
    if exist "%ROOT_DIR%\backend\.env.example" (
        echo [1/5] Chua thay backend\.env - Dang tao tu .env.example...
        copy /Y "%ROOT_DIR%\backend\.env.example" "%ROOT_DIR%\backend\.env" >nul
    )
) else (
    echo [1/5] Da co backend\.env.
)

:: 2. Kiem tra node_modules
if not exist "%ROOT_DIR%\backend\node_modules" (
    echo [2/5] Chua cai thu vien Backend - Dang chay npm.cmd install...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd install
    popd
) else (
    echo [2/5] Thu vien Backend da san sang.
)

if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo [2/5] Chua cai thu vien Frontend - Dang chay npm.cmd install...
    pushd "%ROOT_DIR%\frontend"
    call npm.cmd install
    popd
) else (
    echo [2/5] Thu vien Frontend da san sang.
)

:: 3. Khoi dong SQL Server qua Docker (neu Docker Desktop dang chay)
echo.
echo [3/5] Kiem tra Docker va SQL Server cong 1433...
docker info >nul 2>&1
if errorlevel 1 (
    echo [CANH BAO] Docker Desktop chua bat hoac chua cai Docker.
    echo            - Neu ban dung SQL Server cai san tren may, hay dam bao service dang chay.
    echo            - Neu chua bat SQL Server, Frontend van hien thi du lieu mau HaUI binh thuong.
) else (
    docker ps -a --format "{{.Names}}" 2>nul | findstr /X /I "safestay-mssql" >nul
    if not errorlevel 1 (
        echo Container safestay-mssql da ton tai - Dang bat lai...
        docker start safestay-mssql >nul
    ) else (
        pushd "%ROOT_DIR%"
        docker compose up -d sqlserver
        popd
    )
    echo Dang cho SQL Server mo cong 1433...
    powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 20;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',1433);$c.Close();$ok=$true;break}catch{Start-Sleep -Seconds 1} }; if($ok){Write-Host 'SQL Server 1433 da san sang.'}else{Write-Host 'SQL Server dang khoi dong ngam...'}"
)

:: 4. Khoi dong Backend API (cong 5000)
echo.
echo [4/5] Kiem tra va khoi dong Backend API cong 5000...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',5000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Backend - Port 5000" cmd /k call "%~dp003_Chay_Backend_5000.bat" --no-pause
    echo Da mo cua so Backend API tai http://localhost:5000
) else (
    echo Backend API da dang chay san tren cong 5000.
)

:: 5. Khoi dong Frontend Web (cong 3000)
echo.
echo [5/5] Kiem tra va khoi dong Frontend Web cong 3000...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Frontend - Port 3000" cmd /k call "%~dp004_Chay_Frontend_3000.bat" --no-browser
    echo Dang cho Frontend san sang tai http://localhost:3000 ...
    powershell -NoProfile -Command "for($i=0;$i -lt 25;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();break}catch{Start-Sleep -Seconds 1} }"
) else (
    echo Frontend Web da dang chay san tren cong 3000.
)

echo.
echo ============================================================
echo   HOAN TAT! Dang mo trinh duyet tai http://localhost:3000/
echo   - Frontend : http://localhost:3000/
echo   - Backend  : http://localhost:5000/api/health
echo   - Neu lan dau chay tren may nay, hay click them file:
echo     02_Cai_Thu_Vien_Va_Khoi_Tao_DB.bat
echo ============================================================
start "" "http://localhost:3000/"
echo.
pause
