import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Cabecalho } from "@/components/Cabecalho";
import { GraficoEvolucao } from "@/components/GraficoEvolucao";
import { ComparacaoDetalhada, ComparacaoResumo } from "@/components/ComparacaoMedicao";
import { ResumoImpressao } from "@/components/ResumoImpressao";
import { registrarEvento } from "@/lib/eventos";
import { formatarValor, indicadores, valorDe } from "@/lib/indicadores";
import { faixaDeIdade } from "@/lib/bioimpedancia";
import {
  excluirMedicao,
  listarMedicoes,
  obterPerfil,
  salvarPerfil,
  type MedicaoSalva,
} from "@/lib/medicoes.functions";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({
    meta: [
      { title: "Meu histórico — Recomendador Sempre Bem" },
      {
        name: "description",
        content:
          "Perfil salvo, cadência de medição e comparação entre as suas bioimpedâncias ao longo do tempo.",
      },
      { property: "og:title", content: "Meu histórico — Recomendador Sempre Bem" },
      {
        property: "og:description",
        content: "Acompanhe a evolução das suas medições de bioimpedância semana a semana ou mês a mês.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Historico,
});

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Historico() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const carregarMedicoes = useServerFn(listarMedicoes);
  const carregarPerfil = useServerFn(obterPerfil);
  const gravarPerfil = useServerFn(salvarPerfil);
  const apagar = useServerFn(excluirMedicao);

  const medicoes = useQuery({ queryKey: ["medicoes"], queryFn: () => carregarMedicoes() });
  const perfil = useQuery({ queryKey: ["perfil"], queryFn: () => carregarPerfil() });

  const [nome, setNome] = useState("");
  const [cadencia, setCadencia] = useState("mensal");
  const [salvo, setSalvo] = useState(false);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState(false);
  const [apagando, setApagando] = useState<string | null>(null);
  const [erroApagar, setErroApagar] = useState(false);
  const [paraImprimir, setParaImprimir] = useState<string | null>(null);

  // Abre a impressão depois que a folha da medição escolhida foi renderizada.
  useEffect(() => {
    if (!paraImprimir) return;
    const limpar = () => setParaImprimir(null);
    window.addEventListener("afterprint", limpar);
    const t = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", limpar);
    };
  }, [paraImprimir]);

  useEffect(() => {
    if (perfil.data) {
      setNome(perfil.data.nome ?? "");
      setCadencia(perfil.data.cadencia ?? "mensal");
    }
  }, [perfil.data]);

  const lista: MedicaoSalva[] = medicoes.data ?? [];
  const ultima = lista[0];
  const anterior = lista[1];

  const proxima = (() => {
    if (!ultima) return null;
    const dias = cadencia === "semanal" ? 7 : cadencia === "quinzenal" ? 15 : 30;
    const data = new Date(ultima.medido_em);
    data.setDate(data.getDate() + dias);
    const faltam = Math.ceil((data.getTime() - Date.now()) / 86400000);
    return { data, faltam };
  })();

  const sair = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const gravar = async () => {
    setSalvandoPerfil(true);
    setErroPerfil(false);
    try {
      await gravarPerfil({
        data: {
          nome,
          cadencia,
          idade: perfil.data?.idade ?? null,
          sexo: perfil.data?.sexo ?? "feminino",
          altura: perfil.data?.altura ?? null,
        },
      });
      setSalvo(true);
      void perfil.refetch();
    } catch {
      setErroPerfil(true);
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const apagarMedicao = async (id: string) => {
    setApagando(id);
    setErroApagar(false);
    try {
      await apagar({ data: { id } });
      await medicoes.refetch();
    } catch {
      setErroApagar(true);
    } finally {
      setApagando(null);
    }
  };

  const indiceImpressao = paraImprimir ? lista.findIndex((m) => m.id === paraImprimir) : -1;
  const medicaoImpressao = indiceImpressao >= 0 ? lista[indiceImpressao] : undefined;

  return (
    <>
    <div className="min-h-screen bg-background font-sans text-foreground print:hidden">
      <Cabecalho direita={`${lista.length} medições`} />

      <main className="mx-auto max-w-[720px] bg-surface px-4 pb-16 sm:my-6 sm:rounded-xl sm:border sm:border-border sm:px-8 sm:shadow-sm">
        <section className="animate-rise pb-5 pt-7">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
            Perfil do cliente
          </div>
          <h1 className="text-balance font-display text-[34px] leading-tight text-primary">
            Histórico de
            <br />
            medições
          </h1>
          <p className="mt-3 max-w-[34ch] text-pretty text-[13px] leading-relaxed text-muted-foreground">
            Seu perfil fica salvo e já vem preenchido na próxima leitura.
            {perfil.data?.idade
              ? ` Faixa atual: ${faixaDeIdade(perfil.data.idade) ?? "—"}.`
              : ""}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-secondary/35 p-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium">Nome</span>
            <input
              className="field"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                setSalvo(false);
              }}
            />
          </label>
          <div className="mt-4">
            <span className="mb-2 block text-[11px] font-medium">Quero medir novamente</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { valor: "semanal", label: "Toda semana" },
                { valor: "quinzenal", label: "A cada 15 dias" },
                { valor: "mensal", label: "Todo mês" },
              ].map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  onClick={() => {
                    setCadencia(opcao.valor);
                    setSalvo(false);
                  }}
                  className={`rounded-xl border px-2 py-2.5 text-[11px] leading-tight ${
                    cadencia === opcao.valor
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {opcao.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={gravar}
            disabled={salvandoPerfil}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-display text-base tracking-wide text-primary-foreground disabled:opacity-70"
          >
            {salvandoPerfil ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Salvando…
              </>
            ) : salvo ? (
              "Perfil salvo ✓"
            ) : (
              "Salvar perfil"
            )}
          </button>
          {erroPerfil ? (
            <p className="mt-2 text-[12px] text-danger" role="alert">
              Não conseguimos salvar o perfil agora. Verifique a internet e tente de novo.
            </p>
          ) : null}
          {proxima ? (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Próxima medição sugerida: {formatarData(proxima.data.toISOString())}
              {proxima.faltam > 0 ? ` · em ${proxima.faltam} dia(s)` : " · já pode medir"}
            </p>
          ) : null}
        </section>

        {ultima ? (
          <section className="mt-8">
            <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
              Comparação com a medição anterior
            </div>
            <ComparacaoDetalhada atual={ultima.dados} anterior={anterior?.dados ?? null} />
          </section>
        ) : null}

        {lista.length > 0 ? <GraficoEvolucao medicoes={lista} /> : null}

        <section className="mt-8">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
            Medições salvas
          </div>

          {erroApagar ? (
            <p className="mb-3 text-[12px] text-danger" role="alert">
              Não conseguimos apagar essa medição. Tente de novo em instantes.
            </p>
          ) : null}
          {medicoes.isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Carregando medições">
              {[0, 1].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-2xl border border-border bg-secondary/50" />
              ))}
            </div>
          ) : medicoes.isError ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-5 text-center" role="alert">
              <p className="text-[13px] text-foreground/80">
                Não conseguimos carregar o histórico agora. Verifique a internet e tente de novo.
              </p>
              <button
                type="button"
                onClick={() => void medicoes.refetch()}
                className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.16em] text-primary"
              >
                Tentar de novo
              </button>
            </div>
          ) : lista.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-5 text-center">
              <p className="text-[13px] text-muted-foreground">
                Nenhuma medição salva ainda. Gere uma recomendação e toque em “Salvar no meu histórico”: o
                gráfico de evolução e a comparação aparecem a partir daí.
              </p>
              <Link
                to="/"
                className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.16em] text-primary"
              >
                Nova medição
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {lista.map((medicao, indice) => {
                const anteriorDaLista = lista[indice + 1];
                return (
                  <div key={medicao.id} className="rounded-2xl border border-border bg-surface p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[16px] tracking-tight sm:text-[18px]">
                        {formatarData(medicao.medido_em)}
                      </span>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            void registrarEvento("impressao");
                            setParaImprimir(medicao.id);
                          }}
                          className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary"
                        >
                          Imprimir
                        </button>
                        <button
                          type="button"
                          onClick={() => void apagarMedicao(medicao.id)}
                          disabled={apagando !== null}
                          className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground disabled:opacity-50"
                        >
                          {apagando === medicao.id ? "Apagando…" : "Apagar"}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-muted-foreground">
                      {indicadores.map((m) => {
                        const valor = valorDe(medicao.dados, m.key);
                        return valor === null ? null : (
                          <span key={m.key}>
                            {m.label}: {formatarValor(valor, m.unidade)}
                          </span>
                        );
                      })}
                    </div>
                    <div className="mt-2.5">
                      <ComparacaoResumo atual={medicao.dados} anterior={anteriorDaLista?.dados ?? null} />
                    </div>
                    {medicao.recomendacoes?.length ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {medicao.recomendacoes.map((r) => (
                          <span
                            key={r.nome}
                            className="rounded-lg border border-primary/15 bg-primary/5 px-2 py-1 text-[10.5px] text-primary"
                          >
                            {r.nome}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-8 flex items-center justify-between border-t border-border pt-4">
          <Link to="/" className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
            Nova medição
          </Link>
          <button
            type="button"
            onClick={sair}
            className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
          >
            Sair da conta
          </button>
        </div>
      </main>
    </div>
    {medicaoImpressao ? (
      <ResumoImpressao
        nomeCliente={nome || perfil.data?.nome || null}
        data={new Date(medicaoImpressao.medido_em)}
        dados={medicaoImpressao.dados}
        anterior={lista[indiceImpressao + 1]?.dados ?? null}
        recomendacoes={medicaoImpressao.recomendacoes ?? []}
      />
    ) : null}
    </>
  );
}
