// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CertificateRegistry
/// @notice Stores certificate fingerprints, not personal certificate details.
contract CertificateRegistry {
    address public owner;

    struct Certificate {
        address issuer;
        uint64 issuedAt;
        bool exists;
        bool revoked;
    }

    mapping(bytes32 => Certificate) private certificates;

    event CertificateIssued(bytes32 indexed certificateHash, address indexed issuer, uint256 issuedAt);
    event CertificateRevoked(bytes32 indexed certificateHash, address indexed issuer, uint256 revokedAt);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    function issueCertificate(bytes32 certificateHash) external onlyOwner {
        require(certificateHash != bytes32(0), "Invalid certificate hash");
        require(!certificates[certificateHash].exists, "Certificate already issued");

        certificates[certificateHash] = Certificate({
            issuer: msg.sender,
            issuedAt: uint64(block.timestamp),
            exists: true,
            revoked: false
        });

        emit CertificateIssued(certificateHash, msg.sender, block.timestamp);
    }

    function revokeCertificate(bytes32 certificateHash) external onlyOwner {
        Certificate storage cert = certificates[certificateHash];
        require(cert.exists, "Certificate does not exist");
        require(!cert.revoked, "Certificate already revoked");
        cert.revoked = true;
        emit CertificateRevoked(certificateHash, msg.sender, block.timestamp);
    }

    function verifyCertificate(bytes32 certificateHash)
        external
        view
        returns (bool exists, bool revoked, address issuer, uint64 issuedAt)
    {
        Certificate memory cert = certificates[certificateHash];
        return (cert.exists, cert.revoked, cert.issuer, cert.issuedAt);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid new owner");
        address previous = owner;
        owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }
}
