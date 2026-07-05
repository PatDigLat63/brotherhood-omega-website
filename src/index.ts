// Cloudflare Worker for serving static Brotherhood Omega website
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    let pathname = url.pathname;

    // Default to index.html for root path
    if (pathname === "/" || pathname === "") {
      pathname = "index.html";
    }

    // Remove leading slash for file path
    const filePath = pathname.startsWith("/") ? pathname.slice(1) : pathname;

    // Try to serve the file from the dist directory
    try {
      // Determine content type based on file extension
      let contentType = "text/html; charset=utf-8";
      if (filePath.endsWith(".css")) {
        contentType = "text/css; charset=utf-8";
      } else if (filePath.endsWith(".js")) {
        contentType = "application/javascript; charset=utf-8";
      } else if (filePath.endsWith(".json")) {
        contentType = "application/json; charset=utf-8";
      } else if (filePath.endsWith(".png")) {
        contentType = "image/png";
      } else if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) {
        contentType = "image/jpeg";
      } else if (filePath.endsWith(".svg")) {
        contentType = "image/svg+xml";
      } else if (filePath.endsWith(".woff2")) {
        contentType = "font/woff2";
      }

      // Try to import the file
      const file = await import(`../dist/${filePath}?raw`).catch(async () => {
        // If file not found and it's not index.html, try serving index.html (for SPA routing)
        if (filePath !== "index.html") {
          try {
            return await import("../dist/index.html?raw");
          } catch {
            return null;
          }
        }
        return null;
      });

      if (file) {
        return new Response(file.default, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=3600",
          },
        });
      }

      // If file not found, return 404
      return new Response("Not Found", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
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

