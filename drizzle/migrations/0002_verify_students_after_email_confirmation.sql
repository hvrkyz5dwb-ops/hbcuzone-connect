CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_domain text := lower(split_part(NEW.email, '@', 2));
  v_kind   text := COALESCE(NEW.raw_user_meta_data ->> 'account_type', 'student');
  v_confirmed boolean := NEW.email_confirmed_at IS NOT NULL;
  v_school public.schools;
BEGIN
  -- A school is only attached once the person has proven they own the address.
  IF v_kind <> 'business' AND v_confirmed THEN
    SELECT * INTO v_school FROM public.schools
      WHERE domain = v_domain AND is_active = true LIMIT 1;
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, year, major,
    school_id, school_name, school_domain, is_hbcu_student,
    verification_status, terms_accepted_at, account_type
  )
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'full_name',
    CASE WHEN v_kind = 'business' THEN NULL ELSE NEW.raw_user_meta_data ->> 'year' END,
    CASE WHEN v_kind = 'business' THEN NULL ELSE NEW.raw_user_meta_data ->> 'major' END,
    v_school.id,
    v_school.name,
    CASE WHEN v_school.id IS NOT NULL THEN v_domain ELSE NULL END,
    COALESCE(v_school.type = 'hbcu', false),
    CASE WHEN v_kind = 'business' THEN 'business'
         WHEN v_school.id IS NOT NULL THEN 'verified'
         ELSE 'pending' END,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN now() ELSE NULL END,
    CASE WHEN v_kind = 'business' THEN 'business' ELSE 'student' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

-- Let the confirmation handler (and only it) set the protected columns.
CREATE OR REPLACE FUNCTION public.profiles_guard_protected_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_setting('plugu.email_confirmation', true) = '1' THEN
    RETURN NEW;
  END IF;
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  NEW.school_id := OLD.school_id;
  NEW.school_name := OLD.school_name;
  NEW.school_domain := OLD.school_domain;
  NEW.is_hbcu_student := OLD.is_hbcu_student;
  NEW.verification_status := OLD.verification_status;
  NEW.is_suspended := OLD.is_suspended;
  NEW.suspended_reason := OLD.suspended_reason;
  NEW.suspended_at := OLD.suspended_at;
  NEW.completed_transactions := OLD.completed_transactions;
  NEW.rating_avg := OLD.rating_avg;
  NEW.rating_count := OLD.rating_count;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_user_email_confirmed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_domain text := lower(split_part(NEW.email, '@', 2));
  v_school public.schools;
BEGIN
  IF NEW.email_confirmed_at IS NULL OR OLD.email_confirmed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    SELECT * INTO v_school FROM public.schools
      WHERE domain = v_domain AND is_active = true LIMIT 1;
    IF v_school.id IS NOT NULL THEN
      PERFORM set_config('plugu.email_confirmation', '1', true);
      UPDATE public.profiles
         SET school_id = v_school.id,
             school_name = v_school.name,
             school_domain = v_domain,
             is_hbcu_student = COALESCE(v_school.type = 'hbcu', false),
             verification_status = 'verified'
       WHERE id = NEW.id
         AND account_type = 'student'
         AND verification_status = 'pending';
      PERFORM set_config('plugu.email_confirmation', '0', true);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Never block the confirmation itself; the profile simply stays pending.
    PERFORM set_config('plugu.email_confirmation', '0', true);
    RAISE WARNING 'handle_user_email_confirmed failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.handle_user_email_confirmed() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_email_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_confirmed();