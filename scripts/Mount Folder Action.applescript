-- One-time setup: attach "DEVONthink - Import Web Clipper.scpt" to ~/Downloads.
-- Run this once in Script Editor (脚本编辑器). macOS will ask for Automation
-- permission for Script Editor to control System Events — click OK.
-- Safe to run more than once: the script is attached at most once.
-- Nothing here installs or downloads anything; the Folder Action script was
-- already compiled to ~/Library/Scripts/Folder Action Scripts/.

set downloadsFolder to (path to downloads folder)
set downloadsPath to POSIX path of downloadsFolder
set actionName to name of downloadsFolder
set scriptName to "DEVONthink - Import Web Clipper.scpt"
set scriptPath to (POSIX path of (path to library folder from user domain)) & "Scripts/Folder Action Scripts/" & scriptName

tell application "System Events"
	-- Enable the Folder Actions service globally.
	set folder actions enabled to true
	
	-- Folder actions are addressed by NAME, never by path. Find the action
	-- bound to ~/Downloads by comparing its path instead of using the path
	-- as an identifier (that caused error -1728).
	set targetAction to missing value
	repeat with a in (every folder action)
		if (path of a) is downloadsPath then
			set targetAction to contents of a
			exit repeat
		end if
	end repeat
	
	if targetAction is missing value then
		set targetAction to (make new folder action at end of every folder action with properties {name:actionName, path:downloadsPath})
	end if
	
	-- Attach our compiled script, but avoid duplicates on repeated runs.
	set alreadyAttached to false
	repeat with s in (every script of targetAction)
		if (POSIX path of s) is scriptPath then set alreadyAttached to true
	end repeat
	if not alreadyAttached then
		make new script at end of every script of targetAction with properties {POSIX path:scriptPath}
	end if
end tell

display dialog "Folder Action mounted on Downloads. Oversized DEVONthink clips (DTCLIP-*) will now be imported into the Global Inbox automatically." buttons {"OK"} default button "OK"
