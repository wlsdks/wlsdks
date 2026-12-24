## I build tools for people who hand their work to AI agents

<p><a href="https://wlsdks.github.io/wlsdks/">
  <picture>
    <source media="(max-width: 480px) and (prefers-color-scheme:dark)" srcset="map/narrow-night.svg" />
    <source media="(max-width: 480px)" srcset="map/narrow-day.svg" />
    <source media="(prefers-color-scheme: dark)" srcset="map/wide-night.svg" />
    <img src="map/wide-day.svg" width="100%" alt="A pen sketch of a sea with Stark's projects. Each project is an island with its own landmark; Ontology Atlas is the largest, with a lighthouse, and the crates on the raft beside it count the changes merged on each of the last seven days. A boat carries the latest release. Moru, a small seal, swims from island to island while a card describes each one." />
  </picture>
</a></p>
<!-- Keep "prefers-color-scheme:dark" without a space in the phone line. For readers who fix a dark theme, GitHub rewrites every source that has the space to match always, and desktops then get the phone picture. -->

**[Open the map](https://wlsdks.github.io/wlsdks/)** and send Moru to any island, or go straight ashore: [Ontology Atlas](https://github.com/wlsdks/ontology-atlas) · [LoopRelay](https://github.com/wlsdks/looprelay) · [Framo](https://github.com/wlsdks/framo) · [DoranDoran](https://github.com/wlsdks/dorandoran) · [Dockline](https://github.com/wlsdks/dockline) · [Reactor](https://github.com/wlsdks/reactor) · [gRPC example](https://github.com/wlsdks/grpc-server-example) · [Stark Bank](https://github.com/wlsdks/stark-bank) · [Shoot](https://github.com/wlsdks/shoot) · [Muse](https://github.com/wlsdks/muse-agent) · [AttuneGraph](https://github.com/wlsdks/attunegraph)

## [Ontology Atlas](https://github.com/wlsdks/ontology-atlas)

**Your agent did the work. See on the map what changed and what is yours to decide.**

A desktop app where you and your agent keep one map of your code, as Markdown files in your own repository. Claude Code, Codex and Cursor read it over MCP before a task and propose updates after. You keep, correct or revert each change as a Git diff.

<a href="https://github.com/wlsdks/ontology-atlas"><img src="https://raw.githubusercontent.com/wlsdks/ontology-atlas/7faddc20c5/docs/assets/readme/map-select.gif" width="100%" alt="The Ontology Atlas app: one feature is selected on the map, the lines to what it depends on and what uses it light up, and a panel names them" /></a>

**[Download](https://ontologyatlas.com/en/download/)** for macOS, Linux or Windows (beta) · [Guide](https://ontologyatlas.com/en/guide/) · [Source, MIT](https://github.com/wlsdks/ontology-atlas) · [한국어 소개](https://github.com/wlsdks/ontology-atlas/blob/main/README.ko.md)

## Other islands

- **[Muse](https://github.com/wlsdks/muse-agent)**: An assistant that remembers what you left unfinished and asks before it acts
- **[LoopRelay](https://github.com/wlsdks/looprelay)**: Picks a long Codex or Claude Code session back up with its evidence intact
- **[Reactor](https://github.com/wlsdks/reactor)**: One place to govern a company's agents, tools and approvals
- **[Framo](https://wlsdks.github.io/framo/)**: Fill in the blanks, get an HTML presentation with motion
- **[Dockline](https://github.com/wlsdks/dockline)**: A team FPS in Godot, with bots and a zombie mode

## This chart is an Atlas folder

Nothing at the top is a stock widget. [`map/draw.mjs`](map/draw.mjs) draws one island for each project in [`atlas/`](atlas), a folder of Markdown in the format Ontology Atlas opens, and the counts are read from GitHub every day. Clone this repository and open `atlas/` in the app to walk it yourself. The seal is Moru, who also greets you there. Switch GitHub between light and dark and the chart goes from day to night. Come back in spring and the snow will have turned to blossom. The lettering is [Gamja Flower](https://fonts.google.com/specimen/Gamja+Flower), under the [SIL Open Font License](map/gamja-flower-OFL.txt).

[Blog (Korean)](https://curiousjinan.tistory.com/) · [X](https://x.com/stark9777)
