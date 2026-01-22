const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Constants
const TEAM_1_NAME = "1팀";
const TEAM_2_NAME = "2팀";
const MANAGER_NAME = "김팀장";
const STAFF_NAME = "평사원";

const TEAM_1_ID = crypto.randomUUID();
const TEAM_2_ID = crypto.randomUUID();
const MANAGER_ID = crypto.randomUUID();
const STAFF_ID = crypto.randomUUID();

// Enum values
const CATEGORIES = ['신규고객', '기존고객', '사고자(블랙)', 'VIP'];
const STATUSES = ['가망고객', '진행중', '완료', '재통화', '부재', '취소'];
const SOURCES = ['웹사이트', '지인추천', '블로그', '전단지', '직접방문'];
const JOB_TITLES = ['직장인', '자영업자', '프리랜서', '무직', '공무원', '전문직'];
const LOAN_PURPOSES = ['생활자금', '사업자금', '전세자금', '대환대출', '주택구입'];

function randomDate(startYear = 2024, endYear = 2025) {
    const start = new Date(startYear, 0, 1);
    const end = new Date(endYear, 11, 31);
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function generatePhone() {
    const part1 = Math.floor(Math.random() * 9000) + 1000;
    const part2 = Math.floor(Math.random() * 9000) + 1000;
    return `010-${part1}-${part2}`;
}

function generateKoreanName() {
    const lastNames = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임'];
    const firstNames = ['민수', '서준', '도윤', '예준', '시우', '하준', '지호', '지후', '준서', '준우',
        '서연', '서윤', '지우', '서현', '하은', '민서', '지민', '채원', '수아', '지유'];
    return lastNames[Math.floor(Math.random() * lastNames.length)] +
        firstNames[Math.floor(Math.random() * firstNames.length)];
}

function escapeSql(value) {
    if (value === null || value === undefined) return "NULL";
    if (typeof value === 'boolean') return value ? "TRUE" : "FALSE";
    if (typeof value === 'number') return value;
    return `'${String(value).replace(/'/g, "''")}'`;
}

const sqlStatements = [];

// 1. Teams
sqlStatements.push(`-- Insert Teams`);
sqlStatements.push(`INSERT INTO teams (id, name, created_at, updated_at) VALUES ('${TEAM_1_ID}', '${TEAM_1_NAME}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;`);
sqlStatements.push(`INSERT INTO teams (id, name, created_at, updated_at) VALUES ('${TEAM_2_ID}', '${TEAM_2_NAME}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;`);

// 2. Members
sqlStatements.push(`\n-- Insert Members`);
// Manager in Team 1
sqlStatements.push(`INSERT INTO team_members (id, name, role, team_id, created_at, updated_at) VALUES ('${MANAGER_ID}', '${MANAGER_NAME}', 'Manager', '${TEAM_1_ID}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;`);
// Staff in Team 2
sqlStatements.push(`INSERT INTO team_members (id, name, role, team_id, created_at, updated_at) VALUES ('${STAFF_ID}', '${STAFF_NAME}', 'Staff', '${TEAM_2_ID}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;`);

// 3. Customers
sqlStatements.push(`\n-- Insert Customers`);

for (let i = 0; i < 100; i++) {
    const customerId = crypto.randomUUID();
    const isTeam1 = Math.random() < 0.5;

    let assignedTeam, assignedMember;
    if (isTeam1) {
        assignedTeam = TEAM_1_ID;
        assignedMember = MANAGER_ID;
    } else {
        assignedTeam = TEAM_2_ID;
        assignedMember = STAFF_ID;
    }

    const createdAt = randomDate();

    const customer = {
        'id': customerId,
        'source': SOURCES[Math.floor(Math.random() * SOURCES.length)],
        'category': CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)],
        'status': STATUSES[Math.floor(Math.random() * STATUSES.length)],
        'name': generateKoreanName(),
        'birth_date': randomDate(1970, 2000).toISOString().split('T')[0],
        'phone': generatePhone(),
        'address': `서울시 ${['강남구', '서초구', '송파구', '마포구', '용산구'][Math.floor(Math.random() * 5)]}`,
        'existing_loan_amount': Math.floor(Math.random() * 100) * 1000000,
        'credit_score': Math.floor(Math.random() * 500) + 500,
        'job_title': JOB_TITLES[Math.floor(Math.random() * JOB_TITLES.length)],
        'salary': Math.floor(Math.random() * 70 + 30) * 1000000,
        'employment_tenure': `${Math.floor(Math.random() * 20) + 1}년`,
        'needed_amount': Math.floor(Math.random() * 190 + 10) * 1000000,
        'loan_purpose': LOAN_PURPOSES[Math.floor(Math.random() * LOAN_PURPOSES.length)],
        'has_overdue': Math.random() < 0.5,
        'has_license': Math.random() < 0.5,
        'has_insurance': Math.random() < 0.5,
        'has_credit_card': Math.random() < 0.5,
        'assigned_team_id': assignedTeam,
        'assigned_member_id': assignedMember,
        'is_duplicate': false,
        'original_id': null,
        'created_at': createdAt.toISOString(),
        'updated_at': createdAt.toISOString(),
    };

    // Sort keys to ensure consistency (optional but good for debugging)
    const keys = Object.keys(customer);
    const columns = keys.join(', ');
    const values = keys.map(k => escapeSql(customer[k])).join(', ');

    sqlStatements.push(`INSERT INTO customers (${columns}) VALUES (${values});`);
}

// Write to file
const outputFile = path.join(__dirname, 'migrations', '004_fake_data.sql');
fs.writeFileSync(outputFile, sqlStatements.join('\n'), 'utf8');

console.log(`Generated ${sqlStatements.length} SQL statements to ${outputFile}`);
