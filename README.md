# SmartCert — Blockchain Certificate Verification

A complete student lab starter project:
- React + Vite frontend
- Express backend with a local JSON metadata store
- Solidity smart contract (issuer-only issuance and revocation)
- Hardhat local blockchain deployment
- MetaMask + ethers.js integration

## Requirements
- Node.js 20 LTS (or newer compatible LTS)
- npm
- MetaMask browser extension

## 1. Install dependencies

Open three terminals, all from this project folder.

### Terminal A — blockchain
```bash
cd blockchain
npm install
```

### Terminal B — backend
```bash
cd backend
npm install
```

### Terminal C — frontend
```bash
cd frontend
npm install
```

## 2. Start a local blockchain

In Terminal A:
```bash
npx hardhat node
```
Keep it running. It prints test accounts and private keys. These keys are for the local development chain only. Never use them on a real network.

## 3. Deploy the smart contract

Open a second blockchain terminal (Terminal D):
```bash
cd blockchain
npx hardhat run scripts/deploy.js --network localhost
```

Copy the printed contract address into:
- `backend/.env` as `CONTRACT_ADDRESS`
- `frontend/.env` as `VITE_CONTRACT_ADDRESS`

Create the env files from the examples:
```bash
# from backend/
cp .env.example .env

# from frontend/
cp .env.example .env
```
Then edit both files and paste the address.

## 4. Configure MetaMask for the local chain

In MetaMask, add a network manually:
- Network name: Hardhat Local
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

Import the first test account shown by `npx hardhat node` using its private key. This account is the contract owner/issuer. Local test accounts are public test keys; use only on this local chain.

## 5. Run the backend

In Terminal B:
```bash
cp .env.example .env
# edit .env and set CONTRACT_ADDRESS
npm run dev
```
Backend: http://localhost:4000

## 6. Run the frontend

In Terminal C:
```bash
cp .env.example .env
# edit .env and set VITE_CONTRACT_ADDRESS
npm run dev
```
Open the URL printed by Vite, usually http://localhost:5173.

## 7. Demo flow

1. Connect MetaMask using the first Hardhat account.
2. In **Issue Certificate**, enter student name, course, institution, and issue date.
3. Click **Prepare certificate**. The backend creates a certificate ID and SHA-256 hash.
4. Click **Issue on blockchain** and confirm the MetaMask transaction.
5. The frontend confirms the transaction with the backend.
6. Copy the certificate ID and verify it in **Verify Certificate**.
7. Click **Revoke** in the issuer section to demonstrate revocation. Verify again.

The certificate's identifying details are stored by the backend; only the SHA-256 hash and issuer/timestamp/revocation status are stored on-chain. This avoids putting student personal information directly on a public blockchain.

## 8. Test the contract

```bash
cd blockchain
npx hardhat test
```

## Important notes
- This starter uses a JSON file (`backend/data/certificates.json`) as a lightweight database so it runs without MongoDB. It is appropriate for a classroom prototype, not production use.
- The backend is not an identity provider. Anyone can call the prepare endpoint; only the wallet that owns the contract can issue/revoke certificates.
- The backend checks transaction receipts and the on-chain record before marking a certificate as issued.
- Keep `.env` files and private keys out of GitHub.
- For Sepolia deployment, use a Sepolia RPC URL and a dedicated test wallet funded with Sepolia test ETH. Update Hardhat config and deploy using the Sepolia network. Never paste a valuable wallet's private key into this project.
