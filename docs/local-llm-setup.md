# Local LLM Setup with Ollama

## Overview

Verseweaver supports using a local LLM (via Ollama) for story creation tasks, enhanced with Mem0 memory context. This provides cost savings, faster responses, and privacy for initial story generation.

## Installation

### 1. Install Ollama

Download and install Ollama from [ollama.ai](https://ollama.ai)

### 2. Pull Mistral 7B Model

```bash
ollama pull mistral:7b
```

This will download approximately 4GB. The model will be cached locally.

### 3. Verify Ollama is Running

```bash
ollama list
```

You should see `mistral:7b` in the list.

## Environment Configuration

Add the following to your `.env` file:

```env
# Local LLM Configuration (Ollama)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=mistral:7b
USE_LOCAL_LLM=true
```

### Configuration Options

- `OLLAMA_BASE_URL`: Ollama API endpoint (default: `http://localhost:11434`)
- `OLLAMA_MODEL`: Model to use (default: `mistral:7b`)
- `USE_LOCAL_LLM`: Enable local LLM for story creation (default: `false`)

## How It Works

### Story Creation Flow

1. **User initiates story creation** with master prompt
2. **System checks** if `USE_LOCAL_LLM=true` and Ollama is available
3. **Mem0 context retrieval**: Searches for character/story memories
4. **Local LLM generation**: Ollama generates story with Mem0 context
5. **Fallback**: If Ollama unavailable, falls back to Claude API

### GM Responses

GM responses continue to use external APIs (Claude) for high-quality, context-aware interactions.

## Architecture

```
Story Creation Request
  ↓
Check Ollama Available?
  ├─ Yes → Search Mem0 → Build Prompt → Ollama Generate → Store in Mem0
  └─ No → Use Claude API → Store in Mem0
```

## Troubleshooting

### Ollama Not Found

If you see warnings about Ollama not being available:

1. Verify Ollama is running: `ollama list`
2. Check `OLLAMA_BASE_URL` matches your Ollama instance
3. Ensure the model is pulled: `ollama pull mistral:7b`

### Fallback Behavior

If Ollama is unavailable, the system automatically falls back to Claude API. No errors will be shown to users - the fallback is seamless.

### Model Performance

- **Mistral 7B**: Good balance of quality and speed (~4GB RAM)
- **Llama 3.2 3B**: Faster, smaller (~2GB RAM), slightly lower quality
- **Llama 3.2 7B**: Better quality, slower (~4GB RAM)

To use a different model, change `OLLAMA_MODEL` in `.env` and pull the model:
```bash
ollama pull llama3.2:7b
```

## Disabling Local LLM

Set `USE_LOCAL_LLM=false` in `.env` to use external APIs for all story creation.

## Mem0 Integration

The local LLM is enhanced with Mem0 memory context:
- Character memories (past stories, relationships)
- Story context (previous events, NPCs, plot threads)
- Narrative continuity across sessions

This makes the local LLM much more capable by providing long-term memory it lacks.







