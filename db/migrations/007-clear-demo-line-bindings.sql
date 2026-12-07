-- Legacy demo seeds marked tenants as linked without a real LINE identity.
-- Match only that exact placeholder format; preserve every other binding.
UPDATE tenants
SET line_user_id = NULL,
    line_linked_at = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE line_user_id ~ '^U-demo-[0-9]{3}$';
