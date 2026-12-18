// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title QmsPulseRegistry
/// @notice On-chain registry of QMS Pulse observations for QMS Testnet 2
///         (chain ID 19480). Anyone may record a snapshot of the chain's
///         head block, last finalized block, and cumulative burnt total
///         as observed by the QMS Pulse observatory; every snapshot is
///         kept in history and emitted as an event.
contract QmsPulseRegistry {
    struct Snapshot {
        uint256 blockNumber;
        uint256 finalizedBlock;
        uint256 burntTotal;
        uint256 recordedAt;
        address recorder;
    }

    Snapshot[] private _snapshots;

    event SnapshotRecorded(
        address indexed recorder,
        uint256 indexed blockNumber,
        uint256 finalizedBlock,
        uint256 burntTotal,
        uint256 recordedAt
    );

    /// @notice Record an observation snapshot. Callable by anyone.
    /// @param blockNumber_ Chain head block observed (must not be in the future).
    /// @param finalizedBlock_ Last finalized block observed (<= blockNumber_).
    /// @param burntTotal_ Cumulative burnt QMS observed, in wei.
    function recordSnapshot(
        uint256 blockNumber_,
        uint256 finalizedBlock_,
        uint256 burntTotal_
    ) external {
        require(blockNumber_ > 0, "blockNumber must be > 0");
        require(blockNumber_ <= block.number, "blockNumber in future");
        require(finalizedBlock_ <= blockNumber_, "finalized > head");

        _snapshots.push(
            Snapshot({
                blockNumber: blockNumber_,
                finalizedBlock: finalizedBlock_,
                burntTotal: burntTotal_,
                recordedAt: block.timestamp,
                recorder: msg.sender
            })
        );

        emit SnapshotRecorded(
            msg.sender,
            blockNumber_,
            finalizedBlock_,
            burntTotal_,
            block.timestamp
        );
    }

    /// @notice Most recent snapshot. Reverts if none recorded yet.
    function latest()
        external
        view
        returns (
            uint256 blockNumber,
            uint256 finalizedBlock,
            uint256 burntTotal,
            uint256 recordedAt,
            address recorder
        )
    {
        require(_snapshots.length > 0, "no snapshots yet");
        Snapshot storage s = _snapshots[_snapshots.length - 1];
        return (s.blockNumber, s.finalizedBlock, s.burntTotal, s.recordedAt, s.recorder);
    }

    /// @notice Total number of snapshots recorded.
    function snapshotCount() external view returns (uint256) {
        return _snapshots.length;
    }

    /// @notice Snapshot by index (0 = first recorded).
    function getSnapshot(uint256 index)
        external
        view
        returns (
            uint256 blockNumber,
            uint256 finalizedBlock,
            uint256 burntTotal,
            uint256 recordedAt,
            address recorder
        )
    {
        require(index < _snapshots.length, "index out of range");
        Snapshot storage s = _snapshots[index];
        return (s.blockNumber, s.finalizedBlock, s.burntTotal, s.recordedAt, s.recorder);
    }
}
