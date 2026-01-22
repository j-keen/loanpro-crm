import React from 'react';
import { Customer } from '../types';
import { Download, Database, ShieldAlert } from 'lucide-react';

interface AdminToolsProps {
  customers: Customer[];
}

const AdminTools: React.FC<AdminToolsProps> = ({ customers }) => {

  const handleExport = () => {
    // CSV Export with UTF-8 BOM for Excel compatibility
    const headers = ['ID', '이름', '전화번호', '상태', '분류', '접수일'];
    const rows = customers.map(c => [
      c.id, c.name, c.phone, c.status, c.category, c.createdAt
    ]);

    // Escape CSV values (handle commas, quotes, newlines)
    const escapeCSV = (value: any): string => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvRows = [
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    // Add UTF-8 BOM for Excel to recognize Korean characters
    const BOM = '\uFEFF';
    const csvContent = BOM + csvRows;

    // Create Blob with UTF-8 encoding
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "customer_data_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };


  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
        <ShieldAlert className="text-red-600" /> 최고 관리자 페이지
      </h2>

      <div className="grid gap-6">
        <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Database size={20} className="text-blue-600" /> 데이터베이스 백업
          </h3>
          <p className="text-gray-600 mb-4 text-sm">
            전체 고객 데이터를 CSV 형식으로 내보냅니다. 이 기능은 최고 관리자에게만 노출됩니다.
          </p>
          <div className="bg-gray-50 p-4 rounded mb-4">
            <span className="text-sm font-semibold">현재 총 데이터: </span>
            <span className="text-blue-600 font-bold">{customers.length} 건</span>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 bg-slate-800 text-white px-4 py-2 rounded hover:bg-slate-900 transition-colors"
          >
            <Download size={18} /> CSV 내보내기
          </button>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border border-gray-200 opacity-75">
          <h3 className="text-lg font-bold mb-4 text-gray-500">시스템 설정 (준비중)</h3>
          <p className="text-gray-400 text-sm">
            Vercel 및 Supabase 연동 설정, API 키 관리 등이 이곳에 위치합니다.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminTools;
