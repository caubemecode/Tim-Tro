@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay - Tat toan bo dich vu

echo ============================================================
echo             TAT TOAN BO DICH VU SAFESTAY
echo ============================================================
echo.

echo [1/2] Dang tat Frontend (cong 3000) va Backend (cong 5000)...
powershell -NoProfile -Command "foreach($p in @(3000,5000)){ $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; if($conns){ foreach($pidVal in ($conns.OwningProcess | Select-Object -Unique)){ if($pidVal -gt 0){ Stop-Process -Id $pidVal -Force -ErrorAction SilentlyContinue; Write-Host ('  Da tat tien trinh PID ' + $pidVal + ' tren cong ' + $p) } } } else { Write-Host ('  Cong ' + $p + ' khong co tien trinh dang chay.') } }"

echo.
echo [2/2] Kiem tra container Docker SQL Server...
docker ps --filter "name=safestay-mssql" --format "{{.Names}}" 2>nul | findstr /I "safestay-mssql" >nul
if errorlevel 1 goto :no_docker

set "STOP_DB=N"
set /p "STOP_DB=Ban co muon dung luon SQL Server Docker container khong? [Y/N, mac dinh N]: "
if /I "%STOP_DB%"=="Y" (
    docker stop safestay-mssql
    echo Da dung container safestay-mssql - du lieu van duoc giu nguyen.
) else (
    echo Giu nguyen container safestay-mssql dang chay.
)
goto :done

:no_docker
echo Container safestay-mssql hien khong chay.

:done
echo.
echo Hoan tat!
pause
