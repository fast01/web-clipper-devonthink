-- DEVONthink - Import Web Clipper
-- Folder action for the browser download folder (e.g. ~/Downloads).
-- Only files whose name starts with "DTCLIP-" are imported; every other
-- download is left untouched. Imported files go to the Global Inbox
-- (incoming group) and the temporary file is moved to the Trash.
--
-- Install: compile to ~/Library/Scripts/Folder Action Scripts/ and attach
-- via Finder > right-click folder > Services > Folder Actions Setup.
-- Diagnostics are appended to /tmp/web-clipper-folder-action.log.

property clipPrefix : "DTCLIP-"
property logPath : "/tmp/web-clipper-folder-action.log"

on logLine(msg)
	try
		set stamp to do shell script "date '+%Y-%m-%d %H:%M:%S'"
		do shell script "echo " & quoted form of (stamp & " " & msg) & " >> " & quoted form of logPath
	on error
		-- ignore logging failures
	end try
end logLine

on adding folder items to this_folder after receiving added_items
	repeat with theItem in added_items
		try
			-- Folder actions pass aliases, which have no `name` property.
			set itemPath to POSIX path of theItem
			set AppleScript's text item delimiters to "/"
			set itemName to last text item of itemPath
			set AppleScript's text item delimiters to ""
			if itemName starts with clipPrefix and itemName does not end with ".crdownload" and itemName does not end with ".download" then
				my logLine("triggered: " & itemName)
				-- Wait briefly so a large blob download finishes writing before import.
				delay 1
				set thePath to POSIX path of theItem
				tell application id "DNtp"
					set theRecord to import thePath to incoming group
				end tell
				my logLine("imported: " & itemName)
				-- The import copies the file into the database; only then remove
				-- the temporary download, and only via Trash (never permanent delete).
				if exists theRecord then
					tell application "Finder" to delete theItem
					my logLine("moved to trash: " & itemName)
				end if
			end if
		on error errMsg number errNum
			my logLine("ERROR " & errNum & ": " & errMsg)
		end try
	end repeat
end adding folder items to
