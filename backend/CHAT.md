# PocketDesk chat

## Deployment

Deploy the API and worker with the same model settings before deploying the frontend. Existing messages require no migration. Older clients still receive plain text. The new client requests `POST /api/chat/ask?format=ndjson` and reads the final result after the conversation is saved.

The authenticated model picker uses `GET /api/chat/models`. Only the active provider handles chat. Embeddings and optional reranking keep their existing defaults.

| Provider | Default model setting | Additional approved models |
| --- | --- | --- |
| openai | OPENAI_CHAT_MODEL (gpt-4o-mini) | OPENAI_CHAT_MODELS (gpt-4.1-mini) |
| ollama | OLLAMA_MODEL (tinyllama) | OLLAMA_CHAT_MODELS (empty) |

Use comma-separated model IDs. Set the additional list to an empty string to expose only the default. Check account access, cost and chat parameter compatibility before enabling models. Install Ollama models on the configured host first. The picker reads configuration and does not probe provider availability.

## How to check citations

Upload a text note with a distinctive date, wait for processing and ask when the event happens. Expand the numbered passage below the answer. Reload the conversation and check the same passage. Delete the note, then reopen the passage. The lookup should now fail.

Labels correspond to indexed text chunks, not PDF page numbers. References are saved only for labels in the generated answer. The API checks ownership and the text fingerprint when fetching a passage. Users still need to judge whether it supports the answer. Removing a document does not remove answers or file names already saved in chat history. Temporary photo questions use a separate OCR job and do not retain a citable source. Saved image albums can supply indexed passages.

## Voice

Use HTTPS or localhost. Choose Voice mode, then Talk. Allow microphone access and pause after one question to send it. Cancel stops listening. Stop audio interrupts playback. Exit voice returns to text. The browser handles speech recognition and playback using its language setting. Speech services may process audio remotely. PocketDesk sends the recognized text through the normal chat flow and stores it in history. Browser support varies. Test a real microphone, speaker output and permission denial on target devices before release.
