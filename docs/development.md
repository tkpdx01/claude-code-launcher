# Development

The npm package ships one minified JavaScript entry plus the README and package
metadata. It has **no runtime dependencies**. Screenshots, icons, tests, source
modules, and build tools stay in the repository.

```bash
npm ci
npm test                  # behavior and regression tests
npm run test:package      # build, pack, install, and verify the actual tarball
node scripts/preview.mjs  # render both SVGs from a real picker frame
```

The only development dependency is a pinned esbuild, used for release bundling.
CI checks Node.js 18, 20, 22, and 24 on Linux, macOS, and Windows. Commit
`package-lock.json` alongside dependency changes.
