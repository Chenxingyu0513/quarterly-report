$ErrorActionPreference = "Stop"

$listener = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object -First 1
if (-not $listener) {
  exit 0
}

$rootProcessId = [int]$listener.OwningProcess
$rootProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $rootProcessId" -ErrorAction SilentlyContinue
if (
  -not $rootProcess -or
  $rootProcess.Name -ne "node.exe" -or
  $rootProcess.CommandLine -notmatch "next"
) {
  Write-Host "Port 3000 is not owned by this Next.js workstation. Nothing was stopped."
  exit 1
}

$allProcesses = Get-CimInstance Win32_Process
$queue = New-Object System.Collections.Generic.Queue[int]
$descendants = New-Object System.Collections.Generic.List[int]
$queue.Enqueue($rootProcessId)

while ($queue.Count -gt 0) {
  $parentPid = $queue.Dequeue()
  foreach ($child in $allProcesses | Where-Object { $_.ParentProcessId -eq $parentPid }) {
    $descendants.Add([int]$child.ProcessId)
    $queue.Enqueue([int]$child.ProcessId)
  }
}

for ($index = $descendants.Count - 1; $index -ge 0; $index -= 1) {
  Stop-Process -Id $descendants[$index] -Force -ErrorAction SilentlyContinue
}
Stop-Process -Id $rootProcessId -Force -ErrorAction SilentlyContinue
