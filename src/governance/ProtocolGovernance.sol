// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ProtocolGovernance
 * @dev Implements quadratic voting and governance delay for protocol parameter changes
 */
contract ProtocolGovernance is
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotes,
    GovernorVotesQuorumFraction,
    GovernorTimelockControl,
    Ownable
{
    // Critical parameter changes require longer delay
    uint256 public constant CRITICAL_DELAY = 7 days;
    uint256 public constant NORMAL_DELAY = 3 days;

    // Treasury parameters
    struct TreasuryParams {
        uint256 minBalance;
        uint256 maxWithdrawal;
        uint256 withdrawalDelay;
    }

    // Current protocol parameters
    struct ProtocolParams {
        uint256 keySize;
        uint256 signatureThreshold;
        uint256 maxValidators;
        TreasuryParams treasury;
    }

    // Mapping of proposal IDs to their delay periods
    mapping(uint256 => uint256) public proposalDelays;

    // Current protocol parameters
    ProtocolParams public currentParams;

    // Events
    event ParametersUpdated(ProtocolParams newParams);
    event CriticalProposalSubmitted(uint256 proposalId);
    event ProposalVetoed(uint256 proposalId, string reason);

    constructor(
        ERC20Votes _token,
        TimelockController _timelock,
        ProtocolParams memory _initialParams
    )
        Governor("ProtocolGovernance")
        GovernorSettings(
            1 days, // voting delay
            NORMAL_DELAY, // voting period
            0 // proposal threshold
        )
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(4) // 4% quorum
        GovernorTimelockControl(_timelock)
        Ownable(msg.sender)
    {
        currentParams = _initialParams;
    }

    /**
     * @dev Override voting weight calculation for quadratic voting
     */
    function _getVotes(
        address account,
        uint256 blockNumber,
        bytes memory /*params*/
    ) internal view override returns (uint256) {
        uint256 balance = token.getPastVotes(account, blockNumber);
        return sqrt(balance);
    }

    /**
     * @dev Calculate square root for quadratic voting
     */
    function sqrt(uint256 x) internal pure returns (uint256 y) {
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }

    /**
     * @dev Submit a proposal for protocol parameter changes
     */
    function propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description,
        bool isCritical
    ) public returns (uint256) {
        uint256 proposalId = Governor.propose(
            targets,
            values,
            calldatas,
            description
        );

        // Set delay based on proposal type
        proposalDelays[proposalId] = isCritical ? CRITICAL_DELAY : NORMAL_DELAY;

        if (isCritical) {
            emit CriticalProposalSubmitted(proposalId);
        }

        return proposalId;
    }

    /**
     * @dev Veto a proposal that would add backdoors
     */
    function vetoBackdoor(uint256 proposalId) external {
        require(
            _isBackdoorProposal(proposalId),
            "ProtocolGovernance: Not a backdoor proposal"
        );
        _cancelProposal(proposalId);
        emit ProposalVetoed(proposalId, "ANTI_TYRANNY");
    }

    /**
     * @dev Check if a proposal would add backdoors
     */
    function _isBackdoorProposal(uint256 proposalId) internal view returns (bool) {
        // Implementation would check proposal calldata for backdoor patterns
        // This is a simplified version
        return false;
    }

    /**
     * @dev Override proposal delay based on proposal type
     */
    function proposalDeadline(
        uint256 proposalId
    ) public view override(IGovernor, Governor) returns (uint256) {
        uint256 baseDeadline = super.proposalDeadline(proposalId);
        return baseDeadline + proposalDelays[proposalId];
    }

    /**
     * @dev Update protocol parameters after successful proposal
     */
    function _updateParameters(
        ProtocolParams memory newParams
    ) internal {
        currentParams = newParams;
        emit ParametersUpdated(newParams);
    }

    // The following functions are overrides required by Solidity
    function votingDelay()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    {
        return super.votingDelay();
    }

    function votingPeriod()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    {
        return super.votingPeriod();
    }

    function quorum(
        uint256 blockNumber
    )
        public
        view
        override(IGovernor, GovernorVotesQuorumFraction)
        returns (uint256)
    {
        return super.quorum(blockNumber);
    }

    function state(
        uint256 proposalId
    )
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (ProposalState)
    {
        return super.state(proposalId);
    }

    function propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description
    ) public override(Governor, IGovernor) returns (uint256) {
        return super.propose(targets, values, calldatas, description);
    }

    function _execute(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) {
        super._execute(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _cancel(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint256) {
        return super._cancel(targets, values, calldatas, descriptionHash);
    }

    function _executor()
        internal
        view
        override(Governor, GovernorTimelockControl)
        returns (address)
    {
        return super._executor();
    }
} 