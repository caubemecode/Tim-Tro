@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay Backend API - Port 5000

echo ============================================================
echo        BUOC 3: CHAY BACKEND API + SOCKET.IO (PORT 5000)
echo ============================================================
echo Dia chi kiem tra: http://localhost:5000/api/health
echo Nhan Ctrl + C de dung server.
echo.

if not exist "%ROOT_DIR%\backend\.env" (
    if exist "%ROOT_DIR%\backend\.env.example" (
        copy /Y "%ROOT_DIR%\backend\.env.example" "%ROOT_DIR%\backend\.env" >nul
    )
)

if not exist "%ROOT_DIR%\backend\node_modules" (
    echo Chua thay backend\node_modules - Dang chay npm.cmd install...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd install
    popd
)

cd /d "%ROOT_DIR%\backend"
call npm.cmd run dev

if /I not "%~1"=="--no-pause" (
    echo.
    pause
)
