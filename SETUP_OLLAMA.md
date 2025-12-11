# Quick Ollama Setup Guide

## Automatic Setup (Windows)

I've already configured your `.env` file. Now you just need to install Ollama:

### Step 1: Download & Install Ollama

1. Go to https://ollama.ai/download
2. Download the Windows installer
3. Run the installer (it will add Ollama to your PATH)

### Step 2: Pull the Model

Open PowerShell or Command Prompt and run:

```bash
ollama pull mistral:7b
```

This will download ~4GB. Wait for it to complete.

### Step 3: Verify Installation

```bash
ollama list
```

You should see `mistral:7b` in the list.

### Step 4: Test the Integration

1. Start your dev server: `npm run dev`
2. Create a new story
3. The system will automatically use Ollama if it's running, or fall back to Claude if not

## That's It!

The code is already configured. Once Ollama is installed and the model is pulled, story creation will automatically use the local LLM with Mem0 context enhancement.

## Troubleshooting

**Ollama not found?**
- Make sure Ollama is installed and in your PATH
- Restart your terminal after installation
- Try: `ollama serve` to start the server manually

**Model not found?**
- Run: `ollama pull mistral:7b`
- Check: `ollama list` to verify

**Want to disable local LLM?**
- Set `USE_LOCAL_LLM=false` in `.env`







