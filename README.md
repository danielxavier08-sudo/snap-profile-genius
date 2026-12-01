# Recomendador Sempre Bem

Sistema web usado no atendimento de bioimpedância da Farmácia Sempre Bem. O atendente digita os
dados do exame (peso, massa muscular, gordura, IMC, água corporal e outros), junto com a idade e
o sexo do cliente, ou envia uma foto do relatório do aparelho e deixa o sistema preencher os
campos. A partir disso o app explica o que a medição mostra, sugere até 6 suplementos em ordem
de prioridade e guarda o histórico de cada cliente para acompanhar a evolução.

Endereço em produção: https://danielxavier08-sudo-snap-profile-genius.recomendador-sempre-bem.workers.dev

## O que o app faz

Atendimento

- Leitura da foto do relatório (InBody, Omron e parecidos) com IA, preenchendo os campos
  automaticamente. Também dá para digitar tudo à mão.
- Resumo em linguagem simples do que cada indicador mostra, com a faixa normal do aparelho.
- Até 6 suplementos por prioridade, ajustados pela faixa de idade (18 a 29, 30 a 44, 45 a 59 e
  60+) e pelo sexo. Cada sugestão traz o motivo, como age no corpo, como tomar, cuidados e
  alternativas equivalentes. Menores de 18 anos não recebem sugestões, e valores de risco
  (gordura visceral 15+ ou IMC 35+) geram um alerta para procurar médico ou nutricionista.
- Folha de resumo para entregar ao cliente, impressa pelo navegador em A4, com logo, dados do
  cliente, indicadores, variação desde a medição anterior e os suplementos em ordem.

Acompanhamento (com conta)

- Login por e-mail e senha. Cada cliente vê só os próprios dados.
- Perfil salvo (nome, idade, sexo, altura) e a frequência com que quer medir de novo: toda
  semana, a cada 15 dias ou todo mês. O app avisa a data sugerida da próxima medição.
- Histórico com gráfico de evolução de peso, gordura (% e kg) e massa muscular.
- Comparação de cada medição com a anterior, por exemplo "−2,0 kg de gordura" ou
  "+0,4 kg de músculo", em verde quando melhorou e em vermelho quando piorou.

Administração (em `/admin`)

- Disponível só para os e-mails cadastrados na tabela `admins` do banco, e apenas depois que o
  e-mail for confirmado.
- Números gerais: pessoas cadastradas, novos cadastros em 7 e 30 dias, usuários ativos,
  medições, visitantes únicos, acessos, recomendações geradas, fotos lidas e impressões.
  Recomendações feitas sem login também entram na conta.
- Gráficos de uso diário nos últimos 30 dias e de cadastros e medições por mês.
- Distribuição por faixa etária e sexo, médias atuais de peso, gordura, músculo e IMC, e
  quantos clientes reduziram gordura ou ganharam músculo.
- Ranking dos suplementos mais recomendados.
- Lista de clientes com busca e ordenação. A ficha de cada cliente permite editar o perfil, ver
  o gráfico de evolução e as comparações, imprimir o resumo de qualquer medição e apagar
  medições.

O registro de uso grava apenas o tipo do evento, a data e um identificador aleatório do
navegador. Nenhum dado pessoal vai para essa tabela.

## Tecnologias

- [TanStack Start](https://tanstack.com/start) (React), com rotas por arquivo em `src/routes/`
  e funções de servidor em `src/lib/*.functions.ts`.
- [Supabase](https://supabase.com) para login e banco de dados. O projeto usa o Supabase
  gerenciado pelo Lovable Cloud.
- Google Gemini para ler a foto do relatório (`lerRelatorio` em
  `src/lib/medicoes.functions.ts`). Se um modelo estiver sobrecarregado, o código tenta o
  próximo da lista.
- Tailwind CSS, componentes Radix UI e gráficos com Recharts (`src/components/ui/chart.tsx`).
- Hospedagem em Cloudflare Workers, com o preset `cloudflare` do Nitro.

## Rodando localmente

Precisa do Node.js 20 ou mais novo (ou do [Bun](https://bun.sh)).

```sh
git clone https://github.com/danielxavier08-sudo/snap-profile-genius.git
cd snap-profile-genius
cp .env.example .env    # preencha com as credenciais do Supabase e a chave do Gemini
npm install              # ou: bun install
npm run dev              # abre em http://localhost:8080
```

Variáveis do `.env`:

| Variável | Para que serve |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` | Cliente do Supabase no navegador. Entram no build. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID` | As mesmas credenciais, lidas pelo servidor. |
| `GEMINI_API_KEY` | Leitura da foto do relatório. Crie em https://aistudio.google.com/apikey. Sem ela, o resto do app funciona e só a leitura por foto fica desativada. |

A chave publicável do Supabase vai para o navegador, então não é segredo. A `GEMINI_API_KEY`
é secreta: fica só no `.env` (que o Git ignora) e nos secrets da Cloudflare.

Scripts: `dev`, `build`, `build:dev`, `preview`, `lint` e `format`.

## Publicando na Cloudflare

O build gera um Worker em `.output/`. Com o [Wrangler](https://developers.cloudflare.com/workers/wrangler/)
instalado e logado (`npx wrangler login`):

```sh
npm run build
npx wrangler deploy
```

As variáveis de produção ficam como secrets do Worker. Variáveis comuns seriam apagadas a cada
deploy, porque o build regera o `wrangler.json`. Para cadastrar ou trocar uma:

```sh
npx wrangler secret put GEMINI_API_KEY --name danielxavier08-sudo-snap-profile-genius
```

O push para o GitHub não publica sozinho na Cloudflare. Depois de cada push, rode o build e o
deploy acima.

## Banco de dados

As migrações ficam em `drizzle/migrations/`:

- `0000_perfis_e_medicoes.sql` cria as tabelas `perfis` e `medicoes`, com regras de acesso
  (RLS) que deixam cada usuário ler e alterar só os próprios registros.
- `0001_admin_e_eventos.sql` cria a tabela `admins`, a função `is_admin()`, as regras que dão
  acesso total ao administrador, as funções de estatística e a tabela `eventos`.

O banco é gerenciado pelo Lovable Cloud, e por isso as migrações são aplicadas pelo editor do
Lovable. Para adicionar outro administrador, inclua o e-mail na tabela `admins`. O link
"Admin" do cabeçalho usa a lista `EMAILS_ADMIN` em `src/components/Cabecalho.tsx`, só para
decidir quando mostrar o botão. Quem libera o acesso de fato é o banco.

## Estrutura do projeto

```
src/
  routes/                  páginas (index, auth, histórico e /admin)
  lib/                     regras de negócio, funções de servidor e estatísticas
  lib/repositories/        acesso às tabelas (padrão Repository)
  integrations/supabase/   cliente do Supabase e tipos do banco
  components/              gráfico de evolução, comparação, folha de impressão e UI
drizzle/                   schema e migrações do banco
public/                    logo e arquivos estáticos
```

## Como contribuir

O projeto também é editado pelo Lovable, que sincroniza com este repositório. Por isso não
reescreva o histórico já publicado (nada de `force push`, `rebase` ou `amend` em commits
enviados), e mantenha o `main` sempre funcionando. Detalhes em `AGENTS.md`.
