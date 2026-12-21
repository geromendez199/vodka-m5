"""Serve only reviewed test modules and the ten selected DXIL files on loopback."""
import argparse
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('corpus', type=Path)
parser.add_argument('--executable')
parser.add_argument('--swiftshader', action='store_true', help='Chromium CI only')
parser.add_argument('--serve', action='store_true', help='Open the printed URL in Safari or Chrome')
args = parser.parse_args()
root = Path(__file__).resolve().parent
html = b"""<pre id="log"></pre><script type="module">
import {hashes} from './batch-hashes.mjs';
import {checkBatch} from './batch-check.mjs';
import {checkHistogram} from './histogram-check.mjs';
import {binaryShader} from './binary.mjs';
const log=s=>document.getElementById('log').textContent+=s+'\\n';
window.result=(async()=>{
 const adapter=await navigator.gpu?.requestAdapter();
 if(!adapter)throw Error('No WebGPU adapter');
 const device=await adapter.requestDevice();
 let count=0,total=0;
 try{
   for(const [id,expected] of Object.entries({...hashes,b1317a:'0aa7f0d41606b890fbffff0aab3ec777b89dc6228468d9c2601b32fa1553a8e3'})){
     const data=new Uint8Array(await (await fetch('./'+id)).arrayBuffer());
     const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
     if(Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Unexpected DXIL '+id);
     const n=id==='b1317a'?await checkHistogram(device,binaryShader(data)):(await checkBatch(device,id,data)).compared;
     total+=n;count++;log(id+' OK '+n);
   }
   log(count+' verified, '+total+' bytes');
   return document.getElementById('log').textContent;
 }finally{device.destroy()}
})().catch(e=>{log(e);throw e});
</script>"""

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        name = self.path[1:]
        if not name:
            mime, data = 'text/html', html
        elif name in modules:
            mime, data = 'text/javascript', modules[name].read_bytes()
        elif name in fixtures:
            mime, data = 'application/octet-stream', fixtures[name].read_bytes()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.end_headers()
        self.wfile.write(data)

modules = {p.name: p for p in root.glob('*.mjs')}
fixtures = {p.name[:6]: p for p in args.corpus.glob('*.compute.dxil')
            if ('"'+p.name[:6]+'"') in (root / 'batch-hashes.mjs').read_text() or p.name.startswith('b1317a')}
with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
    url = 'http://127.0.0.1:' + str(server.server_port)
    if args.serve:
        print(url, flush=True)
        server.serve_forever()
    else:
        from playwright.sync_api import sync_playwright
        threading.Thread(target=server.serve_forever, daemon=True).start()
        flags = ['--use-angle=swiftshader', '--enable-unsafe-webgpu'] if args.swiftshader else []
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.executable, args=flags)
            page = browser.new_page()
            page.goto(url)
            result = page.evaluate('window.result')
            if not result:
                raise RuntimeError('Browser test failed to start')
            print(browser.version, result)
            browser.close()
        server.shutdown()
