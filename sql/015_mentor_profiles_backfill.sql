-- Give every user who already has the mentor role a default mentor profile. Run after 014.
-- Safe to re-run. Mentor matching only lists mentors with a profile; from now on the app
-- creates one when an admin adds the role. Existing profiles are left as they are.
insert into mentor_profiles (user_id)
select distinct user_id from user_roles where role = 'mentor'
on conflict (user_id) do nothing;
