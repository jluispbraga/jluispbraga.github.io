# Portfólio automático

O site (`index.html`) mostra seus projetos do GitHub. Todo dia o GitHub Actions gera o `projetos.json` com a lista e os READMEs, e o site lê esse arquivo. Se o arquivo faltar ou tiver mais de 7 dias, o site consulta o GitHub ao vivo.

## Colocar no ar (uma vez)

1. No GitHub, crie o repositório **público** `jluispbraga.github.io`, vazio.
2. Envie para ele estes arquivos, mantendo as pastas:
   - `index.html`
   - `scripts/atualizar-projetos.mjs`
   - `.github/workflows/atualizar.yml`
   - Pela página do GitHub, a pasta `.github` costuma sumir no seu computador por ser oculta. Nesse caso use **Add file > Create new file**, digite `.github/workflows/atualizar.yml` no nome e cole o conteúdo.
3. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
4. Em **Actions**, abra **Atualizar projetos** e clique em **Run workflow** para gerar o primeiro `projetos.json` (ele também roda sozinho no primeiro envio).
5. Se o passo 4 der erro de permissão: **Settings > Actions > General > Workflow permissions** e marque **Read and write permissions**.

O site fica em https://jluispbraga.github.io

## Dia a dia (sem mexer no site)

- Projeto novo aparece sozinho se tiver descrição ou um README com texto.
- Tópico `portfolio` no repositório: vai para os destaques.
- Tópico `oculto` no repositório: some do site.
- Mudanças aparecem no dia seguinte, ou na hora se você rodar o workflow à mão.

As demais regras (nomes ocultos, destaques fixos, quantidade inicial) ficam no bloco `CFG` no começo do `index.html`.

## Se o GitHub parar de rodar o workflow

Repositórios públicos sem nenhuma atividade por 60 dias têm os agendamentos desligados. Qualquer alteração no repositório religa. Enquanto isso o site continua funcionando pela consulta ao vivo.
