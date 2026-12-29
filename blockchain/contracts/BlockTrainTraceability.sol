// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract BlockTrainTraceability {
    struct Batch {
        uint256 id;
        string code;
        string productName;
        address farmer;
        address logistics;
        uint64 createdAt;
        uint64 expiresAt;
        bool recalled;
        uint8 stageCount;
    }

    struct StageRecord {
        string stage;
        address actor;
        bytes32 dataHash;
        string metadataUri;
        uint64 timestamp;
    }

    struct WorkflowStage {
        string name;
        uint8 roleCode; // 0 admin, 1 farmer, 2 logistics
    }

    struct Handover {
        address sender;
        address receiver;
        bool accepted;
        uint64 offeredAt;
        uint64 acceptedAt;
    }

    struct RecallProposal {
        address proposer;
        string reason;
        bool pending;
        bool approved;
        uint64 proposedAt;
        uint64 resolvedAt;
    }

    address public owner;
    uint256 public nextBatchId = 1;
    mapping(address => bool) public admins;
    mapping(address => bool) public farmers;
    mapping(address => bool) public logisticsOperators;
    mapping(uint256 => Batch) private batches;
    mapping(uint256 => StageRecord[]) private stageRecords;
    mapping(uint256 => WorkflowStage[]) private workflows;
    mapping(uint256 => Handover) public handovers;
    mapping(uint256 => RecallProposal) public recallProposals;
    mapping(bytes32 => uint256) public batchIdByCodeHash;

    event RoleUpdated(address indexed account, bytes32 indexed role, bool enabled);
    event BatchCreated(uint256 indexed batchId, string code, address indexed farmer, address indexed logistics);
    event StageAdded(uint256 indexed batchId, string stage, address indexed actor, bytes32 dataHash, string metadataUri);
    event HandoverOffered(uint256 indexed batchId, address indexed sender, address indexed receiver);
    event HandoverAccepted(uint256 indexed batchId, address indexed receiver);
    event BatchRecalled(uint256 indexed batchId, address indexed actor, string reason);
    event RecallProposed(uint256 indexed batchId, address indexed proposer, string reason);
    event RecallResolved(uint256 indexed batchId, address indexed admin, bool approved);
    event ExpiryUpdated(uint256 indexed batchId, uint64 expiresAt);

    modifier onlyOwner() {
        require(msg.sender == owner, 'owner only');
        _;
    }

    modifier onlyAdmin() {
        require(admins[msg.sender], 'admin only');
        _;
    }

    constructor() {
        owner = msg.sender;
        admins[msg.sender] = true;
        emit RoleUpdated(msg.sender, keccak256('ADMIN'), true);
    }

    function setRole(bytes32 role, address account, bool enabled) external onlyOwner {
        require(account != address(0), 'zero account');
        if (role == keccak256('ADMIN')) admins[account] = enabled;
        else if (role == keccak256('FARMER')) farmers[account] = enabled;
        else if (role == keccak256('LOGISTICS')) logisticsOperators[account] = enabled;
        else revert('unknown role');
        emit RoleUpdated(account, role, enabled);
    }

    function createBatch(
        string calldata code,
        string calldata productName,
        address farmer,
        address logistics,
        string[] calldata workflow,
        uint8[] calldata workflowRoles,
        bytes32 initialDataHash,
        string calldata metadataUri,
        uint64 expiresAt
    ) external onlyAdmin returns (uint256 batchId) {
        require(bytes(code).length > 0, 'empty code');
        require(bytes(productName).length > 0, 'empty product');
        require(farmer != address(0) && logistics != address(0), 'invalid participant');
        require(workflow.length > 0 && workflow.length <= 20, 'invalid workflow');
        require(workflow.length == workflowRoles.length, 'workflow roles mismatch');
        bytes32 codeHash = keccak256(bytes(code));
        require(batchIdByCodeHash[codeHash] == 0, 'code exists');

        batchId = nextBatchId++;
        batches[batchId] = Batch(batchId, code, productName, farmer, logistics, uint64(block.timestamp), expiresAt, false, 1);
        batchIdByCodeHash[codeHash] = batchId;
        for (uint256 i = 0; i < workflow.length; i++) {
            require(bytes(workflow[i]).length > 0, 'empty workflow stage');
            require(workflowRoles[i] <= 2, 'invalid workflow role');
            workflows[batchId].push(WorkflowStage(workflow[i], workflowRoles[i]));
        }
        stageRecords[batchId].push(StageRecord(workflow[0], msg.sender, initialDataHash, metadataUri, uint64(block.timestamp)));
        emit BatchCreated(batchId, code, farmer, logistics);
        emit StageAdded(batchId, workflow[0], msg.sender, initialDataHash, metadataUri);
    }

    function addStage(uint256 batchId, string calldata stage, bytes32 dataHash, string calldata metadataUri) external {
        Batch storage batch = batches[batchId];
        require(batch.id != 0, 'batch missing');
        require(!batch.recalled, 'batch recalled');
        require(batch.stageCount < workflows[batchId].length, 'workflow complete');
        WorkflowStage storage expected = workflows[batchId][batch.stageCount];
        require(keccak256(bytes(expected.name)) == keccak256(bytes(stage)), 'wrong next stage');
        require(block.timestamp <= batch.expiresAt || batch.expiresAt == 0, 'batch expired');

        bool allowed = admins[msg.sender];
        if (expected.roleCode == 1) allowed = allowed || (farmers[msg.sender] && msg.sender == batch.farmer);
        if (expected.roleCode == 2) allowed = allowed || (logisticsOperators[msg.sender] && msg.sender == batch.logistics);
        require(allowed, 'role cannot add stage');

        stageRecords[batchId].push(StageRecord(stage, msg.sender, dataHash, metadataUri, uint64(block.timestamp)));
        batch.stageCount += 1;
        emit StageAdded(batchId, stage, msg.sender, dataHash, metadataUri);
    }

    function offerHandover(uint256 batchId, address receiver) external {
        Batch storage batch = batches[batchId];
        require(batch.id != 0, 'batch missing');
        require(receiver != address(0) && receiver != msg.sender, 'invalid receiver');
        require(msg.sender == batch.farmer || msg.sender == batch.logistics || admins[msg.sender], 'not participant');
        handovers[batchId] = Handover(msg.sender, receiver, false, uint64(block.timestamp), 0);
        emit HandoverOffered(batchId, msg.sender, receiver);
    }

    function acceptHandover(uint256 batchId) external {
        Handover storage handover = handovers[batchId];
        require(handover.receiver == msg.sender, 'not receiver');
        require(!handover.accepted, 'already accepted');
        handover.accepted = true;
        handover.acceptedAt = uint64(block.timestamp);
        emit HandoverAccepted(batchId, msg.sender);
    }

    function proposeRecall(uint256 batchId, string calldata reason) external {
        Batch storage batch = batches[batchId];
        require(batch.id != 0, 'batch missing');
        require(!batch.recalled, 'batch recalled');
        require(msg.sender == batch.farmer || msg.sender == batch.logistics || admins[msg.sender], 'not participant');
        recallProposals[batchId] = RecallProposal(msg.sender, reason, true, false, uint64(block.timestamp), 0);
        emit RecallProposed(batchId, msg.sender, reason);
    }

    function resolveRecall(uint256 batchId, bool approve) external onlyAdmin {
        Batch storage batch = batches[batchId];
        RecallProposal storage proposal = recallProposals[batchId];
        require(batch.id != 0, 'batch missing');
        require(proposal.pending, 'no recall proposal');
        proposal.pending = false;
        proposal.approved = approve;
        proposal.resolvedAt = uint64(block.timestamp);
        if (approve) {
            batch.recalled = true;
            emit BatchRecalled(batchId, proposal.proposer, proposal.reason);
        }
        emit RecallResolved(batchId, msg.sender, approve);
    }

    function recallBatch(uint256 batchId, string calldata reason) external onlyAdmin {
        Batch storage batch = batches[batchId];
        require(batch.id != 0, 'batch missing');
        batch.recalled = true;
        emit BatchRecalled(batchId, msg.sender, reason);
    }

    function setExpiry(uint256 batchId, uint64 expiresAt) external onlyAdmin {
        require(batches[batchId].id != 0, 'batch missing');
        batches[batchId].expiresAt = expiresAt;
        emit ExpiryUpdated(batchId, expiresAt);
    }

    function getBatch(uint256 batchId) external view returns (Batch memory) {
        require(batches[batchId].id != 0, 'batch missing');
        return batches[batchId];
    }

    function getStageCount(uint256 batchId) external view returns (uint256) {
        return stageRecords[batchId].length;
    }

    function getStage(uint256 batchId, uint256 index) external view returns (StageRecord memory) {
        require(index < stageRecords[batchId].length, 'stage missing');
        return stageRecords[batchId][index];
    }

    function getWorkflowStage(uint256 batchId, uint256 index) external view returns (string memory name, uint8 roleCode) {
        require(index < workflows[batchId].length, 'workflow stage missing');
        WorkflowStage storage item = workflows[batchId][index];
        return (item.name, item.roleCode);
    }

    function getWorkflowLength(uint256 batchId) external view returns (uint256) {
        return workflows[batchId].length;
    }
}
