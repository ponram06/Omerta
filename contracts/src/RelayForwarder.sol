// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC2771Forwarder} from "@openzeppelin/contracts/metatx/ERC2771Forwarder.sol";

/// @title RelayForwarder
/// @notice ERC-2771 forwarder. An agent signs a ForwardRequest (EIP-712); any relayer
/// submits it and pays gas. Target contracts see the agent as _msgSender().
contract RelayForwarder is ERC2771Forwarder {
    constructor() ERC2771Forwarder("OmertaForwarder") {}
}
