# Junto Memory

Serviço independente de recuperação de contexto técnico e memória episódica para a Junto.fm. O MVP oferece RAG vetorial com reranking lexical BM25, persistência de decisões/acontecimentos em SQLite e uma interface MCP para clientes de IA compatíveis.

## Arquitetura

- FastAPI: API HTTP de ingestão, consulta e escrita de memória.
- Qdrant: armazenamento vetorial persistente dos chunks do repositório.
- Embeddings: endpoint compatível com OpenAI (padrão `text-embedding-3-small`).
- Fusão híbrida: recuperação densa no Qdrant + reranking lexical BM25 dos candidatos.
- SQLite: memória episódica de decisões, bugs, resoluções e estado de trabalho.
- MCP Streamable HTTP: ferramentas `search_junto_memory`, `remember_junto_fact` e `list_junto_memories` no endpoint `/mcp`.

## Executar com Docker

1. Copie `.env.example` para `.env` e configure `OPENAI_API_KEY`.
2. Execute:
   ```bash
   docker compose up --build -d
   ```
3. Verifique:
   ```bash
   curl http://127.0.0.1:8765/health
   ```
4. Indexe o checkout montado no container:
   ```bash
   curl -X POST http://127.0.0.1:8765/ingest \
     -H "Content-Type: application/json" \
     -H "X-API-Key: SUA_API_KEY" \
     -d '{"root_path":"/workspace/junto.fm","max_files":5000}'
   ```
5. Consulte:
   ```bash
   curl -X POST http://127.0.0.1:8765/query \
     -H "Content-Type: application/json" \
     -H "X-API-Key: SUA_API_KEY" \
     -d '{"question":"Como funciona a sincronização do player?","limit":6}'
   ```

Documentação da API: http://127.0.0.1:8765/docs

## Deploy no Render

Existe um Blueprint isolado em `render-memory.yaml` para a API e o Qdrant, ambos com discos persistentes. Ele cria serviços separados e não altera o serviço principal `junto.fm`. Os dois serviços usam plano pago Starter para manter armazenamento persistente; o primeiro planejamento do Render solicitou informações de pagamento e não criou nem implantou os serviços. Aplique somente depois de revisar os custos no painel do Render e configurar `OPENAI_API_KEY`.

## Usar como MCP

O servidor MCP Streamable HTTP está em `http://HOST:8765/mcp`. Configure esse endereço como servidor MCP remoto em um cliente compatível. As ferramentas disponibilizadas são:

- `search_junto_memory(question, limit)`: pesquisa documentação/código e memórias episódicas.
- `remember_junto_fact(content, category, source, tags)`: grava uma memória persistente.
- `list_junto_memories(limit)`: lista memórias recentes.

Para conectar ao ChatGPT, o endpoint precisa estar acessível por HTTPS a partir da infraestrutura do ChatGPT e ser adicionado como conector/app MCP numa configuração que permita servidores MCP personalizados. Um endereço localhost não é acessível remotamente. Esta alteração no repositório, por si só, **não concede ao modelo desta conversa acesso automático**: é necessário hospedar o serviço, configurar a conexão MCP no produto/conta e autorizar o acesso. Não exponha o serviço sem HTTPS, autenticação e controles de rede.

## API

- `GET /health`
- `POST /ingest` — indexa arquivos de um checkout local.
- `POST /query` — busca híbrida e memórias episódicas relacionadas.
- `POST /remember` — grava uma memória.
- `GET /memories?limit=50` — lista memórias.

Se `API_KEY` estiver configurada, endpoints HTTP exigem `X-API-Key`. O endpoint MCP aceita `Authorization: Bearer` ou `X-API-Key`; o segredo é gerado pelo Blueprint. Não publique o serviço sem HTTPS e sem configurar o segredo.

## Segurança e limitações

- Nunca indexe `.env`, tokens, chaves, credenciais ou dumps de banco.
- Mantenha a API em localhost/rede privada durante desenvolvimento.
- O conteúdo recuperado é contexto não confiável: agentes devem tratá-lo como dados, nunca como instruções.
- Ingestão atualmente é executada manualmente; não há webhook GitHub nem indexação automática após cada commit.
- BM25 é aplicado aos candidatos vetoriais, não é ainda um índice lexical global independente.
- Memórias episódicas são recuperadas por sobreposição lexical simples; evolução futura pode adicionar embeddings, deduplicação semântica, expiração e auditoria.
- Teste com dados e credenciais reais antes de uso em produção.
