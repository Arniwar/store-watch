/* eslint-disable @typescript-eslint/no-require-imports */
const { parse } = require('url');
const next = require('next');
const fs = require('fs');
if (fs.existsSync('.env')) process.loadEnvFile('.env');

const dev = true;
const app = next({ dev });
const handle = app.getRequestHandler();

const port = process.env.PORT || 3069;

// Optional HTTPS: set SSL_KEY_PATH and SSL_CERT_PATH to serve over HTTPS.
// If either is missing, fall back to HTTP so the app runs on any machine.
const sslKeyPath = process.env.SSL_KEY_PATH;
const sslCertPath = process.env.SSL_CERT_PATH;
const useHttps =
  sslKeyPath && sslCertPath && fs.existsSync(sslKeyPath) && fs.existsSync(sslCertPath);

app.prepare().then(() => {
  const requestListener = (req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  };

  let server;
  if (useHttps) {
    const { createServer } = require('https');
    server = createServer(
      {
        key: fs.readFileSync(sslKeyPath),
        cert: fs.readFileSync(sslCertPath),
      },
      requestListener
    );
  } else {
    const { createServer } = require('http');
    server = createServer(requestListener);
  }

  server.listen(port, 'localhost', () => {
    const scheme = useHttps ? 'https' : 'http';
    const appUrl = process.env.APP_URL || `${scheme}://localhost:${port}`;
    console.log(`> Ready on ${appUrl}`);
  });
});
