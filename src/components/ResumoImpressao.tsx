import type { Perfil } from "@/lib/bioimpedancia";
import { formatarNumero, formatarValor, indicadores, valorDe, variacoes } from "@/lib/indicadores";

const logoUrl = "/farmacia-sempre-bem-logo.png";

export type ItemResumo = {
  nome: string;
  categoria: string;
  prioridade: number;
  motivo: string;
  comoUsar?: string;
};

const rotuloPrioridade = (p: number) => (p === 1 ? "Alta" : p === 2 ? "Média" : "Manutenção");

function faixa(dados: Perfil, key: string) {
  const d = dados as unknown as Record<string, unknown>;
  const min = d[`${key}Min`];
  const max = d[`${key}Max`];
  if (typeof min === "number" && typeof max === "number") return `${formatarNumero(min)} – ${formatarNumero(max)}`;
  return "—";
}

/**
 * Folha de resumo para o cliente. Fica escondida na tela e só aparece na
 * impressão (o restante da página usa `print:hidden`).
 */
export function ResumoImpressao({
  nomeCliente,
  data,
  dados,
  anterior,
  recomendacoes,
}: {
  nomeCliente?: string | null;
  data: Date;
  dados: Perfil;
  anterior?: Perfil | null;
  recomendacoes: ItemResumo[];
}) {
  const ordenadas = [...recomendacoes].sort((a, b) => a.prioridade - b.prioridade);
  const linhas = indicadores
    .map((i) => ({ i, valor: valorDe(dados, i.key) }))
    .filter((l) => l.valor !== null);
  const mudancas = anterior ? variacoes(dados, anterior) : [];

  return (
    <div className="resumo-impressao hidden bg-white text-[11pt] leading-snug text-black print:block">
      <header className="flex items-center justify-between gap-4 border-b-2 border-[#0b3d91] pb-3">
        <div className="rounded-md bg-[#0b3d91] px-3 py-2">
          <img src={logoUrl} alt="Farmácia Sempre Bem" className="h-14 w-auto" />
        </div>
        <div className="text-right">
          <div className="text-[15pt] font-bold text-[#0b3d91]">Resumo da avaliação</div>
          <div className="text-[9.5pt] text-neutral-600">
            {data.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}
          </div>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-3 gap-2 text-[10pt]">
        <Campo rotulo="Cliente" valor={nomeCliente?.trim() || "—"} largo />
        <Campo rotulo="Idade" valor={dados.idade !== null ? `${dados.idade} anos` : "—"} />
        <Campo rotulo="Sexo" valor={dados.sexo === "masculino" ? "Masculino" : "Feminino"} />
        <Campo rotulo="Altura" valor={dados.altura !== null ? `${formatarNumero(dados.altura)} cm` : "—"} />
      </section>

      {linhas.length ? (
        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-1.5 text-[11pt] font-bold uppercase tracking-wide text-[#0b3d91]">Indicadores</h2>
          <table className="w-full border-collapse text-[10pt]">
            <thead>
              <tr className="border-b border-neutral-400 text-left">
                <th className="py-1 font-semibold">Indicador</th>
                <th className="py-1 text-right font-semibold">Valor</th>
                <th className="py-1 text-right font-semibold">Faixa normal</th>
                {mudancas.length ? <th className="py-1 text-right font-semibold">Vs. anterior</th> : null}
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ i, valor }) => {
                const v = mudancas.find((m) => m.indicador.key === i.key);
                return (
                  <tr key={i.key} className="border-b border-neutral-200">
                    <td className="py-1">{i.label}</td>
                    <td className="py-1 text-right font-mono">{formatarValor(valor, i.unidade)}</td>
                    <td className="py-1 text-right font-mono text-neutral-600">{faixa(dados, i.key)}</td>
                    {mudancas.length ? (
                      <td className="py-1 text-right font-mono">
                        {v ? `${v.delta > 0 ? "+" : v.delta < 0 ? "−" : ""}${formatarNumero(Math.abs(v.delta))} · ${v.tendencia === "melhorou" ? "melhorou" : v.tendencia === "piorou" ? "atenção" : "estável"}` : "—"}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="mt-5">
        <h2 className="mb-1.5 text-[11pt] font-bold uppercase tracking-wide text-[#0b3d91]">
          Suplementos sugeridos (por prioridade)
        </h2>
        {ordenadas.length ? (
          <ol className="space-y-2">
            {ordenadas.map((r, n) => (
              <li key={r.nome} className="flex break-inside-avoid gap-3 rounded border border-neutral-300 p-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0b3d91] text-[10pt] font-bold text-white">
                  {n + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold">
                    {r.nome}
                    <span className="ml-2 text-[8.5pt] font-normal uppercase tracking-wide text-neutral-600">
                      {r.categoria} · prioridade {rotuloPrioridade(r.prioridade)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10pt] text-neutral-800">{r.motivo}</p>
                  {r.comoUsar ? <p className="mt-0.5 text-[9.5pt] text-neutral-600">Como tomar: {r.comoUsar}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[10pt] text-neutral-600">Nenhum suplemento sugerido nesta avaliação.</p>
        )}
      </section>

      <footer className="mt-6 border-t border-neutral-300 pt-2 text-[8.5pt] text-neutral-600">
        Farmácia Sempre Bem · Sugestões baseadas em dados de bioimpedância e na idade. Não substituem a
        avaliação de nutricionista ou médico. Consulte um profissional antes de iniciar qualquer suplemento.
      </footer>
    </div>
  );
}

function Campo({ rotulo, valor, largo }: { rotulo: string; valor: string; largo?: boolean }) {
  return (
    <div className={`rounded border border-neutral-300 px-2 py-1.5 ${largo ? "col-span-3" : ""}`}>
      <div className="text-[8pt] uppercase tracking-wide text-neutral-500">{rotulo}</div>
      <div className="font-semibold">{valor}</div>
    </div>
  );
}
