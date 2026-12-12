# New angle candidates (groundwork)

The base prototype already covers every feature in PS SIH26264: case tracking, L1/L2 overlap alerts,
SLA escalation, reports and the audit chain. These three candidates each add one thing no single bureau can
see today. The data and detectors for all three are in place; the UI is built only for the chosen one.

| Angle | What it adds | Data | Detector |
|---|---|---|---|
| Follow the Trust (L3) | Links complaints about *different* colleges run by the same trust/society | `trusts`, `trustOf` in `src/mock/seedExt.ts` | `detectTrustOverlaps` |
| Ping-pong tracker | Finds cases bounced between bureaus and the days lost in transfers | `hops` | `detectPingPong`, `analyseMovement` |
| Approval-cycle radar | Puts open complaints in front of the bureau about to decide that college's approval | `approvals` | `approvalRadar` |

All detectors are pure functions in `src/engine/angles.ts`. They only recommend; nothing moves automatically.

## Run without `npm install`

Node 22 can run the TypeScript engine directly. `tools/no-install/` adds path-alias resolution and small
stand-ins for faker (complainant names only) and vitest.

```bash
npm run check:noinstall   # hero matches + what each angle finds
npm run test:noinstall    # engine + angle tests
```

With dependencies installed, `npm run angles:preview` and `npm test` do the same.
