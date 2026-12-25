-- Run in the SQL editor. Every row should show ok = true. Read only.
select 'every table has row security' as check, count(*) = 0 as ok from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity
union all select 'signed-out visitors can run no function', count(*) = 0 from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
union all select 'signed-out visitors have no table access', count(*) = 0 from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'
union all select 'nobody signed in can truncate a table', count(*) = 0 from information_schema.role_table_grants where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'TRUNCATE'
union all select 'security definer functions pin search_path', count(*) = 0 from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and not coalesce(array_to_string(proconfig, ',') like '%search_path%', false)
union all select 'students cannot change their own role or rank block', count(*) = 0 from information_schema.column_privileges where table_schema = 'public' and table_name = 'profiles' and grantee = 'authenticated' and privilege_type = 'UPDATE' and column_name in ('role', 'suspended_at', 'ranking_blocked');
