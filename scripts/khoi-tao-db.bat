@echo off
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"

:: Cai thu vien va khoi tao du lieu ban dau
pushd "%ROOT_DIR%\backend"
if not exist "node_modules" call npm.cmd install
call npm.cmd run init-db
call npm.cmd run sync-data
popd

pushd "%ROOT_DIR%\frontend"
if not exist "node_modules" call npm.cmd install
popd
echo Da khoi tao xong co so du lieu va thu vien.
pause
