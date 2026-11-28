; Keep the standard assisted installer, elevation, and uninstall handling.
; Shortcut choices are saved in the same registry scope as the installation.
!include nsDialogs.nsh

!ifndef BUILD_UNINSTALLER
Var KansoDesktop
Var KansoStartMenu
Var KansoDesktopCheckbox
Var KansoStartMenuCheckbox
Var KansoSkipInitialWelcomePage

!macro customHeader
  !insertmacro KansoFunctions
  ; Intentionally replace these stock messages, without changing the elevation logic.
  !pragma warning push
  !pragma warning disable 6030
  LangString freshInstallForAll 1033 "Install for all users."
  LangString freshInstallForAll 3082 "Instalar para todos los usuarios."
  LangString freshInstallForAll 1046 "Instalar para todos os usuários."
  !pragma warning pop
  LangString KansoShortcutsTitle 1033 "Shortcuts"
  LangString KansoShortcutsTitle 3082 "Accesos directos"
  LangString KansoShortcutsTitle 1046 "Atalhos"
  LangString KansoShortcutsDescription 1033 "Choose where to create shortcuts for Kanso Notepad."
  LangString KansoShortcutsDescription 3082 "Elige dónde crear accesos directos para Kanso Notepad."
  LangString KansoShortcutsDescription 1046 "Escolha onde criar atalhos para o Kanso Notepad."
  LangString KansoDesktopLabel 1033 "Create a Desktop shortcut"
  LangString KansoDesktopLabel 3082 "Crear un acceso directo en el escritorio"
  LangString KansoDesktopLabel 1046 "Criar um atalho na área de trabalho"
  LangString KansoStartMenuLabel 1033 "Create a Start Menu shortcut"
  LangString KansoStartMenuLabel 3082 "Crear un acceso directo en el menú Inicio"
  LangString KansoStartMenuLabel 1046 "Criar um atalho no menu Iniciar"
!macroend

!macro KansoFunctions
Function KansoWelcomePre
  ; Skip once after elevation, but retain a valid destination for Back.
  ${If} $KansoSkipInitialWelcomePage == 1
    StrCpy $KansoSkipInitialWelcomePage 0
    Abort
  ${EndIf}
FunctionEnd

Function KansoLoadShortcutChoices
  StrCpy $KansoDesktop ${BST_UNCHECKED}
  StrCpy $KansoStartMenu ${BST_CHECKED}
  ClearErrors
  ReadRegDWORD $0 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "KansoDesktopShortcut"
  ${IfNot} ${Errors}
    StrCpy $KansoDesktop $0
  ${EndIf}
  ClearErrors
  ReadRegDWORD $0 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "KansoStartMenuShortcut"
  ${IfNot} ${Errors}
    StrCpy $KansoStartMenu $0
  ${EndIf}
FunctionEnd

Function KansoShortcutsPage
  ; Scope may have changed on the previous page (current user / all users).
  Call KansoLoadShortcutChoices
  !insertmacro MUI_HEADER_TEXT "$(KansoShortcutsTitle)" "$(KansoShortcutsDescription)"
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateCheckbox} 0 10u 100% 14u "$(KansoDesktopLabel)"
  Pop $KansoDesktopCheckbox
  ${NSD_SetState} $KansoDesktopCheckbox $KansoDesktop
  ${NSD_CreateCheckbox} 0 34u 100% 14u "$(KansoStartMenuLabel)"
  Pop $KansoStartMenuCheckbox
  ${NSD_SetState} $KansoStartMenuCheckbox $KansoStartMenu
  nsDialogs::Show
FunctionEnd

Function KansoShortcutsLeave
  ${NSD_GetState} $KansoDesktopCheckbox $KansoDesktop
  ${NSD_GetState} $KansoStartMenuCheckbox $KansoStartMenu
FunctionEnd

!macroend

!macro customInit
  Call KansoLoadShortcutChoices
!macroend

!macro preInit
  StrCpy $KansoSkipInitialWelcomePage 0
  ${If} ${UAC_IsInnerInstance}
    ; The UI language must be inherited before NSIS initializes its UI strings.
    !insertmacro UAC_AsUser_GetGlobal $LANGUAGE $LANGUAGE
    StrCpy $KansoSkipInitialWelcomePage 1
  ${Else}
    ${Unless} ${Silent}
      LangDLL::LangDialog "Installer Language" "Please select a language." A "Portuguese" "1046" "Spanish" "3082" "English" "1033" ""
      Pop $LANGUAGE
      ${If} $LANGUAGE == "cancel"
        Abort
      ${EndIf}
    ${EndUnless}
  ${EndIf}
!macroend

!macro customWelcomePage
  !define MUI_PAGE_CUSTOMFUNCTION_PRE KansoWelcomePre
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customPageAfterChangeDir
  Page custom KansoShortcutsPage KansoShortcutsLeave
!macroend

!macro customInstall
  ; Apply explicit choices even on upgrades, when the stock installer preserves shortcuts.
  ${If} $KansoDesktop == ${BST_CHECKED}
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${Else}
    Delete "$newDesktopLink"
  ${EndIf}
  ${If} $KansoStartMenu == ${BST_CHECKED}
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${Else}
    Delete "$newStartMenuLink"
  ${EndIf}
  ; The finish page must also work when the Start Menu shortcut is disabled.
  StrCpy $launchLink "$appExe"
  WriteRegDWORD SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "KansoDesktopShortcut" $KansoDesktop
  WriteRegDWORD SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "KansoStartMenuShortcut" $KansoStartMenu
!macroend
!endif
