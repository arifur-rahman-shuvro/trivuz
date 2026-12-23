-- A student may remove their own account and, by cascade, everything recorded about them.
create function public.delete_my_account(p_confirm text) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_confirm is distinct from 'DELETE' then raise exception 'Type DELETE to confirm'; end if;
  if public.is_admin() then raise exception 'An admin account cannot be deleted from the app'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
