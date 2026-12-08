@echo off
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

:: Chay giao dien Web tren cong 3000 (ho tro truy cap mang LAN cho dien thoai)
pushd "%ROOT_DIR%\frontend"
call npm.cmd run dev
popd
