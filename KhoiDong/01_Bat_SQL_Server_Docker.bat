@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Buoc 1: Bat SQL Server 2022 (Docker)

echo ============================================================
echo        BUOC 1: KHOI DONG SQL SERVER 2022 (PORT 1433)
echo ============================================================
echo.

where docker >nul 2>&1
if errorlevel 1 (
    echo [LOI] Khong tim thay lenh docker. Vui long cai Docker Desktop
    echo       hoac su dung Microsoft SQL Server cai truc tiep tren Windows.
    echo.
    pause
    exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
    echo [THONG BAO] Docker Desktop chua chay. Dang thu mo Docker Desktop...
    if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
        start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
    )
    echo Vui long cho Docker Desktop bao Engine running roi bam phim bat ky de tiep tuc...
    pause
)

docker ps -a --format "{{.Names}}" 2>nul | findstr /X /I "safestay-mssql" >nul
if not errorlevel 1 (
    echo Container safestay-mssql da ton tai - Dang khoi dong lai de giu nguyen du lieu...
    docker start safestay-mssql
    if errorlevel 1 (
        echo [LOI] Khong the khoi dong container safestay-mssql. Hay kiem tra Docker Desktop.
        echo.
        pause
        exit /b 1
    )
) else (
    pushd "%ROOT_DIR%"
    echo Dang tao va khoi dong container safestay-mssql...
    docker compose up -d sqlserver
    if errorlevel 1 (
        popd
        echo [LOI] Khong the khoi dong container SQL Server. Hay kiem tra Docker Desktop.
        echo.
        pause
        exit /b 1
    )
    popd
)

echo.
echo Dang cho SQL Server hoan tat Recovery va san sang dang nhap...
if exist "%ROOT_DIR%\backend\node_modules\mssql" (
    pushd "%ROOT_DIR%\backend"
    node src\utils\checkDbReady.js 45
    popd
) else (
    powershell -NoProfile -Command "$ok=$false; for($i=0;$i -lt 30;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',1433);$c.Close();$ok=$true;break}catch{Start-Sleep -Seconds 1} }; if($ok){Write-Host '[OK] SQL Server da mo cong 1433.'}"
)

echo.
docker ps --filter "name=safestay-mssql"
echo.
echo Buoc tiep theo:
echo - Lan dau cai dat: click 02_Cai_Thu_Vien_Va_Khoi_Tao_DB.bat
echo - Nhung lan sau  : click 03_Chay_Backend_5000.bat
echo.
pause
