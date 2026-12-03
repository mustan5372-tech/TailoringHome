import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function mountApiRoute(server, routePath, modulePath) {
  server.middlewares.use(routePath, async (req, res) => {
    try {
      const { default: handler } = await import(modulePath);
      const url = new URL(req.url, `http://${req.headers.host}`);
      req.query = Object.fromEntries(url.searchParams.entries());

      let bodyStr = '';
      req.on('data', (chunk) => {
        bodyStr += chunk;
      });
      req.on('end', async () => {
        if (bodyStr) {
          try {
            req.body = JSON.parse(bodyStr);
          } catch {
            req.body = {};
          }
        }
        const mockRes = {
          status(code) {
            res.statusCode = code;
            return this;
          },
          json(data) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
            return this;
          },
        };
        await handler(req, mockRes);
      });
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err.message }));
    }
  });
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const envVars = loadEnv(mode, process.cwd(), '');
  for (const key of [
    'BLOB_READ_WRITE_TOKEN',
    'FIREBASE_SERVICE_ACCOUNT_KEY',
    'GOOGLE_APPLICATION_CREDENTIALS',
    'VITE_FIREBASE_PROJECT_ID',
  ]) {
    if (envVars[key] && !process.env[key]) {
      process.env[key] = envVars[key];
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'api-dev-server',
        configureServer(server) {
          mountApiRoute(server, '/api/admin', './api/admin.js');
          mountApiRoute(server, '/api/blob', './api/blob.js');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      host: true,
      port: 5173,
    },
    preview: {
      host: true,
      port: 4173,
    },
  };
});
