# Open Source Licensing Information

## Project License

Sneaky Peaky is licensed under the MIT License, an OSI-approved open source license that allows for maximum freedom while still maintaining copyright attribution.

### MIT License Overview

The MIT License is a permissive license that:

- Allows commercial use
- Allows modification and distribution
- Allows private use
- Includes a limitation of liability
- Explicitly states that the software comes with no warranty

The full text of the MIT License can be found in the [LICENSE](LICENSE) file.

## License Compliance

### Contributor License Agreement

All contributors implicitly agree that their contributions to this project will be licensed under the same MIT License. No separate Contributor License Agreement (CLA) is required.

### Copyright Notices

All source files in this repository should include the following copyright notice at the beginning:

```
/**
 * Copyright (c) 2024 Sneaky Peaky
 * 
 * This source code is licensed under the MIT License found in
 * the LICENSE file in the root directory of this source tree.
 */
```

### Third-Party Licenses

Sneaky Peaky depends on several third-party open source projects. These dependencies are listed in our `package.json` file, and all have compatible licenses (mainly MIT, Apache 2.0, and BSD).

Key dependencies include:

| Dependency | License | Use |
|------------|---------|-----|
| OpenPGP.js | LGPL | End-to-end encryption |
| Tor Browser Launcher | BSD-3-Clause | Tor integration |
| React | MIT | UI components |
| libp2p | MIT | P2P networking |
| @noble/curves | MIT | Cryptographic primitives |
| @noble/hashes | MIT | Cryptographic primitives |

A complete license report can be generated using:

```bash
npm run license-report
```

### License for Contributions

Any contributions made to this project will be covered by the MIT License. By submitting a pull request, you confirm that you have the right to license your contribution under the MIT License and agree to do so.

## Export Compliance

Sneaky Peaky contains cryptographic software that may be subject to export controls in various countries. The user is responsible for ensuring compliance with local laws regarding the export of cryptographic software.

## German BSI Compliance

Our cryptographic implementations follow the guidelines set by the German Federal Office for Information Security (BSI):

- BSI TR-02102-1 for cryptographic mechanisms
- BSI TR-03150 for post-quantum cryptography

## SPDX License Identifiers

We use SPDX license identifiers in our source code to clearly communicate the license type:

```
// SPDX-License-Identifier: MIT
```

## Open Source Development Approach

Sneaky Peaky follows open source best practices:

1. **Transparency**: All development decisions are documented and visible
2. **Community**: We welcome contributions from anyone
3. **Quality**: All code is reviewed before merging
4. **Security**: Security issues are addressed promptly
5. **Documentation**: All features are properly documented

## Getting Involved

Interested in contributing? Check out our [CONTRIBUTING.md](CONTRIBUTING.md) guide to get started.

## Questions?

If you have questions about licensing, please contact us at legal@sneakypeaky.io. 