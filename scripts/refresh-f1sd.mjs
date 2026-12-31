import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildSnapshot,
  DIVISION,
  DIVISION_HEADING,
  EVENT_NAME,
  saveSnapshot,
  SOURCE_URL,
} from "../src/lib/f1-schedule.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "..");
const snapshotPath = path.join(repositoryRoot, "src/data/f1sd-matches.json");

function findOpenPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(address.port));
    });
  });
}

async function webdriverRequest(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const body = await response.json();

  if (!response.ok || body.value?.error) {
    throw new Error(
      body.value?.message || `WebDriver request failed (${response.status})`,
    );
  }

  return body.value;
}

async function waitForWebdriver(baseUrl, child, logs) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`geckodriver stopped unexpectedly.\n${logs.join("")}`);
    }

    try {
      await webdriverRequest(baseUrl, "/status");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  throw new Error("Timed out waiting for geckodriver to start.");
}

async function waitForSchedule(baseUrl, sessionId) {
  const deadline = Date.now() + 60_000;
  let stableSignature = "";
  let stableSince = 0;
  let stablePage;

  while (Date.now() < deadline) {
    const page = await webdriverRequest(
      baseUrl,
      `/session/${sessionId}/execute/sync`,
      {
        method: "POST",
        body: JSON.stringify({
          script: `
            return {
              text: document.body?.innerText || "",
              dateFilter: document.querySelector('input[name="date"]')?.value,
              tables: Array.from(document.querySelectorAll("table")).map((table) =>
                Array.from(table.rows).map((row) =>
                  Array.from(row.cells).map((cell) => cell.innerText.trim())
                )
              )
            };
          `,
          args: [],
        }),
      },
    );

    if (
      !page ||
      typeof page.text !== "string" ||
      !Array.isArray(page.tables)
    ) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }

    const hasExpectedSchedule =
      page.text.includes(EVENT_NAME) &&
      page.text.includes(DIVISION_HEADING) &&
      page.tables.some((table) => table.length > 1);

    if (hasExpectedSchedule) {
      const signature = JSON.stringify(page.tables);

      if (signature !== stableSignature) {
        stableSignature = signature;
        stableSince = Date.now();
        stablePage = page;
      } else if (Date.now() - stableSince >= 5_000) {
        return stablePage;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    "GotSport did not expose the real schedule within 60 seconds. The browser may be stuck on its CAPTCHA; the existing snapshot was not changed.",
  );
}

async function main() {
  const port = await findOpenPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const driverLogs = [];
  const driver = spawn("geckodriver", ["--port", String(port)], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  driver.stdout.on("data", (chunk) => driverLogs.push(chunk.toString()));
  driver.stderr.on("data", (chunk) => driverLogs.push(chunk.toString()));

  let sessionId;

  try {
    await waitForWebdriver(baseUrl, driver, driverLogs);
    const session = await webdriverRequest(baseUrl, "/session", {
      method: "POST",
      body: JSON.stringify({
        capabilities: {
          alwaysMatch: {
            browserName: "firefox",
            "moz:firefoxOptions": { args: ["-headless", "--width=1440"] },
          },
        },
      }),
    });
    sessionId = session.sessionId;

    await webdriverRequest(baseUrl, `/session/${sessionId}/url`, {
      method: "POST",
      body: JSON.stringify({ url: SOURCE_URL }),
    });

    const page = await waitForSchedule(baseUrl, sessionId);
    const fetchedSnapshot = buildSnapshot(page, {
      sourceCapturedAt: new Date().toISOString(),
      sourceMethod: "live-browser",
    });
    const { snapshot, rescheduledMatches } = await saveSnapshot(
      fetchedSnapshot,
      snapshotPath,
    );

    const scored = snapshot.matches.filter(
      (match) => match.homeScore !== null && match.awayScore !== null,
    ).length;
    console.log(
      `Saved ${snapshot.matches.length} unique ${DIVISION} matches (${scored} scored, ${rescheduledMatches.length} rescheduled) to ${path.relative(repositoryRoot, snapshotPath)}.`,
    );
  } finally {
    if (sessionId) {
      try {
        await webdriverRequest(baseUrl, `/session/${sessionId}`, {
          method: "DELETE",
        });
      } catch {
        // The driver process is terminated below even if session cleanup fails.
      }
    }
    driver.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
