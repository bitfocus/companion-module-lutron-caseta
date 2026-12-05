# Fake bridge

A minimal fake Lutron LEAP bridge, with scenarios for checking how the module handles connections. It needs no hardware and does not run inside Companion.

## Usage

```sh
yarn build
node test/fake-bridge/run.mjs                       # all scenarios
node test/fake-bridge/run.mjs lifecycle             # one scenario
node test/fake-bridge/serve.mjs                     # only the fake bridge, printing requests
```

To test another checkout, build it and point `MODULE_DIST` at its output:

```sh
MODULE_DIST=../other-checkout/dist node test/fake-bridge/run.mjs
```

The scenarios print what they observe. They do not assert or fail on a bad result, so read the output. A non-zero exit means a scenario could not run.

The module always connects to port 8081, so that port must be free. `FAKE_BRIDGE_PORT` changes the port for `serve.mjs` only.

## Scenarios

| Scenario                 | What it shows                                              | Needs reconnect handling (PR #35) |
| ------------------------ | ---------------------------------------------------------- | --------------------------------- |
| `lifecycle`              | Connections and timers after init, config save and destroy | No                                |
| `abandoned-sockets`      | Whether `LeapClient.drain()` destroys a stalled socket     | No                                |
| `overlapping-connect`    | Two connection attempts at the same time                   | Yes                               |
| `destroy-during-connect` | `destroy()` while an attempt is connecting                 | Yes                               |
| `connection-loss`        | Levels and variables after the connection is lost          | Yes                               |
| `teardown-in-flight`     | An action that is waiting when the connection is torn down | Yes                               |

## Limitations

- Replies are canned: one dimmer, one area, one zone and one scene. They were written to match what the module and `lutron-leap` expect, and do not confirm how a real bridge behaves.
- There is no pairing, discovery or pushed zone event.
- `@companion-module/base` is replaced by `companion-stub.mjs`, which only records calls.
- The certificate is generated at startup. No keys are stored in the repository.
