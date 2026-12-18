# Rebuild script for Next.js project
Set-Location 'c:\boutiquecogi4'

# Remove existing .next directory to ensure clean build
Write-Host "Removing existing .next directory..."
Remove-Item -Recurse -Force -Path '.next' -ErrorAction SilentlyContinue

# Run Next.js build
Write-Host "Running Next.js build..."
& 'c:\boutiquecogi4\node_modules\.bin\next' build
BuildResult=$?

if ($BuildResult) {
    Write-Host "Build completed successfully!" -ForegroundColor Green
} else {
    Write-Host "Build failed!" -ForegroundColor Red
    exit 1
}