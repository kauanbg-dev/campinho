# Campinho

Lista do jogo semanal. Quem organiza cria o campinho, manda o código no grupo, e cada pessoa confirma no celular se vai. No fim da noite dá para anotar os gols, encerrar e ver o ranking.

O código é a chave do grupo: quem tem o link vê a lista. Quem entra com o nome mexe na lista, gols, coletes, times e vagas. Nome, lugar e horário ficam como foram criados. Não tem senha.

## Como usar

1. Cria o campinho com nome, lugar, dia, horário e o seu nome.
2. Copia o convite e manda no grupo.
3. Cada um abre o link, entra com o nome e toca em **Vou** ou **Não vou**. Toca num nome da lista para corrigir ou tirar.
4. Quem estiver na lista mexe em quase tudo. Nome, lugar e horário não mudam. Na aba Coletes sorteia quem lava; quem já lavou na rodada não sai de novo.
5. No fim, **Fechar o jogo** zera a lista e abre a próxima semana. Os gols ficam no ranking.

Tem um exemplo preenchido em `/exemplo`. Ele não salva nada.

No mesmo celular, o app lembra quem você é. Em outro aparelho, entra de novo com o mesmo código e um nome que ainda não está na lista.

## Como rodar

```bash
npm install
npm run dev
```

Abre em [http://127.0.0.1:3847](http://127.0.0.1:3847).

Os testes das datas e da lista ficam em `npm test`.

Sem banco configurado, os dados ficam na memória deste processo: somem quando o servidor reinicia. Com `DATABASE_URL`, o app usa Postgres e as migrações rodam no `npm run build`.

## GitHub e Vercel

Sem `DATABASE_URL` na Vercel o app “cria” a pelada e no próximo request some: cada função serverless nasce com memória vazia. Por isso aparece “não achei”.

1. No projeto na Vercel, abre **Storage** → **Create Database** → **Neon** (Postgres).
2. Aceita o plano e deixa a Vercel ligar `DATABASE_URL` em Production (e Preview, se aparecer). Preferência: Neon em **São Paulo (gru)** — o app já aponta as funções para `gru1`.
3. Em **Deployments**, abre o último deploy → **Redeploy** (sem cache, se tiver a opção). O `npm run build` roda as migrações.
4. Testa de novo em `campinn.vercel.app` (ou o domínio do projeto).
5. Depois de puxar este código no GitHub, faz um deploy novo pra edição ficar mais rápida (UI otimista + menos ida e volta no banco).
