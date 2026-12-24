@echo off
title NAGA ACC POS
color 1F
echo ========================================
echo        NAGA ACC POS - Sistem Kasir
echo ========================================
echo.

:: Cek Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python tidak ditemukan.
    echo.
    echo Download Python 3 dari https://python.org/downloads/
    echo Saat install, CENTANG "Add Python to PATH"
    echo.
    pause
    exit /b 1
)

echo Python terdeteksi: 
python --version 2>&1
echo.

:: Dapatkan folder script ini
cd /d "%~dp0"

:: Cek port
netstat -ano | findstr ":57319" >nul 2>&1
if %errorlevel% equ 0 (
    echo Port 57319 sudah digunakan. Mungkin NAGA ACC sudah berjalan.
    echo.
    echo Membuka browser...
    start "" http://localhost:57319
    pause
    exit /b 0
)

echo Menjalankan server di port 57319...
echo.
echo ========================================
echo  Server berjalan. Jangan tutup jendela ini
echo  Buka Chrome = http://localhost:57319
echo ========================================
echo.

:: Jalankan server
start "" python -m http.server 57319

:: Tunggu server start
timeout /t 2 /nobreak >nul

:: Buka Chrome
start "" http://localhost:57319

echo Tekan tombol apa saja untuk menghentikan server.
pause >nul
taskkill /f /im python.exe /fi "STATUS eq running" 2>nul
