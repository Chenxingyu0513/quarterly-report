Option Explicit

Dim shell, fso, scriptDir, root, runtimeDir, outputLog, errorLog, url
Dim command, attempt

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(fso.GetParentFolderName(scriptDir))
runtimeDir = fso.BuildPath(root, "data\runtime")
outputLog = fso.BuildPath(runtimeDir, "workstation-output.log")
errorLog = fso.BuildPath(runtimeDir, "workstation-error.log")
url = "http://127.0.0.1:3000/"

If Not fso.FolderExists(runtimeDir) Then
  fso.CreateFolder(runtimeDir)
End If

If IsReady(url) Then
  shell.Run url, 1, False
  WScript.Quit 0
End If

command = "cmd.exe /c cd /d """ & root & """ && npm run dev -- --hostname 127.0.0.1 --port 3000 1>>""" & outputLog & """ 2>>""" & errorLog & """"
shell.Run command, 0, False

For attempt = 1 To 90
  WScript.Sleep 500
  If IsReady(url) Then
    shell.Run url, 1, False
    WScript.Quit 0
  End If
Next

MsgBox "Unable to open the report workstation." & vbCrLf & vbCrLf & _
  "Please check this log:" & vbCrLf & errorLog, vbCritical, "Report Workstation"
WScript.Quit 1

Function IsReady(targetUrl)
  On Error Resume Next
  Dim request
  Set request = CreateObject("WinHttp.WinHttpRequest.5.1")
  request.SetTimeouts 1000, 1000, 1000, 2000
  request.Open "GET", targetUrl, False
  request.Send
  IsReady = (Err.Number = 0 And request.Status < 500)
  Err.Clear
  On Error GoTo 0
End Function
