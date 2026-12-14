-- HR AND PAYROLL MODULE
-- Additive tenant migration. Existing accounting data is preserved.

CREATE SEQUENCE IF NOT EXISTS employee_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS salary_jv_seq START 1;

CREATE TABLE IF NOT EXISTS hr_departments (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_designations (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_shifts (
    id BIGSERIAL PRIMARY KEY,
    shift_name VARCHAR(150) NOT NULL,
    days VARCHAR(255) NOT NULL,
    time_in TIME NOT NULL,
    time_out TIME NOT NULL,
    late_in TIME,
    late_out TIME,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employees (
    id BIGSERIAL PRIMARY KEY,
    employee_number VARCHAR(50) UNIQUE DEFAULT
        ('EMP-' || LPAD(nextval('employee_number_seq')::TEXT, 5, '0')),
    name VARCHAR(255) NOT NULL,
    father_husband VARCHAR(255),
    hired_date DATE,
    birthdate DATE,
    gender VARCHAR(30),
    cnic VARCHAR(30),
    email VARCHAR(255),
    phone VARCHAR(50),
    city VARCHAR(150),
    address TEXT,
    designation VARCHAR(150),
    department VARCHAR(150) NOT NULL,
    employee_type VARCHAR(100),
    working_status VARCHAR(50) DEFAULT 'Working',
    basic_salary NUMERIC(14,2) DEFAULT 0,
    allowances NUMERIC(14,2) DEFAULT 0,
    deductions NUMERIC(14,2) DEFAULT 0,
    shift_id BIGINT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_attendance_days (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    employee_name VARCHAR(255),
    attendance_date DATE NOT NULL,
    status VARCHAR(50),
    in_time TIME,
    out_time TIME,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (employee_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS hr_leave_types (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_leave_applications (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    leave_type_id BIGINT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days NUMERIC(8,2) NOT NULL,
    reason TEXT,
    photo_path TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_advances (
    id BIGSERIAL PRIMARY KEY,
    transaction_no VARCHAR(50),
    status VARCHAR(30) DEFAULT 'PENDING',
    subsidiary VARCHAR(255),
    advance_date DATE,
    advance_type VARCHAR(100),
    location VARCHAR(255),
    bank_account VARCHAR(255),
    cheque_number VARCHAR(100),
    cheque_date DATE,
    due_date DATE,
    department VARCHAR(255),
    project VARCHAR(255),
    memo TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_advance_lines (
    id BIGSERIAL PRIMARY KEY,
    advance_id BIGINT NOT NULL,
    employee_name VARCHAR(255) NOT NULL,
    memo TEXT,
    amount NUMERIC(14,2) DEFAULT 0,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE employee_advance_lines ADD COLUMN IF NOT EXISTS per_month_amount NUMERIC(14,2) DEFAULT 0;

CREATE TABLE IF NOT EXISTS employee_loans (
    id BIGSERIAL PRIMARY KEY,
    transaction_no VARCHAR(50),
    status VARCHAR(30) DEFAULT 'PENDING',
    subsidiary VARCHAR(255),
    loan_date DATE,
    loan_type VARCHAR(100),
    location VARCHAR(255),
    bank_account VARCHAR(255),
    cheque_number VARCHAR(100),
    cheque_date DATE,
    deduction_start_date DATE,
    department VARCHAR(255),
    project VARCHAR(255),
    memo TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_loan_lines (
    id BIGSERIAL PRIMARY KEY,
    loan_id BIGINT NOT NULL,
    employee_name VARCHAR(255) NOT NULL,
    memo TEXT,
    total_loan_amount NUMERIC(14,2) DEFAULT 0,
    per_month_amount NUMERIC(14,2) DEFAULT 0,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_salary_jv (
    id BIGSERIAL PRIMARY KEY,
    jv_no VARCHAR(50) NOT NULL,
    employee_id BIGINT NOT NULL,
    employee_name VARCHAR(255) NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    jv_date DATE DEFAULT CURRENT_DATE,
    gross_amount NUMERIC(14,2) DEFAULT 0,
    loan_deduction NUMERIC(14,2) DEFAULT 0,
    advance_deduction NUMERIC(14,2) DEFAULT 0,
    net_amount NUMERIC(14,2) DEFAULT 0,
    narration TEXT,
    journal_id BIGINT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_payments (
    id BIGSERIAL PRIMARY KEY,
    transaction_number VARCHAR(40) UNIQUE,
    employee_id INTEGER NOT NULL,
    employee_name VARCHAR(255) NOT NULL,
    payment_date DATE NOT NULL,
    payment_type VARCHAR(30) NOT NULL,
    payment_mode VARCHAR(30) NOT NULL,
    bank_account VARCHAR(255),
    cheque_number VARCHAR(100),
    cheque_date DATE,
    department VARCHAR(255),
    project VARCHAR(255),
    amount NUMERIC(14,2) NOT NULL,
    reference_number VARCHAR(150),
    memo TEXT,
    status VARCHAR(30) DEFAULT 'PENDING',
    journal_id BIGINT UNIQUE,
    salary_jv_no TEXT,
    company_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE journal_entries
    ADD COLUMN IF NOT EXISTS reference_number VARCHAR(150),
    ADD COLUMN IF NOT EXISTS source VARCHAR(100);

ALTER TABLE journal_entry_lines
    ADD COLUMN IF NOT EXISTS employee_id INTEGER;

CREATE INDEX IF NOT EXISTS idx_employee_attendance_date
    ON employee_attendance_days (attendance_date, employee_id);

CREATE INDEX IF NOT EXISTS idx_employee_salary_jv_employee
    ON employee_salary_jv (employee_id, from_date, to_date);

CREATE INDEX IF NOT EXISTS idx_employee_salary_jv_number
    ON employee_salary_jv (jv_no);

CREATE INDEX IF NOT EXISTS idx_employee_advance_lines_advance
    ON employee_advance_lines (advance_id);

CREATE INDEX IF NOT EXISTS idx_employee_loan_lines_loan
    ON employee_loan_lines (loan_id);

CREATE INDEX IF NOT EXISTS idx_hr_leave_applications_employee
    ON hr_leave_applications (employee_id, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_hr_payments_employee
    ON hr_payments (employee_id, payment_type, status);

INSERT INTO hr_leave_types (name)
SELECT v.name
FROM (VALUES ('Casual Leave'), ('Sick Leave'), ('Annual Leave')) AS v(name)
WHERE NOT EXISTS (
    SELECT 1 FROM hr_leave_types t WHERE LOWER(t.name) = LOWER(v.name)
);

