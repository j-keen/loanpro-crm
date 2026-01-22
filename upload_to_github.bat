@echo off
echo Initializing Git repository...
git init

echo Adding files...
git add .

echo Committing files...
git commit -m "Initial commit"

echo Renaming branch to main...
git branch -M main

echo Adding remote origin...
git remote add origin https://github.com/j-keen/loanpro-crm
:: If remote already exists, ensure it points to the right URL
git remote set-url origin https://github.com/j-keen/loanpro-crm

echo Pushing to remote...
git push -u origin main

if %errorlevel% neq 0 (
    echo.
    echo Push failed. You may need to sign in or the repository might not be empty/exist.
    pause
    exit /b %errorlevel%
)

echo.
echo Successfully uploaded to GitHub!
pause
