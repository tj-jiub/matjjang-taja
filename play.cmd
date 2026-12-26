@echo off
cd /d "%~dp0"
call npm run build
call npx --no-install vite preview --port 5210 --open
