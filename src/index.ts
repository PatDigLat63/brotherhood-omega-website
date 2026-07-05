// Cloudflare Worker for serving static Brotherhood Omega website
interface Env {
  ASSETS: Fetcher;
  R2_LOGS?: R2Bucket;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    let pathname = url.pathname;

    // Default to index.html for root path
    if (pathname === "/" || pathname === "") {
      pathname = "/index.html";
    }

    try {
      // Use the ASSETS binding to serve files from the dist directory
      const response = await env.ASSETS.fetch(new Request(new URL(pathname, request.url), request));
      
      if (response.status === 404) {
        // Serve index.html for routes not found (SPA fallback)
        return await env.ASSETS.fetch(new Request(new URL("/index.html", request.url), request));
      }

      // Update cache headers for better performance
      const headers = new Headers(response.headers);
      
      if (pathname.endsWith(".html")) {
        // Shorter cache for HTML (in case of updates)
        headers.set("Cache-Control", "public, max-age=3600");
      } else if (pathname.endsWith(".js") || pathname.endsWith(".css")) {
        // Longer cache for JS and CSS files
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
      } else {
        // Default cache for other assets
        headers.set("Cache-Control", "public, max-age=86400");
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch (error) {
      console.error("Error serving file:", error);
      return new Response("Internal Server Error", {
        status: 500,
        headers: { "Content-Type": "text/plain" },
      });
    }
  },
};


