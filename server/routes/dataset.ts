import { Router } from "express";
import { storage } from "../storage";
import { trafficCapture } from "../services/trafficCapture";
import { mlEngine } from "../services/mlEngine";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const router = Router();

// Storage file
const DATA_DIR = path.resolve(process.cwd(), "server", "data");
const DATASET_PATH = path.join(DATA_DIR, "datasets.json");

function ensureDatasetDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function loadDatasetFile() {
  ensureDatasetDir();
  if (existsSync(DATASET_PATH)) {
    try {
      const raw = readFileSync(DATASET_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error("Failed to load datasets.json, using defaults:", error);
    }
  }
  return null;
}

function saveDatasetFile(data: any[]) {
  ensureDatasetDir();
  writeFileSync(DATASET_PATH, JSON.stringify(data, null, 2));
}

// In-memory storage untuk dataset
const attackDatasets = new Map<string, any>();

// Initialize dengan dataset default
const defaultDatasets = [
  {
    id: "1",
    attackType: "SQL Injection",
    technique: "UNION SELECT",
    description: "Serangan SQL Injection menggunakan UNION SELECT untuk mengekstrak data",
    patterns: ["UNION", "SELECT", "FROM", "WHERE"],
    examples: ["' OR '1'='1", "UNION SELECT * FROM users", "'; DROP TABLE users--"],
    threatLevel: "HIGH",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "2",
    attackType: "XSS Attempt",
    technique: "Script Injection",
    description: "Cross-site scripting attack dengan injeksi script JavaScript",
    patterns: ["<script>", "javascript:", "onerror=", "onclick="],
    examples: ["<script>alert('XSS')</script>", "javascript:alert(1)", "<img onerror='alert(1)'>"],
    threatLevel: "MEDIUM",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "3",
    attackType: "Brute Force",
    technique: "Credential Stuffing",
    description: "Serangan brute force dengan multiple login attempts",
    patterns: ["/login", "/admin", "/auth", "password", "username"],
    examples: ["POST /login dengan multiple attempts", "Rapid authentication requests"],
    threatLevel: "MEDIUM",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "4",
    attackType: "DDoS",
    technique: "Volume-based Attack",
    description: "Distributed Denial of Service dengan high request rate",
    patterns: ["High request frequency", "Multiple IPs", "Rapid requests"],
    examples: [">50 requests/min dari IP yang sama", "Traffic spike dari multiple sources"],
    threatLevel: "HIGH",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "5",
    attackType: "HTTPS MITM Attack",
    technique: "SSL/TLS Interception",
    description: "Man-in-the-middle attack pada koneksi HTTPS untuk intercept data",
    patterns: ["SSL", "TLS", "Certificate", "443", "HTTPS"],
    examples: ["SSL certificate validation bypass", "HTTPS connection hijacking pada port 443"],
    threatLevel: "CRITICAL",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "6",
    attackType: "HTTPS Brute Force",
    technique: "Credential Stuffing",
    description: "Brute force attack pada endpoint HTTPS (port 443) untuk mendapatkan akses",
    patterns: ["HTTPS", "443", "/login", "/admin", "POST"],
    examples: ["POST https://target:443/login dengan multiple attempts", "HTTPS authentication brute force"],
    threatLevel: "HIGH",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
  {
    id: "7",
    attackType: "HTTPS SQL Injection",
    technique: "Encrypted Payload Injection",
    description: "SQL injection attack melalui HTTPS connection untuk bypass firewall",
    patterns: ["HTTPS", "443", "UNION SELECT", "SQL", "Encrypted"],
    examples: ["POST https://target:443/search?q=UNION SELECT", "HTTPS SQL injection dengan encrypted payload"],
    threatLevel: "HIGH",
    detectedAt: new Date().toISOString(),
    isAutoAdded: false,
  },
];

const persistedDatasets = loadDatasetFile();
const initialDatasets = persistedDatasets ?? defaultDatasets;
initialDatasets.forEach(ds => {
  attackDatasets.set(ds.id, ds);
});
if (!persistedDatasets) {
  saveDatasetFile(defaultDatasets);
}

function persistDatasets() {
  saveDatasetFile(Array.from(attackDatasets.values()));
}

// Extract teknik dari payload/request
function extractTechniques(classification: string, payload: string, url: string, method: string): string[] {
  const techniques: string[] = [];
  const payloadLower = (payload || "").toLowerCase();
  const urlLower = (url || "").toLowerCase();
  const combined = `${payloadLower} ${urlLower}`.toLowerCase();

  // SQL Injection techniques
  if (classification.includes("SQL") || classification.includes("sql") || combined.includes("union") || combined.includes("select") || combined.includes("' or '1'='1")) {
    if (combined.includes("union") && combined.includes("select")) techniques.push("UNION SELECT");
    if (combined.includes("drop") && combined.includes("table")) techniques.push("DROP TABLE");
    if (combined.includes("insert") && combined.includes("into")) techniques.push("INSERT INTO");
    if (combined.includes("' or '1'='1") || combined.includes("' or 1=1")) techniques.push("Boolean-based");
    if (combined.includes("--") || combined.includes("/*") || combined.includes("*/")) techniques.push("Comment Injection");
    if (combined.includes("information_schema") || combined.includes("sys.tables")) techniques.push("Information Schema");
    if (combined.includes("xp_cmdshell") || combined.includes("exec(")) techniques.push("Command Execution");
  }

  // XSS techniques
  if (classification.includes("XSS") || classification.includes("xss") || combined.includes("<script") || combined.includes("javascript:")) {
    if (combined.includes("<script")) techniques.push("Script Tag Injection");
    if (combined.includes("javascript:")) techniques.push("JavaScript Protocol");
    if (combined.includes("onerror") || combined.includes("onclick") || combined.includes("onload")) techniques.push("Event Handler");
    if (combined.includes("<iframe") || combined.includes("iframe")) techniques.push("iFrame Injection");
    if (combined.includes("<img") && combined.includes("onerror")) techniques.push("Image Tag with Event");
    if (combined.includes("document.cookie") || combined.includes("localstorage")) techniques.push("Cookie/Storage Access");
  }

  // Brute Force techniques
  if (classification.includes("Brute") || classification.includes("brute") || urlLower.includes("/login") || urlLower.includes("/admin")) {
    if (urlLower.includes("/login") || urlLower.includes("/admin") || urlLower.includes("/auth")) techniques.push("Credential Stuffing");
    if (method === "POST" && (payloadLower.includes("password") || payloadLower.includes("passwd"))) techniques.push("Password Spraying");
    if (method === "POST" && payloadLower.includes("username")) techniques.push("Username Enumeration");
  }

  // DDoS techniques
  if (classification.includes("DDoS") || classification.includes("ddos")) {
    techniques.push("Volume-based Attack");
    techniques.push("High Request Rate");
    techniques.push("Traffic Flooding");
  }

  // Command Injection techniques
  if (combined.includes(";") && (combined.includes("ls") || combined.includes("cat") || combined.includes("whoami"))) {
    techniques.push("Command Injection");
  }
  if (combined.includes("|") && (combined.includes("cat") || combined.includes("grep"))) {
    techniques.push("Pipe Command");
  }
  if (combined.includes("`") && (combined.includes("ls") || combined.includes("cat"))) {
    techniques.push("Backtick Execution");
  }

  // Path Traversal
  if (combined.includes("../") || combined.includes("..\\") || combined.includes("%2e%2e")) {
    techniques.push("Path Traversal");
  }

  // Code Execution
  if (combined.includes("eval(") || combined.includes("exec(") || combined.includes("system(")) {
    techniques.push("Code Execution");
  }

  // Encoding Obfuscation
  if (combined.includes("base64") || combined.includes("b64") || combined.includes("urlencode") || combined.includes("%")) {
    techniques.push("Encoding Obfuscation");
  }

  // File Upload
  if (combined.includes("upload") || combined.includes("file") || combined.includes(".php") || combined.includes(".jsp")) {
    techniques.push("File Upload Attack");
  }

  // LDAP Injection
  if (combined.includes("ldap") || combined.includes("*") && combined.includes("(")) {
    techniques.push("LDAP Injection");
  }

  // XML/XXE
  if (combined.includes("<?xml") || combined.includes("<!entity") || combined.includes("xxe")) {
    techniques.push("XXE Injection");
  }

  // Template Injection
  if (combined.includes("{{") || combined.includes("${") || combined.includes("@{")) {
    techniques.push("Template Injection");
  }

  // Deserialization
  if (combined.includes("rO0AB") || combined.includes("aced00") || combined.includes("__reduce__")) {
    techniques.push("Deserialization Attack");
  }

  return techniques.length > 0 ? techniques : [classification || "Unknown Technique"];
}

// GET all datasets
router.get("/", async (req, res) => {
  try {
    let datasets = Array.from(attackDatasets.values());
    
    // Filter HTTPS jika diminta
    const protocol = req.query.protocol as string;
    if (protocol === "HTTPS" || protocol === "https") {
      datasets = datasets.filter(ds => {
        const desc = (ds.description || "").toLowerCase();
        const patterns = (ds.patterns || []).join(" ").toLowerCase();
        const examples = (ds.examples || []).join(" ").toLowerCase();
        return desc.includes("https") || desc.includes("443") ||
               patterns.includes("https") || patterns.includes("443") ||
               examples.includes("https") || examples.includes("443");
      });
    }
    
    res.json({ datasets });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch datasets" });
  }
});

// GET new attacks (serangan yang belum ada di dataset)
router.get("/new-attacks", async (_req, res) => {
  try {
    // Get recent traffic logs dengan classification yang tidak normal
    const logs = await storage.getTrafficLogs(100, 0);
    const knownAttackTypes = new Set(Array.from(attackDatasets.values()).map(ds => ds.attackType.toLowerCase()));
    
    const newAttacks: any[] = [];
    const processed = new Set<string>();

    for (const log of logs) {
      if (log.classification === "Normal" || log.threatLevel === "LOW") continue;
      
      const attackType = log.classification;
      const key = `${attackType}-${log.sourceIp}-${log.endpoint}`;
      
      // Skip jika sudah diproses atau sudah ada di dataset
      if (processed.has(key) || knownAttackTypes.has(attackType.toLowerCase())) continue;
      
      // Extract techniques dari payload dan request
      const techniques = extractTechniques(
        attackType,
        log.payload || "",
        log.endpoint,
        log.method
      );

      newAttacks.push({
        id: `new-${log.id}`,
        attackType: attackType,
        technique: techniques[0] || "Unknown Technique",
        description: `Serangan ${attackType} terdeteksi dari ${log.sourceIp}`,
        patterns: techniques,
        examples: log.payload ? [log.payload.substring(0, 200)] : [],
        threatLevel: log.threatLevel,
        detectedAt: log.timestamp,
        sourceIp: log.sourceIp,
        payload: log.payload,
        isAutoAdded: true,
      });

      processed.add(key);
    }

    res.json({ attacks: newAttacks });
  } catch (error) {
    console.error("Failed to fetch new attacks:", error);
    res.status(500).json({ error: "Failed to fetch new attacks" });
  }
});

// POST add new dataset
router.post("/add", async (req, res) => {
  try {
    const { attackType, technique, description, patterns, threatLevel, examples } = req.body;

    if (!attackType || !technique) {
      return res.status(400).json({ error: "Attack type and technique are required" });
    }

    const newDataset = {
      id: `ds-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      attackType,
      technique,
      description: description || `Serangan ${attackType} menggunakan teknik ${technique}`,
      patterns: Array.isArray(patterns) ? patterns : (patterns ? [patterns] : []),
      examples: Array.isArray(examples) ? examples : (examples ? [examples] : []),
      threatLevel: threatLevel || "MEDIUM",
      detectedAt: new Date().toISOString(),
      isAutoAdded: false,
    };

    attackDatasets.set(newDataset.id, newDataset);
    persistDatasets();

    // Update ML models dengan dataset baru
    await updateMLModelsWithNewDataset(newDataset);

    res.json({ success: true, dataset: newDataset });
  } catch (error) {
    console.error("Failed to add dataset:", error);
    res.status(500).json({ error: "Failed to add dataset" });
  }
});

// DELETE dataset
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (attackDatasets.has(id)) {
      attackDatasets.delete(id);
      persistDatasets();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Dataset not found" });
    }
  } catch (error) {
    res.status(500).json({ error: "Failed to delete dataset" });
  }
});

router.post("/classify-ip", async (req, res) => {
  try {
    const { ip } = req.body;
    if (!ip) {
      return res.status(400).json({ error: "IP wajib diisi" });
    }

    const logs = await storage.getTrafficLogs(500, 0);
    const ipLogs = logs.filter(log => log.sourceIp === ip);

    if (ipLogs.length === 0) {
      return res.status(404).json({ error: "Tidak ada traffic untuk IP tersebut" });
    }

    const threatLogs = ipLogs.filter(log => log.threatLevel !== "LOW" || log.classification !== "Normal");
    const targetLog = threatLogs[0] || ipLogs[0];

    const techniques = extractTechniques(
      targetLog.classification,
      targetLog.payload || "",
      targetLog.endpoint,
      targetLog.method
    );

    const suggestion = {
      id: `suggest-${targetLog.id}`,
      attackType: targetLog.classification || "Unknown Attack",
      technique: techniques[0] || "Unknown Technique",
      description: `Serangan ${targetLog.classification || 'tidak diketahui'} dari ${targetLog.sourceIp} ke ${targetLog.endpoint}`,
      patterns: techniques,
      examples: targetLog.payload ? [targetLog.payload.substring(0, 200)] : [],
      threatLevel: targetLog.threatLevel || "MEDIUM",
      detectedAt: targetLog.timestamp,
      sourceIp: targetLog.sourceIp,
      payload: targetLog.payload,
      isAutoAdded: true,
    };

    res.json({ suggestion });
  } catch (error) {
    console.error("Failed to classify IP:", error);
    res.status(500).json({ error: "Gagal menganalisis IP" });
  }
});

// Helper function untuk update ML models dengan dataset baru
async function updateMLModelsWithNewDataset(dataset: any) {
  try {
    const models = await storage.getMlModels();
    for (const model of models) {
      if (model.status === "active") {
        const currentTrainingData = model.trainingData || { features: [], samples: 0 };
        const updatedTrainingData = {
          ...currentTrainingData,
          samples: (currentTrainingData.samples || 0) + 1,
          attackTypes: {
            ...(currentTrainingData.attackTypes || {}),
            [dataset.attackType]: (currentTrainingData.attackTypes?.[dataset.attackType] || 0) + 1,
          },
          patterns: [
            ...(currentTrainingData.patterns || []),
            ...dataset.patterns,
          ],
        };

        await storage.updateMlModel(model.id, {
          trainingData: updatedTrainingData,
          lastTrained: new Date(),
        });
      }
    }
    console.log(`[Dataset] Updated ML models with new attack type: ${dataset.attackType}`);
  } catch (error) {
    console.error("Failed to update ML models:", error);
  }
}

export default router;

