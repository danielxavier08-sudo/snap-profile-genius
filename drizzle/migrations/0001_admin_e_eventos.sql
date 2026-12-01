-- Área do administrador + registro de uso do site.
--
-- Segurança:
--  * Administradores ficam na tabela public.admins (por e-mail).
--  * public.is_admin() só retorna true para o usuário logado cujo e-mail está em
--    admins E já foi confirmado (auth.users.email_confirmed_at não nulo), para que
--    ninguém vire admin só criando uma conta com o mesmo e-mail sem confirmá-lo.
--  * Clientes comuns continuam vendo apenas os próprios dados (políticas
--    existentes intactas); as políticas novas só somam acesso para admins.

-- 1) Administradores --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  email TEXT PRIMARY KEY,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.admins TO authenticated;
GRANT ALL ON public.admins TO service_role;

INSERT INTO public.admins (email) VALUES ('dnsx6656@gmail.com') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.admins a ON lower(a.email) = lower(u.email)
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- O admin pode ver a lista de admins; ninguém altera pela API.
CREATE POLICY "admins: admin le" ON public.admins FOR SELECT TO authenticated USING (public.is_admin());

-- 2) Admin acessa perfis e medições de todos ---------------------------------
CREATE POLICY "perfis: admin le" ON public.perfis FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "perfis: admin altera" ON public.perfis FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "perfis: admin cria" ON public.perfis FOR INSERT TO authenticated WITH CHECK (public.is_admin());

CREATE POLICY "medicoes: admin le" ON public.medicoes FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "medicoes: admin cria" ON public.medicoes FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "medicoes: admin altera" ON public.medicoes FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "medicoes: admin apaga" ON public.medicoes FOR DELETE TO authenticated USING (public.is_admin());

-- 3) Lista de usuários (dados de auth.users) — somente admin -----------------
CREATE OR REPLACE FUNCTION public.admin_listar_usuarios()
RETURNS TABLE (
  id UUID,
  email TEXT,
  cadastrado_em TIMESTAMPTZ,
  ultimo_acesso TIMESTAMPTZ,
  email_confirmado BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT u.id, u.email::TEXT, u.created_at, u.last_sign_in_at, (u.email_confirmed_at IS NOT NULL)
    FROM auth.users u
    ORDER BY u.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_listar_usuarios() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_listar_usuarios() TO authenticated;

-- 4) Eventos de uso (inclui visitantes sem login) -----------------------------
CREATE TABLE IF NOT EXISTS public.eventos (
  id BIGSERIAL PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('acesso', 'recomendacao', 'leitura_foto', 'impressao', 'cadastro')),
  visitante TEXT CHECK (visitante IS NULL OR length(visitante) <= 64),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eventos_tipo_data_idx ON public.eventos (tipo, criado_em DESC);

ALTER TABLE public.eventos ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.eventos TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.eventos_id_seq TO anon, authenticated;
GRANT SELECT ON public.eventos TO authenticated;
GRANT ALL ON public.eventos TO service_role;

-- Qualquer visitante registra eventos, mas só em seu próprio nome (ou anônimo).
CREATE POLICY "eventos: registrar" ON public.eventos FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
-- Só o admin lê.
CREATE POLICY "eventos: admin le" ON public.eventos FOR SELECT TO authenticated USING (public.is_admin());

-- 5) Estatísticas de uso agregadas por dia — somente admin ---------------------
CREATE OR REPLACE FUNCTION public.admin_eventos_por_dia(dias INTEGER DEFAULT 90)
RETURNS TABLE (dia DATE, tipo TEXT, total BIGINT, visitantes BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT (e.criado_em AT TIME ZONE 'America/Sao_Paulo')::DATE AS dia,
           e.tipo,
           count(*) AS total,
           count(DISTINCT coalesce(e.user_id::TEXT, e.visitante)) AS visitantes
    FROM public.eventos e
    WHERE e.criado_em >= now() - make_interval(days => greatest(dias, 1))
    GROUP BY 1, 2
    ORDER BY 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_eventos_por_dia(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_eventos_por_dia(INTEGER) TO authenticated;

-- Visitantes únicos no período (não dá para somar os únicos de cada dia).
CREATE OR REPLACE FUNCTION public.admin_visitantes_unicos(dias INTEGER DEFAULT 30)
RETURNS BIGINT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT count(DISTINCT coalesce(e.user_id::TEXT, e.visitante))
    FROM public.eventos e
    WHERE e.criado_em >= now() - make_interval(days => greatest(dias, 1))
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_visitantes_unicos(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_visitantes_unicos(INTEGER) TO authenticated;
