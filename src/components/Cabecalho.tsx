import { Link } from "@tanstack/react-router";
import { useSessao } from "@/hooks/useSessao";
import { History, LogIn, ShieldCheck } from "lucide-react";
const logoUrl = "/farmacia-sempre-bem-logo.png";

// Só controla a exibição do link; o acesso real é verificado no banco (is_admin()).
const EMAILS_ADMIN = ["dnsx6656@gmail.com"];

export function Cabecalho({ direita }: { direita?: string }) {
  const { usuario } = useSessao();

  return (
    <>
      <div className="sticky top-0 z-40 bg-primary text-primary-foreground shadow-sm">
        <div className="mx-auto flex h-24 max-w-[720px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center" aria-label="Início — Farmácia Sempre Bem">
            <img src={logoUrl} alt="Farmácia Sempre Bem — sua saúde sempre em primeiro lugar" className="h-[76px] w-[230px] max-w-[62vw] object-contain object-left" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            {usuario?.email && EMAILS_ADMIN.includes(usuario.email.toLowerCase()) ? (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary-foreground/30 px-3 py-2 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground/10"
              >
                <ShieldCheck size={16} aria-hidden="true" /> Admin
              </Link>
            ) : null}
            {direita ? (
              <span className="hidden text-[11px] text-primary-foreground/70 sm:inline">{direita}</span>
            ) : null}
            <Link
              to={usuario ? "/historico" : "/auth"}
              className="inline-flex items-center gap-2 rounded-lg border border-primary-foreground/30 px-3 py-2 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground/10"
            >
              {usuario ? <History aria-hidden="true" /> : <LogIn aria-hidden="true" />}
              {usuario ? "Histórico" : "Entrar"}
            </Link>
          </div>
        </div>
      </div>
      <div className="border-b border-border bg-secondary">
        <div className="mx-auto flex max-w-[720px] items-start gap-2.5 px-4 py-2.5 sm:px-6">
          <span className="mt-px shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">Orientação</span>
          <p className="text-[11px] leading-snug text-secondary-foreground/80">
            Esta sugestão é baseada em dados de bioimpedância e na idade, e não substitui avaliação de
            nutricionista ou médico.
          </p>
        </div>
      </div>
    </>
  );
}
