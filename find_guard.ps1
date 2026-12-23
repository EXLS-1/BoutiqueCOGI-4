$f='C:\boutiquecogi4\lib\auth\server.ts'
Get-Content $f | Select-String -Pattern 'guardAuth' | Select-Object -ExpandProperty LineNumber