import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { perfilVazio, type Perfil } from "@/lib/bioimpedancia";
import type { MedicaoSalva, PerfilSalvo } from "@/lib/medicoes.functions";

type Cliente = SupabaseClient<Database>;

export type UsuarioAdmin = {
  id: string;
  email: string;
  cadastrado_em: string;
  ultimo_acesso: string | null;
  email_confirmado: boolean;
};

export type PerfilAdmin = PerfilSalvo & { id: string };

export type MedicaoAdmin = MedicaoSalva & { user_id: string };

export type EventoDia = { dia: string; tipo: string; total: number; visitantes: number };

export type PainelAdmin = {
  usuarios: UsuarioAdmin[];
  perfis: PerfilAdmin[];
  medicoes: MedicaoAdmin[];
  eventos: EventoDia[];
  visitantes30: number | null;
  visitantes7: number | null;
  estatisticasDisponiveis: boolean;
};

/** Verifica no banco se o usuário logado é administrador. */
async function ehAdmin(supabase: Cliente): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) return false; // função ainda não criada ou sem permissão
  return data === true;
}

async function exigirAdmin(supabase: Cliente) {
  if (!(await ehAdmin(supabase))) throw new Error("Acesso restrito ao administrador.");
}

/** O PostgREST devolve no máximo ~1000 linhas por vez; busca em páginas. */
async function buscarTudo<T>(
  consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pagina = 1000,
  limite = 20000,
): Promise<T[]> {
  const todos: T[] = [];
  for (let de = 0; de < limite; de += pagina) {
    const { data, error } = await consulta(de, de + pagina - 1);
    if (error) throw new Error(error.message);
    todos.push(...(data ?? []));
    if (!data || data.length < pagina) break;
  }
  return todos;
}

function normalizarMedicao(m: {
  id: string;
  user_id: string;
  medido_em: string;
  dados: unknown;
  recomendacoes: unknown;
  observacoes: string | null;
}): MedicaoAdmin {
  return {
    id: m.id,
    user_id: m.user_id,
    medido_em: m.medido_em,
    dados: { ...perfilVazio, ...((m.dados as Partial<Perfil>) ?? {}) },
    recomendacoes: Array.isArray(m.recomendacoes) ? (m.recomendacoes as MedicaoSalva["recomendacoes"]) : [],
    observacoes: m.observacoes,
  };
}

export const verificarAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({ admin: await ehAdmin(context.supabase) }));

export const carregarPainelAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PainelAdmin> => {
    const supabase = context.supabase;
    await exigirAdmin(supabase);

    const [usuarios, perfis, medicoes, eventos, v30, v7] = await Promise.all([
      supabase.rpc("admin_listar_usuarios"),
      buscarTudo((de, ate) =>
        supabase.from("perfis").select("id, nome, idade, sexo, altura, cadencia").range(de, ate),
      ),
      buscarTudo((de, ate) =>
        supabase
          .from("medicoes")
          .select("id, user_id, medido_em, dados, recomendacoes, observacoes")
          .order("medido_em", { ascending: false })
          .range(de, ate),
      ),
      supabase.rpc("admin_eventos_por_dia", { dias: 90 }),
      supabase.rpc("admin_visitantes_unicos", { dias: 30 }),
      supabase.rpc("admin_visitantes_unicos", { dias: 7 }),
    ]);

    if (usuarios.error) throw new Error(usuarios.error.message);

    return {
      usuarios: (usuarios.data ?? []) as UsuarioAdmin[],
      perfis: perfis as PerfilAdmin[],
      medicoes: medicoes.map(normalizarMedicao),
      eventos: ((eventos.data ?? []) as EventoDia[]).map((e) => ({
        ...e,
        total: Number(e.total),
        visitantes: Number(e.visitantes),
      })),
      visitantes30: v30.error ? null : Number(v30.data),
      visitantes7: v7.error ? null : Number(v7.data),
      estatisticasDisponiveis: !eventos.error,
    };
  });

export const carregarClienteAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => {
    if (!data?.userId) throw new Error("cliente obrigatório");
    return data;
  })
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    await exigirAdmin(supabase);

    const [usuarios, perfil, medicoes] = await Promise.all([
      supabase.rpc("admin_listar_usuarios"),
      supabase
        .from("perfis")
        .select("id, nome, idade, sexo, altura, cadencia")
        .eq("id", data.userId)
        .maybeSingle(),
      supabase
        .from("medicoes")
        .select("id, user_id, medido_em, dados, recomendacoes, observacoes")
        .eq("user_id", data.userId)
        .order("medido_em", { ascending: false })
        .limit(500),
    ]);
    if (perfil.error) throw new Error(perfil.error.message);
    if (medicoes.error) throw new Error(medicoes.error.message);

    const usuario = ((usuarios.data ?? []) as UsuarioAdmin[]).find((u) => u.id === data.userId) ?? null;
    return {
      usuario,
      perfil: (perfil.data ?? null) as PerfilAdmin | null,
      medicoes: (medicoes.data ?? []).map(normalizarMedicao),
    };
  });

export const salvarPerfilAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; perfil: Partial<PerfilSalvo> }) => {
    if (!data?.userId) throw new Error("cliente obrigatório");
    return data;
  })
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    await exigirAdmin(supabase);
    const p = data.perfil;
    const registro: Database["public"]["Tables"]["perfis"]["Insert"] = {
      id: data.userId,
      updated_at: new Date().toISOString(),
    };
    if (p.nome !== undefined) registro.nome = p.nome;
    if (p.idade !== undefined) registro.idade = p.idade;
    if (p.sexo !== undefined) registro.sexo = p.sexo === "masculino" ? "masculino" : "feminino";
    if (p.altura !== undefined) registro.altura = p.altura;
    if (p.cadencia !== undefined) registro.cadencia = p.cadencia;
    const { error } = await supabase.from("perfis").upsert(registro);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirMedicaoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("medição obrigatória");
    return data;
  })
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    await exigirAdmin(supabase);
    const { error } = await supabase.from("medicoes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
