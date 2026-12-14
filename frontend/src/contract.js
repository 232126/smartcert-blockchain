import { ethers } from "ethers";

export const ABI = [
  "function issueCertificate(bytes32 certificateHash) external",
  "function revokeCertificate(bytes32 certificateHash) external",
  "function verifyCertificate(bytes32 certificateHash) view returns (bool exists, bool revoked, address issuer, uint64 issuedAt)",
  "function owner() view returns (address)"
];

export async function getSignerContract() {
  if (!window.ethereum) throw new Error("MetaMask is not installed. Install the MetaMask browser extension.");
  const provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const address = import.meta.env.VITE_CONTRACT_ADDRESS;
  if (!address || address.includes("PASTE_")) throw new Error("Set VITE_CONTRACT_ADDRESS in frontend/.env and restart Vite.");
  return { provider, signer, contract: new ethers.Contract(address, ABI, signer) };
}
