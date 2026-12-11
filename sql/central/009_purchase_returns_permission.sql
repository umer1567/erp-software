-- Register Purchase Returns in the central User Rights system.
-- Existing permissions for SUB_ADMIN and USER are not changed.

INSERT INTO public.permissions (
    permission_key,
    permission_name,
    module,
    description
)
VALUES (
    'purchase_returns',
    'Purchase Returns',
    'Purchases',
    'View and create purchase returns against approved purchase invoices.'
)
ON CONFLICT (permission_key) DO NOTHING;

-- Grant full access only to the global system ADMIN role.
INSERT INTO public.role_permissions (
    role_id,
    permission_id,
    can_view,
    can_create,
    can_update,
    can_delete
)
SELECT
    r.role_id,
    p.permission_id,
    TRUE,
    TRUE,
    TRUE,
    TRUE
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.company_id IS NULL
  AND r.is_system_role = TRUE
  AND UPPER(r.role_name) = 'ADMIN'
  AND p.permission_key = 'purchase_returns'
ON CONFLICT (role_id, permission_id)
DO UPDATE SET
    can_view = TRUE,
    can_create = TRUE,
    can_update = TRUE,
    can_delete = TRUE,
    updated_at = CURRENT_TIMESTAMP;