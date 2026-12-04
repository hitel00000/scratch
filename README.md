# scratch

작은 웹 실험 모음. `site/` 아래만 GitHub Pages(https://hitel00000.github.io/scratch/)로 배포된다.

## 폴더 구성

| 경로 | 내용 | 배포 |
|---|---|---|
| `site/` | Pages 로 배포되는 정적 파일 | O |
| `site/index.html` | 목록 페이지 | O |
| `site/camera/` | 카메라 테스트 도구 (`pro-camera.html`) | O |
| `site/reference_camera_test.html` | 옛 주소 → `camera/pro-camera.html` 로 넘김 | O |
| `site/poomsae/` | 태극 품새 3D 따라하기 (ES 모듈, three.js) | O |
| `docs/` | 설계·작업 메모, 남은 과제 | X |
| `tools/` | 로컬 개발 도구 | X |
| `.github/workflows/pages.yml` | `site/` 를 Pages 로 배포하는 워크플로 | - |

## 로컬 실행

```
python tools/serve.py        # http://localhost:8765/poomsae/
```

ES 모듈이라 `file://` 로는 열리지 않는다. `?debug` 를 붙이면 `window.__pz` 디버그 훅이 생긴다.

## 배포

`main` 에 `site/**` 변경이 푸시되면 Actions 가 `site/` 만 Pages 에 올린다.
Pages 설정의 Source 는 "GitHub Actions" 여야 한다.
