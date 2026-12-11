!macro customInstall
  ; Create CLI wrapper `yot.cmd` in install dir
  FileOpen $0 "$INSTDIR\yot.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "setlocal$\r$\n"
  FileWrite $0 "set ELECTRON_RUN_AS_NODE=$\r$\n"
  FileWrite $0 "start $\"$\" $\"%~dp0Yot.exe$\" %*$\r$\n"
  FileClose $0

  ; Add "Open Yot Here" to Windows Explorer directory context menus (per-user HKCU)
  WriteRegStr HKCU "Software\Classes\Directory\shell\Yot" "" "Open Yot Here"
  WriteRegStr HKCU "Software\Classes\Directory\shell\Yot" "Icon" "$INSTDIR\Yot.exe"
  WriteRegStr HKCU "Software\Classes\Directory\shell\Yot\command" "" '"$INSTDIR\Yot.exe" "%1"'

  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Yot" "" "Open Yot Here"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Yot" "Icon" "$INSTDIR\Yot.exe"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Yot\command" "" '"$INSTDIR\Yot.exe" "%V"'

  ; Register install directory on user PATH if not already present (preserving existing entries)
  ReadRegStr $1 HKCU "Environment" "Path"
  ${If} $1 == ""
    WriteRegExpandStr HKCU "Environment" "Path" "$INSTDIR"
  ${Else}
    ${StrContains} $2 "$INSTDIR" $1
    ${If} $2 == ""
      WriteRegExpandStr HKCU "Environment" "Path" "$1;$INSTDIR"
    ${EndIf}
  ${EndIf}
  SendMessage ${HWND_BROADCAST} ${WM_SETTINGCHANGE} 0 "STR:Environment" /TIMEOUT=500
!macroend

!macro customUnInstall
  Delete "$INSTDIR\yot.cmd"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\Yot"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\Yot"
!macroend
