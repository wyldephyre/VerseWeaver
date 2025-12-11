# Ollama Integration Testing Guide

This guide explains how to test the Ollama (local LLM) integration using the automated test endpoints and UI.

## Quick Start

1. **Install Ollama** (if not already installed):
   ```bash
   # Download from https://ollama.ai/download
   # Then pull the model:
   ollama pull mistral:7b
   ```

2. **Verify Installation**:
   ```bash
   ollama list  # Should show mistral:7b
   ```

3. **Configure Environment** (`.env` file):
   ```env
   OLLAMA_BASE_URL=http://localhost:11434
   OLLAMA_MODEL=mistral:7b
   USE_LOCAL_LLM=true
   ANTHROPIC_API_KEY=sk-ant-...  # Required for fallback
   MEM0_API_KEY=m0-...  # Optional, for Mem0 context testing
   ```

4. **Start Development Server**:
   ```bash
   npm run dev
   ```

5. **Run Tests**:
   - Navigate to `/test` in your browser
   - Use the "Ollama Integration Testing" section
   - Or use the API endpoints directly (see below)

## Test Endpoints

All test endpoints are only available in development mode (return 404 in production).

### 1. Connectivity Test
**Endpoint**: `GET /api/test/ollama`

Tests:
- Environment configuration
- Direct Ollama API connection
- Provider initialization
- Provider selection for creative tasks
- Simple generation test

**Usage**:
```bash
curl http://localhost:3000/api/test/ollama
```

**Expected Response**:
```json
{
  "success": true,
  "results": {
    "environment": { "success": true, ... },
    "directApiConnection": { "success": true, "models": [...] },
    "providerInitialization": { "success": true, ... },
    "providerSelection": { "success": true, "selectedProvider": "ollama" },
    "generationTest": { "success": true, "responseTime": "2345ms" }
  },
  "summary": {
    "environmentConfigured": true,
    "ollamaApiAccessible": true,
    "providerInitialized": true,
    "providerSelectionWorking": true,
    "generationWorking": true,
    "allTestsPassed": true
  }
}
```

### 2. Fallback Test
**Endpoint**: `GET /api/test/ollama/fallback`

Tests:
- Provider selection with USE_LOCAL_LLM enabled
- Generation with fallback behavior
- Claude fallback availability

**Usage**:
```bash
curl http://localhost:3000/api/test/ollama/fallback
```

### 3. Story Creation Test
**Endpoint**: `POST /api/test/ollama/story-creation`

Tests:
- Mem0 context retrieval (if characterId provided)
- Prompt building with context
- Story generation with Ollama
- Mem0 memory storage

**Usage**:
```bash
curl -X POST http://localhost:3000/api/test/ollama/story-creation \
  -H "Content-Type: application/json" \
  -d '{
    "masterPrompt": "A story about exploring a derelict space station",
    "characterId": "your-character-id",
    "testMem0": true
  }'
```

**Parameters**:
- `masterPrompt` (string, optional): Story prompt to test
- `characterId` (string, optional): Character ID for Mem0 context
- `storyId` (string, optional): Story ID for continuing story context
- `testMem0` (boolean, optional): Whether to test Mem0 integration

### 4. Performance Test
**Endpoint**: `POST /api/test/ollama/performance`

Tests:
- Single request performance (multiple iterations)
- Concurrent requests performance
- Response time metrics

**Usage**:
```bash
curl -X POST http://localhost:3000/api/test/ollama/performance \
  -H "Content-Type: application/json" \
  -d '{
    "iterations": 3,
    "testPrompt": "Create a short story",
    "useOllama": true
  }'
```

**Parameters**:
- `iterations` (number, optional): Number of test iterations (default: 3)
- `testPrompt` (string, optional): Prompt to use for testing
- `useOllama` (boolean, optional): Whether to use Ollama (true) or Claude (false)

### 5. Comprehensive Test
**Endpoint**: `GET /api/test/ollama/comprehensive`

Runs all test categories in sequence:
- Category 1: Connectivity
- Category 2: Story Creation
- Category 3: Fallback Behavior
- Category 4: Mem0 Integration

**Usage**:
```bash
curl http://localhost:3000/api/test/ollama/comprehensive
```

## Using the Test UI

1. Navigate to `/test` in your browser
2. Scroll to the "Ollama Integration Testing" section
3. Click test buttons:
   - **Test Connectivity**: Runs basic connectivity tests
   - **Test Fallback**: Tests fallback behavior
   - **Comprehensive Test**: Runs all tests in sequence
4. For advanced tests:
   - **Story Creation Test**: Enter a character ID (optional) and click "Test"
   - **Performance Test**: Enter number of iterations and click "Test"

## Test Categories (from Testing Plan)

### Category 1: Ollama Provider Connectivity ✅
- Test 1.1: Basic Provider Initialization
- Test 1.2: Direct API Connection
- Test 1.3: Provider Selection for Creative Tasks

**Endpoint**: `/api/test/ollama`

### Category 2: Story Creation with Ollama ✅
- Test 2.1: Basic Story Creation (No Mem0 Context)
- Test 2.2: Story Creation with Mem0 Character Context
- Test 2.3: Story Creation with Story Context
- Test 2.4: Story Creation Conversation Flow

**Endpoint**: `/api/test/ollama/story-creation`

### Category 3: Fallback Behavior ✅
- Test 3.1: Ollama Unavailable - Graceful Fallback
- Test 3.2: Ollama Timeout - Fallback
- Test 3.3: USE_LOCAL_LLM Disabled

**Endpoint**: `/api/test/ollama/fallback`

### Category 4: Mem0 Integration ✅
- Test 4.1: Mem0 Context Retrieval
- Test 4.2: Mem0 Memory Storage
- Test 4.3: Mem0 Unavailable - Graceful Degradation

**Endpoint**: `/api/test/ollama/story-creation` (with characterId)

### Category 5: Performance Testing ✅
- Test 5.1: Response Time Comparison
- Test 5.2: Memory Usage (manual monitoring required)
- Test 5.3: Concurrent Requests

**Endpoint**: `/api/test/ollama/performance`

## Manual Testing Steps

Some tests require manual verification:

### Test 3.1: Ollama Unavailable - Graceful Fallback
1. Stop Ollama service
2. Run story creation test
3. Verify system uses Claude (check logs)
4. Verify no errors shown to user

### Test 3.2: Ollama Timeout
1. Set `OLLAMA_BASE_URL` to invalid port (e.g., `http://localhost:9999`)
2. Run story creation test
3. Wait for timeout (30 seconds)
4. Verify fallback to Claude

### Test 5.2: Memory Usage
1. Monitor system memory during Ollama inference
2. Check Ollama process memory usage
3. Verify no memory leaks

## Expected Results

### Successful Connectivity Test
- ✅ Environment configured correctly
- ✅ Ollama API accessible
- ✅ Provider initialized
- ✅ Provider selection working
- ✅ Generation working

### Successful Story Creation
- ✅ Mem0 context retrieved (if characterId provided)
- ✅ Prompt built with context
- ✅ Story generated successfully
- ✅ Memory stored in Mem0 (if configured)

### Successful Fallback
- ✅ System detects Ollama unavailable
- ✅ Automatically uses Claude
- ✅ No errors shown to user
- ✅ Response generated successfully

## Troubleshooting

### Issue: Ollama not being used
- **Check**: Server logs for provider selection
- **Verify**: `USE_LOCAL_LLM=true` in `.env`
- **Check**: Ollama service is running (`ollama list`)

### Issue: Mem0 context not appearing
- **Check**: Character has memories in Mem0
- **Verify**: `characterId` is passed in request
- **Check**: Server logs for Mem0 retrieval errors

### Issue: Slow response times
- **Check**: Ollama model size (7B should be reasonable)
- **Verify**: System has enough RAM (4-8GB for Mistral 7B)
- **Check**: No other processes consuming resources

### Issue: Fallback not working
- **Check**: Claude API key is configured
- **Verify**: Error handling in `src/lib/ai/client.ts`
- **Check**: Provider selector fallback logic

## Test Results Template

After running tests, document results:

```
Test Date: __________
Ollama Version: __________
Model: __________
Environment: Development

Category 1: Ollama Provider Connectivity
- [ ] Test 1.1: Basic Provider Initialization
- [ ] Test 1.2: Direct API Connection
- [ ] Test 1.3: Provider Selection

Category 2: Story Creation
- [ ] Test 2.1: Basic Story Creation
- [ ] Test 2.2: With Mem0 Character Context
- [ ] Test 2.3: With Story Context
- [ ] Test 2.4: Conversation Flow

Category 3: Fallback Behavior
- [ ] Test 3.1: Ollama Unavailable
- [ ] Test 3.2: Ollama Timeout
- [ ] Test 3.3: USE_LOCAL_LLM Disabled

Category 4: Mem0 Integration
- [ ] Test 4.1: Context Retrieval
- [ ] Test 4.2: Memory Storage
- [ ] Test 4.3: Mem0 Unavailable

Category 5: Performance
- [ ] Test 5.1: Response Time Comparison
- [ ] Test 5.2: Memory Usage
- [ ] Test 5.3: Concurrent Requests

Issues Found:
__________
__________

Notes:
__________
__________
```

## Next Steps

After all tests pass:
1. Document results in handoff document
2. Update handoff with testing completion
3. Proceed with production deployment (if ready)

---

**All test endpoints are ready. Navigate to `/test` to start testing!**

