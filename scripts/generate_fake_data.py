import uuid
import random
from datetime import datetime, timedelta

# Constants
TEAM_1_NAME = "1팀"
TEAM_2_NAME = "2팀"
MANAGER_NAME = "김팀장"
STAFF_NAME = "평사원"

TEAM_1_ID = str(uuid.uuid4())
TEAM_2_ID = str(uuid.uuid4())
MANAGER_ID = str(uuid.uuid4())
STAFF_ID = str(uuid.uuid4())

# Enum values from types.ts
CATEGORIES = ['신규고객', '기존고객', '사고자(블랙)', 'VIP']
STATUSES = ['가망고객', '진행중', '완료', '재통화', '부재', '취소']
SOURCES = ['웹사이트', '지인추천', '블로그', '전단지', '직접방문']
JOB_TITLES = ['직장인', '자영업자', '프리랜서', '무직', '공무원', '전문직']
LOAN_PURPOSES = ['생활자금', '사업자금', '전세자금', '대환대출', '주택구입']

def random_date(start_year=2024, end_year=2025):
    start = datetime(start_year, 1, 1)
    end = datetime(end_year, 12, 31)
    return start + timedelta(seconds=random.randint(0, int((end - start).total_seconds())))

def generate_phone():
    return f"010-{random.randint(1000, 9999)}-{random.randint(1000, 9999)}"

def generate_korean_name():
    last_names = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임']
    first_names = ['민수', '서준', '도윤', '예준', '시우', '하준', '지호', '지후', '준서', '준우',
                   '서연', '서윤', '지우', '서현', '하은', '민서', '지민', '채원', '수아', '지유']
    return random.choice(last_names) + random.choice(first_names)

def escape_sql(value):
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    return f"'{str(value)}'"

sql_statements = []

# 1. Teams
sql_statements.append(f"-- Insert Teams")
sql_statements.append(f"INSERT INTO teams (id, name, created_at, updated_at) VALUES ('{TEAM_1_ID}', '{TEAM_1_NAME}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;")
sql_statements.append(f"INSERT INTO teams (id, name, created_at, updated_at) VALUES ('{TEAM_2_ID}', '{TEAM_2_NAME}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;")

# 2. Members
sql_statements.append(f"\n-- Insert Members")
# Manager in Team 1
sql_statements.append(f"INSERT INTO team_members (id, name, role, team_id, created_at, updated_at) VALUES ('{MANAGER_ID}', '{MANAGER_NAME}', 'Manager', '{TEAM_1_ID}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;")
# Staff in Team 2
sql_statements.append(f"INSERT INTO team_members (id, name, role, team_id, created_at, updated_at) VALUES ('{STAFF_ID}', '{STAFF_NAME}', 'Staff', '{TEAM_2_ID}', NOW(), NOW()) ON CONFLICT (id) DO NOTHING;")

# 3. Customers
sql_statements.append(f"\n-- Insert Customers")

for _ in range(100):
    customer_id = str(uuid.uuid4())
    is_team_1 = random.choice([True, False])
    
    if is_team_1:
        assigned_team = TEAM_1_ID
        assigned_member = MANAGER_ID
    else:
        assigned_team = TEAM_2_ID
        assigned_member = STAFF_ID
        
    created_at = random_date()
        
    customer = {
        'id': customer_id,
        'source': random.choice(SOURCES),
        'category': random.choice(CATEGORIES),
        'status': random.choice(STATUSES),
        'name': generate_korean_name(),
        'birth_date': random_date(1970, 2000).strftime('%Y-%m-%d'),
        'phone': generate_phone(),
        'address': f"서울시 {random.choice(['강남구', '서초구', '송파구', '마포구', '용산구'])}",
        'existing_loan_amount': random.randint(0, 100) * 1000000,
        'credit_score': random.randint(500, 1000),
        'job_title': random.choice(JOB_TITLES),
        'salary': random.randint(30, 100) * 1000000,
        'employment_tenure': f"{random.randint(1, 20)}년",
        'needed_amount': random.randint(10, 200) * 1000000,
        'loan_purpose': random.choice(LOAN_PURPOSES),
        'has_overdue': random.choice([True, False]),
        'has_license': random.choice([True, False]),
        'has_insurance': random.choice([True, False]),
        'has_credit_card': random.choice([True, False]),
        'assigned_team_id': assigned_team,
        'assigned_member_id': assigned_member,
        'is_duplicate': False,
        'original_id': None,
        'created_at': created_at.isoformat(),
        'updated_at': created_at.isoformat(),
    }
    
    columns = ', '.join(customer.keys())
    values = ', '.join([escape_sql(v) for v in customer.values()])
    
    sql_statements.append(f"INSERT INTO customers ({columns}) VALUES ({values});")

# Write to file
output_file = "scripts/migrations/004_fake_data.sql"
with open(output_file, "w", encoding="utf-8") as f:
    f.write("\n".join(sql_statements))

print(f"Generated {len(sql_statements)} SQL statements to {output_file}")
