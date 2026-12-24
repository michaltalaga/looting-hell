# In a variable, because npm.ps1 runs this line again in its own folder, where $PSScriptRoot is npm's.
$game = "$PSScriptRoot/game"
npm --prefix $game run admin
