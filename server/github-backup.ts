import { Octokit } from "@octokit/rest";

let connectionSettings: any;

async function getAccessToken() {
  if (
    connectionSettings &&
    connectionSettings.settings.expires_at &&
    new Date(connectionSettings.settings.expires_at).getTime() > Date.now()
  ) {
    return connectionSettings.settings.access_token;
  }

  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? "repl " + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? "depl " + process.env.WEB_REPL_RENEWAL
      : null;

  if (!xReplitToken) {
    throw new Error("X_REPLIT_TOKEN not found for repl/depl");
  }

  connectionSettings = await fetch(
    "https://" +
      hostname +
      "/api/v2/connection?include_secrets=true&connector_names=github",
    {
      headers: {
        Accept: "application/json",
        X_REPLIT_TOKEN: xReplitToken,
      },
    }
  )
    .then((res) => res.json())
    .then((data) => data.items?.[0]);

  const accessToken =
    connectionSettings?.settings?.access_token ||
    connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error("GitHub not connected");
  }
  return accessToken;
}

async function getGitHubClient() {
  const accessToken = await getAccessToken();
  return new Octokit({ auth: accessToken });
}

const BACKUP_REPO = "silva-api-backup";
const BACKUP_FILE = "database-backup.json";

async function ensureRepoExists(octokit: Octokit): Promise<{ owner: string; repo: string }> {
  const { data: user } = await octokit.users.getAuthenticated();
  const owner = user.login;

  try {
    await octokit.repos.get({ owner, repo: BACKUP_REPO });
  } catch (err: any) {
    if (err.status === 404) {
      await octokit.repos.createForAuthenticatedUser({
        name: BACKUP_REPO,
        description: "Silva API - Automated database backup",
        private: true,
        auto_init: true,
      });
    } else {
      throw err;
    }
  }

  return { owner, repo: BACKUP_REPO };
}

export async function backupToGitHub(data: Record<string, any>): Promise<{
  success: boolean;
  message: string;
  url?: string;
  timestamp: string;
}> {
  try {
    const octokit = await getGitHubClient();
    const { owner, repo } = await ensureRepoExists(octokit);

    const backupPayload = {
      backupTimestamp: new Date().toISOString(),
      version: "1.0.0",
      ...data,
    };

    const content = Buffer.from(
      JSON.stringify(backupPayload, null, 2)
    ).toString("base64");

    let sha: string | undefined;
    try {
      const { data: existing } = await octokit.repos.getContent({
        owner,
        repo,
        path: BACKUP_FILE,
      });
      if (!Array.isArray(existing) && existing.type === "file") {
        sha = existing.sha;
      }
    } catch (_) {}

    const { data: result } = await octokit.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: BACKUP_FILE,
      message: `Backup: ${new Date().toISOString()}`,
      content,
      sha,
    });

    return {
      success: true,
      message: "Database backed up to GitHub successfully",
      url: result.content?.html_url || `https://github.com/${owner}/${repo}`,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      success: false,
      message: `GitHub backup failed: ${err.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export async function restoreFromGitHub(): Promise<{
  success: boolean;
  message: string;
  data?: any;
  timestamp: string;
}> {
  try {
    const octokit = await getGitHubClient();
    const { owner, repo } = await ensureRepoExists(octokit);

    const { data: file } = await octokit.repos.getContent({
      owner,
      repo,
      path: BACKUP_FILE,
    });

    if (Array.isArray(file) || file.type !== "file") {
      throw new Error("Backup file not found");
    }

    const content = Buffer.from(file.content, "base64").toString("utf-8");
    const backupData = JSON.parse(content);

    return {
      success: true,
      message: "Backup data retrieved from GitHub",
      data: backupData,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      success: false,
      message: `GitHub restore failed: ${err.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export async function getBackupInfo(): Promise<{
  success: boolean;
  message: string;
  repo?: string;
  lastBackup?: string;
  size?: number;
  timestamp: string;
}> {
  try {
    const octokit = await getGitHubClient();
    const { owner, repo } = await ensureRepoExists(octokit);

    let lastBackup: string | undefined;
    let size: number | undefined;

    try {
      const { data: file } = await octokit.repos.getContent({
        owner,
        repo,
        path: BACKUP_FILE,
      });
      if (!Array.isArray(file) && file.type === "file") {
        size = file.size;
        const { data: commits } = await octokit.repos.listCommits({
          owner,
          repo,
          path: BACKUP_FILE,
          per_page: 1,
        });
        if (commits.length > 0) {
          lastBackup = commits[0].commit.committer?.date || undefined;
        }
      }
    } catch (_) {}

    return {
      success: true,
      message: "Backup info retrieved",
      repo: `https://github.com/${owner}/${repo}`,
      lastBackup: lastBackup || "No backups yet",
      size,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to get backup info: ${err.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
