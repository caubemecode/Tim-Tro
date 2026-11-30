@echo off
chcp 65001 >nul
setlocal EnableExtensions

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

title SafeStay Frontend Web - Port 3000

echo ============================================================
echo          BUOC 4: CHAY FRONTEND WEB (PORT 3000)
echo ============================================================
echo Truy cap trinh duyet: http://localhost:3000/
echo Nhan Ctrl + C de dung server.
echo.

if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo Chua thay frontend\node_modules - Dang chay npm.cmd install...
    pushd "%ROOT_DIR%\frontend"
    call npm.cmd install
    popd
)

if /I not "%~1"=="--no-browser" (
    start "" /B powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 25;$i++){ try{$c=New-Object Net.Sockets.TcpClient('127.0.0.1',3000);$c.Close();Start-Process 'http://localhost:3000/';break}catch{Start-Sleep -Seconds 1} }"
)

cd /d "%ROOT_DIR%\frontend"
call npm.cmd run dev

if /I not "%~1"=="--no-browser" (
    echo.
    pause
)
