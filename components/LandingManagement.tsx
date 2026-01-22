import React, { useState } from 'react';
import { Link2, BarChart3 } from 'lucide-react';
import { Team, Customer, LandingTemplate } from '../types';
import LandingURLTab from './LandingManagement/LandingURLTab';
import SourceStatistics from './LandingManagement/SourceStatistics';

type TabType = 'landing' | 'statistics';

interface LandingManagementProps {
  teams: Team[];
  customers: Customer[];
  templates: LandingTemplate[];
  onAddTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateTemplate: (template: LandingTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

const LandingManagement: React.FC<LandingManagementProps> = ({
  teams,
  customers,
  templates,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('landing');

  const tabs = [
    { id: 'landing' as TabType, label: '랜딩 URL', icon: Link2 },
    { id: 'statistics' as TabType, label: '유입 통계', icon: BarChart3 },
  ];

  return (
    <div className="p-6 h-full overflow-y-auto custom-scrollbar">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
          <Link2 className="w-7 h-7 text-blue-600" />
          랜딩 관리
        </h1>
        <p className="text-slate-500 mt-1">
          랜딩페이지 URL을 생성하고 관리합니다
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 mb-6">
        <div className="flex border-b border-gray-200">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === tab.id
                    ? 'text-blue-600 border-blue-600'
                    : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'landing' && (
            <LandingURLTab
              teams={teams}
              templates={templates}
              onAddTemplate={onAddTemplate}
              onUpdateTemplate={onUpdateTemplate}
              onDeleteTemplate={onDeleteTemplate}
            />
          )}
          {activeTab === 'statistics' && (
            <SourceStatistics customers={customers} />
          )}
        </div>
      </div>
    </div>
  );
};

export default LandingManagement;
