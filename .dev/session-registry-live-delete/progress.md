# Progress — Live archived-session deletion through WorkspaceRegistry

- Native mode resolved: marker `null`, manifestMode `null`.
- Prompt parsed from the current instruction and the preceding diagnosis's correct-fix direction.
- Spec derived from the prompt; 6 criteria, 4 assumptions.
- Assumption: correct-fix direction means live `workspaceRegistry` APIs, no direct registry/cache writes, live-registry listing, immediate sidebar session-list removal — `(derived — prompt silent; conservative assumption)`.
- Assumption: target DSH `0.3.0-rc.4` and plugin `0.2.4`; live profile mutation/restart/install not authorized — `(derived — prompt silent; conservative assumption)`.
- Assumption: live GUI smoke test out of scope; unit tests plus installed-DSH source compatibility evidence — `(derived — prompt silent; conservative assumption)`.
- Assumption: cleaned rows must drop from the sidebar without DSH restart via the narrowest supported host/client path — `(derived — prompt silent; conservative assumption)`.
- Captain state epoch opened with `pre`; lease held through `post`; local HEAD `cb9b0c743e4a63a02eabb514c9f2064bcc7e4cbd`.
