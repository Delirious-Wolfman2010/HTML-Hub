import os, json
from http.server import SimpleHTTPRequestHandler, HTTPServer

MAX_DEPTH = 3

HUB_SHORTCUT = b"""
<script>
let lastShiftTime = 0;
document.addEventListener('keydown', (e) => {
    if (e.key === 'Shift' && !e.repeat) {
        const now = Date.now();
        if (now - lastShiftTime < 400) {
            window.location.href = '/';
        }
        lastShiftTime = now;
    }
});
</script>
"""

class HubHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/projects':
            projects = []
            for root, dirs, files in os.walk('.'):
                dirs[:] = [d for d in dirs if not d.startswith('.')]
                depth = root.count(os.sep)
                if depth >= MAX_DEPTH:
                    dirs[:] = []
                if root == '.':
                    continue

                for file in sorted(files):
                    if file.endswith('.html'):
                        rel_path = os.path.join(root, file).lstrip('./')
                        folder_name = os.path.basename(root)
                        label = folder_name if file == 'index.html' else f"{folder_name}/{file}"
                        projects.append({"name": label, "path": rel_path})

            projects.sort(key=lambda x: x["name"])
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(projects).encode())
            return

        clean_path = self.path.split('?')[0].lstrip('/')
        if clean_path and os.path.isdir(clean_path):
            clean_path = os.path.join(clean_path, 'index.html')

        if clean_path and clean_path != 'index.html' and clean_path.endswith('.html') and os.path.isfile(clean_path):
            with open(clean_path, 'rb') as f:
                content = f.read()
            if b'</body>' in content:
                content = content.replace(b'</body>', HUB_SHORTCUT + b'</body>', 1)
            else:
                content += HUB_SHORTCUT

            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            self.wfile.write(content)
            return

        super().do_GET()

print("Serving HTML Scripts Hub at http://localhost:8000")
HTTPServer(('localhost', 8000), HubHandler).serve_forever()
