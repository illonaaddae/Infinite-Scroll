# Unsplash proxy

The page calls this Cloudflare Worker instead of Unsplash, so the Unsplash access key is never sent to the browser.

## Deploy

```sh
cd proxy
npx wrangler secret put UNSPLASH_ACCESS_KEY   # paste a newly rotated key
npx wrangler deploy
```

Then set `PROXY_URL` in `../script.js` to the deployed Worker URL.

`ALLOWED_ORIGINS` in `wrangler.toml` lists the sites allowed to call the Worker. Each IP is limited to 30 requests per minute, and `count` is capped at 30.
