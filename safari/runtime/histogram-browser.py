"""Run the same checks in a browser without serving the corpus over a network."""
import argparse
import hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('shader', type=Path)
parser.add_argument('--browser', choices=['chromium', 'webkit'], default='chromium')
parser.add_argument('--executable')
parser.add_argument('--swiftshader', action='store_true', help='CI only, opt in to software WebGPU')
args = parser.parse_args()
root = Path(__file__).resolve().parent
data = args.shader.read_bytes()
if hashlib.sha256(data).hexdigest() != '0aa7f0d41606b890fbffff0aab3ec777b89dc6228468d9c2601b32fa1553a8e3':
    raise ValueError('Unexpected DXIL')
if args.swiftshader and args.browser != 'chromium':
    parser.error('SwiftShader requires Chromium')

def serve(route):
    name = route.request.url.removeprefix('https://lab.invalid/')
    if not name:
        route.fulfill(content_type='text/html', body='<title>GPU test</title>')
    elif name == 'fixture':
        route.fulfill(content_type='application/octet-stream', body=data)
    elif name.endswith('.mjs') and Path(name).name == name:
        route.fulfill(content_type='text/javascript', body=(root / name).read_bytes())
    else:
        route.abort()

with sync_playwright() as playwright:
    flags = ['--use-angle=swiftshader', '--enable-unsafe-webgpu'] if args.swiftshader else []
    browser = getattr(playwright, args.browser).launch(executable_path=args.executable, args=flags)
    try:
        page = browser.new_page()
        page.on('console', lambda msg: print(msg.text))
        page.route('**/*', serve)
        page.goto('https://lab.invalid/')
        print(args.browser, browser.version)
        page.evaluate("""async () => {
          const {binaryShader}=await import('./binary.mjs');
          const {checkHistogram}=await import('./histogram-check.mjs');
          const code=binaryShader(new Uint8Array(await (await fetch('/fixture')).arrayBuffer()));
          const adapter=await navigator.gpu?.requestAdapter();
          if(!adapter)throw Error('WebGPU adapter unavailable');
          const device=await adapter.requestDevice();
          try { return await checkHistogram(device,code) }
          finally { device.destroy() }
        }""")
    finally:
        browser.close()
