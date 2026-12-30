#!/bin/sh
# Plays scripted pad input through build/flintpad.exe with each game's catalog profile and prints what it would send.
cd "$(dirname "$0")/../.."
T=tools/pad/.test; mkdir -p "$T"
node -e "
const fs=require('fs');for(const g of require('./src/catalog.js'))if(g.pad){const l=g.pad.solo?['solo']:[];for(const m of ['play','menu','always'])if(g.pad[m])l.push('mode '+m,...g.pad[m]);fs.writeFileSync('$T/'+g.id+'.txt',l.join('\n')+'\n')}"
cat > "$T/echo.tape" <<'X'
# playing (game in front, pointer hidden)
2 front LX=1
2 front LX=0.7 LY=0.7
2 front A
1 front
2 front LB
2 front LB L3
2 front L3
1 front
3 front RX=1
2 front RT=1 LT=1
1 front
# opens a menu: the game shows the pointer, so everything held is let go and the menu layout takes over
2 front pointer LX=1 RT=1
2 front pointer RY=1
# game goes to the background
2 B
# meeting: LT (right click) makes the game hide the pointer to look around; right click must stay held
2 front pointer LT=1
3 front LT=1 RX=1
2 front LT=1 RX=1 LX=1
1 front
1 front pointer
X
cat > "$T/plaza.tape" <<'X'
# playing: the game reads the pad itself, so nothing is sent
3 front A LX=1 RX=1
# pause menu: pointer shown
3 front pointer LX=-1 LY=1 RT=1
1 front pointer
X
cat > "$T/arcade.tape" <<'X'
# docked: the Xbox controller is the second one (pad2), the built-in one (pad1) is idle
2 front pad2 DOWN
2 front pad2 LY=-1
2 front pad2 A
# the pointer doesn't matter for these games
2 front pointer pad2 START
# a second controller presses a button: the layer steps aside for the rest of the session
2 front pad1 A pad2 RIGHT
2 front pad2 B
X
cat > "$T/broodt.tape" <<'X'
2 front pad2 LX=-1 A
2 front pad1 B pad2 RIGHT
1 front
X
echo "== Arlo Arcade"; FLINTPAD_TAPE="$T/arcade.tape" ./build/flintpad.exe "$T/arlo-arcade.txt" . | cat
echo "== Broodt (no solo rule)"; FLINTPAD_TAPE="$T/broodt.tape" ./build/flintpad.exe "$T/broodt.txt" . | cat
echo "== Safe & Sound"; FLINTPAD_TAPE="$T/echo.tape" ./build/flintpad.exe "$T/project-echo.txt" . | cat
echo "== Plaza Chase"; FLINTPAD_TAPE="$T/plaza.tape" ./build/flintpad.exe "$T/plaza-chase.txt" . | cat
rm -rf "$T"
