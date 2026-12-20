# Supabase database changes

Project: `qorvex` (region `eu-west-1`). The connected Supabase project already contained the core `profiles`, `organizations`, `memberships`, `exams`, and `attempts` tables plus the `publish_exam` and `exam_step` RPCs.

## Changes applied

### Organization self-service onboarding
Adds `public.create_organization(label text)`, which requires an authenticated user, validates the organization name, creates the organization and inserts the caller as its `admin` membership. Execution is revoked from `PUBLIC` and `anon`, and granted only to `authenticated`.

### Admin member assignment
Adds `public.add_member(tenant, member_email, assigned_role)`. Only an authenticated organization admin can attach an already-registered QORVEX account as a `teacher` or `student`. It does not create accounts or send invitations. `PUBLIC` and `anon` execution are revoked; only `authenticated` can call it.

### RPC permission hardening
Revokes `PUBLIC` and `anon` execution of `public.exam_step(uuid,jsonb,integer,boolean)` and `public.publish_exam(uuid,text,integer,jsonb)`. Both remain callable by `authenticated`; each function checks the caller's membership and role internally.

## Important security note
The three RPCs are intentionally `SECURITY DEFINER` because they perform controlled writes to tables whose direct client write privileges are not granted, including protected answer keys. They explicitly validate `auth.uid()` and authorization in the function body, and set an empty search path with schema-qualified object references. Supabase's security advisor still flags authenticated-callable SECURITY DEFINER functions for manual review; review their bodies before changing permissions or execution mode.

## Application contract
- Admin/teacher: create exams with `publish_exam`.
- Student: start, save, resume, and finish attempts with `exam_step`.
- Exam question JSON exposed to the client contains prompts and options only; answer keys stay in the private `qx.keys` table.
- The server computes the score. Client-submitted score values are never trusted.
- Membership and exam visibility are enforced by RLS.

## Deployment configuration
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the frontend deployment environment. Use only a publishable key in browser code; never put a service-role key in Vite variables or the repository.
