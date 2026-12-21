/* eslint-disable @typescript-eslint/no-require-imports */
const { parse } = require('url');
const next = require('next');
const fs = require('fs');
if (fs.existsSync('.env')) process.loadEnvFile('.env');

// Ensure production environment for start script
process.env.NODE_ENV = 'production';

const dev = false;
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

  server.listen(port, () => {
    const scheme = useHttps ? 'https' : 'http';
    const appUrl = process.env.APP_URL || `${scheme}://localhost:${port}`;
    console.log(`> Ready on ${appUrl}`);

    // Start Watchdog loop
    if (!process.env.CRON_SECRET) return console.warn('Monitoring disabled: missing CRON_SECRET');
    let running = false;
    console.log('> Starting Watchdog loop...');
    const httpModule = useHttps ? require('https') : require('http');
    setInterval(() => {
      if (running) return;
      running = true;
      const options = {
        headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET },
        hostname: 'localhost',
        port: port,
        path: '/api/watchdog',
        method: 'POST',
      };

      const request = httpModule.request(options, (res) => {
        // We just want to trigger it; consume the response to free memory.
        if (res.statusCode !== 200) console.error('Watchdog HTTP', res.statusCode);
        res.resume();
      });

      request.on('error', (e) => {
        console.error(`> Watchdog trigger error: ${e.message}`);
      });

      request.on('close', () => { running = false; });
      request.end();
    }, 60 * 1000); // Check every minute
  });
});
