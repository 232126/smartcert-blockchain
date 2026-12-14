require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { ethers } = require("ethers");
const { getContract } = require("./contract");
const store = require("./store");

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins }));
app.use(express.json({ limit: "20kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 100 }));

const required = ["studentName", "course", "institution", "issueDate"];
function clean(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}
function certificatePayload(data) {
  return {
    studentName: clean(data.studentName),
    course: clean(data.course),
    institution: clean(data.institution),
    issueDate: clean(data.issueDate)
  };
}
function hashPayload(payload) {
  // Stable canonical representation; the same fields always produce the same hash.
  const canonical = JSON.stringify([
    payload.studentName.toLowerCase(),
    payload.course.toLowerCase(),
    payload.institution.toLowerCase(),
    payload.issueDate
  ]);
  return "0x" + require("crypto").createHash("sha256").update(canonical).digest("hex");
}
function publicRecord(record) {
  const { id, studentName, course, institution, issueDate, hash, status, txHash, issuedAt } = record;
  return { id, studentName, course, institution, issueDate, hash, status, txHash: txHash || null, issuedAt: issuedAt || null };
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "SmartCert API" }));

// Step 1: create a pending metadata record and return its SHA-256 fingerprint.
app.post("/api/certificates/prepare", async (req, res) => {
  try {
    const payload = certificatePayload(req.body || {});
    const missing = required.filter((key) => !payload[key]);
    if (missing.length) return res.status(400).json({ error: `Missing fields: ${missing.join(", ")}` });

    const hash = hashPayload(payload);
    const existing = await store.findByHash(hash);
    if (existing) return res.status(409).json({ error: "An identical certificate record already exists", certificate: publicRecord(existing) });

    const id = "SC-" + require("crypto").randomBytes(5).toString("hex").toUpperCase();
    const record = { id, ...payload, hash, status: "pending", createdAt: new Date().toISOString() };
    await store.save(record);
    return res.status(201).json({ certificate: publicRecord(record) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: error.message || "Could not prepare certificate" });
  }
});

// Step 2: after MetaMask transaction, backend checks receipt and on-chain record.
app.post("/api/certificates/confirm", async (req, res) => {
  try {
    const { id, txHash } = req.body || {};
    if (!id || !ethers.isHexString(txHash, 32)) return res.status(400).json({ error: "Valid certificate ID and transaction hash are required" });
    const record = await store.findById(String(id));
    if (!record) return res.status(404).json({ error: "Certificate draft not found" });

    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt || receipt.status !== 1) return res.status(400).json({ error: "Transaction is not confirmed successfully" });

    const contract = getContract();
    const chainRecord = await contract.verifyCertificate(record.hash);
    if (!chainRecord.exists || chainRecord.revoked) return res.status(400).json({ error: "Certificate hash is not active on-chain" });

    record.status = "issued";
    record.txHash = txHash;
    record.issuedAt = new Date(Number(chainRecord.issuedAt) * 1000).toISOString();
    await store.save(record);
    return res.json({ certificate: publicRecord(record), chain: { issuer: chainRecord.issuer, issuedAt: record.issuedAt } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: error.message || "Could not confirm transaction" });
  }
});

// Public verification recomputes the hash and compares it with the blockchain.
app.get("/api/certificates/:id/verify", async (req, res) => {
  try {
    const record = await store.findById(req.params.id);
    if (!record) return res.status(404).json({ valid: false, error: "Certificate not found" });
    const contract = getContract();
    const chainRecord = await contract.verifyCertificate(record.hash);
    const recalculated = hashPayload(certificatePayload(record));
    const integrityMatches = recalculated.toLowerCase() === record.hash.toLowerCase();
    const issued = record.status === "issued" && chainRecord.exists;
    const valid = Boolean(issued && integrityMatches && !chainRecord.revoked);
    return res.json({
      valid,
      revoked: Boolean(chainRecord.revoked),
      existsOnChain: Boolean(chainRecord.exists),
      integrityMatches,
      certificate: publicRecord(record),
      issuer: chainRecord.issuer,
      issuedAt: chainRecord.issuedAt ? new Date(Number(chainRecord.issuedAt) * 1000).toISOString() : null
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: error.message || "Verification failed" });
  }
});

// Read-only list for the dashboard.
app.get("/api/certificates", async (_req, res) => {
  try {
    const items = await store.readAll();
    res.json({ certificates: items.map(publicRecord).sort((a, b) => (b.issuedAt || "").localeCompare(a.issuedAt || "")) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || "Could not load certificates" });
  }
});

if (require.main === module) {
  const port = Number(process.env.PORT || 4000);
  app.listen(port, "0.0.0.0", () => console.log(`SmartCert API listening at http://0.0.0.0:${port}`));
}

module.exports = app;
