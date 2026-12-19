# Create Project CLI

Create an independent project from the latest commit on the default branch of
[Fullstack TypeScript](https://github.com/abloom12/fullstack-ts-starter).

Use macOS or Linux with Node.js 24 or newer, npm (including `npx`), Git and
network access to GitHub and the npm registry. Install pnpm if you want the
CLI to install project dependencies for you.

## Create a project

Run one of these commands from a terminal. If npm asks to install the CLI,
confirm to continue.

```sh
npx github:abloom12/create-project-cli
npx github:abloom12/create-project-cli projects/my-app
npx github:abloom12/create-project-cli "$HOME/My Projects/app"
npx github:abloom12/create-project-cli .
```

The CLI accepts one optional Destination. For usage or the CLI version, append
`--help` (`-h`) or `--version` (`-v`) instead. Both exit without starting the wizard.

1. Without an argument, enter a directory or press Enter for `my-app`. Both the
   prompt and argument accept nested relative paths, absolute paths and `.`
   for the current directory.
2. The CLI selects Fullstack TypeScript automatically. When the registry has
   multiple Starters, use ↑ and ↓ to review their descriptions and Enter to
   select one.
3. If pnpm is on your PATH, press Enter to install dependencies or choose No
   to inspect the project first. If pnpm is missing, the CLI skips this question.

Press Ctrl+C at any question to cancel. The CLI waits for all answers before
downloading the Starter or writing project files. It shows progress while it
prepares the Starter in temporary storage, then copies the project and runs
`pnpm install` in the completed Destination if you agreed.

## What happens to your files

Choose a new directory, an empty directory or one containing only a `.git`
directory. An empty Git checkout keeps its history and remote. Other entries,
including hidden files, prevent Scaffolding. The CLI checks again before
transfer and refuses to overwrite files created in the meantime.

The project keeps the Starter's package name, workspace, dotfiles, executable
permissions, relative skill links and any glossary and architecture decisions.
It inherits no Git history. The only Fullstack TypeScript Exclusion is
`docs/agents/issue-tracker.md`, which points to the Starter's repository.
The reference in `AGENTS.md` remains until you complete Agent setup.

## Finish setup

Follow the printed next steps. Use the suggested `cd` command if you created
a subdirectory or chose another path. If you skipped installation, run
`pnpm install` inside the project. If pnpm is missing, first run
`npm install -g pnpm`.

### Agent setup

1. Connect the project to its own GitHub repository. If you already have a
   remote, verify it with `git remote -v`. Otherwise, create an empty GitHub
   repository, run `git init` in the project if needed and replace `OWNER`
   and `REPO` in this command.

   ```sh
   git remote add origin https://github.com/OWNER/REPO.git
   ```

2. For this optional setup, install the [GitHub CLI](https://cli.github.com/)
   and run `gh auth login` if you haven't signed in. From the Destination, run
   `gh repo view` and confirm it shows your new repository. If it shows another
   repository, check `git remote -v` and correct the remote before continuing.

3. Open the project in your coding agent and ask it to run
   `setup-matt-pocock-skills`. Choose GitHub Issues for the new repository.
   Check that `docs/agents/issue-tracker.md` now points there before filing issues.

The CLI leaves Git operations and Agent setup to you.

## Troubleshooting and recovery

- **The CLI won't start.** Check `node --version` (24+), `git --version` and
  your access to GitHub and the npm registry. Try the command with `--help`.
- **Destination rejected.** Inspect it with `ls -la`. Choose a fresh path if
  you see anything besides the allowed `.git` directory.
- **Download failed or cancelled.** The CLI cleans up temporary files. Check
  connectivity to `codeload.github.com` and retry with the same Destination.
- **Starter extraction failed.** The CLI stops before transfer if an entry is
  missing. Check the reported path for a long filename or an unsupported
  symbolic link. Retry after correcting the Starter or shortening the path
  to temporary storage.
- **Ctrl+C during transfer.** The CLI finishes copying and skips installation.
  If it reports the project was created, follow the printed next steps.
- **Transfer failed.** Check permissions, free space and any files created
  during transfer. A partial copy may remain. Keep existing work safe by
  retrying in a new directory.
- **Installation failed or was interrupted.** The project is already created.
  Fix the reported pnpm error and rerun only `pnpm install` in the project.

## Add a Starter

Use pnpm for development. From a checkout of this repository, run
`pnpm install --frozen-lockfile`. Add an entry to `starters` in
[`src/starters.ts`](src/starters.ts). For example, adapt this entry to a
public GitHub repository you trust.

```ts
{
  name: "Minimal JS",
  description: "A small JavaScript app",
  repository: "OWNER/REPO",
  exclusions: [],
  nextSteps: ["change-directory", "install"],
}
```

Use exact paths relative to the Starter root for Exclusions, such as
`docs/agents/issue-tracker.md`. Missing paths are harmless. List next steps
in display order. The CLI hides the directory change when already there and
the installation step after success. For a Starter that delegates Agent setup,
append `"connect-github"` then `"agent-setup"`. The wizard discovers entries
automatically.

Add public CLI tests under `tests/` with controlled downloads and pnpm.
Rebuild before testing because the tests run the compiled CLI.

```sh
pnpm format
pnpm lint
pnpm typecheck
pnpm build
pnpm test
node dist/cli.js --help
```

Commit all generated changes in `dist/` with the source. GitHub users run
this JavaScript directly through `npx`. CI rebuilds and checks for changed,
missing or extra files. A clean rebuild should leave
`git status --short --untracked-files=all -- dist` empty after commit.
