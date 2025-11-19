import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Shield, Ban, Network, AlertTriangle } from "lucide-react";
import type { MitigationRule } from "@shared/schema";

const DEFAULT_SINKHOLE = "https://poltekad-guard.local/blackhole";

export default function MitigationPage() {
  const { toast } = useToast();
  const [form, setForm] = useState({
    ip: "",
    type: "block",
    reason: "",
    redirectTarget: DEFAULT_SINKHOLE,
  });

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['/api/mitigation'],
  });

  const rules: MitigationRule[] = (data as any)?.rules || [];

  const handleSubmit = async () => {
    if (!form.ip) {
      toast({ title: "IP wajib diisi", variant: "destructive" });
      return;
    }
    if (form.type === "blackhole" && !form.redirectTarget) {
      toast({ title: "Target blackhole wajib diisi", variant: "destructive" });
      return;
    }

    try {
      const res = await fetch('/api/mitigation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ip: form.ip,
          type: form.type,
          reason: form.reason || `Manual ${form.type} action`,
          redirectTarget: form.type === "blackhole" ? form.redirectTarget : undefined,
        }),
      });

      if (!res.ok) throw new Error("Gagal menambahkan mitigasi");
      setForm({
        ip: "",
        type: "block",
        reason: "",
        redirectTarget: DEFAULT_SINKHOLE,
      });
      toast({ title: "Mitigasi ditambahkan" });
      refetch();
    } catch (error: any) {
      toast({ title: "Gagal", description: error.message, variant: "destructive" });
    }
  };

  const handleRelease = async (id: string) => {
    if (!confirm("Lepaskan aturan mitigasi ini?")) return;
    try {
      const res = await fetch(`/api/mitigation/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Gagal menghapus");
      toast({ title: "Mitigasi dilepas" });
      refetch();
    } catch (error: any) {
      toast({ title: "Gagal", description: error.message, variant: "destructive" });
    }
  };

  const blockedCount = rules.filter(rule => rule.type === "block").length;
  const blackholeCount = rules.filter(rule => rule.type === "blackhole").length;

  return (
    <div className="flex h-screen bg-dark-bg text-dark-text">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        <header className="bg-dark-card border-b border-dark-border p-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-dark-text flex items-center">
                <Shield className="mr-2" size={24} />
                Manajemen Mitigasi & Blackhole
              </h2>
              <p className="text-dark-text-secondary text-sm">
                Pantau IP yang diblokir dan alur sinkhole (blackhole) untuk serangan aktif
              </p>
            </div>
          </div>
        </header>

        <div className="p-6 h-full overflow-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4 flex items-center gap-3">
                <Ban className="text-red-400 h-8 w-8" />
                <div>
                  <p className="text-sm text-dark-text-secondary">IP Diblokir</p>
                  <p className="text-2xl font-bold">{blockedCount}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4 flex items-center gap-3">
                <Network className="text-blue-400 h-8 w-8" />
                <div>
                  <p className="text-sm text-dark-text-secondary">IP Blackhole</p>
                  <p className="text-2xl font-bold">{blackholeCount}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4 flex items-center gap-3">
                <AlertTriangle className="text-yellow-400 h-8 w-8" />
                <div>
                  <p className="text-sm text-dark-text-secondary">Total Aturan</p>
                  <p className="text-2xl font-bold">{rules.length}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle>Tambah Aturan Mitigasi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Alamat IP</Label>
                  <Input
                    value={form.ip}
                    onChange={(e) => setForm(prev => ({ ...prev, ip: e.target.value }))}
                    placeholder="Contoh: 192.168.1.10"
                    className="bg-dark-bg border-dark-border text-dark-text"
                  />
                </div>
                <div>
                  <Label>Tipe Mitigasi</Label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm(prev => ({ ...prev, type: e.target.value as "block" | "blackhole" }))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text"
                  >
                    <option value="block">Blokir Akses</option>
                    <option value="blackhole">Blackhole / Sinkhole</option>
                  </select>
                </div>
              </div>
              <div>
                <Label>Alasan / Catatan</Label>
                <Input
                  value={form.reason}
                  onChange={(e) => setForm(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Contoh: SQL injection ke /login"
                  className="bg-dark-bg border-dark-border text-dark-text"
                />
              </div>
              {form.type === "blackhole" && (
                <div>
                  <Label>Target Blackhole</Label>
                  <Input
                    value={form.redirectTarget}
                    onChange={(e) => setForm(prev => ({ ...prev, redirectTarget: e.target.value }))}
                    placeholder={DEFAULT_SINKHOLE}
                    className="bg-dark-bg border-dark-border text-dark-text"
                  />
                  <p className="text-xs text-dark-text-secondary mt-1">
                    Traffic dari IP tersebut akan dialihkan ke alamat ini (sinkhole server).
                  </p>
                </div>
              )}
              <Button onClick={handleSubmit} className="bg-green-600 hover:bg-green-700">
                Simpan Aturan
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle>Daftar Aturan Aktif</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-dark-text-secondary">Memuat data...</p>
              ) : rules.length === 0 ? (
                <p className="text-dark-text-secondary">Belum ada aturan mitigasi.</p>
              ) : (
                <div className="space-y-3">
                  {rules.map(rule => (
                    <div key={rule.id} className="bg-dark-bg border border-dark-border rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <p className="font-mono text-lg">{rule.ip}</p>
                          <Badge className={rule.type === "blackhole" ? "bg-red-600" : "bg-blue-600"}>
                            {rule.type === "blackhole" ? "Blackhole" : "Blocked"}
                          </Badge>
                        </div>
                        <p className="text-sm text-dark-text-secondary mt-1">
                          {rule.reason || "-"}
                        </p>
                        {rule.redirectTarget && (
                          <p className="text-xs text-dark-text-secondary mt-1">
                            Dialihkan ke: {rule.redirectTarget}
                          </p>
                        )}
                        <p className="text-xs text-dark-text-secondary mt-1">
                          Dibuat: {new Date(rule.createdAt).toLocaleString('id-ID')}
                        </p>
                        {rule.sourceLogId && (
                          <p className="text-xs text-dark-text-secondary">
                            Log sumber: {rule.sourceLogId}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        className="border-red-600 text-red-400 hover:bg-red-600/10"
                        onClick={() => handleRelease(rule.id)}
                      >
                        Lepaskan
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

