const server = Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);

    // Serve the main HTML file
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(Bun.file('index.html'), {
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // Serve CSS
    if (url.pathname === '/styles.css') {
      return new Response(Bun.file('styles.css'), {
        headers: { 'Content-Type': 'text/css' },
      });
    }

    // Serve TypeScript/JavaScript - transpile TypeScript to JavaScript
    if (url.pathname === '/index.ts' || url.pathname === '/index.js') {
      const file = Bun.file('index.ts');
      const contents = await file.text();

      // Transpile TypeScript to JavaScript
      const transpiled = await Bun.build({
        entrypoints: ['index.ts'],
        target: 'browser',
      });

      if (transpiled.outputs.length > 0) {
        const output = transpiled.outputs[0];
        return new Response(await output.text(), {
          headers: {
            'Content-Type': 'application/javascript',
          },
        });
      }

      return new Response(contents, {
        headers: {
          'Content-Type': 'application/javascript',
        },
      });
    }

    return new Response('Not Found', { status: 404 });
  },
});

console.log(`🚀 JSONL Editor is running at http://localhost:${server.port}`);
console.log(`📝 Open your browser and start editing JSONL files!`);
