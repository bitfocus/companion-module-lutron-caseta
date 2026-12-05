# companion-module-lutron-caseta

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE)

## Getting started

Executing a `yarn` command should perform all necessary steps to develop the module, if it does not then follow the steps below.

The module can be built once with `yarn build`. This should be enough to get the module to be loadable by companion.

While developing the module, by using `yarn dev` the compiler will be run in watch mode to recompile the files on change.

## Testing

Run `yarn test` to type check the source and tests, then run the tests once.

- `yarn typecheck` only checks types.
- `yarn test:watch` reruns tests as files change, and `yarn test:coverage` reports coverage. Neither checks types.
