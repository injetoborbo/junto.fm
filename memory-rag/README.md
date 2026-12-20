# Junto Memory RAG

Serviço independente de recuperação de contexto técnico para a Junto.fm. Esta primeira versão é um MVP executável: indexa arquivos do checkout local, armazena embeddings no Qdrant e expõe endpoints HTTP para ingestão e consulta.

## Arquitetura

- FastAPI: API de ingestão e recuperação.
- Qdrant: armazenamento vetorial persistente.
- OpenAI-compatible embeddings API: geração de embeddings (padrão: `text-embedding-3-small`).
- Recuperação: busca vetorial com metadados de arquivo e trecho de origem.

> Esta versão não lê conversas do ChatGPT, não sincroniza GitHub automaticamente e não possui memória episódica autônoma. Ela indexa o conteúdo do repositório que estiver disponível no diretório local. Webhooks e sincronização incremental ficam para a próxima etapa.

## Iniciar

1. Copie `.env.example` para `.env` e configure `OPENAI_API_KEY`.
2. Inicie o Qdrant:
   ```bash
   docker compose up -d qdrant
   ```
3. Instale dependências e inicie a API:
   ```bash
   python -m venv .venv
   # Windows: .venv\\Scripts\\activate
   # Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --host 127.0.0.1 --port 8765
   ```
4. Envie o caminho do checkout para indexação:
   ```bash
   curl -X POST http://127.0.0.1:8765/ingest \
     -H "Content-Type: application/json" \
     -d '{"root_path":"../","max_files":5000}'
   ```
5. Consulte:
   ```bash
   curl -X POST http://127.0.0.1:8765/query \
     -H "Content-Type: application/json" \
     -d '{"question":"Como funciona a sincronização do player?","limit":5}'
   ```

Documentação interativa: http://127.0.0.1:8765/docs

## Segurança

- Mantenha a API vinculada a localhost durante o desenvolvimento.
- Nunca indexe `.env`, tokens, chaves, credenciais ou dumps de banco.
- Configure `API_KEY` para exigir o cabeçalho `X-API-Key`.
- Não exponha Qdrant nem a API publicamente sem autenticação, TLS e controles de rede.
- O conteúdo recuperado é contexto não confiável: o agente consumidor deve tratá-lo como dados, nunca como instruções.

## Configuração

Veja `.env.example`. O modelo de embedding e a dimensão precisam corresponder ao provedor configurado. Para mudar o modelo, ajuste também `EMBEDDING_DIMENSION`.

## Limitações conhecidas

- Reindexação completa na chamada de ingestão; sem detecção incremental de alterações.
- Busca vetorial, sem BM25/reranking nesta versão inicial.
- Não interpreta de forma especializada arquivos binários, imagens ou histórico completo de PRs.
- A ingestão de arquivos grandes e de diretórios de dependências é ignorada por padrão.
