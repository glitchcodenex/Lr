# LR//GENERATOR Backend Proxy

This optional proxy keeps your NVIDIA API key off GitHub Pages.

1. Run `npm install` inside `/backend`.
2. Set environment variables on your host (Render, Railway, etc.):
   - `NVIDIA_API_KEY` — your private key from NVIDIA Build.
   - `NVIDIA_MODEL` — an officially supported model ID enabled on your account.
   - `NVIDIA_API_URL` — official endpoint URL (`https://integrate.api.nvidia.com/v1/chat/completions` by default).
   - `ALLOWED_ORIGIN` — your GitHub Pages URL (e.g., `https://username.github.io`).
3. Start with `npm start`.
4. Copy the live `/api/generate` URL into `CONFIG.BACKEND_ENDPOINT` in `ai.js`.
