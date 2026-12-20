# LR//GENERATOR Backend Proxy

This optional proxy keeps your NVIDIA API key off GitHub Pages.

1. Run `npm install` in the repository root.
2. Set environment variables on your host (Render, Railway, etc.):
   - `NVIDIA_API_KEY` — your private key from NVIDIA Build.
   - `NVIDIA_MODEL` — an officially supported model ID enabled on your account.
   - `NVIDIA_API_URL` — official endpoint URL (`https://integrate.api.nvidia.com/v1/chat/completions` by default).
   - `ALLOWED_ORIGIN` — your GitHub Pages URL (e.g., `https://username.github.io`).
3. Start with `npm start`.
4. The Express server serves the frontend and exposes `/api/generate` and `/healthz`.

When deployed on Render, the frontend detects the `.onrender.com` hostname and uses
`/api/generate` automatically. GitHub Pages deployments remain in Demo Mode unless
`CONFIG.BACKEND_ENDPOINT` is set explicitly to a separate proxy URL.

If generation reports an NVIDIA `HTTP 404`, verify that `NVIDIA_MODEL` is the exact
model ID enabled for your NVIDIA Build account. If you have not configured a custom
endpoint, remove `NVIDIA_API_URL` from Render to use the default chat-completions URL.
When a provider request fails, the app displays the provider's response detail.
