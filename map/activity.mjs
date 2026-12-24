// Reads the last seven full days (UTC) from GitHub into activity.json. Run: GITHUB_TOKEN=... node map/activity.mjs
import { readdirSync, writeFileSync } from "node:fs";

const OWNER = "wlsdks", MAIN = "ontology-atlas";
const repos = readdirSync(new URL("../atlas/capabilities/", import.meta.url)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const midnight = new Date().setUTCHours(0, 0, 0, 0);
const days = [7, 6, 5, 4, 3, 2, 1].map((back) => new Date(midnight - back * 864e5).toISOString().slice(0, 10));

const query = `{
  ${repos.map((name, i) => `r${i}: repository(owner: "${OWNER}", name: "${name}") {
    stargazerCount primaryLanguage { name } latestRelease { tagName }
    defaultBranchRef { target { ... on Commit { history(since: "${days[0]}T00:00:00Z") { totalCount } } } }
  }`).join("\n")}
  ${days.map((day, i) => `d${i}: search(type: ISSUE, query: "repo:${OWNER}/${MAIN} is:pr is:merged merged:${day}") { issueCount }`).join("\n")}
}`;
const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "user-agent": "profile-map" },
  body: JSON.stringify({ query }),
});
const { data, errors } = await response.json();
if (!response.ok || errors) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(errors)}`);

writeFileSync(new URL("activity.json", import.meta.url), JSON.stringify({
  drawn: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
  merged: days.map((day, i) => ({ day, count: data[`d${i}`].issueCount })),
  repos: Object.fromEntries(repos.map((name, i) => {
    const r = data[`r${i}`];
    return [name, { stars: r.stargazerCount, language: r.primaryLanguage?.name, release: r.latestRelease?.tagName, changed: r.defaultBranchRef.target.history.totalCount > 0 }];
  })),
}, null, 2) + "\n");
