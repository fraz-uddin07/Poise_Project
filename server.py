import http.server
import socketserver
import json
import io
import sys
import contextlib
import urllib.parse
import subprocess

# Mapping of PA IDs to their corresponding python modules
PA_MODULES = {
    'PA#1': 'pa1_owf_prg',
    'PA#2': 'pa2_prf_ggm',
    'PA#3': 'pa3_cpa_encryption',
    'PA#4': 'pa4_modes',
    'PA#5': 'pa5_mac',
    'PA#6': 'pa6_cca_encryption',
    'PA#7': 'pa7_merkle_damgard',
    'PA#8': 'pa8_dlp_hash',
    'PA#9': 'pa9_birthday',
    'PA#10': 'pa10_hmac',
    'PA#11': 'pa11_diffie_hellman',
    'PA#12': 'pa12_rsa',
    'PA#13': 'pa13_miller_rabin',
    'PA#14': 'pa14_crt',
    'PA#15': 'pa15_signatures',
    'PA#16': 'pa16_elgamal',
    'PA#17': 'pa17_cca_pkc',
    'PA#18': 'pa18_oblivious_transfer',
    'PA#19': 'pa19_secure_and',
    'PA#20': 'pa20_mpc'
}

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200, "ok")
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header("Access-Control-Allow-Headers", "X-Requested-With")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed_path = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed_path.path)
        if path.startswith('/api/run/'):
            pa_id = path.split('/')[-1]
            
            module_name = PA_MODULES.get(pa_id)
            
            if module_name:
                try:
                    # Run the module as a script to trigger the __main__ block
                    result = subprocess.run(
                        [sys.executable, '-m', f'crypto.{module_name}'],
                        capture_output=True,
                        text=True,
                        timeout=10
                    )
                    status = "success" if result.returncode == 0 else "error"
                    output = result.stdout
                    if result.stderr:
                        output += "\n[Errors]:\n" + result.stderr
                except subprocess.TimeoutExpired:
                    status = "error"
                    output = "Execution timed out."
                except Exception as e:
                    status = "error"
                    output = f"ERROR: {str(e)}"
                
                response = {"status": status, "output": output}
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps(response).encode())
            else:
                self.send_response(404)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(b"Not found")
    def do_POST(self):
        parsed_path = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed_path.path)
        if path.startswith('/api/run/'):
            pa_id = path.split('/')[-1]
            
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            input_data = ""
            if post_data:
                try:
                    data = json.loads(post_data.decode('utf-8'))
                    input_data = data.get('input', '')
                except:
                    input_data = post_data.decode('utf-8')
                    
            if input_data:
                import custom_runner
                output = custom_runner.run_custom(pa_id, input_data)
                response = {"status": "success", "output": output}
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps(response).encode())
                return
                
        self.send_response(404)
        self.end_headers()

PORT = 8000
with socketserver.TCPServer(("", PORT), Handler) as httpd:
    print(f"Serving API on port {PORT}")
    httpd.serve_forever()
