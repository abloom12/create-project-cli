import { lstatSync, readdirSync } from "node:fs";
import { downloadTemplate } from "giget";
import { constants, copyFile, mkdir, mkdtemp, readdir, readlink, rm, symlink, } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
export async function scaffold(destination, starter, signal) {
    const temp = await mkdtemp(join(tmpdir(), "create-project-"));
    const dir = join(temp, "starter");
    const cache = process.env.XDG_CACHE_HOME;
    try {
        // A shared giget cache can fall back to an old archive if the download fails.
        process.env.XDG_CACHE_HOME = temp;
        await downloadTemplate("starter:" + starter.repository, {
            dir,
            ignore: (path) => path === ".git" || path.startsWith(".git/") || starter.exclusions.includes(path),
            providers: {
                starter: (repository) => ({
                    name: repository,
                    tar: async () => {
                        const response = await fetch(`https://codeload.github.com/${repository}/tar.gz/HEAD`, {
                            signal,
                        });
                        if (!response.ok || !response.body)
                            throw new Error(`Download failed for ${repository} (HTTP ${response.status}).`);
                        return response.body;
                    },
                }),
            },
        });
        signal.throwIfAborted();
        await mkdir(destination, { recursive: true });
        checkDestination(destination);
        await transfer(dir, destination);
    }
    finally {
        if (cache === undefined)
            delete process.env.XDG_CACHE_HOME;
        else
            process.env.XDG_CACHE_HOME = cache;
        await rm(temp, { recursive: true, force: true });
    }
}
// Node's recursive cp may replace an existing symlink, even with force disabled.
async function transfer(source, destination) {
    for (const entry of await readdir(source, { withFileTypes: true })) {
        const from = join(source, entry.name);
        const to = join(destination, entry.name);
        if (entry.isDirectory()) {
            await mkdir(to);
            await transfer(from, to);
        }
        else if (entry.isSymbolicLink()) {
            await symlink(await readlink(from), to);
        }
        else {
            await copyFile(from, to, constants.COPYFILE_EXCL);
        }
    }
}
export function checkDestination(destination) {
    const existing = lstatSync(destination, { throwIfNoEntry: false });
    if (!existing)
        return;
    if (existing.isDirectory() &&
        readdirSync(destination, { withFileTypes: true }).every((entry) => entry.name === ".git" && entry.isDirectory()))
        return;
    throw new Error(`Choose a new or empty directory. Only a .git directory is allowed in ${destination}.`);
}
