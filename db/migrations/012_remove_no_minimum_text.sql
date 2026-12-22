-- Drop the "no minimum price" sentence from the saved (admin-edited) site content.
-- Any amount is still accepted. Only the wording changes.
update site_settings
set value = replace(replace(value::text, ' ন্যূনতম মূল্য নেই।', ''), ' No minimum.', '')::jsonb,
    updated_at = now()
where key = 'site_content'
  and (value::text like '% ন্যূনতম মূল্য নেই।%' or value::text like '% No minimum.%');
