import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Cabecalho } from "@/components/Cabecalho";
import { useSessao } from "@/hooks/useSessao";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Recomendador Sempre Bem" },
      {
        name: "description",
        content:
          "Crie sua conta para salvar o perfil e acompanhar suas medições de bioimpedância semana a semana.",
      },
      { property: "og:title", content: "Entrar — Recomendador Sempre Bem" },
      {
        property: "og:description",
        content: "Salve seu perfil e acompanhe a evolução das suas medições de bioimpedância.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Auth,
});

// Mensagens do Supabase Auth chegam em inglês; traduz as mais comuns.
function traduzirErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : "";
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("user already registered") || m.includes("already been registered"))
    return "Este e-mail já tem conta. Use “Já tenho conta” para entrar.";
  if (m.includes("weak") || m.includes("easy to guess") || m.includes("pwned"))
    return "Essa senha é fraca ou já apareceu em vazamentos. Escolha outra com letras, números e símbolos.";
  if (m.includes("password should be at least")) return "A senha precisa ter pelo menos 6 caracteres.";
  if (m.includes("unable to validate email") || m.includes("invalid email")) return "E-mail inválido.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas seguidas. Aguarde um pouco e tente de novo.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Sem conexão com o servidor. Verifique a internet.";
  return msg || "Não foi possível continuar.";
}

// O Supabase só aceita o retorno do OAuth para URLs cadastradas em
// "Redirect URLs". Voltamos para /auth no mesmo endereço em que o app está
// rodando (localhost no dev, .workers.dev em produção); esta página detecta a
// sessão criada e segue para o histórico.
function urlDeRetorno() {
  return `${window.location.origin}/auth`;
}

async function googleHabilitado(): Promise<boolean | null> {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const chave = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !chave) return null;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: chave } });
    if (!r.ok) return null;
    const json = (await r.json()) as { external?: Record<string, boolean> };
    return Boolean(json.external?.["google"]);
  } catch {
    return null;
  }
}

function GoogleIcone() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

function Auth() {
  const navigate = useNavigate();
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [indoGoogle, setIndoGoogle] = useState(false);
  const { usuario } = useSessao();

  // Retorno do Google: o cliente Supabase lê o token da URL e cria a sessão;
  // assim que ela existir, segue para o histórico.
  useEffect(() => {
    if (usuario) navigate({ to: "/historico", replace: true });
  }, [usuario, navigate]);

  // Se o Google devolveu um erro (ex.: o usuário cancelou), mostra a mensagem.
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, "") || window.location.search);
    const descricao = params.get("error_description");
    if (descricao) {
      setErro(
        params.get("error") === "access_denied"
          ? "Login com Google cancelado."
          : `Não foi possível entrar com o Google: ${descricao.replace(/\+/g, " ")}`,
      );
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const entrarComGoogle = async () => {
    setErro(null);
    setAviso(null);
    setIndoGoogle(true);
    try {
      // Evita mandar o usuário para uma página de erro do servidor enquanto o
      // provedor Google ainda não foi habilitado no backend.
      if ((await googleHabilitado()) === false) {
        setAviso("O login com Google ainda não está disponível. Por enquanto, entre com e-mail e senha.");
        setIndoGoogle(false);
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: urlDeRetorno() },
      });
      if (error) throw error;
      // O navegador vai para o Google; mantém o botão em "Abrindo o Google…".
    } catch (e) {
      setErro(traduzirErro(e));
      setIndoGoogle(false);
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    setEnviando(true);
    try {
      if (modo === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: window.location.origin, data: { nome } },
        });
        if (error) throw error;
        if (!data.session) {
          setAviso("Conta criada. Confirme o e-mail que enviamos para começar a salvar suas medições.");
          return;
        }
        navigate({ to: "/historico" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        navigate({ to: "/historico" });
      }
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Cabecalho />
      <main className="mx-auto max-w-[560px] bg-surface px-4 pb-16 sm:my-6 sm:rounded-xl sm:border sm:border-border sm:px-8 sm:shadow-sm">
        <section className="animate-rise pb-5 pt-7">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
            Acompanhamento
          </div>
          <h1 className="text-balance font-display text-[34px] leading-tight text-primary">
            {modo === "entrar" ? "Entrar na conta" : "Criar conta"}
          </h1>
          <p className="mt-3 max-w-[34ch] text-pretty text-[13px] leading-relaxed text-muted-foreground">
            Seu perfil fica salvo e cada nova bioimpedância entra no histórico — ideal para repetir toda
            semana ou todo mês.
          </p>
        </section>

        <form onSubmit={enviar} className="space-y-3">
          {modo === "criar" ? (
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-medium">Nome</span>
              <input className="field" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
          ) : null}
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium">E-mail</span>
            <input
              type="email"
              required
              autoComplete="email"
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium">Senha</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={modo === "criar" ? "new-password" : "current-password"}
              className="field"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </label>

          {erro ? (
            <p className="rounded-xl bg-danger p-3 text-[12px] text-danger-foreground">{erro}</p>
          ) : null}
          {aviso ? (
            <p className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-[12px] text-primary">
              {aviso}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={enviando}
            className="h-14 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-md transition-colors hover:bg-accent active:translate-y-0.5 disabled:opacity-60"
          >
            {enviando ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          ou
          <span className="h-px flex-1 bg-border" />
        </div>

        <button
          type="button"
          onClick={() => void entrarComGoogle()}
          disabled={indoGoogle || enviando}
          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-surface text-[14px] font-semibold text-foreground shadow-sm transition-colors hover:bg-secondary disabled:opacity-60"
        >
          <GoogleIcone />
          {indoGoogle ? "Abrindo o Google…" : "Entrar com Google"}
        </button>

        <button
          type="button"
          onClick={() => {
            setModo(modo === "entrar" ? "criar" : "entrar");
            setErro(null);
            setAviso(null);
          }}
          className="mt-4 w-full font-mono text-[10px] uppercase tracking-[0.16em] text-primary"
        >
          {modo === "entrar" ? "Ainda não tenho conta" : "Já tenho conta"}
        </button>

        <Link
          to="/"
          className="mt-8 block text-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
        >
          Voltar ao recomendador
        </Link>
      </main>
    </div>
  );
}
