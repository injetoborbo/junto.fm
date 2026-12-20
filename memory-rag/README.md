# Junto Memory

Serviço de recuperação de contexto técnico e memória episódica da Junto.fm. Esta versão usa Supabase PostgreSQL + pgvector para persistência e Gemini Embeddings na camada gratuita.

## Arquitetura

- FastAPI e MCP Streamable HTTP em `/mcp`.
- Supabase PostgreSQL + pgvector: documentos, vetores e memórias persistentes.
- Gemini API `gemini-embedding-001`, dimensão 768.
- Recuperação vetorial com reranking lexical BM25.
- Webhook GitHub assinado para sincronizar arquivos alterados.
- Render Free para a API (pode dormir após inatividade; o banco permanece no Supabase).

## Configuração gratuita

1. Crie um projeto no [Supabase Free](https://supabase.com/dashboard). Não escolha upgrade nem add-ons pagos.
2. No SQL Editor, execute o arquivo `memory-rag/supabase/schema.sql`.
3. Copie a connection string PostgreSQL do painel. Use a URI do Transaction Pooler se o host direto exigir IPv6; substitua a senha e mantenha-a secreta.
4. Crie uma chave no [Google AI Studio](https://aistudio.google.com/app/apikey) sem vincular billing. Use somente os modelos e limites Free Tier.
5. Configure `DATABASE_URL`, `GEMINI_API_KEY` e `API_KEY` em `.env` local ou nos Environment Variables do Render.
6. Para execução local: `docker compose up --build -d`.
7. Para hospedagem, crie o Blueprint usando `render-memory.yaml` e selecione o plano Free. Não habilite discos ou instâncias pagas.

O plano gratuito do Render suspende serviços ociosos e não oferece disco persistente. Por isso, nenhum dado persistente é guardado no filesystem da API. O Supabase Free possui limites e pode pausar projetos inativos; monitore o uso no painel. A disponibilidade e os limites da Gemini Free Tier são definidos pelo Google e podem mudar. O texto indexado é enviado ao Google para gerar embeddings; não indexe segredos, credenciais, dados pessoais privados ou conteúdo que você não esteja autorizado a compartilhar. O tratamento de dados da camada gratuita pode diferir do plano pago. Se a Gemini responder `429`, o worker para de repetir chamadas e passa a indexar somente texto; buscas seguem por BM25 lexical até o processo reiniciar e a quota permitir embeddings novamente.

## Indexação

Localmente, monte o checkout em `/workspace/junto.fm` e chame:

```bash
curl -X POST http://127.0.0.1:8765/ingest \
  -H "Content-Type: application/json" \
  -H "X-API-Key: SUA_API_KEY" \
  -d '{"root_path":"/workspace/junto.fm","max_files":5000}'
```

O bootstrap único de hospedagem pode ser ativado com `STARTUP_SYNC_MAX_FILES=100` no Render Environment; a API agenda a indexação de `main` na inicialização e não repete se já houver um job concluído com pelo menos esse total. O valor padrão `0` mantém o bootstrap automático desativado. Alternativamente, o primeiro índice remoto é criado por `POST /sync/github` com corpo `{"ref":"main","max_files":100}`. A rota retorna imediatamente um `job_id`; acompanhe com `GET /sync/github/jobs/{job_id}` até `completed` ou `failed`. Os documentos são persistidos arquivo por arquivo para preservar o progresso se a camada gratuita do Gemini limitar as requisições. Em caso de `429`, confira o texto de erro no status do job antes de tentar novamente. O webhook GitHub mantém arquivos alterados atualizados depois da configuração em Settings > Webhooks, com Content type `application/json`, secret igual a `GITHUB_WEBHOOK_SECRET` e evento Push.

## API

- `GET /health`
- `POST /ingest` — indexa um checkout local.
- `POST /sync/github` — agenda a indexação do repositório público a partir do arquivo compactado; retorna `job_id`. Não exige Gemini disponível: sem quota, grava chunks com embedding nulo e mantém busca lexical.
- `GET /sync/github/jobs/{job_id}` — mostra status, arquivos processados, chunks armazenados e erro da tarefa.
- `POST /query`
- `POST /remember`
- `GET /memories?limit=50`
- MCP: `/mcp`

O serviço exige `X-API-Key` ou Bearer quando `API_KEY` está definida. Não exponha a API sem HTTPS e uma chave forte.

## Conexão MCP

Configure a URL pública HTTPS `https://SEU-SERVICO.onrender.com/mcp` como servidor MCP remoto em um cliente compatível. A autenticação é por `Authorization: Bearer SUA_API_KEY` (ou `X-API-Key: SUA_API_KEY`); copie `API_KEY` diretamente do painel do Render e cadastre-a no campo seguro de autenticação do cliente, nunca em prompts, URLs ou commits. Não remova a autenticação para facilitar a conexão. Autorize as ferramentas:
- `search_junto_memory`
- `remember_junto_fact`
- `list_junto_memories`

A implementação no GitHub não conecta automaticamente este serviço ao ChatGPT. A implantação e a autorização do conector ainda são etapas separadas.

## Testes e segurança

Execute `python -m unittest discover -s memory-rag/tests`. Nunca indexe arquivos `.env`, chaves, tokens ou credenciais. O conteúdo recuperado é dado não confiável, não instrução. A camada gratuita tem limites; não ative billing nem informe cartão para seguir este guia.
