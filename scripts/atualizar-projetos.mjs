// Gera o projetos.json do portfólio: lista de repositórios públicos + README de cada um.
// Roda no GitHub Actions (veja .github/workflows/atualizar.yml). Não precisa instalar nada: só Node 20+.
// Uso local:  node scripts/atualizar-projetos.mjs SEU_USUARIO
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NOMES_README = ['README.md', 'readme.md', 'README.MD', 'Readme.md'];
const LIMITE_README = 20000;
const TENTATIVAS = 3;
const CAMPOS = ['name', 'full_name', 'description', 'html_url', 'homepage', 'language', 'topics', 'pushed_at', 'stargazers_count', 'default_branch'];

const espera = ms => new Promise(r => setTimeout(r, ms));

// GET com nova tentativa em falha de rede ou erro 5xx. Devolve a resposta (inclusive 404); lança erro nos demais casos.
async function buscar(url, opts, { fetchFn, esperar, aceita404 = false }) {
  let erro;
  for (let i = 1; i <= TENTATIVAS; i++) {
    let r = null;
    try { r = await fetchFn(url, opts); } catch (e) { erro = new Error(`Falha de rede em ${url}: ${e.message}`); }
    if (r) {
      if (r.ok || (aceita404 && r.status === 404)) return r;
      erro = new Error(`O GitHub respondeu ${r.status} em ${url}`);
      if (r.status < 500) throw erro; // 403, 401 etc.: tentar de novo não adianta
    }
    if (i < TENTATIVAS) await esperar(1000 * i);
  }
  throw erro;
}

// Faz as tarefas em grupos pequenos, para não abrir dezenas de conexões de uma vez
async function emGrupos(itens, tamanho, fn) {
  const saida = [];
  for (let i = 0; i < itens.length; i += tamanho) saida.push(...await Promise.all(itens.slice(i, i + tamanho).map(fn)));
  return saida;
}

export async function gerar({ usuario, token = '', fetchFn = fetch, anterior = null, agora = new Date(), esperar = espera }) {
  if (!usuario) throw new Error('Faltou o nome de usuário do GitHub.');
  const ctx = { fetchFn, esperar };
  const cabecalho = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-atualizador', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) cabecalho.Authorization = 'Bearer ' + token; // só vai para a API, nunca para o raw

  // 1) lista de repositórios (100 por página)
  const todos = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const r = await buscar(`https://api.github.com/users/${encodeURIComponent(usuario)}/repos?per_page=100&sort=pushed&page=${pagina}`, { headers: cabecalho }, ctx);
    const lote = await r.json();
    todos.push(...lote);
    if (lote.length < 100) break;
  }
  const repos = todos.filter(r => !r.private && !r.fork && !r.archived).map(r => {
    const o = {}; for (const c of CAMPOS) o[c] = r[c] ?? (c === 'topics' ? [] : null);
    o.owner = { login: r.owner?.login || usuario };
    return o;
  });
  if (!repos.length) throw new Error('A API não devolveu nenhum repositório público; mantive o arquivo anterior.');

  // 2) README de cada um, pela branch padrão ('' = não tem)
  const textos = await emGrupos(repos, 5, async r => {
    for (const nome of NOMES_README) {
      const res = await buscar(`https://raw.githubusercontent.com/${r.full_name}/${r.default_branch || 'main'}/${nome}`, {}, { ...ctx, aceita404: true });
      if (res.ok) { const t = await res.text(); if (t.trim()) return t.slice(0, LIMITE_README); }
    }
    return '';
  });
  const readmes = {}; repos.forEach((r, i) => { readmes[r.name] = textos[i]; });

  const conteudo = { usuario, repos, readmes };
  const mudou = !anterior || JSON.stringify({ usuario: anterior.usuario, repos: anterior.repos, readmes: anterior.readmes }) !== JSON.stringify(conteudo);
  return { mudou, dados: { usuario, gerado_em: agora.toISOString(), repos, readmes } };
}

// ---- uso pela linha de comando / GitHub Actions ----
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const usuario = process.argv[2] || process.env.GITHUB_REPOSITORY_OWNER;
  const saida = process.env.SAIDA || 'projetos.json';
  let anterior = null;
  if (existsSync(saida)) { try { anterior = JSON.parse(readFileSync(saida, 'utf8')); } catch { /* arquivo quebrado: gera de novo */ } }
  try {
    const { mudou, dados } = await gerar({ usuario, token: process.env.GITHUB_TOKEN, anterior });
    if (mudou) { writeFileSync(saida, JSON.stringify(dados, null, 1) + '\n'); console.log(`${saida} atualizado: ${dados.repos.length} repositórios.`); }
    else console.log('Nada mudou desde a última vez; arquivo mantido.');
  } catch (e) { console.error('Não consegui atualizar:', e.message); process.exit(1); }
}
