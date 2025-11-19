import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Database, 
  Plus, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Download,
  Trash2,
  Eye,
  Layers3,
  Brain,
  ShieldCheck
} from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { useToast } from "@/hooks/use-toast";

interface AttackDataset {
  id: string;
  attackType: string;
  technique: string;
  description: string;
  patterns: string[];
  examples: string[];
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  detectedAt: string;
  sourceIp?: string;
  payload?: string;
  isAutoAdded: boolean;
}

export default function DatasetPage() {
  const { toast } = useToast();
  const [datasets, setDatasets] = useState<AttackDataset[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLevel, setFilterLevel] = useState<string>("ALL");
  const [filterProtocol, setFilterProtocol] = useState<string>("ALL");
  const [newAttacks, setNewAttacks] = useState<AttackDataset[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [autoTrainingEnabled, setAutoTrainingEnabled] = useState(true);
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [inspectionIp, setInspectionIp] = useState("");
  const [inspectionResult, setInspectionResult] = useState<AttackDataset | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [newAttack, setNewAttack] = useState({
    attackType: "",
    technique: "",
    description: "",
    patterns: "",
    threatLevel: "MEDIUM" as const,
  });

  const ATTACK_GROUPS = [
    {
      id: "sql",
      title: "SQL Injection",
      description: "Seluruh pola injeksi database pada kanal HTTP/HTTPS",
      keywords: ["sql", "database", "union", "select", "injection", "mysql", "postgres", "db"],
      accent: "border-blue-500",
    },
    {
      id: "brute",
      title: "Brute Force & Credential Stuffing",
      description: "Serangan login massal, password spraying, dan credential stuffing",
      keywords: ["brute", "credential", "password", "login", "auth", "force"],
      accent: "border-orange-500",
    },
    {
      id: "xss",
      title: "Cross-Site Scripting (XSS)",
      description: "Script injection pada form, parameter URL, dan response",
      keywords: ["xss", "script", "payload", "dom", "cross-site"],
      accent: "border-green-500",
    },
    {
      id: "others",
      title: "Serangan Lainnya",
      description: "Kumpulan pola yang belum terkelompok atau zero-day",
      keywords: [],
      accent: "border-purple-500",
    },
  ] as const;

  const getGroupId = (dataset: AttackDataset) => {
    const text = `${dataset.attackType} ${dataset.technique} ${dataset.description}`.toLowerCase();
    for (const group of ATTACK_GROUPS) {
      if (group.id === "others") continue;
      if (group.keywords.some(keyword => text.includes(keyword))) {
        return group.id;
      }
    }
    return "others";
  };

  // Load datasets dari server
  useEffect(() => {
    loadDatasets();
    loadNewAttacks();
    
    // Auto-refresh setiap 30 detik untuk cek serangan baru
    const interval = setInterval(() => {
      loadNewAttacks();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const loadDatasets = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/dataset');
      if (response.ok) {
        const data = await response.json();
        setDatasets(data.datasets || []);
      }
    } catch (error) {
      console.error('Failed to load datasets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadNewAttacks = async () => {
    try {
      const response = await fetch('/api/dataset/new-attacks');
      if (response.ok) {
        const data = await response.json();
        setNewAttacks(data.attacks || []);
      }
    } catch (error) {
      console.error('Failed to load new attacks:', error);
    }
  };

  const handleAutoSync = async () => {
    setAutoSyncing(true);
    await loadNewAttacks();
    setAutoSyncing(false);
    toast({
      title: "Sinkronisasi Anomali",
      description: "Pembelajaran otomatis diperbarui dari serangan terbaru",
    });
  };

  const handleAddToDataset = async (attack: AttackDataset) => {
    try {
      const response = await fetch('/api/dataset/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          attackType: attack.attackType,
          technique: attack.technique,
          description: attack.description,
          patterns: attack.patterns,
          threatLevel: attack.threatLevel,
          examples: attack.examples,
        }),
      });

      if (response.ok) {
        toast({
          title: "Dataset Diperbarui",
          description: `Serangan "${attack.attackType}" berhasil ditambahkan ke dataset`,
        });
        loadDatasets();
        loadNewAttacks();
      } else {
        throw new Error('Failed to add to dataset');
      }
    } catch (error: any) {
      toast({
        title: "Gagal Menambahkan",
        description: error.message || "Terjadi kesalahan saat menambahkan ke dataset",
        variant: "destructive",
      });
    }
  };

  const handleInspectIp = async () => {
    if (!inspectionIp) {
      toast({
        title: "IP belum diisi",
        description: "Masukkan IP yang ingin dianalisis",
        variant: "destructive",
      });
      return;
    }
    setIsInspecting(true);
    try {
      const response = await fetch('/api/dataset/classify-ip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: inspectionIp }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Analisis gagal');
      }
      const data = await response.json();
      setInspectionResult(data.suggestion);
      toast({
        title: "Analisis Berhasil",
        description: `AI mengklasifikasikan ${inspectionIp} sebagai ${data.suggestion.attackType}`,
      });
    } catch (error: any) {
      toast({
        title: "Gagal Analisis",
        description: error.message || "Terjadi kesalahan",
        variant: "destructive",
      });
      setInspectionResult(null);
    } finally {
      setIsInspecting(false);
    }
  };

  const handleManualAdd = async () => {
    if (!newAttack.attackType || !newAttack.technique) {
      toast({
        title: "Data Tidak Lengkap",
        description: "Harap isi Attack Type dan Technique",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch('/api/dataset/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...newAttack,
          patterns: newAttack.patterns.split(',').map(p => p.trim()).filter(p => p),
        }),
      });

      if (response.ok) {
        toast({
          title: "Dataset Diperbarui",
          description: `Serangan "${newAttack.attackType}" berhasil ditambahkan`,
        });
        setShowAddForm(false);
        setNewAttack({
          attackType: "",
          technique: "",
          description: "",
          patterns: "",
          threatLevel: "MEDIUM",
        });
        loadDatasets();
      }
    } catch (error: any) {
      toast({
        title: "Gagal Menambahkan",
        description: error.message || "Terjadi kesalahan",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus dataset ini?')) return;

    try {
      const response = await fetch(`/api/dataset/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast({
          title: "Dataset Dihapus",
          description: "Dataset berhasil dihapus",
        });
        loadDatasets();
      }
    } catch (error) {
      toast({
        title: "Gagal Menghapus",
        description: "Terjadi kesalahan saat menghapus dataset",
        variant: "destructive",
      });
    }
  };

  const getThreatLevelColor = (level: string) => {
    switch (level) {
      case 'CRITICAL': return 'bg-red-700';
      case 'HIGH': return 'bg-red-600';
      case 'MEDIUM': return 'bg-yellow-600';
      case 'LOW': return 'bg-green-600';
      default: return 'bg-gray-600';
    }
  };

  const filteredDatasets = datasets.filter(dataset => {
    const matchesSearch = searchTerm === "" || 
      dataset.attackType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      dataset.technique.toLowerCase().includes(searchTerm.toLowerCase()) ||
      dataset.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesLevel = filterLevel === "ALL" || dataset.threatLevel === filterLevel;
    
    // Filter HTTPS - cek apakah ada pattern yang terkait HTTPS atau port 443
    const matchesProtocol = filterProtocol === "ALL" || 
      (filterProtocol === "HTTPS" && (
        dataset.description.toLowerCase().includes("https") ||
        dataset.description.toLowerCase().includes("443") ||
        dataset.patterns.some(p => p.toLowerCase().includes("https") || p.toLowerCase().includes("443")) ||
        dataset.examples.some(e => e.toLowerCase().includes("https") || e.toLowerCase().includes("443"))
      ));
    
    return matchesSearch && matchesLevel && matchesProtocol;
  });

  const groupedDatasets = useMemo(() => {
    const map = new Map<string, AttackDataset[]>();
    ATTACK_GROUPS.forEach(group => map.set(group.id, []));
    filteredDatasets.forEach(dataset => {
      const groupId = getGroupId(dataset);
      map.get(groupId)?.push(dataset);
    });
    return map;
  }, [filteredDatasets]);

  return (
    <div className="flex h-screen bg-dark-bg text-dark-text">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        {/* Header */}
        <header className="bg-dark-card border-b border-dark-border p-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-dark-text flex items-center">
                <Database className="mr-2" size={24} />
                Dataset Management
              </h2>
              <p className="text-dark-text-secondary text-sm">
                Kelola dataset serangan dan tambahkan serangan baru secara otomatis
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <Button 
                onClick={() => setShowAddForm(!showAddForm)} 
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="mr-2 h-4 w-4" />
                Tambah Manual
              </Button>
              <Button onClick={loadDatasets} variant="outline" className="border-dark-border">
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>
            </div>
          </div>
        </header>

        <div className="p-6 h-full overflow-auto space-y-6">
          {/* Mode Penambahan Dataset */}
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <div className="p-3 bg-blue-600/20 rounded-lg text-blue-300">
                  <Layers3 className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-dark-text">Penambahan Manual</h3>
                  <p className="text-sm text-dark-text-secondary">
                    Gunakan form manual untuk memasukkan detail serangan spesifik dari intelijen atau analisis forensik.
                  </p>
                  <Button 
                    onClick={() => setShowAddForm(!showAddForm)} 
                    className="bg-blue-600 hover:bg-blue-700 mt-3"
                    size="sm"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {showAddForm ? 'Sembunyikan Form' : 'Tambah Manual'}
                  </Button>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-3 bg-green-600/20 rounded-lg text-green-300">
                  <Brain className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-dark-text">Auto Dataset (AI)</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-dark-text-secondary">AI Trainer</span>
                      <button
                        onClick={() => setAutoTrainingEnabled(!autoTrainingEnabled)}
                        className={`w-10 h-5 rounded-full transition-colors ${autoTrainingEnabled ? 'bg-green-600' : 'bg-dark-border'}`}
                      >
                        <span className={`block w-4 h-4 bg-white rounded-full transform transition-transform ${autoTrainingEnabled ? 'translate-x-5' : 'translate-x-1'}`} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-dark-text-secondary">
                    Serangan baru dari modul Anomaly Detection akan dianalisis otomatis. Jika pola tidak cocok dengan dataset,
                    AI akan membuat kandidat entri baru untuk ditinjau.
                  </p>
                  <div className="flex gap-2 mt-3">
                    <Button 
                      onClick={handleAutoSync}
                      className="bg-green-600 hover:bg-green-700"
                      size="sm"
                      disabled={autoSyncing}
                    >
                      <RefreshCw className={`mr-2 h-4 w-4 ${autoSyncing ? 'animate-spin' : ''}`} />
                      {autoSyncing ? 'Sinkronisasi...' : 'Sinkronisasi Anomali'}
                    </Button>
                    <Button 
                      onClick={loadNewAttacks}
                      variant="outline"
                      size="sm"
                      className="border-dark-border"
                    >
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Tinjau Kandidat
                    </Button>
                  </div>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <Label className="text-xs text-dark-text-secondary">Analisis IP dari Traffic</Label>
                      <Input
                        value={inspectionIp}
                        onChange={(e) => setInspectionIp(e.target.value)}
                        placeholder="Masukkan IP yang ingin dianalisis"
                        className="bg-dark-bg border-dark-border text-dark-text"
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        onClick={handleInspectIp}
                        className="w-full bg-blue-600 hover:bg-blue-700"
                        disabled={isInspecting}
                      >
                        {isInspecting ? 'Menganalisis...' : 'Analisis IP'}
                      </Button>
                    </div>
                  </div>
                  {inspectionResult && (
                    <div className="mt-4 bg-dark-bg border border-dark-border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm text-dark-text-secondary">Rekomendasi AI</p>
                          <p className="text-lg font-semibold text-dark-text">
                            {inspectionResult.attackType} • {inspectionResult.technique}
                          </p>
                        </div>
                        <Badge className={getThreatLevelColor(inspectionResult.threatLevel)}>
                          {inspectionResult.threatLevel}
                        </Badge>
                      </div>
                      <p className="text-sm text-dark-text-secondary mb-3">
                        {inspectionResult.description}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => {
                            handleAddToDataset(inspectionResult);
                            setInspectionResult(null);
                            setInspectionIp("");
                          }}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          Tambahkan ke Dataset
                        </Button>
                        <Button
                          variant="outline"
                          className="border-dark-border"
                          onClick={() => setInspectionResult(null)}
                        >
                          Abaikan
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          {/* New Attacks Alert */}
          {newAttacks.length > 0 && (
            <Card className="bg-yellow-900/20 border-yellow-600 border-l-4">
              <CardHeader>
                <CardTitle className="flex items-center text-yellow-400">
                  <AlertTriangle className="mr-2 h-5 w-5" />
                  Serangan Baru Terdeteksi ({newAttacks.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {newAttacks.map((attack) => (
                    <div key={attack.id} className="bg-dark-card p-4 rounded-lg border border-yellow-600/30">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge className={getThreatLevelColor(attack.threatLevel)}>
                              {attack.attackType}
                            </Badge>
                            <Badge variant="outline" className="border-yellow-400 text-yellow-400">
                              {attack.technique}
                            </Badge>
                            {attack.isAutoAdded && (
                              <Badge variant="outline" className="border-blue-400 text-blue-400">
                                Auto-detected
                              </Badge>
                            )}
                          </div>
                          <p className="text-dark-text-secondary text-sm mb-2">
                            {attack.description}
                          </p>
                          {attack.patterns && attack.patterns.length > 0 && (
                            <div className="mb-2">
                              <p className="text-xs text-dark-text-secondary mb-1">Teknik yang digunakan:</p>
                              <div className="flex flex-wrap gap-1">
                                {attack.patterns.map((pattern, idx) => (
                                  <code key={idx} className="text-xs bg-dark-bg px-2 py-1 rounded border border-dark-border">
                                    {pattern}
                                  </code>
                                ))}
                              </div>
                            </div>
                          )}
                          {attack.payload && (
                            <div className="mt-2">
                              <p className="text-xs text-dark-text-secondary mb-1">Payload:</p>
                              <code className="text-xs bg-dark-bg px-2 py-1 rounded border border-dark-border block break-all">
                                {attack.payload.substring(0, 200)}{attack.payload.length > 200 ? '...' : ''}
                              </code>
                            </div>
                          )}
                          <p className="text-xs text-dark-text-secondary mt-2">
                            Ditemukan: {new Date(attack.detectedAt).toLocaleString('id-ID')}
                            {attack.sourceIp && ` | IP: ${attack.sourceIp}`}
                          </p>
                        </div>
                        <Button
                          onClick={() => handleAddToDataset(attack)}
                          className="bg-green-600 hover:bg-green-700 ml-4"
                          size="sm"
                        >
                          <Plus className="mr-1 h-3 w-3" />
                          Tambah ke Dataset
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Manual Add Form */}
          {showAddForm && (
            <Card className="bg-dark-card border-dark-border border-l-4 border-l-blue-500">
              <CardHeader>
                <CardTitle>Tambah Dataset Manual</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Attack Type</Label>
                    <Input
                      value={newAttack.attackType}
                      onChange={(e) => setNewAttack({...newAttack, attackType: e.target.value})}
                      className="bg-dark-bg border-dark-border text-dark-text"
                      placeholder="Contoh: SQL Injection, XSS, etc"
                    />
                  </div>
                  <div>
                    <Label>Technique</Label>
                    <Input
                      value={newAttack.technique}
                      onChange={(e) => setNewAttack({...newAttack, technique: e.target.value})}
                      className="bg-dark-bg border-dark-border text-dark-text"
                      placeholder="Contoh: UNION SELECT, Script Injection"
                    />
                  </div>
                </div>
                <div>
                  <Label>Description</Label>
                  <Input
                    value={newAttack.description}
                    onChange={(e) => setNewAttack({...newAttack, description: e.target.value})}
                    className="bg-dark-bg border-dark-border text-dark-text"
                    placeholder="Deskripsi serangan"
                  />
                </div>
                <div>
                  <Label>Patterns (dipisahkan koma)</Label>
                  <Input
                    value={newAttack.patterns}
                    onChange={(e) => setNewAttack({...newAttack, patterns: e.target.value})}
                    className="bg-dark-bg border-dark-border text-dark-text"
                    placeholder="pattern1, pattern2, pattern3"
                  />
                </div>
                <div>
                  <Label>Threat Level</Label>
                  <select
                    value={newAttack.threatLevel}
                    onChange={(e) => setNewAttack({...newAttack, threatLevel: e.target.value as any})}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleManualAdd} className="bg-green-600 hover:bg-green-700">
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Simpan
                  </Button>
                  <Button onClick={() => setShowAddForm(false)} variant="outline" className="border-dark-border">
                    <XCircle className="mr-2 h-4 w-4" />
                    Batal
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Search and Filter */}
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="p-4">
              <div className="flex flex-wrap gap-4 items-center">
                <div className="flex-1 min-w-64">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-dark-text-secondary" />
                    <Input
                      placeholder="Cari attack type, technique, atau description..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 bg-dark-bg border-dark-border text-dark-text"
                    />
                  </div>
                </div>
                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="px-4 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text"
                >
                  <option value="ALL">Semua Level</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
                <select
                  value={filterProtocol}
                  onChange={(e) => setFilterProtocol(e.target.value)}
                  className="px-4 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text"
                >
                  <option value="ALL">Semua Protocol</option>
                  <option value="HTTPS">HTTPS (Port 443)</option>
                </select>
                <Button onClick={() => {
                  const dataStr = JSON.stringify(datasets, null, 2);
                  const blob = new Blob([dataStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `dataset-${new Date().toISOString().split('T')[0]}.json`;
                  a.click();
                }} className="bg-blue-600 hover:bg-blue-700">
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Dataset List by Group */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers3 className="h-5 w-5" />
                Pengelompokan Dataset ({filteredDatasets.length} entri)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="animate-spin h-8 w-8 mx-auto text-dark-text-secondary" />
                </div>
              ) : filteredDatasets.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-dark-text-secondary">Tidak ada dataset</p>
                </div>
              ) : (
                ATTACK_GROUPS.map(group => {
                  const entries = groupedDatasets.get(group.id) || [];
                  return (
                    <div key={group.id} className={`border-l-4 ${group.accent} bg-dark-bg rounded-lg`}>
                      <div className="p-4 border border-dark-border border-l-0 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <div>
                            <h3 className="text-lg font-semibold text-dark-text">{group.title}</h3>
                            <p className="text-xs text-dark-text-secondary">{group.description}</p>
                          </div>
                          <Badge variant="outline" className="border-dark-border text-dark-text">
                            {entries.length} pola
                          </Badge>
                        </div>
                        {entries.length === 0 ? (
                          <p className="text-xs text-dark-text-secondary">Belum ada dataset dalam kelompok ini.</p>
                        ) : (
                          <div className="space-y-3">
                            {entries.map(dataset => (
                              <div key={dataset.id} className="bg-dark-card p-3 rounded-lg border border-dark-border">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                      <Badge className={getThreatLevelColor(dataset.threatLevel)}>
                                        {dataset.attackType}
                                      </Badge>
                                      <Badge variant="outline" className="border-blue-400 text-blue-400">
                                        {dataset.technique}
                                      </Badge>
                                    </div>
                                    <p className="text-sm text-dark-text mb-2">{dataset.description}</p>
                                    {dataset.patterns && dataset.patterns.length > 0 && (
                                      <div className="mb-2">
                                        <p className="text-xs text-dark-text-secondary mb-1">Patterns:</p>
                                        <div className="flex flex-wrap gap-1">
                                          {dataset.patterns.map((pattern, idx) => (
                                            <code key={idx} className="text-xs bg-dark-card px-2 py-1 rounded border border-dark-border">
                                              {pattern}
                                            </code>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    {dataset.examples && dataset.examples.length > 0 && (
                                      <div className="mt-2">
                                        <p className="text-xs text-dark-text-secondary mb-1">Examples:</p>
                                        {dataset.examples.slice(0, 2).map((example, idx) => (
                                          <code key={idx} className="text-xs bg-dark-card px-2 py-1 rounded border border-dark-border block mb-1 break-all">
                                            {example}
                                          </code>
                                        ))}
                                      </div>
                                    )}
                                    <p className="text-xs text-dark-text-secondary mt-2">
                                      Ditambahkan: {new Date(dataset.detectedAt).toLocaleString('id-ID')}
                                    </p>
                                  </div>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleDelete(dataset.id)}
                                    className="border-red-600 text-red-400 hover:bg-red-600/10 ml-4"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

