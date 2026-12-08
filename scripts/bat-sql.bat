@echo off
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

:: Khoi dong container SQL Server 2022
docker ps -a --format "{{.Names}}" 2>nul | findstr /X /I "safestay-mssql" >nul
if not errorlevel 1 (
    docker start safestay-mssql
) else (
    pushd "%ROOT_DIR%"
    docker compose up -d sqlserver
    popd
)
pushd "%ROOT_DIR%\backend"
node src\utils\checkDb.js 40
popd
