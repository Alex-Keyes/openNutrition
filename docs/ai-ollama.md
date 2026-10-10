# AI meal photos with Ollama

Photo analysis is optional. Without it (`AI_PROVIDER=none`) the photo screen explains that it is not set up and
offers manual entry.

## How it works

1. The browser shrinks the photo and uploads it; the server decodes it with sharp, strips metadata,
   resizes to 1280 px and re-encodes JPEG.
2. The provider receives the image and a prompt asking for foods, search terms, a rough gram estimate and a
   confidence per food, and things it could not see. Ollama gets the JSON schema as `format` (structured output).
3. The answer is validated strictly (`src/modules/ai/schema.ts`). Extra fields such as calories make it fail;
   it is never repaired.
4. Each suggestion is matched against the local catalogue. The user picks matches, corrects grams, removes
   or adds foods, and saves. Entries are flagged as estimated. Nutrients come from the catalogue.
5. Photos are deleted right after analysis unless the user chooses a retention period (1, 7 or 30 days).

## Set up Ollama

```bash
# with Docker Compose
docker compose --profile ai up -d
docker compose exec ollama ollama pull qwen2.5vl:7b

# or on the host: https://ollama.com/download, then
ollama pull qwen2.5vl:7b
```

`.env`:

```
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://ollama:11434     # Compose service; http://localhost:11434 on the host
OLLAMA_MODEL=qwen2.5vl:7b
AI_TIMEOUT_MS=120000
```

Model choice (any Ollama model with vision works):

| Model | Notes |
| --- | --- |
| `qwen2.5vl:7b` | default; good food recognition, ~6 GB VRAM or a patient CPU |
| `qwen2.5vl:3b` | smaller machines |
| `gemma3:4b` / `gemma3:12b` | alternatives with vision |
| `llama3.2-vision:11b` | larger, slower on CPU |

On a CPU-only server an analysis can take a minute; raise `AI_TIMEOUT_MS` if needed. Settings shows the
provider and model, and whether it is reachable.

## Other providers

`AI_PROVIDER=openai-compatible` talks to any `/chat/completions` endpoint that accepts `image_url` parts
(vLLM, LM Studio, llama.cpp server, or a hosted API). Such endpoints are treated as third party: every user must
switch on "Send meal photos to the AI provider" in Settings before photos are sent, and the photo screen names
the provider. If you run Ollama on a machine you do not control, set `AI_IS_THIRD_PARTY=true` for the same
behaviour.

`AI_PROVIDER=mock` returns a canned answer and is meant for tests and demos only.
