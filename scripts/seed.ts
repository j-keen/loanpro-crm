import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables from .env.local
dotenv.config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  console.error('Make sure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Korean enum values
const CustomerCategory = {
  New: '신규고객',
  Existing: '기존고객',
  Blacklist: '사고자(블랙)',
  VIP: 'VIP',
  Receipt: '접수'
};

const CustomerStatus = {
  Potential: '가망고객',
  InProgress: '진행중',
  Completed: '완료',
  Redial: '재통화',
  Missed: '부재',
  Cancelled: '취소'
};

// Team data
const teamsData = [
  { name: '1팀' },
  { name: '2팀' },
  { name: '3팀' }
];

// Team members data (will be linked after teams are created)
const membersData = [
  { name: '민실장', role: 'Manager', teamIndex: 0 },
  { name: '이실장', role: 'Staff', teamIndex: 0 },
  { name: '박팀장', role: 'Manager', teamIndex: 1 }
];

async function seed() {
  console.log('Starting seed process...\n');

  // Clear existing data
  console.log('Clearing existing data...');
  await supabase.from('customer_memos').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('customer_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('customers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('team_members').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('teams').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('Cleared existing data.\n');

  // Insert teams
  console.log('Inserting teams...');
  const { data: teams, error: teamsError } = await supabase
    .from('teams')
    .insert(teamsData)
    .select();

  if (teamsError) {
    console.error('Error inserting teams:', teamsError);
    process.exit(1);
  }
  console.log(`Inserted ${teams.length} teams.`);

  // Insert team members
  console.log('Inserting team members...');
  const membersToInsert = membersData.map(m => ({
    name: m.name,
    role: m.role,
    team_id: teams[m.teamIndex].id
  }));

  const { data: members, error: membersError } = await supabase
    .from('team_members')
    .insert(membersToInsert)
    .select();

  if (membersError) {
    console.error('Error inserting team members:', membersError);
    process.exit(1);
  }
  console.log(`Inserted ${members.length} team members.\n`);

  // Generate and insert customers
  console.log('Generating customers...');
  const statuses = Object.values(CustomerStatus);
  const categories = Object.values(CustomerCategory);
  const customersToInsert = [];

  for (let i = 0; i < 60; i++) {
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(Math.random() * 40));

    customersToInsert.push({
      source: i % 3 === 0 ? '페이스북' : i % 3 === 1 ? '구글광고' : '지인소개',
      category: categories[i % categories.length],
      status: statuses[i % statuses.length],
      name: `고객_${i + 1}`,
      birth_date: '19850101',
      phone: `010-1234-${String(1000 + i).padStart(4, '0')}`,
      address: '서울시 강남구 테헤란로 123',
      existing_loan_amount: Math.floor(Math.random() * 100) * 1000000,
      credit_score: 500 + Math.floor(Math.random() * 400),
      job_title: i % 2 === 0 ? '직장인' : '사업자',
      salary: 3000000 + Math.floor(Math.random() * 5000000),
      employment_tenure: '3년 6개월',
      needed_amount: 10000000 + Math.floor(Math.random() * 50000000),
      loan_purpose: '생활자금',
      has_overdue: Math.random() < 0.2,
      has_license: Math.random() > 0.5,
      has_insurance: Math.random() > 0.3,
      has_credit_card: true,
      assigned_team_id: i % 3 === 0 ? teams[0].id : null,
      assigned_member_id: i % 3 === 0 ? members[0].id : null,
      is_duplicate: false,
      original_id: null,
      created_at: date.toISOString(),
      updated_at: date.toISOString()
    });
  }

  console.log('Inserting customers...');
  const { data: customers, error: customersError } = await supabase
    .from('customers')
    .insert(customersToInsert)
    .select();

  if (customersError) {
    console.error('Error inserting customers:', customersError);
    process.exit(1);
  }
  console.log(`Inserted ${customers.length} customers.\n`);

  // Mark some as duplicates (every 15th customer)
  console.log('Marking duplicates...');
  let duplicateCount = 0;
  for (let i = 15; i < customers.length; i += 15) {
    const { error } = await supabase
      .from('customers')
      .update({
        is_duplicate: true,
        original_id: customers[i - 15].id
      })
      .eq('id', customers[i].id);

    if (!error) duplicateCount++;
  }
  console.log(`Marked ${duplicateCount} customers as duplicates.\n`);

  // Insert history logs for each customer
  console.log('Inserting customer history...');
  const historyToInsert = customers.map(c => ({
    customer_id: c.id,
    action: '접수',
    detail: '웹사이트를 통해 접수됨',
    agent_name: 'System',
    created_at: c.created_at
  }));

  const { data: history, error: historyError } = await supabase
    .from('customer_history')
    .insert(historyToInsert)
    .select();

  if (historyError) {
    console.error('Error inserting history:', historyError);
  } else {
    console.log(`Inserted ${history.length} history logs.\n`);
  }

  console.log('='.repeat(50));
  console.log('Seed completed successfully!');
  console.log('='.repeat(50));
  console.log(`\nSummary:`);
  console.log(`- Teams: ${teams.length}`);
  console.log(`- Team Members: ${members.length}`);
  console.log(`- Customers: ${customers.length}`);
  console.log(`- Duplicates: ${duplicateCount}`);
  console.log(`- History Logs: ${history?.length || 0}`);
  console.log('\nNote: Remember to create a user account in Supabase Dashboard > Authentication > Users');
}

seed().catch(console.error);
