import { Customer, CustomerCategory, CustomerStatus, Team } from './types';

export const TEAMS: Team[] = [
  {
    id: 't1',
    name: '1팀',
    members: [
      { id: 'm1', name: '민실장', role: 'Manager', teamId: 't1' },
      { id: 'm2', name: '이실장', role: 'Staff', teamId: 't1' },
    ]
  },
  {
    id: 't2',
    name: '2팀',
    members: [
      { id: 'm3', name: '박팀장', role: 'Manager', teamId: 't2' },
    ]
  },
  {
    id: 't3',
    name: '3팀',
    members: []
  }
];

// Helper to generate mock customers
const generateMockCustomers = (): Customer[] => {
  const customers: Customer[] = [];
  const statuses = Object.values(CustomerStatus);
  const categories = Object.values(CustomerCategory);
  
  for (let i = 0; i < 60; i++) {
    const isDup = i % 15 === 0 && i > 0;
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(Math.random() * 40)); // Random date within last 40 days

    customers.push({
      id: `c-${i}`,
      source: i % 3 === 0 ? '페이스북' : i % 3 === 1 ? '구글광고' : '지인소개',
      category: categories[i % categories.length],
      status: statuses[i % statuses.length],
      name: `고객_${i + 1}`,
      birthDate: '19850101',
      phone: `010-1234-${1000 + i}`,
      address: '서울시 강남구 테헤란로 123',
      existingLoanAmount: Math.floor(Math.random() * 100) * 1000000,
      creditScore: 500 + Math.floor(Math.random() * 400),
      jobTitle: i % 2 === 0 ? '직장인' : '사업자',
      salary: 3000000 + Math.floor(Math.random() * 5000000),
      employmentTenure: '3년 6개월',
      neededAmount: 10000000 + Math.floor(Math.random() * 50000000),
      loanPurpose: '생활자금',
      hasOverdue: Math.random() < 0.2,
      hasLicense: Math.random() > 0.5,
      hasInsurance: Math.random() > 0.3,
      hasCreditCard: true,
      createdAt: date.toISOString(),
      updatedAt: date.toISOString(),
      assignedTeamId: i % 3 === 0 ? 't1' : undefined,
      assignedMemberId: i % 3 === 0 ? 'm1' : undefined,
      isDuplicate: isDup,
      originalId: isDup ? `c-${i-15}` : undefined,
      history: [
        {
          id: `h-${i}`,
          date: date.toISOString(),
          action: '접수',
          detail: '웹사이트를 통해 접수됨',
          agentName: 'System'
        }
      ],
      memos: []
    });
  }
  return customers;
};

export const MOCK_CUSTOMERS = generateMockCustomers();

export const CATEGORY_COLORS: Record<CustomerCategory, string> = {
  [CustomerCategory.New]: 'bg-blue-100 text-blue-800 border-blue-200',
  [CustomerCategory.Existing]: 'bg-purple-100 text-purple-800 border-purple-200',
  [CustomerCategory.Blacklist]: 'bg-gray-800 text-white border-gray-900',
  [CustomerCategory.VIP]: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  [CustomerCategory.Receipt]: 'bg-gray-100 text-gray-800 border-gray-200',
};

export const STATUS_COLORS: Record<CustomerStatus, string> = {
  [CustomerStatus.Potential]: 'bg-indigo-50 text-indigo-600',
  [CustomerStatus.InProgress]: 'bg-yellow-100 text-yellow-800', // Yellow required
  [CustomerStatus.Completed]: 'bg-green-100 text-green-800',
  [CustomerStatus.Redial]: 'bg-orange-100 text-orange-800', // Orange required
  [CustomerStatus.Missed]: 'bg-orange-200 text-orange-900', // Orange variant
  [CustomerStatus.Cancelled]: 'bg-red-600 text-white', // Red required
};
