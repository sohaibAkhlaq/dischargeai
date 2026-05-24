# server.py — Secure zero-dependency Python proxy server for DischargeAI
import http.server
import socketserver
import urllib.request
import urllib.error
import json
import sys
import os

PORT = 3000
OPENAI_KEY = os.environ.get("GROQ_API_KEY", "YOUR_GROQ_API_KEY_HERE")

class SecureProxyHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Inject CORS headers for local file:/// direct frontend access
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200, "OK")
        self.end_headers()

    def do_POST(self):
        if self.path == '/api/analyze' or self.path == '/api/chat':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                # Direct secure backend forward to Groq
                req = urllib.request.Request(
                    'https://api.groq.com/openai/v1/chat/completions',
                    data=post_data,
                    headers={
                        'Content-Type': 'application/json',
                        'Authorization': f'Bearer {OPENAI_KEY}',
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                    },
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    res_body = response.read()
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(res_body)
                    
            except urllib.error.HTTPError as e:
                err_body = e.read()
                self.send_response(e.code)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(err_body)
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': {'message': str(e)}}).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

# TCP port re-use configuration
socketserver.TCPServer.allow_reuse_address = True

print(f"=== DischargeAI Secure Proxy Server ===")
print(f"Server is initializing on port {PORT}...")
print(f"Proxy targets: OpenAI Chat Completions endpoint using your active key.")
print(f"Serving static folder files at http://localhost:{PORT}")
print("=======================================")

try:
    with socketserver.TCPServer(("", PORT), SecureProxyHandler) as httpd:
        httpd.serve_forever()
except KeyboardInterrupt:
    print("\nShutting down server.")
    sys.exit(0)
