# PiNotes

PiNotes is a self-hosted note-taking app for individuals and small groups. Each account has a private workspace. An administrator creates member accounts. There is no public signup.

## Scope

- Organize pages into notebooks and sections. Move pages between sections.
- Write formatted notes with headings, lists, checkboxes, links, quotes and code blocks.
- Find pages by title, content or tag. Star frequently used pages.
- Autosave changes to SQLite, restore trashed pages and export individual pages as plain text.
- Choose **Dark mode** or **Light mode** on the sign-in screen or in the sidebar. PiNotes follows your device theme until you choose one, then remembers your choice in this browser.
- Use a desktop or mobile browser. Fonts, Lucide icons and the Quill editor are served locally.

## Install

Use Git, Node.js 22.13 or newer and npm. The commands below use Bash. No separate database server is needed.

1. Copy the HTTPS clone URL from the green **Code** menu on this repository. Run the following in a terminal.

   ```bash
   read -rp "Repository URL: " repo
   git clone "$repo" pinotes
   cd pinotes
   npm ci --omit=dev
   ```

2. Create the first administrator and start PiNotes. Choose your own username and a unique password. The username takes 3–32 letters, digits, dots, underscores or hyphens. Passwords take 8–256 characters. The password prompt hides input. The parentheses keep both variables local to this run.

   ```bash
   (
     read -rp "Admin username: " ADMIN_USERNAME
     read -rsp "Admin password: " ADMIN_PASSWORD
     echo
     export ADMIN_USERNAME ADMIN_PASSWORD
     npm start
   )
   ```

3. Open [PiNotes on localhost](http://127.0.0.1:3180) and sign in. Keep the terminal open while using the app. Press Ctrl+C to stop it.

4. For later starts, run `npm start` from the project directory. PiNotes uses the existing database. Changing the initial environment variables does not reset the administrator.

## User guide

**Create an account.** Sign in as the administrator, open **Manage accounts**, enter a new username and password and select **Create account**. Give the member their credentials privately.

**Write your first note.** Use the plus beside **Notebooks** to create a notebook. Each starts with a General section. Use the plus beside a notebook to add sections. Select a section, choose **New page**, enter a title and start typing. Wait for **Saved** before closing the tab.

**Sync across devices.** Sign in with the same account on each device. Open tabs check for saved changes every two seconds and when you return to the tab. Only a changed workspace is downloaded. The current page stays open when possible. Finish saving on one device before editing on another. If you see **Changed elsewhere. Reload.**, use the download icon to save your unsaved workspace before reloading. Reapply any edits you want to keep to the latest version.

**Organize and find notes.** Select the notebook path above the editor to move a page. Use **Add tag** to label it or the star to add it to Favorites. Press Ctrl+K or Cmd+K to search all active pages. On a phone, use the back arrow to see the page list and the menu to open navigation.

**Recover or export.** Open **Trash**, select a page and choose **Restore page**. Permanent deletion cannot be undone. The download button on an active page exports its title and body without formatting.

## Configuration and backups

| Environment variable | Default | Purpose |
| --- | --- | --- |
| ADMIN_USERNAME, ADMIN_PASSWORD | None | Required only when creating the first administrator |
| DATA_DIR | data/ in the project | Directory containing notes.db |
| HOST | 127.0.0.1 | Listening address |
| PORT | 3180 | HTTP port |
| SECURE_COOKIE | Off | Set to 1 behind HTTPS |

The default server is local to your computer. For remote access, use an HTTPS reverse proxy and set `SECURE_COOKIE=1`. Keep the database outside the public directory and any custom data directory outside version control.
An optional LAN HTTPS listener uses the same port on a separate IPv4 address. Keep HOST on loopback. Put the address in `lan-ip` and a matching PEM certificate and private key in `lan.crt` and `lan.key` inside the private data directory. Restart PiNotes after changing these files.

Stop PiNotes before copying the data directory to protected storage. To restore, stop the server, preserve the current directory, replace it with the backup and restart. Backups include all notes, password hashes and sessions. Restrict access to the server and backups. Note contents are stored unencrypted.

## Limitations

- Designed for small workspaces. Each save sends the entire workspace, including trash, with a 10 MB request limit.
- No shared notebooks, live collaboration, offline sync, attachments or handwriting.
- Concurrent edits are not merged. If another tab saves first, download the unsaved JSON before reloading. Reconcile changes manually. There is no JSON import or version history.
- Admin controls cover account creation and listing. There is no password recovery, password change, account removal or role editor. Keep credentials in a password manager.

## Development

Install development dependencies and run the browser tests in a separate temporary database. The tests use port 13781 and require Chromium.

```bash
npm ci
npx playwright install chromium
npm test
```
