-- Move malas saved by the app BEFORE you had an account (an anonymous account,
-- e.g. from the old Netlify site) into your real account. Run in Supabase → SQL Editor.

-- Step 1: list anonymous accounts that have history, newest first.
-- Pick the one(s) that are yours (compare the dates and counts with what you remember).
select u.id as anonymous_user_id,
       u.created_at,
       count(s.id) as malas,
       coalesce(sum(s.count), 0) as beads,
       max(s.ended_at) as last_mala
from auth.users u
join public.sessions s on s.user_id = u.id
where u.is_anonymous
group by u.id, u.created_at
order by last_mala desc;

-- Step 2: put your email and the anonymous id from step 1 below, then run this block.
-- (Sign in once in the app with that email first, so the account exists.)
do $$
declare
  real_id uuid := (select id from auth.users where email = 'YOUR-EMAIL@example.com');
  anon_id uuid := 'PASTE-ANONYMOUS-USER-ID-HERE';
begin
  if real_id is null then raise exception 'No account with that email. Sign in once in the app first.'; end if;
  update public.sessions set user_id = real_id where user_id = anon_id;
  update public.mantras  set user_id = real_id where user_id = anon_id;
  update public.images   set user_id = real_id where user_id = anon_id;
end $$;

-- Afterwards, open the app (or reload it) while signed in: the history appears.
