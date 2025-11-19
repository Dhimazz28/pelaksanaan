import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Download, 
  FileText, 
  Calendar,
  Filter,
  RefreshCw,
  CheckCircle
} from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { useToast } from "@/hooks/use-toast";
import { formatWIBDateTime } from "../utils/timezone";

interface ExportData {
  waktu: string;
  ip: string;
  jenis: string;
  mitigasi: string;
  threatLevel: string;
  endpoint: string;
  method: string;
}

export default function ExportPage() {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [format, setFormat] = useState<"csv" | "json" | "xml">("csv");

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams({
        format,
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      });

      const response = await fetch(`/api/export/attacks?${params}`);
      
      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      
      const extension = format === 'csv' ? 'csv' : format === 'json' ? 'json' : 'xml';
      const filename = `serangan-data-${new Date().toISOString().split('T')[0]}.${extension}`;
      a.download = filename;
      
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Export Berhasil",
        description: `Data serangan berhasil diekspor dalam format ${format.toUpperCase()}`,
      });
    } catch (error: any) {
      toast({
        title: "Export Gagal",
        description: error.message || "Terjadi kesalahan saat mengekspor data",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Set default date range (last 7 days)
  useEffect(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 7);
    
    setEndDate(end.toISOString().split('T')[0]);
    setStartDate(start.toISOString().split('T')[0]);
  }, []);

  return (
    <div className="flex h-screen bg-dark-bg text-dark-text">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        {/* Header */}
        <header className="bg-dark-card border-b border-dark-border p-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-dark-text flex items-center">
                <Download className="mr-2" size={24} />
                Export Data Serangan
              </h2>
              <p className="text-dark-text-secondary text-sm">
                Ekspor data serangan dengan detail waktu, IP, jenis, dan mitigasi
              </p>
            </div>
          </div>
        </header>

        <div className="p-6 h-full overflow-auto space-y-6">
          {/* Export Configuration */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileText className="mr-2 h-5 w-5" />
                Konfigurasi Export
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="startDate">Tanggal Mulai</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-dark-bg border-dark-border text-dark-text"
                  />
                </div>
                <div>
                  <Label htmlFor="endDate">Tanggal Akhir</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-dark-bg border-dark-border text-dark-text"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="format">Format Export</Label>
                <select
                  id="format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as "csv" | "json" | "xml")}
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text"
                >
                  <option value="csv">CSV (Comma Separated Values)</option>
                  <option value="json">JSON (JavaScript Object Notation)</option>
                  <option value="xml">XML (eXtensible Markup Language)</option>
                </select>
              </div>

              <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <CheckCircle className="h-5 w-5 text-blue-400 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-blue-400 mb-2">Data yang akan diekspor:</h4>
                    <ul className="text-sm text-blue-200 space-y-1">
                      <li>• Waktu serangan (timestamp)</li>
                      <li>• IP Sumber (source IP)</li>
                      <li>• Jenis Serangan (attack type/classification)</li>
                      <li>• Mitigasi yang dilakukan (block/blackhole/view)</li>
                      <li>• Threat Level</li>
                      <li>• Endpoint yang diserang</li>
                      <li>• HTTP Method</li>
                    </ul>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full bg-green-600 hover:bg-green-700"
                size="lg"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Mengekspor...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export Data Serangan
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Export History / Info */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle>Informasi Export</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm text-dark-text-secondary">
                <p>
                  <strong className="text-dark-text">CSV Format:</strong> Cocok untuk analisis di Excel atau spreadsheet
                </p>
                <p>
                  <strong className="text-dark-text">JSON Format:</strong> Cocok untuk integrasi dengan sistem lain atau analisis programmatic
                </p>
                <p>
                  <strong className="text-dark-text">XML Format:</strong> Cocok untuk sistem enterprise atau reporting tools
                </p>
                <p className="pt-3 border-t border-dark-border">
                  <strong className="text-dark-text">Catatan:</strong> Data yang diekspor mencakup semua serangan yang terdeteksi dalam periode yang dipilih, termasuk detail mitigasi yang telah dilakukan.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

