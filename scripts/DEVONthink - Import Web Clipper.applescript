-- DEVONthink - Import Web Clipper
-- Folder action for the browser download folder (e.g. ~/Downloads).
-- Only files whose name starts with "DTCLIP-" are imported; every other
-- download is left untouched. Imported files go to the Global Inbox
-- (incoming group) and the temporary file is moved to the Trash.
--
-- Install: compile to ~/Library/Scripts/Folder Action Scripts/ and attach
-- via Finder > right-click folder > Services > Folder Actions Setup.

property clipPrefix : "DTCLIP-"

on adding folder items to this_folder after receiving added_items
	repeat with theItem in added_items
		try
			set itemName to name of theItem
			-- Skip Chrome/Edge's in-progress download placeholder.
			if itemName starts with clipPrefix and itemName does not end with ".crdownload" and itemName does not end with ".download" then
				-- Wait briefly so a large blob download finishes writing before import.
				delay 1
				set thePath to POSIX path of theItem
				tell application id "DNtp"
					set theRecord to import thePath to incoming group
				end tell
				-- The import copies the file into the database; only then remove
				-- the temporary download, and only via Trash (never permanent delete).
				if exists theRecord then
					tell application "Finder" to delete theItem
				end if
			end if
		end try
	end repeat
end adding folder items to
