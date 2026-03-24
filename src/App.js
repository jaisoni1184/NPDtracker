import { useState, useEffect, useMemo } from "react";

// ── CONSTANTS ────────────────────────────────────────────────────────────────
const STAGE_DEFINITIONS = [
  { key: "s1", name: "Idea Discussion with NPD Head",   dept: "NPD" },
  { key: "s2", name: "One Pager Approval",               dept: "CPD" },
  { key: "s3", name: "QMS & Regulatory Verification",   dept: "QMS" },
  { key: "s4", name: "Sales Projection shared to PPIC", dept: "Sales" },
  { key: "s5", name: "RM/PM PO Placement",              dept: "Purchase" },
  { key: "s6", name: "GRN + FG Code Creation",          dept: "PPIC" },
  { key: "s7", name: "Purchase Follow-up",              dept: "Purchase" },
  { key: "s8", name: "Product Master Activation",       dept: "Master Data" },
];

const STATUSES = ["Not Started", "In Progress", "Completed", "On Hold"];
const PRIORITIES = ["High", "Medium", "Low"];
const CATEGORIES = ["Cosmetic", "Ayurvedic", "Pharmaceutical", "Food", "Other"];

const daysAhead = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().split("T")[0]; };
const daysAgo   = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().split("T")[0]; };

const SAMPLE_PROJECTS = [
  {
    id: "p1", name: "Aloevera Face Wash Export", category: "Cosmetic",
    brand: "GreenLeaf", skuSize: "200 ml", targetMarket: "Export", priority: "High",
    startDate: daysAgo(30), launchDate: daysAhead(40),
    notes: "Export order from UAE distributor",
    stages: STAGE_DEFINITIONS.map((def, i) => ({
      stageKey: def.key, stageName: def.name, dept: def.dept,
      status: ["Completed","Completed","Completed","In Progress","Not Started","Not Started","Not Started","Not Started"][i],
      plannedDate: [daysAgo(25),daysAgo(18),daysAgo(10),daysAgo(3),daysAhead(5),daysAhead(12),daysAhead(18),daysAhead(25)][i],
      actualDate: i < 3 ? daysAgo([27,20,12][i] || 5) : "",
      remarks: "", auditTrail: [],
    })),
  },
  {
    id: "p2", name: "Herbal Toothpaste 150g", category: "Ayurvedic",
    brand: "HerboVeda", skuSize: "150 g", targetMarket: "Domestic", priority: "Medium",
    startDate: daysAgo(20), launchDate: daysAhead(60),
    notes: "Fluoride-free formulation",
    stages: STAGE_DEFINITIONS.map((def, i) => ({
      stageKey: def.key, stageName: def.name, dept: def.dept,
      status: ["Completed","Completed","In Progress","Not Started","Not Started","Not Started","Not Started","Not Started"][i],
      plannedDate: [daysAgo(15),daysAgo(8),daysAhead(0),daysAhead(8),daysAhead(18),daysAhead(25),daysAhead(30),daysAhead(38)][i],
      actualDate: i < 2 ? daysAgo([17,10][i]) : "",
      remarks: "", auditTrail: [],
    })),
  },
];

// ── HELPERS ──────────────────────────────────────────────────────────────────
const diffDays = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr); d.setHours(0,0,0,0);
  const now = new Date(); now.setHours(0,0,0,0);
  return Math.round((now - d) / 86400000);
};

const progress = (stages) => {
  const done = stages.filter(s => s.status === "Completed").length;
  return Math.round((done / stages.length) * 100);
};

const projectStatus = (proj) => {
  if (proj.stages.every(s => s.status === "Completed")) return "Completed";
  const delayed = proj.stages.some(s => s.status !== "Completed" && diffDays(s.plannedDate) > 0);
  return delayed ? "Delayed" : "In Progress";
};

const launchDaysLeft = (proj) => diffDays(proj.launchDate) * -1;

const getAlerts = (projects) => {
  const alerts = [];
  projects.forEach(proj => {
    proj.stages.forEach(stage => {
      if (stage.status === "Completed") return;
      const d = diffDays(stage.plannedDate);
      if (d > 0) alerts.push({ type: "overdue", proj, stage, days: d });
      else if (d >= -3) alerts.push({ type: "upcoming", proj, stage, days: Math.abs(d) });
    });
    const ld = launchDaysLeft(proj);
    if (ld >= 0 && ld <= 7 && proj.stages.some(s => s.status !== "Completed")) {
      alerts.push({ type: "launch", proj, stage: null, days: ld });
    }
  });
  return alerts;
};

// ── WHATSAPP HELPER ──────────────────────────────────────────────────────────
const waLink = (phone, text) =>
  `https://wa.me/${phone.replace(/\D/g,"")}?text=${encodeURIComponent(text)}`;

// ── COLOR MAPS ────────────────────────────────────────────────────────────────
const STATUS_C = {
  "Completed":   "#059669",
  "In Progress": "#2563eb",
  "Not Started": "#9ca3af",
  "On Hold":     "#d97706",
  "Delayed":     "#dc2626",
};
const PRIORITY_C = { High:"#dc2626", Medium:"#d97706", Low:"#059669" };

// ─────────────────────────────────────────────────────────────────────────────
// STYLES (injected once)
// ─────────────────────────────────────────────────────────────────────────────
const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Sora',sans-serif;background:#f7f3ee;color:#1a1a2e}
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-thumb{background:#d4c9bc;border-radius:4px}
input,select,textarea{font-family:'Sora',sans-serif}
@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@keyframes slideIn{from{opacity:0;transform:translateX(60px)}to{opacity:1;transform:translateX(0)}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}
.fade-up{animation:fadeUp 0.35s ease both}
.card{background:#fff;border-radius:16px;border:1px solid #ede8e1;box-shadow:0 2px 12px rgba(26,26,46,0.06)}
.btn{border:none;border-radius:10px;cursor:pointer;font-family:'Sora',sans-serif;font-weight:600;transition:all 0.18s ease;display:inline-flex;align-items:center;gap:6px}
.btn:hover{transform:translateY(-1px);box-shadow:0 4px 14px rgba(0,0,0,0.15)}
.btn:active{transform:translateY(0)}
.tag{display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700}
input[type=text],input[type=date],select,textarea{width:100%;padding:9px 13px;border:1.5px solid #e2dbd3;border-radius:10px;font-size:13px;background:#fff;outline:none;transition:border 0.2s}
input[type=text]:focus,input[type=date]:focus,select:focus,textarea:focus{border-color:#c4956a}
textarea{resize:vertical;min-height:70px}
`;

// ─────────────────────────────────────────────────────────────────────────────
// SMALL COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────
const Tag = ({ label, color, bg }) => (
  <span className="tag" style={{ background: bg || "#f3ede5", color: color || "#7a5c3e" }}>{label}</span>
);

const ProgressBar = ({ pct, color = "#c4956a" }) => (
  <div style={{ background: "#ede8e1", borderRadius: 8, height: 7, overflow: "hidden" }}>
    <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 8, transition: "width 0.6s ease" }} />
  </div>
);

const KpiCard = ({ icon, label, value, sub, accent }) => (
  <div className="card fade-up" style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 6 }}>
    <div style={{ fontSize: 22 }}>{icon}</div>
    <div style={{ fontSize: 26, fontWeight: 800, color: accent || "#1a1a2e" }}>{value}</div>
    <div style={{ fontSize: 13, fontWeight: 600, color: "#5a5a7a" }}>{label}</div>
    {sub && <div style={{ fontSize: 11, color: "#9ca3af" }}>{sub}</div>}
  </div>
);

const Toast = ({ toasts, dismiss }) => (
  <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8 }}>
    {toasts.map(t => (
      <div key={t.id} onClick={() => dismiss(t.id)} style={{
        background: t.type === "success" ? "#064e3b" : t.type === "error" ? "#7f1d1d" : "#1e3a5f",
        color: "#fff", padding: "12px 18px", borderRadius: 12, fontSize: 13, fontWeight: 500,
        boxShadow: "0 8px 28px rgba(0,0,0,0.22)", cursor: "pointer", maxWidth: 320,
        animation: "slideIn 0.25s ease", display: "flex", alignItems: "center", gap: 10
      }}>
        <span>{t.type === "success" ? "✓" : t.type === "error" ? "✗" : "ℹ"}</span>
        {t.msg}
      </div>
    ))}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
const Dashboard = ({ projects, alerts, onViewProject }) => {
  const total     = projects.length;
  const delayed   = projects.filter(p => projectStatus(p) === "Delayed").length;
  const completed = projects.filter(p => projectStatus(p) === "Completed").length;
  const launching = projects.filter(p => { const d = launchDaysLeft(p); return d >= 0 && d <= 14; }).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#1a1a2e", letterSpacing: -0.5 }}>
          Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"} 👋
        </h1>
        <p style={{ fontSize: 13, color: "#9ca3af", marginTop: 4 }}>
          {new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 14 }}>
        <KpiCard icon="📦" label="Total Projects" value={total} />
        <KpiCard icon="🔴" label="Delayed" value={delayed} accent="#dc2626" />
        <KpiCard icon="✅" label="Completed" value={completed} accent="#059669" />
        <KpiCard icon="🚀" label="Launching Soon" value={launching} sub="within 14 days" accent="#d97706" />
        <KpiCard icon="🔔" label="Open Alerts" value={alerts.length} accent="#7c3aed" />
      </div>

      {/* Alerts banner */}
      {alerts.filter(a => a.type === "overdue").length > 0 && (
        <div style={{ background: "linear-gradient(90deg,#7f1d1d,#991b1b)", color: "#fff", borderRadius: 12, padding: "12px 18px", fontSize: 13, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 18 }}>⚠️</span>
          <span><b>{alerts.filter(a => a.type === "overdue").length}</b> stage(s) are overdue right now. Check the Alerts tab for details.</span>
        </div>
      )}

      {/* Project cards */}
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "#1a1a2e", marginBottom: 14 }}>All Projects</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {projects.map((proj, idx) => {
            const pct = progress(proj.stages);
            const status = projectStatus(proj);
            const daysLeft = launchDaysLeft(proj);
            const currentStage = proj.stages.find(s => s.status === "In Progress") || proj.stages.find(s => s.status === "Not Started");
            return (
              <div key={proj.id} className="card fade-up" style={{ padding: "18px 22px", animationDelay: `${idx * 0.06}s`, cursor: "pointer" }}
                onClick={() => onViewProject(proj.id)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "#1a1a2e" }}>{proj.name}</div>
                    <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>{proj.brand} · {proj.skuSize} · {proj.targetMarket}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Tag label={status} color={STATUS_C[status]} bg={status === "Delayed" ? "#fee2e2" : status === "Completed" ? "#d1fae5" : "#dbeafe"} />
                    <Tag label={proj.priority} color={PRIORITY_C[proj.priority]} bg={proj.priority === "High" ? "#fee2e2" : proj.priority === "Medium" ? "#fef3c7" : "#d1fae5"} />
                  </div>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#9ca3af", marginBottom: 6 }}>
                    <span>Progress: <b style={{ color: "#c4956a" }}>{pct}%</b></span>
                    <span>Launch: {daysLeft > 0 ? <b style={{ color: daysLeft <= 7 ? "#dc2626" : "#d97706" }}>in {daysLeft} days</b> : daysLeft === 0 ? <b style={{ color: "#dc2626" }}>TODAY</b> : <b style={{ color: "#9ca3af" }}>overdue</b>}</span>
                  </div>
                  <ProgressBar pct={pct} color={status === "Delayed" ? "#dc2626" : status === "Completed" ? "#059669" : "#c4956a"} />
                </div>
                {currentStage && status !== "Completed" && (
                  <div style={{ marginTop: 10, fontSize: 12, color: "#7a5c3e", background: "#fdf6ee", borderRadius: 8, padding: "6px 10px", display: "inline-block" }}>
                    📍 Current: {currentStage.stageName}
                  </div>
                )}
              </div>
            );
          })}
          {projects.length === 0 && (
            <div className="card" style={{ padding: 40, textAlign: "center", color: "#9ca3af", fontSize: 14 }}>
              No projects yet. Add your first project! 🚀
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// PROJECT DETAIL
// ─────────────────────────────────────────────────────────────────────────────
const ProjectDetail = ({ proj, onBack, onEdit, onUpdateStage }) => {
  const [editingStage, setEditingStage] = useState(null);
  const [form, setForm] = useState({});

  const openEdit = (stage) => {
    setEditingStage(stage.stageKey);
    setForm({ status: stage.status, plannedDate: stage.plannedDate, actualDate: stage.actualDate, remarks: stage.remarks });
  };

  const saveStage = (stageKey) => {
    const updated = {
      ...proj,
      stages: proj.stages.map(s => s.stageKey !== stageKey ? s : {
        ...s, ...form,
        auditTrail: [...(s.auditTrail||[]), {
          ts: new Date().toISOString(), change: `Status → ${form.status}`, by: "Assistant"
        }]
      })
    };
    onUpdateStage(updated);
    setEditingStage(null);
  };

  const pct = progress(proj.stages);
  const status = projectStatus(proj);

  return (
    <div className="fade-up">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
        <button className="btn" onClick={onBack} style={{ background: "#f3ede5", color: "#7a5c3e", padding: "8px 14px", fontSize: 13 }}>← Back</button>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: "#1a1a2e", flex: 1 }}>{proj.name}</h2>
        <button className="btn" onClick={onEdit} style={{ background: "#c4956a", color: "#fff", padding: "8px 16px", fontSize: 13 }}>✏️ Edit Project</button>
      </div>

      {/* Info row */}
      <div className="card" style={{ padding: "18px 22px", marginBottom: 18, display: "flex", flexWrap: "wrap", gap: 20 }}>
        {[
          ["Brand", proj.brand], ["SKU", proj.skuSize], ["Category", proj.category],
          ["Market", proj.targetMarket], ["Start", proj.startDate], ["Launch", proj.launchDate],
        ].map(([k, v]) => (
          <div key={k}>
            <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>{k}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#1a1a2e" }}>{v}</div>
          </div>
        ))}
        <div>
          <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>Progress</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#c4956a" }}>{pct}%</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>Status</div>
          <Tag label={status} color={STATUS_C[status]} bg={status==="Delayed"?"#fee2e2":status==="Completed"?"#d1fae5":"#dbeafe"} />
        </div>
      </div>
      <div style={{ marginBottom: 20 }}>
        <ProgressBar pct={pct} color={status === "Delayed" ? "#dc2626" : "#c4956a"} />
      </div>

      {/* Stages */}
      <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: "#1a1a2e" }}>📋 NPD Stages</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {proj.stages.map((stage, idx) => {
          const delay = diffDays(stage.plannedDate);
          const isOverdue = stage.status !== "Completed" && delay > 0;
          const isEditing = editingStage === stage.stageKey;
          return (
            <div key={stage.stageKey} className="card" style={{ padding: "16px 18px", borderLeft: `4px solid ${STATUS_C[stage.status] || "#e2dbd3"}`, background: isOverdue ? "#fff8f8" : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ width: 24, height: 24, background: STATUS_C[stage.status] || "#e2dbd3", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{idx + 1}</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#1a1a2e" }}>{stage.stageName}</div>
                    <div style={{ fontSize: 11, color: "#9ca3af" }}>{stage.dept}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <Tag label={stage.status} color={STATUS_C[stage.status]} bg={stage.status==="Completed"?"#d1fae5":stage.status==="In Progress"?"#dbeafe":"#f3f4f6"} />
                  {isOverdue && <Tag label={`${delay}d overdue`} color="#991b1b" bg="#fee2e2" />}
                  {stage.status !== "Completed" && (
                    <button className="btn" onClick={() => isEditing ? setEditingStage(null) : openEdit(stage)}
                      style={{ background: "#f3ede5", color: "#7a5c3e", padding: "5px 12px", fontSize: 12 }}>
                      {isEditing ? "Cancel" : "Update"}
                    </button>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 8, fontSize: 12, color: "#9ca3af", display: "flex", gap: 16, flexWrap: "wrap" }}>
                <span>🗓 Planned: {stage.plannedDate || "—"}</span>
                {stage.actualDate && <span>✅ Done: {stage.actualDate}</span>}
                {stage.remarks && <span>💬 {stage.remarks}</span>}
              </div>

              {/* Inline edit */}
              {isEditing && (
                <div style={{ marginTop: 14, background: "#fdf6ee", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label style={{ fontSize: 11, fontWeight: 600, color: "#7a5c3e", display: "block", marginBottom: 4 }}>Status</label>
                      <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                        {STATUSES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, fontWeight: 600, color: "#7a5c3e", display: "block", marginBottom: 4 }}>Planned Date</label>
                      <input type="date" value={form.plannedDate} onChange={e => setForm(f => ({ ...f, plannedDate: e.target.value }))} />
                    </div>
                    {form.status === "Completed" && (
                      <div>
                        <label style={{ fontSize: 11, fontWeight: 600, color: "#7a5c3e", display: "block", marginBottom: 4 }}>Actual Completion Date</label>
                        <input type="date" value={form.actualDate} onChange={e => setForm(f => ({ ...f, actualDate: e.target.value }))} />
                      </div>
                    )}
                    <div style={{ gridColumn: "1/-1" }}>
                      <label style={{ fontSize: 11, fontWeight: 600, color: "#7a5c3e", display: "block", marginBottom: 4 }}>Remarks</label>
                      <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} placeholder="Any notes about this stage..." />
                    </div>
                  </div>
                  <button className="btn" onClick={() => saveStage(stage.stageKey)}
                    style={{ background: "#c4956a", color: "#fff", padding: "9px 20px", fontSize: 13, alignSelf: "flex-start" }}>
                    💾 Save Update
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ADD / EDIT PROJECT FORM
// ─────────────────────────────────────────────────────────────────────────────
const ProjectForm = ({ initial, onSave, onCancel }) => {
  const blank = { id: "", name: "", category: "Cosmetic", brand: "", skuSize: "", targetMarket: "Domestic", priority: "High", startDate: new Date().toISOString().split("T")[0], launchDate: daysAhead(90), notes: "", stages: [] };
  const [form, setForm] = useState(initial || blank);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = () => {
    if (!form.name.trim()) { alert("Project name is required!"); return; }
    if (!form.launchDate) { alert("Launch date is required!"); return; }
    const proj = {
      ...form,
      id: form.id || `p${Date.now()}`,
      stages: form.stages.length ? form.stages : STAGE_DEFINITIONS.map(def => ({
        stageKey: def.key, stageName: def.name, dept: def.dept,
        status: "Not Started", plannedDate: "", actualDate: "", remarks: "", auditTrail: []
      }))
    };
    onSave(proj);
  };

  const F = ({ label, req, children }) => (
    <div>
      <label style={{ fontSize: 12, fontWeight: 600, color: "#7a5c3e", display: "block", marginBottom: 4 }}>
        {label}{req && <span style={{ color: "#dc2626" }}> *</span>}
      </label>
      {children}
    </div>
  );

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 14 }}>
        <F label="Project Name" req><input type="text" value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Aloevera Face Wash" /></F>
        <F label="Brand"><input type="text" value={form.brand} onChange={e => set("brand", e.target.value)} placeholder="e.g. GreenLeaf" /></F>
        <F label="SKU / Size"><input type="text" value={form.skuSize} onChange={e => set("skuSize", e.target.value)} placeholder="e.g. 200 ml" /></F>
        <F label="Category">
          <select value={form.category} onChange={e => set("category", e.target.value)}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </F>
        <F label="Target Market">
          <select value={form.targetMarket} onChange={e => set("targetMarket", e.target.value)}>
            {["Domestic", "Export", "Both"].map(c => <option key={c}>{c}</option>)}
          </select>
        </F>
        <F label="Priority">
          <select value={form.priority} onChange={e => set("priority", e.target.value)}>
            {PRIORITIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </F>
        <F label="Start Date"><input type="date" value={form.startDate} onChange={e => set("startDate", e.target.value)} /></F>
        <F label="Target Launch Date" req><input type="date" value={form.launchDate} onChange={e => set("launchDate", e.target.value)} /></F>
        <F label="Notes / Remarks" ><textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Any context about this product..." style={{ gridColumn: "1/-1" }} /></F>
      </div>
      <div style={{ display: "flex", gap: 10, paddingTop: 4 }}>
        <button className="btn" onClick={handleSave} style={{ background: "#c4956a", color: "#fff", padding: "10px 24px", fontSize: 14 }}>💾 Save Project</button>
        <button className="btn" onClick={onCancel} style={{ background: "#f3ede5", color: "#7a5c3e", padding: "10px 20px", fontSize: 14 }}>Cancel</button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ALERTS PAGE
// ─────────────────────────────────────────────────────────────────────────────
const AlertsPage = ({ alerts, waPhone, onViewProject }) => {
  const requestNotifPerm = async () => {
    if (!("Notification" in window)) { alert("Your browser doesn't support notifications."); return; }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      const overdue = alerts.filter(a => a.type === "overdue");
      const upcoming = alerts.filter(a => a.type === "upcoming");
      const launch = alerts.filter(a => a.type === "launch");
      let summary = `NPD Tracker Summary:\n`;
      if (overdue.length) summary += `🔴 ${overdue.length} overdue stage(s)\n`;
      if (upcoming.length) summary += `🟡 ${upcoming.length} due within 3 days\n`;
      if (launch.length) summary += `🚀 ${launch.length} project(s) launching soon\n`;
      if (!overdue.length && !upcoming.length && !launch.length) summary += `✅ All stages on track!`;
      new Notification("NPD Tracker Daily Summary", { body: summary, icon: "https://img.icons8.com/color/96/flask.png" });
    }
  };

  const makeWaText = (alert) => {
    if (alert.type === "launch") return `🚀 LAUNCH ALERT\nProject: ${alert.proj.name}\nLaunch Date: ${alert.proj.launchDate}\n${alert.days === 0 ? "⚠️ Launching TODAY!" : `Only ${alert.days} day(s) left!`}\nPlease ensure all stages are completed.`;
    return `⚠️ NPD Stage ${alert.type === "overdue" ? "OVERDUE" : "DUE SOON"}\nProject: ${alert.proj.name}\nStage: ${alert.stage.stageName} (${alert.stage.dept})\nTarget Date: ${alert.stage.plannedDate}\n${alert.type === "overdue" ? `Delayed by ${alert.days} day(s)!` : `Due in ${alert.days} day(s)`}\nPlease update the status.`;
  };

  const overdueList  = alerts.filter(a => a.type === "overdue");
  const upcomingList = alerts.filter(a => a.type === "upcoming");
  const launchList   = alerts.filter(a => a.type === "launch");

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1a1a2e" }}>🔔 Alerts & Reminders</h2>
        <button className="btn" onClick={requestNotifPerm} style={{ background: "#1a1a2e", color: "#fff", padding: "9px 18px", fontSize: 13 }}>
          🔔 Get Browser Notification
        </button>
      </div>

      {alerts.length === 0 && (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "#9ca3af", fontSize: 15 }}>
          🎉 All stages are on track! No alerts right now.
        </div>
      )}

      {overdueList.length > 0 && (
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: "#dc2626", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>🔴 Overdue Stages ({overdueList.length})</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {overdueList.map((a, i) => (
              <div key={i} className="card" style={{ padding: "16px 18px", borderLeft: "4px solid #dc2626", background: "#fff8f8" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#1a1a2e", cursor: "pointer", textDecoration: "underline" }} onClick={() => onViewProject(a.proj.id)}>{a.proj.name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>📌 {a.stage.stageName} · {a.stage.dept}</div>
                    <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>Target: {a.stage.plannedDate}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                    <Tag label={`${a.days} days overdue`} color="#991b1b" bg="#fee2e2" />
                    {waPhone && (
                      <a href={waLink(waPhone, makeWaText(a))} target="_blank" rel="noreferrer"
                        className="btn" style={{ background: "#25d366", color: "#fff", padding: "6px 14px", fontSize: 12, textDecoration: "none" }}>
                        💬 WhatsApp Reminder
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {upcomingList.length > 0 && (
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: "#d97706", marginBottom: 10 }}>🟡 Due Within 3 Days ({upcomingList.length})</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {upcomingList.map((a, i) => (
              <div key={i} className="card" style={{ padding: "16px 18px", borderLeft: "4px solid #d97706", background: "#fffbf0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#1a1a2e", cursor: "pointer", textDecoration: "underline" }} onClick={() => onViewProject(a.proj.id)}>{a.proj.name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>📌 {a.stage.stageName} · {a.stage.dept}</div>
                    <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>Target: {a.stage.plannedDate}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                    <Tag label={a.days === 0 ? "Due TODAY" : `Due in ${a.days}d`} color="#92400e" bg="#fef3c7" />
                    {waPhone && (
                      <a href={waLink(waPhone, makeWaText(a))} target="_blank" rel="noreferrer"
                        className="btn" style={{ background: "#25d366", color: "#fff", padding: "6px 14px", fontSize: 12, textDecoration: "none" }}>
                        💬 WhatsApp Reminder
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {launchList.length > 0 && (
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: "#7c3aed", marginBottom: 10 }}>🚀 Launching Soon ({launchList.length})</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {launchList.map((a, i) => (
              <div key={i} className="card" style={{ padding: "16px 18px", borderLeft: "4px solid #7c3aed", background: "#faf5ff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#1a1a2e", cursor: "pointer", textDecoration: "underline" }} onClick={() => onViewProject(a.proj.id)}>{a.proj.name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>🗓 Launch Date: {a.proj.launchDate}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                    <Tag label={a.days === 0 ? "🚀 TODAY!" : `In ${a.days} days`} color="#5b21b6" bg="#ede9fe" />
                    {waPhone && (
                      <a href={waLink(waPhone, makeWaText(a))} target="_blank" rel="noreferrer"
                        className="btn" style={{ background: "#25d366", color: "#fff", padding: "6px 14px", fontSize: 12, textDecoration: "none" }}>
                        💬 WhatsApp Reminder
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS PAGE
// ─────────────────────────────────────────────────────────────────────────────
const SettingsPage = ({ waPhone, setWaPhone }) => {
  const [ph, setPh] = useState(waPhone);
  return (
    <div className="fade-up" style={{ maxWidth: 480 }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1a1a2e", marginBottom: 20 }}>⚙️ Settings</h2>
      <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#7a5c3e", display: "block", marginBottom: 6 }}>
            Your WhatsApp Number (with country code)
          </label>
          <input type="text" value={ph} onChange={e => setPh(e.target.value)} placeholder="e.g. 919876543210" />
          <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 5 }}>Enter without + or spaces. India: 91XXXXXXXXXX</div>
        </div>
        <button className="btn" onClick={() => { setWaPhone(ph); alert("✅ WhatsApp number saved!"); }}
          style={{ background: "#c4956a", color: "#fff", padding: "10px 20px", fontSize: 14, alignSelf: "flex-start" }}>
          Save Settings
        </button>
        <div style={{ background: "#f0fdf4", borderRadius: 10, padding: 14, fontSize: 12, color: "#065f46", border: "1px solid #bbf7d0" }}>
          <b>📱 How WhatsApp reminders work:</b><br />
          When you click "WhatsApp Reminder" on any alert, it opens WhatsApp with the reminder message already typed — you just press Send. No API needed, 100% free.
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SIDEBAR NAV
// ─────────────────────────────────────────────────────────────────────────────
const NAV = [
  { key: "dashboard", icon: "🏠", label: "Dashboard" },
  { key: "add",       icon: "➕", label: "Add Project" },
  { key: "alerts",    icon: "🔔", label: "Alerts" },
  { key: "settings",  icon: "⚙️",  label: "Settings" },
];

const Sidebar = ({ active, setActive, alertCount, collapsed, setCollapsed }) => (
  <nav style={{
    width: collapsed ? 60 : 200, minHeight: "100vh", background: "#1a1a2e",
    display: "flex", flexDirection: "column", padding: "20px 0",
    transition: "width 0.25s ease", flexShrink: 0
  }}>
    {/* Logo */}
    <div style={{ padding: collapsed ? "0 0 20px" : "0 18px 24px", textAlign: collapsed ? "center" : "left" }}>
      <div style={{ fontSize: 22 }}>🧪</div>
      {!collapsed && <div style={{ color: "#fff", fontWeight: 800, fontSize: 14, marginTop: 6, letterSpacing: -0.3 }}>NPD Tracker</div>}
      {!collapsed && <div style={{ color: "#c4956a", fontSize: 10, fontWeight: 600 }}>Personal Edition</div>}
    </div>

    {/* Toggle */}
    <button onClick={() => setCollapsed(c => !c)} style={{
      background: "none", border: "none", cursor: "pointer", color: "#9ca3af",
      padding: "6px", fontSize: 16, alignSelf: collapsed ? "center" : "flex-end", marginRight: collapsed ? 0 : 12, marginBottom: 10
    }}>{collapsed ? "▶" : "◀"}</button>

    {/* Nav items */}
    {NAV.map(n => (
      <button key={n.key} onClick={() => setActive(n.key)} style={{
        background: active === n.key ? "rgba(196,149,106,0.18)" : "none",
        border: "none", cursor: "pointer", color: active === n.key ? "#c4956a" : "#9ca3af",
        padding: collapsed ? "12px 0" : "12px 18px", textAlign: collapsed ? "center" : "left",
        display: "flex", alignItems: "center", gap: 10, width: "100%",
        fontFamily: "'Sora',sans-serif", fontWeight: active === n.key ? 700 : 500, fontSize: 13,
        borderLeft: active === n.key ? "3px solid #c4956a" : "3px solid transparent",
        transition: "all 0.15s", position: "relative"
      }}>
        <span style={{ fontSize: 16, flexShrink: 0 }}>{n.icon}</span>
        {!collapsed && n.label}
        {!collapsed && n.key === "alerts" && alertCount > 0 && (
          <span style={{ marginLeft: "auto", background: "#dc2626", color: "#fff", borderRadius: "50%", width: 18, height: 18, fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{alertCount}</span>
        )}
        {collapsed && n.key === "alerts" && alertCount > 0 && (
          <span style={{ position: "absolute", top: 8, right: 8, background: "#dc2626", color: "#fff", borderRadius: "50%", width: 14, height: 14, fontSize: 9, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{alertCount}</span>
        )}
      </button>
    ))}
  </nav>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const [projects,  setProjects]  = useState(null); // null = loading
  const [page,      setPage]      = useState("dashboard");
  const [viewId,    setViewId]    = useState(null);
  const [editProj,  setEditProj]  = useState(null);
  const [waPhone,   setWaPhone]   = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [toasts,    setToasts]    = useState([]);

  // ── PERSISTENT STORAGE ────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("npd_projects");
        setProjects(r ? JSON.parse(r.value) : SAMPLE_PROJECTS);
      } catch { setProjects(SAMPLE_PROJECTS); }
      try {
        const r = await window.storage.get("npd_wa_phone");
        if (r) setWaPhone(r.value);
      } catch {}
    })();
  }, []);

  const saveProjects = async (data) => {
    setProjects(data);
    try { await window.storage.set("npd_projects", JSON.stringify(data)); } catch {}
  };

  const saveWaPhone = async (ph) => {
    setWaPhone(ph);
    try { await window.storage.set("npd_wa_phone", ph); } catch {}
  };

  const toast = (msg, type = "success") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };

  const alerts = useMemo(() => projects ? getAlerts(projects) : [], [projects]);

  const handleSaveProject = (proj) => {
    const updated = projects.some(p => p.id === proj.id)
      ? projects.map(p => p.id === proj.id ? proj : p)
      : [...projects, proj];
    saveProjects(updated);
    setEditProj(null);
    setPage("dashboard");
    toast("Project saved! ✅");
  };

  const handleUpdateStage = (proj) => {
    saveProjects(projects.map(p => p.id === proj.id ? proj : p));
    toast("Stage updated! ✅");
  };

  const handleViewProject = (id) => {
    setViewId(id);
    setPage("dashboard");
  };

  if (projects === null) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f7f3ee", fontFamily: "'Sora',sans-serif" }}>
        <div style={{ textAlign: "center", color: "#c4956a" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🧪</div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Loading NPD Tracker…</div>
        </div>
      </div>
    );
  }

  const viewedProject = viewId ? projects.find(p => p.id === viewId) : null;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f7f3ee", fontFamily: "'Sora',sans-serif" }}>
      <style>{GLOBAL_CSS}</style>
      <Sidebar active={editProj ? "add" : page} setActive={p => { setPage(p); setViewId(null); setEditProj(null); }}
        alertCount={alerts.filter(a => a.type === "overdue").length}
        collapsed={collapsed} setCollapsed={setCollapsed} />

      <main style={{ flex: 1, overflow: "auto", padding: 28, maxWidth: "100%" }}>
        {/* OVERDUE BANNER */}
        {alerts.filter(a => a.type === "overdue").length > 0 && !viewedProject && page !== "alerts" && (
          <div style={{ background: "linear-gradient(90deg,#7f1d1d,#b91c1c)", color: "#fff", borderRadius: 12, padding: "11px 18px", marginBottom: 20, fontSize: 13, display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
            onClick={() => setPage("alerts")}>
            ⚠️ <b>{alerts.filter(a => a.type === "overdue").length}</b> stage(s) are overdue — <u>View Alerts →</u>
          </div>
        )}

        {/* ROUTER */}
        {editProj ? (
          <div className="fade-up">
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1a1a2e", marginBottom: 20 }}>{editProj.id ? "✏️ Edit Project" : "➕ New Project"}</h2>
            <div className="card" style={{ padding: 24 }}>
              <ProjectForm
                initial={editProj.id ? projects.find(p => p.id === editProj.id) : null}
                onSave={handleSaveProject}
                onCancel={() => { setEditProj(null); setPage("dashboard"); }}
              />
            </div>
          </div>
        ) : viewedProject ? (
          <ProjectDetail
            proj={viewedProject}
            onBack={() => setViewId(null)}
            onEdit={() => setEditProj({ id: viewedProject.id })}
            onUpdateStage={handleUpdateStage}
          />
        ) : page === "dashboard" ? (
          <Dashboard projects={projects} alerts={alerts} onViewProject={handleViewProject} />
        ) : page === "add" ? (
          <div className="fade-up">
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1a1a2e", marginBottom: 20 }}>➕ Add New Project</h2>
            <div className="card" style={{ padding: 24 }}>
              <ProjectForm onSave={handleSaveProject} onCancel={() => setPage("dashboard")} />
            </div>
          </div>
        ) : page === "alerts" ? (
          <AlertsPage alerts={alerts} waPhone={waPhone} onViewProject={handleViewProject} />
        ) : page === "settings" ? (
          <SettingsPage waPhone={waPhone} setWaPhone={saveWaPhone} />
        ) : null}
      </main>

      <Toast toasts={toasts} dismiss={id => setToasts(t => t.filter(x => x.id !== id))} />
    </div>
  );
}
