# CodeMind AI Studio — Offline-first coding assistant

A mobile-first Progressive Web App (PWA) for Android tablets. It runs local language models in the browser using WebLLM and WebGPU. No cloud inference API is included.

## What is new in Studio
- Three model sizes: Qwen2.5-Coder 3B, 1.5B and 0.5B.
- Dedicated modes: project builder, debugging, tutor, code reviewer and general coding.
- Multi-file workspace with local save, import, download, copy and HTML preview.
- Open-file context can be included in chat.
- Prompt library and built-in offline handbook.
- Local chat history and conversation export.
- PWA app shell with service-worker precaching.

## POCO Pad setup
The POCO Pad configuration described by the user has 8 GB RAM. Try the 3B coder model first, but Android, Chrome and WebGPU also need memory. If it fails, the tablet heats up, or generation is unstable, use 1.5B; 0.5B is the low-memory fallback. Do not assume that 8 GB system RAM equals 8 GB available GPU memory.

WebLLM's published estimates for these models are approximately 2.4 GB (3B), 1.6 GB (1.5B), and 945 MB (0.5B). These are estimates, not a guarantee of performance on every Android GPU/browser.

## First-time setup
1. Download and extract the project.
2. Upload the folder contents to a GitHub repository.
3. In the repository, keep the included `.github/workflows/deploy.yml`.
4. In GitHub Settings → Pages, select GitHub Actions as the deployment source.
5. Push to the `main` branch and wait for the Pages workflow to finish.
6. Open the deployed HTTPS URL in an up-to-date Chrome for Android.
7. Choose a model and tap **Download & load**. This requires internet and may use several GB of temporary storage.
8. Wait until the model reports Ready. Then use Chrome's menu → Install app / Add to Home screen.
9. Turn on airplane mode and reopen the installed app to test. Keep site data and cached model files; clearing Chrome storage can delete them.

## Requirements and limitations
- A browser with WebGPU is mandatory. If `navigator.gpu` is missing, this PWA cannot run local inference.
- The first model download requires internet. Subsequent inference is local, provided the browser retains the model cache.
- Android may evict browser cache under storage pressure. Keep free space and retest offline after browser updates.
- Small models can still make mistakes and do not know every library/version. The handbook is intentionally a small offline reference, not a complete copy of online documentation.
- The code preview uses a sandboxed iframe. It is a convenience preview, not a full development server.

## Build locally
Requires Node.js 20+:
```bash
npm install
npm run dev
npm run build
```
Deploy the generated `dist/` directory to an HTTPS static host.

## Privacy
Prompts and completions are passed to WebLLM in the browser. This project does not configure a remote AI endpoint. Hosting and the initial model download use the internet. Chat and project data are stored in browser local storage.
