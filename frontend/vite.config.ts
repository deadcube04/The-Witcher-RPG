import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";
import { Agent } from "node:http";

// https://vite.dev/config/
export default defineConfig({
	server: {
		proxy: {
			"/api/v1/media/images/": {
				target: "http://127.0.0.1:8080",
				changeOrigin: true,
				proxyTimeout: 15_000,
				// Forced connection closes truncate large loopback responses on Windows.
				agent: new Agent({ keepAlive: true }),
				headers: { connection: "keep-alive" },
				configure(proxy) {
					proxy.on("proxyRes", (upstream, _request, downstream) => {
						upstream.on("error", () => downstream.destroy());
					});
				},
			},
			"/api": {
				target: "http://127.0.0.1:8080",
				changeOrigin: true,
				proxyTimeout: 35_000,
				// The same Windows loopback issue affects large JSON responses.
				agent: new Agent({ keepAlive: true }),
				headers: { connection: "keep-alive" },
				configure(proxy) {
					proxy.on("proxyRes", (upstream, _request, downstream) => {
						upstream.on("error", () => downstream.destroy());
					});
				},
			},
		},
	},
	resolve: {
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
	},
	plugins: [react(), tailwindcss()],
});
