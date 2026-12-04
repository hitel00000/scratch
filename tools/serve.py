"""로컬 개발 서버 (site/ 를 서빙): python tools/serve.py [포트]  →  http://localhost:8765/poomsae/

ES 모듈은 file:// 로 열 수 없고, Windows 의 기본 http.server 는 레지스트리 설정에 따라
.js 를 text/plain 으로 보내 모듈 로딩이 막힐 수 있어 MIME 형식을 고정한다.
"""
import functools
import http.server
import os
import sys

class DevHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}

    def end_headers(self):
        # 고친 모듈이 바로 반영되도록 캐시를 끈다
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


Handler = functools.partial(DevHandler, directory=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site'))

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
print(f'http://localhost:{port}/poomsae/')
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
