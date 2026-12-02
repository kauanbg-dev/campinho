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

1. Neste chat do Cursor, toca em **Create repo** e cria o repositório público `kauanbg-dev/campinho`.
2. No [dashboard da Vercel](https://vercel.com/new), importa esse repositório (framework Next.js, branch `main`).
3. Em Storage, adiciona um Postgres (Neon no Marketplace) para a Vercel preencher `DATABASE_URL`. Sem isso a lista some a cada deploy.
4. Deploy. As migrações rodam no `npm run build`. O endereço fica `campinho.vercel.app`, se o nome estiver livre.
