# Recomendador Sempre Bem

Sistema web para apoiar o atendimento de bioimpedância na Farmácia Sempre Bem.
O atendente registra os dados do exame (peso, massa muscular, gordura, IMC,
água corporal etc.), junto com idade e sexo do cliente — digitando os valores
ou enviando uma foto do relatório — e o sistema calcula os indicadores,
sugere até 6 suplementos em ordem de prioridade e mantém o histórico de
medições de cada cliente ao longo do tempo.

## Funcionalidades

- Login do atendente e acesso restrito aos próprios clientes cadastrados.
- Cadastro e edição do perfil do cliente (nome, idade, sexo, altura, cadência
  de acompanhamento).
- Registro manual dos dados de bioimpedância ou extração automática a partir
  de foto do relatório.
- Cálculo de indicadores (IMC, idade corporal, gordura visceral etc.).
- Recomendação de até 6 suplementos, priorizados por faixa etária e pelos
  indicadores do cliente.
- Histórico de medições, com exclusão de registros.

## Stack

- [TanStack Start](https://tanstack.com/start) (React) com rotas baseadas em
  arquivos (`src/routes/`) e funções de servidor (`src/lib/*.functions.ts`).
- [Supabase](https://supabase.com) para autenticação e persistência
  (`src/integrations/supabase/`).
- Camada de repositório (`src/lib/repositories/`) isolando o acesso ao banco
  das funções de servidor.
- Tailwind CSS + componentes Radix UI (`src/components/`).

## Rodando localmente

Requer Node.js 20+ (ou [Bun](https://bun.sh)).

```sh
git clone <url-deste-repositório>
cd snap-profile-genius
cp .env.example .env   # preencha com as credenciais do seu projeto Supabase
npm install             # ou: bun install
npm run dev              # ou: bun dev
```

Scripts disponíveis: `dev`, `build`, `build:dev`, `preview`, `lint`, `format`.

## Estrutura do projeto

```
src/
  routes/                 páginas e pontos de entrada (file-based routing)
  lib/                    regras de negócio e funções de servidor
  lib/repositories/       acesso aos dados (padrão Repository)
  integrations/supabase/  autenticação e cliente Supabase
  components/             componentes de UI
drizzle/                  schema e migrações do banco
supabase/                 configuração do projeto Supabase
```
