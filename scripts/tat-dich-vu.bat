@echo off
chcp 65001 >nul

:: Tat tien trinh Web (3000) va Backend (5000)
powershell -NoProfile -Command "foreach($p in @(3000,5000)){ $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; if($c){ foreach($id in ($c.OwningProcess | Select-Object -Unique)){ if($id -gt 0){ Stop-Process -Id $id -Force -ErrorAction SilentlyContinue; Write-Host ('Da tat cong ' + $p + ' (PID ' + $id + ')') } } } }"
pause
