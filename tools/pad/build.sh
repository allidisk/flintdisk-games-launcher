#!/bin/sh
# Builds build/flintpad.exe (shipped next to the launcher as resources/flintpad.exe). Needs a mingw gcc.
cd "$(dirname "$0")/../.." && gcc -O2 -s -mwindows -o build/flintpad.exe tools/pad/flintpad.c -lwinmm
