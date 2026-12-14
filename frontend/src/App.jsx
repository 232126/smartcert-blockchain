import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { QRCodeCanvas } from "qrcode.react";
import { ShieldCheck, Wallet, Award, Search, PlusCircle, ExternalLink, RefreshCw, Ban, Copy, CheckCircle2, AlertCircle } from "lucide-react";
import { getSignerContract } from "./contract";

const API = (import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:4000")).replace(/\/+$/, "");
const CONTRACT = import.meta.env.VITE_CONTRACT_ADDRESS;
const short = (s) => s ? `${s.slice(0, 8)}...${s.slice(-6)}` : "—";

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function App() {
  const [account, setAccount] = useState("");
  const [network, setNetwork] = useState("");
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).has("verify") ? "verify" : "issue");
  const [form, setForm] = useState({ studentName: "", course: "", institution: "", issueDate: new Date().toISOString().slice(0, 10) });
  const [prepared, setPrepared] = useState(null);
  const [certificateId, setCertificateId] = useState(() => new URLSearchParams(window.location.search).get("verify") || "");
  const [verification, setVerification] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function connect() {
    try {
      if (!window.ethereum) throw new Error("Please install MetaMask first.");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const net = await provider.getNetwork();
      setAccount(accounts[0]);
      setNetwork(`${net.name} (${net.chainId})`);
      setMessage("Wallet connected.");
      setError("");
    } catch (e) { setError(e.message); }
  }

  async function refresh() {
    try { const data = await api("/api/certificates"); setCertificates(data.certificates); }
    catch (e) { setError(e.message); }
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!window.ethereum) return;
    const onAccounts = (accounts) => setAccount(accounts[0] || "");
    const onChain = () => window.location.reload();
    window.ethereum.on?.("accountsChanged", onAccounts);
    window.ethereum.on?.("chainChanged", onChain);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", onAccounts);
      window.ethereum.removeListener?.("chainChanged", onChain);
    };
  }, []);

  async function prepareCertificate(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage(""); setPrepared(null);
    try {
      const data = await api("/api/certificates/prepare", { method: "POST", body: JSON.stringify(form) });
      setPrepared(data.certificate);
      setMessage("Certificate fingerprint created. Next, issue it on the blockchain.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function issueOnChain() {
    setBusy(true); setError(""); setMessage("");
    try {
      if (!account) throw new Error("Connect the issuer MetaMask wallet first.");
      const { contract } = await getSignerContract();
      const owner = await contract.owner();
      if (owner.toLowerCase() !== account.toLowerCase()) throw new Error("Connected wallet is not the contract owner/authorized issuer.");
      const tx = await contract.issueCertificate(prepared.hash);
      setMessage("Transaction submitted. Waiting for blockchain confirmation...");
      await tx.wait();
      await api("/api/certificates/confirm", { method: "POST", body: JSON.stringify({ id: prepared.id, txHash: tx.hash }) });
      setMessage(`Certificate issued successfully. Transaction: ${short(tx.hash)}`);
      setPrepared(null);
      setForm({ studentName: "", course: "", institution: "", issueDate: new Date().toISOString().slice(0, 10) });
      await refresh();
    } catch (e) { setError(e.shortMessage || e.message); }
    finally { setBusy(false); }
  }

  async function verify(e) {
    e.preventDefault(); setBusy(true); setError(""); setVerification(null);
    try {
      const data = await api(`/api/certificates/${encodeURIComponent(certificateId.trim())}/verify`);
      setVerification(data);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function revoke(cert) {
    setBusy(true); setError(""); setMessage("");
    try {
      if (!account) throw new Error("Connect issuer wallet first.");
      const { contract } = await getSignerContract();
      const owner = await contract.owner();
      if (owner.toLowerCase() !== account.toLowerCase()) throw new Error("Only the contract owner can revoke certificates.");
      const tx = await contract.revokeCertificate(cert.hash);
      await tx.wait();
      setMessage(`Certificate ${cert.id} revoked on-chain. Transaction: ${short(tx.hash)}`);
      if (certificateId === cert.id) {
        const data = await api(`/api/certificates/${encodeURIComponent(cert.id)}/verify`);
        setVerification(data);
      }
    } catch (e) { setError(e.shortMessage || e.message); }
    finally { setBusy(false); }
  }

  const issuedCount = certificates.filter(c => c.status === "issued").length;
  const activeCount = certificates.filter(c => c.status === "issued").length;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><ShieldCheck size={22}/></span><span>Smart<span>Cert</span><small>BLOCKCHAIN CREDENTIALS</small></span></a>
      <div className="top-actions">
        <span className="network-pill"><span className="live-dot"/> {network || "Network not connected"}</span>
        <button className="wallet-btn" onClick={connect}><Wallet size={17}/>{account ? short(account) : "Connect wallet"}</button>
      </div>
    </header>

    <main className="container">
      <section className="hero">
        <div><div className="eyebrow"><span/> TRUSTED DIGITAL CREDENTIALS</div>
          <h1>Certificates you can<br/><em>verify with confidence.</em></h1>
          <p>Issue tamper-evident academic certificates and verify their authenticity using blockchain technology.</p>
          <div className="hero-actions"><button className="primary-btn" onClick={() => setTab("issue")}><PlusCircle size={17}/> Issue certificate</button><button className="outline-btn" onClick={() => setTab("verify")}><Search size={17}/> Verify a certificate</button></div>
        </div>
        <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="certificate-visual"><div className="seal"><Award size={28}/></div><div className="cert-kicker">CERTIFICATE OF ACHIEVEMENT</div><div className="cert-line"/><div className="cert-name">Verified Credential</div><div className="cert-sub">SECURED ON BLOCKCHAIN</div><div className="cert-footer"><ShieldCheck size={15}/> AUTHENTIC & TAMPER-EVIDENT</div></div><div className="floating-check"><CheckCircle2 size={22}/></div></div>
      </section>

      <section className="stats">
        <div className="stat-card"><span className="stat-icon"><Award/></span><div><strong>{issuedCount}</strong><small>Certificates issued</small></div></div>
        <div className="stat-card"><span className="stat-icon green"><ShieldCheck/></span><div><strong>{activeCount}</strong><small>Blockchain records</small></div></div>
        <div className="stat-card"><span className="stat-icon blue"><Wallet/></span><div><strong>{account ? "Connected" : "Offline"}</strong><small>Issuer wallet</small></div></div>
      </section>

      {(message || error) && <div className={`notice ${error ? "error" : "success"}`}><span>{error ? <AlertCircle size={18}/> : <CheckCircle2 size={18}/>}</span>{error || message}<button onClick={() => {setError("");setMessage("");}}>×</button></div>}

      <section className="workspace">
        <div className="section-heading"><div><div className="eyebrow">CERTIFICATE PORTAL</div><h2>Manage credentials</h2></div><button className="refresh-btn" onClick={refresh}><RefreshCw size={15}/> Refresh</button></div>
        <div className="tabs"><button className={tab==="issue"?"active":""} onClick={()=>setTab("issue")}><PlusCircle size={16}/> Issue certificate</button><button className={tab==="verify"?"active":""} onClick={()=>setTab("verify")}><Search size={16}/> Verify certificate</button><button className={tab==="records"?"active":""} onClick={()=>setTab("records")}><Award size={16}/> Issued records</button></div>

        {tab==="issue" && <div className="panel-grid">
          <form className="form-panel" onSubmit={prepareCertificate}>
            <div className="panel-title"><div><h3>Issue a new certificate</h3><p>Enter the credential details to create a blockchain fingerprint.</p></div><span className="step-tag">STEP 01</span></div>
            <label>Student full name<input required value={form.studentName} onChange={e=>setForm({...form,studentName:e.target.value})} placeholder="e.g. Ayesha Khan"/></label>
            <label>Course / qualification<input required value={form.course} onChange={e=>setForm({...form,course:e.target.value})} placeholder="e.g. Bachelor of Computer Science"/></label>
            <label>Issuing institution<input required value={form.institution} onChange={e=>setForm({...form,institution:e.target.value})} placeholder="e.g. National University"/></label>
            <label>Issue date<input required type="date" value={form.issueDate} onChange={e=>setForm({...form,issueDate:e.target.value})}/></label>
            <button className="primary-btn full" disabled={busy}>{busy?"Please wait...":"Prepare certificate"} <span>→</span></button>
          </form>
          <aside className="info-panel"><div className="info-icon"><ShieldCheck size={24}/></div><h3>Protected by blockchain</h3><p>Your certificate details stay in the application database. A cryptographic SHA-256 fingerprint is stored on-chain, making changes detectable without publishing personal data to the blockchain.</p><div className="info-points"><span><CheckCircle2/> Tamper detection</span><span><CheckCircle2/> Issuer authorization</span><span><CheckCircle2/> Public verification</span></div>
            {prepared && <div className="prepared"><b>Ready to issue</b><small>ID: {prepared.id}</small><code>{prepared.hash}</code><button className="primary-btn full" disabled={busy} onClick={issueOnChain}> <Wallet size={16}/> Issue on blockchain</button></div>}
          </aside>
        </div>}

        {tab==="verify" && <div className="verify-layout"><form className="verify-form" onSubmit={verify}><div className="panel-title"><div><h3>Verify a certificate</h3><p>Enter the certificate ID printed on the credential.</p></div></div><label>Certificate ID<input required value={certificateId} onChange={e=>setCertificateId(e.target.value)} placeholder="e.g. SC-A1B2C3D4E5"/></label><button className="primary-btn full" disabled={busy}><Search size={16}/> Verify on blockchain</button></form>
          {verification ? <div className={`result-card ${verification.valid?"valid":"invalid"}`}><div className="result-icon">{verification.valid?<CheckCircle2 size={28}/>:<AlertCircle size={28}/>}</div><h3>{verification.valid?"Certificate is authentic":"Certificate is not valid"}</h3><p>{verification.revoked?"This credential has been revoked.":verification.valid?"The certificate fingerprint matches the blockchain record.":"No active matching blockchain record was found, or the record was changed."}</p>{verification.certificate && <div className="result-details"><span>Student<strong>{verification.certificate.studentName}</strong></span><span>Qualification<strong>{verification.certificate.course}</strong></span><span>Institution<strong>{verification.certificate.institution}</strong></span><span>Issued<strong>{verification.issuedAt?new Date(verification.issuedAt).toLocaleDateString():"—"}</strong></span><span>Blockchain issuer<strong>{short(verification.issuer)}</strong></span></div>}
            {verification.certificate && <div className="qr-wrap"><QRCodeCanvas value={`${window.location.origin}/?verify=${verification.certificate.id}`} size={108}/><small>Certificate reference QR</small></div>}
          </div> : <div className="empty-verification"><ShieldCheck size={42}/><b>Verification results appear here</b><span>Check the certificate's authenticity and revocation status.</span></div>}
        </div>}

        {tab==="records" && <div className="records-panel"><div className="records-head"><div><h3>Certificate records</h3><p>Certificates prepared through this application.</p></div><span>{certificates.length} total</span></div>
          {certificates.length===0?<div className="empty-state">No certificates yet. Issue your first certificate to get started.</div>:<div className="table-wrap"><table><thead><tr><th>Certificate ID</th><th>Student</th><th>Qualification</th><th>Status</th><th>Action</th></tr></thead><tbody>{certificates.map(c=><tr key={c.id}><td><code>{c.id}</code></td><td>{c.studentName}</td><td>{c.course}</td><td><span className={`status ${c.status}`}>{c.status}</span></td><td><button className="text-btn" onClick={()=>{setCertificateId(c.id);setTab("verify");}}>Verify</button>{c.status==="issued"&&<button className="text-btn danger" disabled={busy} onClick={()=>revoke(c)}><Ban size={13}/> Revoke</button>}</td></tr>)}</tbody></table></div>}
        </div>}
      </section>
      <footer><span><ShieldCheck size={16}/> SmartCert</span><span>Decentralized trust for digital credentials</span><span>Smart contract: {CONTRACT ? short(CONTRACT) : "Not configured"}</span></footer>
    </main>
  </div>;
}

export default App;
