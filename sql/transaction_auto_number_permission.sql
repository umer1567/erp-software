INSERT INTO permissions (
    permission_key,
    permission_name,
    module,
    description
)
VALUES (
    'transaction_auto_number',
    'Transaction Auto Number',
    'Administration',
    'Manage transaction auto number configurations'
)
ON CONFLICT (permission_key) DO NOTHING;