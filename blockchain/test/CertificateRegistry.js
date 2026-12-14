const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CertificateRegistry", function () {
  async function deploy() {
    const [owner, other] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CertificateRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();
    return { registry, owner, other };
  }

  it("allows owner to issue and verify a certificate", async function () {
    const { registry, owner } = await deploy();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("demo-certificate"));
    await expect(registry.issueCertificate(hash))
      .to.emit(registry, "CertificateIssued");
    const result = await registry.verifyCertificate(hash);
    expect(result.exists).to.equal(true);
    expect(result.revoked).to.equal(false);
    expect(result.issuer).to.equal(owner.address);
  });

  it("prevents non-owner issuance", async function () {
    const { registry, other } = await deploy();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("demo"));
    await expect(registry.connect(other).issueCertificate(hash))
      .to.be.revertedWith("Only owner can perform this action");
  });

  it("allows owner to revoke a certificate", async function () {
    const { registry } = await deploy();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("demo"));
    await registry.issueCertificate(hash);
    await registry.revokeCertificate(hash);
    const result = await registry.verifyCertificate(hash);
    expect(result.revoked).to.equal(true);
  });
});
