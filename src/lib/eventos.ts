import { supabase } from "@/integrations/supabase/client";

export type TipoEvento = "acesso" | "recomendacao" | "leitura_foto" | "impressao" | "cadastro";

const CHAVE_VISITANTE = "sb-visitante";
const CHAVE_ACESSO = "sb-acesso-registrado";

/** Identificador anônimo e aleatório do navegador (não contém dados pessoais). */
function visitante(): string | null {
  try {
    let id = localStorage.getItem(CHAVE_VISITANTE);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(CHAVE_VISITANTE, id);
    }
    return id;
  } catch {
    return null;
  }
}

/**
 * Registra um evento de uso para as estatísticas do administrador.
 * Nunca interrompe o app: qualquer falha (sem internet, tabela ainda não criada)
 * é ignorada.
 */
export async function registrarEvento(tipo: TipoEvento) {
  if (typeof window === "undefined") return;
  try {
    const { data } = await supabase.auth.getSession();
    await supabase.from("eventos").insert({
      tipo,
      visitante: visitante(),
      user_id: data.session?.user.id ?? null,
    });
  } catch {
    // estatística é opcional
  }
}

/** Registra um "acesso" por sessão do navegador (não a cada troca de página). */
export function registrarAcesso() {
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem(CHAVE_ACESSO)) return;
    sessionStorage.setItem(CHAVE_ACESSO, "1");
  } catch {
    // segue e registra mesmo assim
  }
  void registrarEvento("acesso");
}
