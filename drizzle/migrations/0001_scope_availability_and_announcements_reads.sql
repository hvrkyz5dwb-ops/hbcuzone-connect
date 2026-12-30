DROP POLICY IF EXISTS "availability_read_authenticated" ON public.seller_availability;
CREATE POLICY "availability_read_authenticated"
  ON public.seller_availability
  FOR SELECT
  TO authenticated
  USING (
    is_active = true
    AND (available_until IS NULL OR available_until > now())
  );

DROP POLICY IF EXISTS "announcements readable" ON public.org_announcements;
CREATE POLICY "announcements readable"
  ON public.org_announcements
  FOR SELECT
  TO authenticated
  USING (
    author_user_id = (select auth.uid())
    OR public.has_role((select auth.uid()), 'admin'::public.app_role)
    OR (
      EXISTS (
        SELECT 1
        FROM public.student_org_directory d
        WHERE d.id = org_announcements.org_id
      )
      AND NOT public.is_blocked_between((select auth.uid()), author_user_id)
    )
  );