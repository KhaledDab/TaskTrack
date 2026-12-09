@echo off
rem One command for local development: backend in Docker, Expo dev server natively (fast hot reload).
rem Stop the backend afterwards with: docker compose down
pushd "%~dp0"
docker compose up -d --build || (popd & exit /b 1)
cd mobile
call npx expo start
popd
