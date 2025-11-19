import { Router } from "express";
import { storage } from "../storage";

const router = Router();

// GET all mitigation rules
router.get("/", async (_req, res) => {
  try {
    const rules = await storage.getMitigations();
    res.json({ rules });
  } catch (error) {
    console.error("Failed to fetch mitigation rules:", error);
    res.status(500).json({ error: "Failed to fetch mitigation rules" });
  }
});

// POST create new mitigation rule
router.post("/", async (req, res) => {
  try {
    const { ip, type, reason, redirectTarget, sourceLogId } = req.body;

    if (!ip || !type) {
      return res.status(400).json({ error: "IP dan tipe mitigasi wajib diisi" });
    }

    if (type === "blackhole" && !redirectTarget) {
      return res.status(400).json({ error: "Target blackhole wajib diisi" });
    }

    const mitigation = await storage.addMitigation({
      ip,
      type,
      reason: reason || `Mitigasi ${type} untuk ${ip}`,
      redirectTarget,
      sourceLogId,
    });

    res.json({ success: true, rule: mitigation });
  } catch (error) {
    console.error("Failed to add mitigation rule:", error);
    res.status(500).json({ error: "Failed to add mitigation rule" });
  }
});

// DELETE mitigation rule
router.delete("/:id", async (req, res) => {
  try {
    const ok = await storage.deleteMitigation(req.params.id);
    if (!ok) {
      return res.status(404).json({ error: "Mitigation rule not found" });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to delete mitigation rule:", error);
    res.status(500).json({ error: "Failed to delete mitigation rule" });
  }
});

export default router;

