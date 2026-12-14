const { ethers } = require("ethers");

const ABI = [
  "function verifyCertificate(bytes32 certificateHash) view returns (bool exists, bool revoked, address issuer, uint64 issuedAt)",
  "function owner() view returns (address)"
];

function getContract() {
  const { RPC_URL, CONTRACT_ADDRESS } = process.env;
  if (!RPC_URL || !CONTRACT_ADDRESS || CONTRACT_ADDRESS.includes("PASTE_")) {
    throw new Error("Set RPC_URL and CONTRACT_ADDRESS in backend/.env");
  }
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  return new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
}

module.exports = { getContract };
