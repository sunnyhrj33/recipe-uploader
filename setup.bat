@echo off
echo ======================================
echo Recipe Uploader - Setup Script
echo ======================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [X] Node.js is not installed. Please install Node.js first.
    echo Visit: https://nodejs.org/
    pause
    exit /b 1
)

echo [OK] Node.js is installed
node -v
echo [OK] npm version:
npm -v
echo.

REM Install backend dependencies
echo Installing backend dependencies...
cd backend
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [X] Failed to install backend dependencies
    pause
    exit /b 1
)
echo [OK] Backend dependencies installed successfully
echo.

REM Install frontend dependencies
echo Installing frontend dependencies...
cd ..\frontend
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [X] Failed to install frontend dependencies
    pause
    exit /b 1
)
echo [OK] Frontend dependencies installed successfully
echo.

cd ..

echo ======================================
echo [OK] Setup Complete!
echo ======================================
echo.
echo Next steps:
echo 1. Edit backend\.env with your WordPress credentials
echo 2. Start backend: cd backend ^&^& npm start
echo 3. Start frontend (new window): cd frontend ^&^& npm start
echo.
echo For detailed instructions, see README.md
echo.
pause
