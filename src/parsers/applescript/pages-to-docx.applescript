on run argv
	set inputPath to item 1 of argv
	set outputPath to item 2 of argv
	set inputFile to POSIX file inputPath
	set outputFile to POSIX file outputPath

	tell application "Pages"
		set theDocument to open inputFile
		export theDocument to outputFile as Microsoft Word
		close theDocument saving no
	end tell
end run
