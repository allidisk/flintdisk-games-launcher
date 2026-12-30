// flintpad: the launcher's controller layer for games that don't read a gamepad themselves (or only in part).
// Like a Steam Input game config, without Steam: it reads Xbox-style pads through XInput and sends the game's own
// keys and mouse with SendInput, only while that game's window is in front.
//
//   flintpad.exe <profile file> <game folder>     (stdin: the launcher keeps it open while the game runs)
//
// Two layouts ("action sets"): `play` while the game hides the mouse pointer (mouse look), `menu` while it shows
// it. A profile is plain text, one binding per line:
//
//   mode play|menu|always   following lines belong to that layout (always: whatever the pointer does)
//   solo                    stop for the rest of the session once a second controller is used (for games that
//                           read other players' controllers themselves)
//   <input> key <NAME>      held while the input is held (W, SHIFT, ESC, F1, ...)
//   <input> mouse left|right|middle
//   <stick> wasd|arrows     a stick as four keys
//   <stick> look <speed>    a stick as mouse movement (pixels a second at full tilt)
//   <stick> cursor <speed>  the same, for moving a visible pointer
//   <stick> scroll          up and down on the stick turn the mouse wheel
//
// Inputs: A B X Y LB RB LT RT BACK START L3 R3 UP DOWN LEFT RIGHT, sticks LS RS.
// It lets go of every key and quits when its stdin closes. Build: tools/pad/build.sh (gcc, no other runtime needed).

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <xinput.h>
#include <mmsystem.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
#include <stdlib.h>

enum { IN_A, IN_B, IN_X, IN_Y, IN_LB, IN_RB, IN_LT, IN_RT, IN_BACK, IN_START, IN_L3, IN_R3, IN_UP, IN_DOWN, IN_LEFT, IN_RIGHT, IN_COUNT };
static const char *IN_NAMES[IN_COUNT] = { "A", "B", "X", "Y", "LB", "RB", "LT", "RT", "BACK", "START", "L3", "R3", "UP", "DOWN", "LEFT", "RIGHT" };
static const WORD IN_MASK[IN_COUNT] = { XINPUT_GAMEPAD_A, XINPUT_GAMEPAD_B, XINPUT_GAMEPAD_X, XINPUT_GAMEPAD_Y,
  XINPUT_GAMEPAD_LEFT_SHOULDER, XINPUT_GAMEPAD_RIGHT_SHOULDER, 0, 0, XINPUT_GAMEPAD_BACK, XINPUT_GAMEPAD_START,
  XINPUT_GAMEPAD_LEFT_THUMB, XINPUT_GAMEPAD_RIGHT_THUMB, XINPUT_GAMEPAD_DPAD_UP, XINPUT_GAMEPAD_DPAD_DOWN,
  XINPUT_GAMEPAD_DPAD_LEFT, XINPUT_GAMEPAD_DPAD_RIGHT };

enum { ACT_NONE, ACT_KEY, ACT_MOUSE };
enum { ST_NONE, ST_KEYS, ST_LOOK, ST_CURSOR, ST_SCROLL };
typedef struct { int kind; WORD scan; int ext; DWORD down, up; } Bind;          // a button's action
typedef struct { int kind; WORD scan[4]; int ext[4]; float speed; } StickBind;  // up, left, down, right
typedef struct { Bind btn[IN_COUNT]; StickBind stick[2]; int used; } Layout;
static Layout layouts[3];   // 0 play, 1 menu, 2 always
static int solo;

typedef struct { const char *name; WORD scan; int ext; } KeyName;
static const KeyName KEYS[] = {
  {"ESC",0x01,0},{"1",0x02,0},{"2",0x03,0},{"3",0x04,0},{"4",0x05,0},{"5",0x06,0},{"6",0x07,0},{"7",0x08,0},{"8",0x09,0},{"9",0x0A,0},{"0",0x0B,0},
  {"TAB",0x0F,0},{"Q",0x10,0},{"W",0x11,0},{"E",0x12,0},{"R",0x13,0},{"T",0x14,0},{"Y",0x15,0},{"U",0x16,0},{"I",0x17,0},{"O",0x18,0},{"P",0x19,0},
  {"ENTER",0x1C,0},{"CTRL",0x1D,0},{"A",0x1E,0},{"S",0x1F,0},{"D",0x20,0},{"F",0x21,0},{"G",0x22,0},{"H",0x23,0},{"J",0x24,0},{"K",0x25,0},{"L",0x26,0},
  {"SHIFT",0x2A,0},{"Z",0x2C,0},{"X",0x2D,0},{"C",0x2E,0},{"V",0x2F,0},{"B",0x30,0},{"N",0x31,0},{"M",0x32,0},{"SPACE",0x39,0},
  {"F1",0x3B,0},{"F2",0x3C,0},{"F3",0x3D,0},{"F4",0x3E,0},{"F5",0x3F,0},{"F6",0x40,0},{"F7",0x41,0},{"F8",0x42,0},{"F9",0x43,0},{"F10",0x44,0},{"F11",0x57,0},{"F12",0x58,0},
  {"UPARROW",0x48,1},{"LEFTARROW",0x4B,1},{"RIGHTARROW",0x4D,1},{"DOWNARROW",0x50,1},
};

static int find_key(const char *n, WORD *scan, int *ext) {
  for (size_t i = 0; i < sizeof KEYS / sizeof *KEYS; i++) if (!_stricmp(KEYS[i].name, n)) { *scan = KEYS[i].scan; *ext = KEYS[i].ext; return 1; }
  return 0;
}
static int find_input(const char *n) { for (int i = 0; i < IN_COUNT; i++) if (!_stricmp(IN_NAMES[i], n)) return i; return -1; }

static void load_profile(const char *file) {
  FILE *f = fopen(file, "r");
  if (!f) { fprintf(stderr, "flintpad: cannot open %s\n", file); ExitProcess(2); }
  char line[256]; int mode = 0;
  while (fgets(line, sizeof line, f)) {
    char a[32] = "", b[32] = "", c[32] = "";
    int got = sscanf(line, "%31s %31s %31s", a, b, c);
    if (got >= 1 && !_stricmp(a, "solo")) { solo = 1; continue; }
    if (got < 2 || a[0] == '#') continue;
    if (!_stricmp(a, "mode")) { mode = !_stricmp(b, "always") ? 2 : !_stricmp(b, "menu"); continue; }
    Layout *L = &layouts[mode]; L->used = 1;
    if (!_stricmp(a, "LS") || !_stricmp(a, "RS")) {
      StickBind *s = &L->stick[!_stricmp(a, "RS")];
      if (!_stricmp(b, "wasd") || !_stricmp(b, "arrows")) {
        const char *n[2][4] = { { "W", "A", "S", "D" }, { "UPARROW", "LEFTARROW", "DOWNARROW", "RIGHTARROW" } };
        s->kind = ST_KEYS;
        for (int k = 0; k < 4; k++) find_key(n[!_stricmp(b, "arrows")][k], &s->scan[k], &s->ext[k]);
      } else if (!_stricmp(b, "look")) { s->kind = ST_LOOK; s->speed = c[0] ? (float)atof(c) : 1200; }
      else if (!_stricmp(b, "cursor")) { s->kind = ST_CURSOR; s->speed = c[0] ? (float)atof(c) : 1400; }
      else if (!_stricmp(b, "scroll")) s->kind = ST_SCROLL;
      continue;
    }
    int in = find_input(a);
    if (in < 0) continue;
    Bind *bd = &L->btn[in];
    if (!_stricmp(b, "key") && find_key(c, &bd->scan, &bd->ext)) bd->kind = ACT_KEY;
    else if (!_stricmp(b, "mouse")) {
      bd->kind = ACT_MOUSE;
      if (!_stricmp(c, "right")) { bd->down = MOUSEEVENTF_RIGHTDOWN; bd->up = MOUSEEVENTF_RIGHTUP; }
      else if (!_stricmp(c, "middle")) { bd->down = MOUSEEVENTF_MIDDLEDOWN; bd->up = MOUSEEVENTF_MIDDLEUP; }
      else { bd->down = MOUSEEVENTF_LEFTDOWN; bd->up = MOUSEEVENTF_LEFTUP; }
    }
  }
  fclose(f);
}

// ---------------------------------------------------------------- test tape
// FLINTPAD_TAPE=<file>: instead of a pad and a game window, play back frames from a file and print what would be
// sent. A line is "<frames> [front] [pointer] [A B ...] [LX=-1..1] [LY=..] [RX=..] [RY=..] [LT=0..1] [RT=..]"
// (LY/RY up is positive, as XInput; "pad2".."pad4" put the inputs after it on another controller). Used by tools/pad/test.sh.
static FILE *tape; static int tape_left, tape_front, tape_pointer, tick; static XINPUT_GAMEPAD tape_pads[4];
static const char *key_name(WORD scan, int ext) {
  for (size_t i = 0; i < sizeof KEYS / sizeof *KEYS; i++) if (KEYS[i].scan == scan && KEYS[i].ext == ext) return KEYS[i].name;
  return "?";
}
static int tape_next(void) {
  while (tape_left <= 0) {
    char line[256];
    if (!tape || !fgets(line, sizeof line, tape)) return 0;
    char *t = strtok(line, " \t\r\n");
    if (!t || t[0] == '#') continue;
    tape_left = atoi(t); tape_front = tape_pointer = 0; memset(tape_pads, 0, sizeof tape_pads);
    XINPUT_GAMEPAD *tp = &tape_pads[0];      // "pad2" etc: the inputs after it are on that controller
    while ((t = strtok(NULL, " \t\r\n"))) {
      if (!_strnicmp(t, "pad", 3) && t[3] >= '1' && t[3] <= '4') { tp = &tape_pads[t[3] - '1']; continue; }
      int in = find_input(t); float v = t[2] == '=' ? (float)atof(t + 3) : 0;
      if (!_stricmp(t, "front")) tape_front = 1;
      else if (!_stricmp(t, "pointer")) tape_pointer = 1;
      else if (!_strnicmp(t, "LX=", 3)) tp->sThumbLX = (SHORT)(v * 32767);
      else if (!_strnicmp(t, "LY=", 3)) tp->sThumbLY = (SHORT)(v * 32767);
      else if (!_strnicmp(t, "RX=", 3)) tp->sThumbRX = (SHORT)(v * 32767);
      else if (!_strnicmp(t, "RY=", 3)) tp->sThumbRY = (SHORT)(v * 32767);
      else if (!_strnicmp(t, "LT=", 3)) tp->bLeftTrigger = (BYTE)(v * 255);
      else if (!_strnicmp(t, "RT=", 3)) tp->bRightTrigger = (BYTE)(v * 255);
      else if (in >= 0) tp->wButtons |= IN_MASK[in];
    }
  }
  tape_left--; tick++;
  return 1;
}

// ---------------------------------------------------------------- output
// Two bindings may share a key (LB and L3 both run): it goes up only when the last one lets go.
static int key_count[2][256];
static void send_key(WORD scan, int ext, int down) {
  int *n = &key_count[ext ? 1 : 0][scan & 255];
  if (down ? (*n)++ > 0 : (*n == 0 || --*n > 0)) return;
  if (tape) { printf("%d key %s %s\n", tick, key_name(scan, ext), down ? "down" : "up"); return; }
  INPUT in = { 0 };
  in.type = INPUT_KEYBOARD;
  in.ki.wScan = scan;
  in.ki.dwFlags = KEYEVENTF_SCANCODE | (ext ? KEYEVENTF_EXTENDEDKEY : 0) | (down ? 0 : KEYEVENTF_KEYUP);
  SendInput(1, &in, sizeof in);
}
static void send_mouse(DWORD flags, LONG dx, LONG dy, DWORD data) {
  if (tape) {
    if (flags & MOUSEEVENTF_MOVE) printf("%d move %ld %ld\n", tick, dx, dy);
    else if (flags & MOUSEEVENTF_WHEEL) printf("%d wheel %d\n", tick, (int)(LONG)data / WHEEL_DELTA);
    else printf("%d mouse %s\n", tick, flags & (MOUSEEVENTF_LEFTDOWN | MOUSEEVENTF_LEFTUP) ? (flags & MOUSEEVENTF_LEFTDOWN ? "left down" : "left up")
      : flags & (MOUSEEVENTF_RIGHTDOWN | MOUSEEVENTF_RIGHTUP) ? (flags & MOUSEEVENTF_RIGHTDOWN ? "right down" : "right up") : "middle");
    return;
  }
  INPUT in = { 0 };
  in.type = INPUT_MOUSE;
  in.mi.dx = dx; in.mi.dy = dy; in.mi.mouseData = data; in.mi.dwFlags = flags;
  SendInput(1, &in, sizeof in);
}

// What is held right now, so it can always be let go (mode change, game in the background, quitting).
static int held_btn[3][IN_COUNT];
static int held_dir[3][2][4];
static void press(int mode, int in, int on) {
  Bind *b = &layouts[mode].btn[in];
  if (held_btn[mode][in] == on || b->kind == ACT_NONE) return;
  held_btn[mode][in] = on;
  if (b->kind == ACT_KEY) send_key(b->scan, b->ext, on);
  else send_mouse(on ? b->down : b->up, 0, 0, 0);
}
static void stick_key(int mode, int s, int k, int on) {
  StickBind *sb = &layouts[mode].stick[s];
  if (held_dir[mode][s][k] == on) return;
  held_dir[mode][s][k] = on;
  send_key(sb->scan[k], sb->ext[k], on);
}
static void release_all(void) {
  for (int m = 0; m < 3; m++) {
    for (int i = 0; i < IN_COUNT; i++) press(m, i, 0);
    for (int s = 0; s < 2; s++) if (layouts[m].stick[s].kind == ST_KEYS) for (int k = 0; k < 4; k++) stick_key(m, s, k, 0);
  }
}

// ---------------------------------------------------------------- state
static char game_dir[MAX_PATH * 2];
static int game_in_front(void) {
  if (tape) return tape_front;
  HWND w = GetForegroundWindow();
  if (!w) return 0;
  DWORD pid = 0; GetWindowThreadProcessId(w, &pid);
  HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
  if (!h) return 0;
  char path[MAX_PATH * 2]; DWORD n = sizeof path;
  int ok = QueryFullProcessImageNameA(h, 0, path, &n) && _strnicmp(path, game_dir, strlen(game_dir)) == 0;
  CloseHandle(h);
  return ok;
}
static int pointer_shown(void) {
  if (tape) return tape_pointer;
  // Godot hides the pointer with SetCursor(NULL) (mouse look), which leaves the show counter alone: both must say so.
  CURSORINFO ci = { sizeof ci };
  return GetCursorInfo(&ci) && (ci.flags & CURSOR_SHOWING) && ci.hCursor != NULL;
}

// XInput 1.4 ships with Windows 8 and later; 9.1.0 is the older one Windows also has. Loaded at start so nothing
// from the DirectX redistributable is needed.
typedef DWORD (WINAPI *GetStateFn)(DWORD, XINPUT_STATE *);
static GetStateFn get_state;
static void load_xinput(void) {
  const char *dlls[] = { "xinput1_4.dll", "xinput9_1_0.dll", "xinput1_3.dll" };
  for (int i = 0; i < 3 && !get_state; i++) { HMODULE m = LoadLibraryA(dlls[i]); if (m) get_state = (GetStateFn)GetProcAddress(m, "XInputGetState"); }
  if (!get_state) ExitProcess(3);
}

static float axis(SHORT v) { float f = v / 32767.0f; return f > 1 ? 1 : f < -1 ? -1 : f; }

// The launcher holds our stdin open while the game runs. When it closes it (game over) or goes away, we stop.
static volatile LONG quit = 0;
static DWORD WINAPI watch_stdin(LPVOID p) {
  (void)p; char buf[64]; DWORD n;
  HANDLE in = GetStdHandle(STD_INPUT_HANDLE);
  while (ReadFile(in, buf, sizeof buf, &n, NULL) && n) {}
  InterlockedExchange(&quit, 1);
  return 0;
}

int main(int argc, char **argv) {
  if (argc < 3) { fprintf(stderr, "usage: flintpad <profile> <game folder>\n"); return 1; }
  load_profile(argv[1]);
  const char *tf = getenv("FLINTPAD_TAPE");
  if (tf) { tape = fopen(tf, "r"); setvbuf(stdout, NULL, _IOLBF, 0); } else load_xinput();
  GetFullPathNameA(argv[2], sizeof game_dir, game_dir, NULL);
  if (!tape) CreateThread(NULL, 0, watch_stdin, NULL, 0, NULL);
  timeBeginPeriod(1);
  int mode = -1, owner[IN_COUNT], used_pads = 0, solo_off = 0;
  for (int i = 0; i < IN_COUNT; i++) owner[i] = -1;
  float fx[2] = { 0 }, fy[2] = { 0 }, wheel = 0;
  for (;;) {
    if (quit) break;
    if (tape && !tape_next()) break;
    // Every connected pad counts, as if they were one.
    XINPUT_GAMEPAD g = { 0 }; int any = 0;
    for (DWORD i = 0; i < 4; i++) {
      XINPUT_STATE s;
      if (tape) s.Gamepad = tape_pads[i];
      else if (get_state(i, &s) != ERROR_SUCCESS) continue;
      any = 1;
      if (solo && !solo_off) {
        const XINPUT_GAMEPAD *q = &s.Gamepad;
        if (q->wButtons || q->bLeftTrigger > 100 || q->bRightTrigger > 100 || abs(q->sThumbLX) > 16000 || abs(q->sThumbLY) > 16000
            || abs(q->sThumbRX) > 16000 || abs(q->sThumbRY) > 16000) used_pads |= 1 << i;
        if (used_pads & (used_pads - 1)) solo_off = 1;     // a second controller: the game numbers them itself now
      }
      g.wButtons |= s.Gamepad.wButtons;
      if (s.Gamepad.bLeftTrigger > g.bLeftTrigger) g.bLeftTrigger = s.Gamepad.bLeftTrigger;
      if (s.Gamepad.bRightTrigger > g.bRightTrigger) g.bRightTrigger = s.Gamepad.bRightTrigger;
      if (abs(s.Gamepad.sThumbLX) + abs(s.Gamepad.sThumbLY) > abs(g.sThumbLX) + abs(g.sThumbLY)) { g.sThumbLX = s.Gamepad.sThumbLX; g.sThumbLY = s.Gamepad.sThumbLY; }
      if (abs(s.Gamepad.sThumbRX) + abs(s.Gamepad.sThumbRY) > abs(g.sThumbRX) + abs(g.sThumbRY)) { g.sThumbRX = s.Gamepad.sThumbRX; g.sThumbRY = s.Gamepad.sThumbRY; }
    }
    int want = -1;
    if (any && !solo_off && game_in_front()) {
      want = layouts[2].used ? 2 : pointer_shown() ? 1 : 0;
      if (!layouts[want].used) want = -1;     // no layout for this state: leave the game alone
    }
    // A button keeps the action it was pressed with until it is let go, as Steam Input does, so a held button that
    // makes the game hide or show the pointer (right click to look around in a menu) doesn't flip back and forth.
    if (want != mode) {
      if (want < 0) { release_all(); for (int i = 0; i < IN_COUNT; i++) owner[i] = -1; }
      else for (int s = 0; s < 2; s++) for (int k = 0; k < 4; k++) for (int m = 0; m < 3; m++) if (held_dir[m][s][k]) stick_key(m, s, k, 0);
      mode = want; fx[0] = fx[1] = fy[0] = fy[1] = wheel = 0;
    }
    if (mode < 0) { if (!tape) Sleep(any ? 8 : 250); continue; }

    Layout *L = &layouts[mode];
    for (int i = 0; i < IN_COUNT; i++) {
      int on = i == IN_LT ? g.bLeftTrigger > 100 : i == IN_RT ? g.bRightTrigger > 100 : (g.wButtons & IN_MASK[i]) != 0;
      if (owner[i] >= 0) { if (!on) { press(owner[i], i, 0); owner[i] = -1; } }
      else if (on) { press(mode, i, 1); owner[i] = mode; }
    }
    for (int s = 0; s < 2; s++) {
      StickBind *sb = &L->stick[s];
      float x = axis(s ? g.sThumbRX : g.sThumbLX), y = -axis(s ? g.sThumbRY : g.sThumbLY);   // y down
      float mag = sqrtf(x * x + y * y);
      if (sb->kind == ST_KEYS) {
        // Eight ways, with a little overlap so diagonals are easy to hold.
        int on = mag > 0.45f;
        stick_key(mode, s, 0, on && y < -0.38f * mag);
        stick_key(mode, s, 2, on && y > 0.38f * mag);
        stick_key(mode, s, 1, on && x < -0.38f * mag);
        stick_key(mode, s, 3, on && x > 0.38f * mag);
      } else if (sb->kind == ST_LOOK || sb->kind == ST_CURSOR) {
        const float dead = 0.16f;
        if (mag > dead) {
          float t = (mag - dead) / (1 - dead); if (t > 1) t = 1;
          float k = (sb->kind == ST_LOOK ? t * t : t * t * t) * sb->speed * 0.008f / mag;   // curve: fine near the middle
          fx[s] += x * k; fy[s] += y * k;
          LONG dx = (LONG)fx[s], dy = (LONG)fy[s];
          if (dx || dy) { send_mouse(MOUSEEVENTF_MOVE, dx, dy, 0); fx[s] -= dx; fy[s] -= dy; }
        } else fx[s] = fy[s] = 0;
      } else if (sb->kind == ST_SCROLL) {
        if (fabsf(y) > 0.3f) {
          wheel += -y * 0.008f * 12;                 // about 12 notches a second at full tilt
          int notches = (int)wheel;
          if (notches) { send_mouse(MOUSEEVENTF_WHEEL, 0, 0, (DWORD)(notches * WHEEL_DELTA)); wheel -= notches; }
        } else wheel = 0;
      }
    }
    if (!tape) Sleep(8);
  }
  release_all();
  return 0;
}
