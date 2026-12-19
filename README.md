# Mimi

**[▶ Live demo](https://mimi-desktop-pet.netlify.app)**

![Mimi on the desktop](screenshot.png)

Mimi is a tiny pet who lives on your Windows desktop.

She walks along the bottom of your screen, sits down when she gets tired, and falls asleep when you leave your PC alone. Poke her and she giggles. Poke her ten times in a row and she gets annoyed with you. Ignore her for too long and she'll sigh, sit there looking sad for a bit, then walk over to your cursor for a hug.

She never says a word. There's no voice, no chat window, no speech bubbles. Everything she feels shows up on her face and in how she moves, plus the odd heart, sparkle, sweat drop or row of Z's floating above her head. I made her that way on purpose. A pet that talks starts to feel like an assistant, and Mimi is meant to feel like company.

She does have one useful trick, though. Ask her to find a folder or a file and she'll go dig it up for you. More on that below.

---

## Getting her running

You'll need **Node.js 20 or newer** (the LTS version from nodejs.org is fine).

1. Open the `mimi` folder in VS Code (**File → Open Folder**).
2. Open the terminal with **Ctrl + `** and run:
   ```
   npm install
   npm start
   ```
3. Look at the bottom-right corner of your screen. That's her.

If you want to debug the main process, press **F5** and pick "Run Mimi".

To close her, right-click Mimi and choose **Quit**. You can also use her little icon in the system tray next to the clock.

### Making an installer

On Windows, run this in the terminal:

```
npm run dist
```

You'll get `dist\Mimi Setup 1.0.0.exe`. Run it and Mimi gets a Start menu entry and a desktop shortcut. If you want her waiting for you every time Windows starts, right-click her and turn on **Launch at Windows startup**.

A couple of things that might trip you up:

- `npm run pack` makes an unpacked build in `dist\win-unpacked\`. It's quicker and handy for testing, but it isn't an installer.
- The installer has to be built on Windows, or on Mac/Linux with Wine.
- Windows SmartScreen will probably warn you the first time because the app isn't signed. Click **More info**, then **Run anyway**. Getting rid of that warning means buying a code-signing certificate.

---

## Playing with her

| What you do | What Mimi does |
|---|---|
| Move your cursor near her | Her eyes follow it. Depending on her mood she gets curious, shy, excited or a bit lovey |
| Click her once | Something cute and random: a hop, a giggle, hearts, hiding her face, a spin, a wave, a head tilt |
| Click her a lot, fast | First a sweat drop, then an angry vein, some shaking, and she turns her back on you. If her personality is set to dramatic, she just melts into a puddle |
| Double-click | A bigger move, like a dance, a backflip, a double roll or a burst of hearts |
| Pick her up and drag | She dangles and kicks her legs, then lands with a little puff of dust |
| Right-click | Opens her menu, where you can change her size, speed, personality, skin and color |
| Walk away from your PC | She dozes off. When you come back she stretches and waves |
| Ignore her for a long time | She gets lonely and comes looking for your cursor |

When nobody's bothering her, she keeps herself busy. She looks around, wanders, sits, naps, stretches, dances, plays with a ball, rolls, jumps to a new spot and sometimes melts for no reason at all.

### Her personality

You can pick one of seven: **balanced, playful, shy, sleepy, clingy, dramatic** or **energetic**. It changes what she tends to do. A shy Mimi hides her face more. A clingy one comes looking for you sooner. A sleepy one spends half the day napping.

She also has an energy level. Running around wears her out, and sitting or napping fills her back up. When she's low, you'll see more yawns and more sitting down. She also tries not to repeat herself, so clicking her twice won't give you the same reaction twice.

### Her looks

There are five skins: **Neon Bot** (the default), **Sprout, Kitty, Bunny** and **Bear**. You can recolor any of them from the right-click menu or the Settings window. Changes show up right away.

---

## Asking her to find things

Press **Ctrl + Alt + F** from anywhere. You can also right-click Mimi and choose **Find a folder or file…**, or use the tray menu. A small search box pops up. Type what you're looking for the way you'd say it out loud:

- `can you find my thesis folder` looks for folders only
- `where is my resume file` looks for files only
- `hanapin mo yung accounting` looks for both
- `"Q3 report"` with quotes looks for that exact name

Then watch her. She hops, runs to the edge of the screen and starts rummaging, with a magnifying glass out and papers flying everywhere. When she finds it, she comes back carrying a folder on her head, drops it in the middle of your desktop, and the results show up next to her. Click one (or use the arrow keys and Enter) and it opens in File Explorer. Folders open directly. Files open with their folder, with the file already selected.

If she can't find anything, she looks a little sad about it.

**Where she looks:** your user folder first (Desktop, Documents, Downloads and OneDrive included), then the Public Desktop, then the rest of C:, then any other drives you have. She skips places where your stuff never is, like Windows, ProgramData, AppData, temp folders, node_modules and hidden folders. She checks the shallow folders before the deep ones, so things near the top turn up fast. She gives up after 25 seconds.

**Privacy:** the whole search happens on your PC. Nothing goes over the internet and there's no account or API key. The list will only open paths that Mimi found herself.

### Opening apps

If you start with **open, launch, run, start** or **buksan**, she opens an app instead of searching for files:

- `open chrome`
- `buksan mo yung xampp`
- `open vs code` (she knows common nicknames like vs code, calc, cmd and ppt)
- `open game` (if a few apps match, she shows you a list to pick from)

She knows about everything in your Start menu, Store apps like Calculator and Settings included, plus the shortcuts on your Desktop. If there's one clear match, she jumps, sparkles and waves while it opens. If there are a few, she tilts her head and lets you choose. If nothing matches, she goes and searches for a file or folder with that name instead. Uninstallers always go to the bottom of the list, so `open xampp` won't accidentally open "Uninstall XAMPP".

---

## Changing things yourself

Most settings live in the right-click menu and the Settings window. If you want to go further:

| You want to… | Go to… |
|---|---|
| Make her bigger or smaller overall | `BASE_SIZE` in `src/main/main.js` (default is 150) |
| Add a skin | Add an entry to `EARS` in `character.js`, its id to `SKINS` in `src/main/constants.js`, and an `<option>` in `settings/index.html` |
| Add an animation | Add a `#mimi[data-action="name"]` keyframe rule to `styles.css`, then call `character.play('name', ms)` from `brain.js` |
| Add a personality | Add a preset to `personalities.js` and its id to `PERSONALITIES` in `constants.js` |
| Teach her more app nicknames | `ALIASES` in `src/main/apps.js` |
| Change the Find hotkey | `FIND_HOTKEY` in `src/main/main.js` |
| Change where she searches | `defaultRoots()` and `SKIP` in `src/main/finder.js` |

Your settings are saved in `%APPDATA%\Mimi\settings.json`. If something gets weird, delete that file and she'll start fresh.

---

## How she's put together

Mimi is an Electron app with no other dependencies. She's drawn in SVG and animated with plain CSS, and her settings are a small JSON file, so there's nothing native to compile.

A few things that make her feel like she's really on your desktop:

- **You can click right past her.** Her window is invisible to the mouse everywhere except on her body, so the desktop behind her still works normally.
- **She actually walks.** The whole window moves, one step at a time. She stays inside the current monitor's work area, so she never ends up under the taskbar or off-screen, and she turns around when she reaches an edge.
- **Dragging feels right.** While you hold her, the app follows your real cursor every 10 ms. When you let go she settles onto the nearest screen, even if you dragged her to another monitor.
- **She knows when you're away.** The app checks Windows' idle time, puts her to sleep after a few minutes with no input, and wakes her up when you touch the mouse or keyboard.

```
mimi/
├── package.json             scripts and installer config
├── assets/                  app icon, installer icon, tray icon
└── src/
    ├── main/                the Electron side
    │   ├── main.js          her window, walking, dragging, idle checks, hotkey
    │   ├── store.js         saving and loading settings
    │   ├── finder.js        the file and folder search
    │   ├── apps.js          finding and opening installed apps
    │   ├── constants.js     skins, personalities and other lists
    │   ├── contextMenu.js   the right-click menu
    │   └── tray.js          the tray icon
    ├── preload/preload.js   the safe bridge between the two sides
    └── renderer/
        ├── pet/             Mimi herself
        │   ├── character.js     her body, face and skins
        │   ├── emotions.js      11 moods and what each one looks like
        │   ├── effects.js       hearts, sparkles, tears, sweat, Z's, music notes
        │   ├── styles.css       every pose and move
        │   ├── brain.js         decides what she does next
        │   ├── personalities.js the seven personalities
        │   ├── motion.js        walking and jumping
        │   └── interactions.js  clicks, drags and hovering
        ├── settings/        the Settings window
        └── finder/          the search box and results list
```

---

Made with a lot of patience and probably too many hearts. MIT licensed.
