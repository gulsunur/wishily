@echo off
cd /d "%~dp0"
where python >nul 2>nul && (set PY=python) || (set PY=py)
echo Wishily aciliyor... Bu pencereyi kapatinca uygulama durur.
start /b cmd /c "timeout /t 2 >nul & start http://localhost:8123/ & start http://localhost:8123/?demo"
%PY% -m http.server 8123
