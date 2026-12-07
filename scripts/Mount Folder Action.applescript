-- One-time setup: attach "DEVONthink - Import Web Clipper.scpt" to ~/Downloads.
-- Run this once in Script Editor (脚本编辑器). macOS will ask for Automation
-- permission for Script Editor to control System Events — click OK.
-- Nothing here installs or downloads anything; the Folder Action script was
-- already compiled to ~/Library/Scripts/Folder Action Scripts/.

set downloadsPath to POSIX path of (path to downloads folder)
set scriptName to "DEVONthink - Import Web Clipper.scpt"

tell application "System Events"
	-- Enable the Folder Actions service globally.
	set folder actions enabled to true
	-- Create the folder action on Downloads if it does not exist yet.
	tell folder actions
		if not (exists folder action downloadsPath) then
			make new folder action with properties {path:downloadsPath}
		end if
	end tell
	-- Attach our script, but avoid duplicates on repeated runs.
	tell folder action downloadsPath
		set alreadyAttached to false
		repeat with s in scripts
			if name of s is scriptName then set alreadyAttached to true
		end repeat
		if not alreadyAttached then
			make new script with properties {name:scriptName}
		end if
	end tell
end tell

display dialog "Folder Action mounted on Downloads. Oversized DEVONthink clips (DTCLIP-*) will now be imported into the Global Inbox automatically." buttons {"OK"} default button "OK"
