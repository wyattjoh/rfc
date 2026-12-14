# Dependency assessment

Snapshot: 2026-12-14, commit `f94dfdf192a0724593a73e3a875521e930ed51d3`. Compared the root and all four workspace manifests and `bun.lock` using Bun 1.4.5 `bun outdated` in each workspace. “Current” is the resolved version; “update” is the latest allowed by the declared range; “latest” is the registry's latest tag. Workspace packages are locally linked and should be released together, rather than treated as ordinary registry upgrades.

| Direct dependency               | Workspace / role               | Current | Update                     | Latest |
| ------------------------------- | ------------------------------ | ------- | -------------------------- | ------ |
| @earendil-works/pi-coding-agent | root dev; root and rfc-pi peer | 1.6.1   | 1.6.1 (dev); 1.10.0 (peer) | 1.10.0 |
| lefthook                        | root dev                       | 2.2.4   | 2.3.3                      | 2.3.3  |
| oxfmt                           | root dev                       | 0.80.0  | 0.80.0                     | 0.83.0 |
| oxlint                          | root dev                       | 1.95.0  | 1.98.0                     | 1.98.0 |
| typebox                         | root dev; root and rfc-pi peer | 1.4.7   | 1.4.7 (dev); 1.4.9 (peer)  | 1.4.9  |
| @effect/ai-typesafe             | rfc-core                       | 4.0.1   | 4.0.1                      | 4.2.1  |
| @effect/platform-node           | rfc-core, rfc                  | 4.0.1   | 4.0.1                      | 4.2.1  |
| @effect/platform-node-shared    | rfc-core, rfc                  | 4.0.1   | 4.0.1                      | 4.2.1  |
| effect                          | rfc-core, rfc                  | 4.0.1   | 4.0.1                      | 4.2.1  |
| @modelcontextprotocol/server    | rfc                            | 2.4.0   | 2.4.0                      | 2.5.0  |
| @modelcontextprotocol/client    | rfc dev                        | 2.4.0   | 2.4.0                      | 2.5.0  |

No outdated direct dependencies were reported for evals; rfc-pi reported only the peers above. No reported latest version crosses a major version. However, oxfmt is pre-1.0 and its latest minor is outside the `^0.80.0` range. Exact pins also require manifest changes. Update all Effect packages in lockstep: the repository explicitly tests their shared exact version and direct declarations. Test MCP client/server together, and check Pi extension loader and peer compatibility with Pi/typebox updates. Formatting, lint rules, generated output, Bun and TypeScript compatibility should be checked when changing tooling. These are considerations, not verified upgrade compatibility.

## Security audit

`bun audit` on the existing lockfile exited 1 with 26 advisories: 1 critical, 6 high, 16 moderate and 3 low. These are transitive findings, not proof that vulnerable functionality is reachable. Prioritize assessing actual use and remediation constraints; upgrades may require upstream changes or overrides and testing.

| Locked package            | Highest severity | Advisory IDs                                                                                                                 |
| ------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| @hono/node-server 1.19.17 | moderate         | GHSA-rmxm-3fg6-px4f, GHSA-jpvv-r467-5p4w                                                                                     |
| body-parser 2.3.0         | high             | GHSA-27r3-jxmh-p828                                                                                                          |
| cross-spawn 7.0.6         | critical         | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f                                                                |
| css-what 6.2.2, 8.0.0     | moderate         | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff                                                                |
| fast-uri 3.1.8            | moderate         | GHSA-w74x-v6f9-j3xg, GHSA-xhq7-xmqj-769h, GHSA-wjr9-j795-jxcr, GHSA-333x-w4r6-6crp                                           |
| hono 4.13.9               | moderate         | GHSA-5r4p-p66f-jhc7, GHSA-4m76-xfj5-7975, GHSA-h7mg-cq63-vhpq, GHSA-46wx-v44x-9hh2, GHSA-4h7h-rv7c-7m2v, GHSA-3gg2-335m-rxc6 |
| ip-address 10.7.2         | moderate         | GHSA-rxp7-6hxx-x8q5                                                                                                          |
| minimatch 11.0.3          | high             | GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75                                                                |
| qs 6.16.0                 | moderate         | GHSA-6pq8-jhm2-2vcw                                                                                                          |
| ws 8.22.1, 8.23.1         | high             | GHSA-37g9-w4hg-h9qr                                                                                                          |
| zod 4.6.5                 | high             | GHSA-mrhx-c7xc-m3w5                                                                                                          |

Advisory details are available at `https://github.com/advisories/<ID>`. Audit paths include evals' pi-web-access and Pi's coding agent; zod also appears under the MCP server, and ws under the Effect platform package. Bun lists both ws versions, but the advisory's affected range is below 8.23.0, so 8.23.1 is not itself in that range. Audit output and registry releases are time-sensitive.

## Checks

`bun run format:check`, `bun run lint` and `bun run typecheck` passed. `bun test packages evals` had 240 passes and two failures: the Pi Node loader test could not find `node` in PATH, and the CLI argv contract test timed out at 5 seconds. No dependencies or lockfiles were changed.
