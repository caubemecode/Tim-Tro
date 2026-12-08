@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

title SafeStay - Khoi dong he thong

echo KHOI DONG HE THONG SAFESTAY
echo Thu muc du an: "%ROOT_DIR%"
echo.

:: Kiem tra file cau hinh va thu vien
echo [1/5] Kiem tra cau hinh .env va thu vien...
if not exist "%ROOT_DIR%\backend\.env" (
    if exist "%ROOT_DIR%\backend\.env.example" (
        copy /Y "%ROOT_DIR%\backend\.env.example" "%ROOT_DIR%\backend\.env" >nul
    )
)

if not exist "%ROOT_DIR%\backend\node_modules" (
    echo   - Cai dat thu vien Backend...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo [LOI] Khong cai duoc thu vien Backend.
        pause
        exit /b 1
    )
    popd
)

if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo   - Cai dat thu vien Frontend...
    pushd "%ROOT_DIR%\frontend"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo [LOI] Khong cai duoc thu vien Frontend.
        pause
        exit /b 1
    )
    popd
)

:: Khoi dong Docker va SQL Server 2022
echo [2/5] Kiem tra Docker Desktop va SQL Server 2022...
where docker >nul 2>&1
if errorlevel 1 goto :check_sql_ready

docker info >nul 2>&1
if errorlevel 1 (
    echo   - Dang mo Docker Desktop...
    if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (
        start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
    ) else if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
        start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
    )
    powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 60;$i++){ docker info *> $null; if($LASTEXITCODE -eq 0){$ok=$true;break}; Start-Sleep -Seconds 2 }; if($ok){Write-Host '  - Docker da san sang.'}else{Write-Host '  - Docker khoi dong cham hon du kien.'}"
)

docker info >nul 2>&1
if errorlevel 1 goto :check_sql_ready

docker ps -a --format "{{.Names}}" 2>nul | findstr /X /I "safestay-mssql" >nul
if not errorlevel 1 (
    docker start safestay-mssql >nul
) else (
    pushd "%ROOT_DIR%"
    docker compose up -d sqlserver
    popd
)

:: Kiem tra va dong bo co so du lieu
:check_sql_ready
echo [3/5] Kiem tra co so du lieu SafeStay tren cong 1433...
pushd "%ROOT_DIR%\backend"
if exist "src\utils\checkDb.js" (
    node src\utils\checkDb.js 50
    set "DB_STATE=%ERRORLEVEL%"
) else (
    set "DB_STATE=0"
)

if "%DB_STATE%"=="2" (
    echo   - Khoi tao bang va du lieu ban dau...
    call npm.cmd run init-db
)

if exist "scripts\syncData.js" (
    echo   - Dong bo danh muc truong dai hoc 3 mien va phong tro...
    node scripts\syncData.js >nul 2>&1
)
popd

:: Khoi dong Backend API (cong 5000)
echo [4/5] Khoi dong Backend API ^(http://localhost:5000^)...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',5000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Backend - Port 5000" /D "%ROOT_DIR%\backend" cmd /k "title SafeStay Backend - Port 5000 && node src\server.js"
)
powershell -NoProfile -Command "$up=$false; for($i=0;$i -lt 30;$i++){ try{ $r=Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -TimeoutSec 2; if($r.status -eq 'UP'){$up=$true;break} }catch{}; Start-Sleep -Seconds 1 }; if($up){Write-Host '  - Backend API va SQL Server da ket noi.'}"

:: Khoi dong Frontend Web (cong 3000)
echo [5/5] Khoi dong giao dien Web ^(http://localhost:3000^)...
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
    start "SafeStay Frontend - Port 3000" /D "%ROOT_DIR%\frontend" cmd /k "title SafeStay Frontend - Port 3000 && npm.cmd run dev"
)
powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 30;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();$ok=$true;break}catch{Start-Sleep -Seconds 1} }"

:: Hien thi dia chi truy cap tren Laptop va Dien thoai
set "LAN_IP="
for /f "usebackq delims=" %%A in (`powershell -NoProfile -Command "$ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'WSL|vEthernet|Docker|Loopback|VMware|VirtualBox' } | Select-Object -First 1 -ExpandProperty IPAddress; if($ip){Write-Output $ip}"`) do set "LAN_IP=%%A"

echo.
echo DA KHOI DONG XONG HE THONG SAFESTAY:
echo   - Mo tren Laptop          : http://localhost:3000
if defined LAN_IP (
    echo   - Mo tren Dien thoai      : http://%LAN_IP%:3000  ^(ket noi cung Wi-Fi voi Laptop^)
)
echo   - Quan tri vien ^(Admin^)   : admin / SafeStay@2026  ^(Nguyen Duy Khanh^)
echo   - Chu tro                 : chutro.lam@safestay.vn / SafeStay@2026  ^(Nghiem Trong Lam^)
echo   - Sinh vien               : sinhvien.kiet@safestay.vn hoac sinhvien.tuan@safestay.vn / SafeStay@2026
echo.

start "" "http://localhost:3000/"
timeout /t 6 >nul
exit /b 0
