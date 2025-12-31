Local NLP Python API

- Endpoint: `POST /analyze`
- Body:
```
{
  "text": "string or [strings]",
  "categories": ["Service", "Lieferung", "..."],
  "return_magnitude": true
}
```
- Response: array of objects `{ text, sentiment (-1..1), magnitude?, category|null }`

Run locally:

```
cd python_api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8001
```

