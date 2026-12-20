FROM python:3.12-slim
WORKDIR /srv/junto-memory
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
RUN useradd --create-home appuser && mkdir -p /srv/junto-memory/data && chown -R appuser:appuser /srv/junto-memory
USER appuser
EXPOSE 8765
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8765}"]
