const hre = require("hardhat");

async function main() {
  const Registry = await hre.ethers.getContractFactory("CertificateRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();
  console.log("CertificateRegistry deployed to:", await registry.getAddress());
  console.log("Owner:", await registry.owner());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
