# Production setup

Use supabase_store.sql followed by worker_shifts.sql for an empty Supabase project. The older supabase_setup.sql and supabase_schema.sql are incompatible with this backend. Do not run them together. The existing production project already has the store schema. The schema does not import local files or browser data.

Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (publishable key) at build time. Set SUPABASE_SECRET_KEY only on the server. Use the repository root on Vercel. Rebuild after changing variables. Configure business-logos for public reads and restrict writes to admin app metadata.

Create the owner in Supabase Auth. Verify ownership of their email and use the verified UUID in the SQL editor below. This transaction requires a confirmed email and rolls back on a duplicate profile.

    begin;
    with owner as (
      update auth.users
      set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
      where id = 'REPLACE_WITH_VERIFIED_OWNER_UUID'::uuid and email_confirmed_at is not null
      returning id
    )
    insert into public.profiles(id,username,name,role)
    select id,'admin','Store Owner','admin' from owner returning id;
    commit;

Confirm exactly one profile was created. Sign in as `admin` using the owner password. Keep the verified email for invitations and recovery. Add branches in Settings and staff in Workers. Staff use their own usernames and assigned passwords. Network access is required for checkout.

Run npm ci, npm ci --prefix client, npm test and npm run build with Node 24. Tests run Express with simulated Supabase endpoints. After deployment check /api/health, owner login, worker creation, branch isolation, a VAT sale, stock and a second-device refresh. Use a test branch and test inventory. Monitor query size as sales history grows because the current API reads entire collections.

Shifts use East Africa calendar days. Staff must start and end their own shifts. Signing out does not clock out. Overnight staff should end the old shift before midnight and start a new one the following day. Choose A4 for reports or the matching printer roll size for thermal documents. Use 100% scale, disable headers and footers, and set thermal margins to none.
