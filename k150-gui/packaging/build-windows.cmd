@echo off
setlocal
cd /d "%~dp0.."
set "PYINSTALLER_CONFIG_DIR=%CD%\build\cache"
if not exist ".venv\Scripts\python.exe" (
    py -3 -m venv .venv
    if errorlevel 1 exit /b 1
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt "PyInstaller>=6.17,<7"
if errorlevel 1 exit /b 1
".venv\Scripts\python.exe" -m PyInstaller --noconfirm packaging\k150.spec
exit /b %errorlevel%
